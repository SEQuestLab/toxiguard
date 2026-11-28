// Content script for github.com: checks a comment for toxic language before it is posted.
//
// It intercepts the three ways a GitHub comment is submitted (form submit, clicking the Comment/Reply button,
// Ctrl/Cmd+Enter in the text box), sends the draft to the checking service (via background.js), and
//   - not toxic: posts the comment as usual;
//   - toxic: shows a private dialog with a suggested milder wording: "Use suggestion" (replaces the text; the author
//     reviews and posts it themselves), "Keep editing", or "Post anyway";
//   - service unavailable: posts as usual (fail open) and shows a short notice.
// Nothing is ever posted automatically on the author's behalf except when they choose "Post anyway".

(() => {
  const MIN_LENGTH = 3;
  let bypass = false;     // set while re-triggering a submission the author has allowed
  let checking = false;

  // ---- locating the comment box ---------------------------------------------------------------------------------
  const isCommentBox = (el) => el instanceof HTMLTextAreaElement && !el.disabled && !el.readOnly;

  function textareaFor(el) {
    const form = el.closest("form");
    const inForm = form && [...form.querySelectorAll("textarea")].find(isCommentBox);
    if (inForm) return inForm;
    // New React UI: the button is not inside a form; search the nearest ancestor that contains a text box.
    let node = el.parentElement;
    for (let depth = 0; node && depth < 12; depth++, node = node.parentElement) {
      const box = [...node.querySelectorAll("textarea")].find(isCommentBox);
      if (box) return box;
    }
    return null;
  }

  function submitButtonFor(textarea) {
    const scope = textarea.closest("form") || textarea.parentElement?.closest("div[class], section, form");
    if (!scope) return null;
    const buttons = [...scope.querySelectorAll('button[type="submit"], button')].filter((b) => !b.disabled);
    return buttons.find((b) => /^(comment|reply|update comment|comment and close|start a review)$/i
      .test(b.textContent.trim())) || buttons.find((b) => b.type === "submit") || null;
  }

  function isSubmitButton(btn) {
    if (!(btn instanceof HTMLButtonElement) || btn.disabled) return false;
    const label = btn.textContent.trim();
    return btn.type === "submit" || /^(comment|reply|update comment|comment and close)$/i.test(label);
  }

  // ---- replacing text so GitHub's React state sees the change ---------------------------------------------------
  function setText(textarea, value) {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;
    setter.call(textarea, value);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.dispatchEvent(new Event("change", { bubbles: true }));
  }

  // ---- UI (shadow DOM so GitHub's styles do not leak in) --------------------------------------------------------
  function makeHost() {
    const host = document.createElement("div");
    host.style.all = "initial";
    document.documentElement.appendChild(host);
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      :host { all: initial; }
      .backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 2147483646;
                  display: flex; align-items: center; justify-content: center; padding: 16px; }
      .dialog { background: #fff; color: #1f2328; max-width: 620px; width: 100%; border-radius: 10px;
                box-shadow: 0 12px 40px rgba(0,0,0,.3); padding: 20px; font: 14px/1.5 -apple-system, BlinkMacSystemFont,
                "Segoe UI", Helvetica, Arial, sans-serif; }
      @media (prefers-color-scheme: dark) { .dialog { background: #161b22; color: #e6edf3; }
        textarea { background: #0d1117; color: #e6edf3; border-color: #30363d; } }
      h2 { font-size: 16px; margin: 0 0 8px; }
      .meta { font-size: 12px; opacity: .75; margin: 0 0 12px; }
      textarea { width: 100%; box-sizing: border-box; min-height: 110px; font: inherit; padding: 8px;
                 border: 1px solid #d0d7de; border-radius: 6px; resize: vertical; }
      .reason { font-size: 12px; opacity: .75; margin: 6px 0 14px; }
      .row { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }
      button { font: inherit; padding: 6px 14px; border-radius: 6px; border: 1px solid #d0d7de; cursor: pointer;
               background: #f6f8fa; color: #1f2328; }
      button.primary { background: #1f883d; border-color: #1f883d; color: #fff; }
      button.link { background: none; border: none; color: #cf222e; }
      .toast { position: fixed; right: 16px; bottom: 16px; z-index: 2147483646; background: #1f2328; color: #fff;
               padding: 8px 12px; border-radius: 6px; font: 13px -apple-system, sans-serif; }
    </style>`;
    return { host, root };
  }

  function toast(message, ms = 2500) {
    const { host, root } = makeHost();
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    root.appendChild(el);
    if (ms) setTimeout(() => host.remove(), ms);
    return host;
  }

  function showDialog(result, textarea, resubmit) {
    const { host, root } = makeHost();
    const backdrop = document.createElement("div");
    backdrop.className = "backdrop";
    const who = result.contributor_directed ? " and seems to be directed at another contributor" : "";
    backdrop.innerHTML = `
      <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="tg-title">
        <h2 id="tg-title">This comment may come across as harsh</h2>
        <p class="meta">An automated check rated it as likely toxic (score ${result.toxicity_score.toFixed(2)})${who}.
          Only you can see this message.</p>
        ${result.suggestion ? `<div><strong>Suggested wording</strong> (keeps your technical points):</div>
          <textarea id="tg-suggestion"></textarea>
          <div class="reason" id="tg-reason"></div>` : `<p class="reason" id="tg-reason"></p>`}
        <div class="row">
          <button class="link" id="tg-post">Post anyway</button>
          <button id="tg-edit">Keep editing</button>
          ${result.suggestion ? `<button class="primary" id="tg-use">Use suggestion</button>` : ""}
        </div>
      </div>`;
    root.appendChild(backdrop);
    const suggestionBox = root.getElementById("tg-suggestion");
    if (suggestionBox) suggestionBox.value = result.suggestion;
    root.getElementById("tg-reason").textContent = result.reason || "";

    const close = () => { host.remove(); textarea.focus(); };
    root.getElementById("tg-edit").onclick = close;
    root.getElementById("tg-post").onclick = () => { host.remove(); resubmit(); };
    const use = root.getElementById("tg-use");
    if (use) use.onclick = () => { setText(textarea, suggestionBox.value); close(); };
    backdrop.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    (use || root.getElementById("tg-edit")).focus();
  }

  // ---- checking -------------------------------------------------------------------------------------------------
  function check(textarea, resubmit) {
    const text = textarea.value.trim();
    if (text.length < MIN_LENGTH) return resubmit();
    checking = true;
    const pending = toast("Checking the tone of your comment…", 0);
    chrome.runtime.sendMessage({ type: "check", text }, (response) => {
      checking = false;
      pending.remove();
      if (chrome.runtime.lastError || !response?.ok) {
        const downloading = /downloading/i.test(response?.error || "");
        toast(downloading ? "Toxicity models are still downloading (first use); posting as usual."
                          : "Tone check unavailable; posting as usual.", 4000);
        return resubmit();
      }
      if (response.skipped || !response.result.toxic) return resubmit();
      showDialog(response.result, textarea, resubmit);
    });
  }

  function replay(fn) {
    bypass = true;
    try { fn(); } finally { setTimeout(() => { bypass = false; }, 0); }
  }

  // ---- interception (capture phase, before GitHub's own handlers) -----------------------------------------------
  window.addEventListener("click", (e) => {
    if (bypass) return;
    const btn = e.target instanceof Element ? e.target.closest("button") : null;
    if (!btn || !isSubmitButton(btn)) return;
    const textarea = textareaFor(btn);
    if (!textarea || !textarea.value.trim()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!checking) check(textarea, () => replay(() => btn.click()));
  }, true);

  window.addEventListener("submit", (e) => {
    if (bypass) return;
    const form = e.target;
    const textarea = form instanceof HTMLFormElement && [...form.querySelectorAll("textarea")].find(isCommentBox);
    if (!textarea || !textarea.value.trim()) return;
    const submitter = e.submitter;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!checking) check(textarea, () => replay(() => form.requestSubmit(submitter || undefined)));
  }, true);

  window.addEventListener("keydown", (e) => {
    if (bypass || e.key !== "Enter" || !(e.ctrlKey || e.metaKey) || !isCommentBox(e.target)) return;
    const textarea = e.target;
    if (!textarea.value.trim()) return;
    const button = submitButtonFor(textarea);
    if (!button) return; // cannot replay safely; let GitHub handle it
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!checking) check(textarea, () => replay(() => button.click()));
  }, true);
})();
