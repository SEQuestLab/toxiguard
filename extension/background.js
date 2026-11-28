// Service worker: coordinates the checks.
// - Toxicity is scored in the offscreen document (offscreen.js), entirely in the browser, with the study's two
//   classifiers downloaded once from the Hugging Face Hub. No server is involved.
// - For toxic drafts, a milder wording is requested directly from OpenAI with the user's OWN API key, which is stored
//   only on this device (chrome.storage.local) and sent only to api.openai.com. Without a key, no suggestion is made.

const SETTINGS = {
  enabled: true,
  suggest: true,
  model: "gpt-5-nano",
  toxicityModel: "quest-lab/oss-toxicity-roberta",
  targetModel: "quest-lab/oss-contributor-target-roberta",
  toxicityThreshold: 0.35,
  targetThreshold: 0.5,
};
const CHECK_TIMEOUT_MS = 15000; // first use downloads the models; do not block posting meanwhile

const REWRITE_PROMPT = `You edit open-source discussion comments so that they are respectful and constructive.

Rewrite the COMMENT so that it contains no toxic language: insults, profanity aimed at people, contempt, sarcasm
aimed at people, and attacks on anyone's competence, motives, or effort. Keep everything else as the author wrote it,
using the author's own words and order wherever possible.

Strict rules:
- Keep every technical point, factual statement, request, and question that the author made, with the same meaning.
  When a sentence mixes toxic language with such content, change only the toxic words and keep the rest.
- Restate each toxic part constructively instead of deleting it: express the frustration, disagreement, or criticism
  behind it as a respectful statement about the work, the behaviour, or the author's own view or feelings.
- Always return a suggestion, even when the COMMENT is only an insult or attack: then write a short, respectful
  statement of the concern or feeling the COMMENT expresses.
- Do not add anything the COMMENT does not express: no new information, technical details, reasons, requests,
  suggestions, offers of help, greetings, thanks, apologies, or explanations.
- Keep code, links, @-mentions, and references unchanged. Write in the same language as the COMMENT.
- Keep the suggestion about as long as the COMMENT; never make it much longer.

Return JSON with "suggestion" (the rewritten comment, never empty) and "reason" (under 25 words: what was changed).`;

const REWRITE_SCHEMA = {
  type: "json_schema", name: "milder_comment", strict: true,
  schema: {
    type: "object", additionalProperties: false, required: ["suggestion", "reason"],
    properties: { suggestion: { type: "string" }, reason: { type: "string" } },
  },
};

// ---- offscreen document (runs the classifiers) -------------------------------------------------------------------
let creating = null;
async function ensureOffscreen() {
  const existing = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  if (existing.length) return;
  creating ??= chrome.offscreen.createDocument({
    url: "offscreen.html", reasons: ["WORKERS"],
    justification: "Run the toxicity classifiers locally in the browser",
  }).finally(() => { creating = null; });
  await creating;
}

async function toOffscreen(message) {
  await ensureOffscreen();
  const response = await chrome.runtime.sendMessage({ target: "offscreen", ...message });
  if (!response?.ok) throw new Error(response?.error || "Classifier unavailable");
  return response.result;
}

const withTimeout = (promise, ms, label) => Promise.race([
  promise, new Promise((_, reject) => setTimeout(() => reject(new Error(label)), ms)),
]);

// ---- milder wording with the user's own OpenAI key ---------------------------------------------------------------
async function suggestMilder(text, apiKey, model) {
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      reasoning: { effort: "low" },
      text: { format: REWRITE_SCHEMA },
      input: [{ role: "system", content: REWRITE_PROMPT }, { role: "user", content: `COMMENT:\n${text}` }],
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `OpenAI HTTP ${res.status}`);
  const output = (data.output || []).flatMap((item) => item.content || []).find((c) => c.type === "output_text");
  if (!output) throw new Error("No suggestion returned");
  return JSON.parse(output.text);
}

// Guardrails applied to every LLM response: a suggestion must differ from the comment and must not be much longer
// than it (a constructive restatement may need a few more words, but not new content). Returns
// {suggestion, reason, status} with status "suggested", "empty", or "guardrail".
const MAX_LENGTH = (n) => Math.ceil(1.5 * n) + 40; // characters allowed for a comment of n characters
function finalizeSuggestion(text, { suggestion, reason }) {
  const norm = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();
  if (!suggestion.trim()) {
    return { suggestion: null, reason: reason || "No milder wording could be suggested.", status: "empty" };
  }
  if (suggestion.trim().length > MAX_LENGTH(text.trim().length) || norm(suggestion) === norm(text)) {
    return { suggestion: null, reason: "No milder wording could be suggested without changing what you wrote.",
             status: "guardrail" };
  }
  return { suggestion, reason, status: "suggested" };
}

// ---- checking a draft --------------------------------------------------------------------------------------------
async function checkDraft(text) {
  const cfg = await chrome.storage.sync.get(SETTINGS);
  if (!cfg.enabled) return { skipped: true };
  const result = await withTimeout(toOffscreen({
    type: "classify", text, toxicityModel: cfg.toxicityModel, targetModel: cfg.targetModel,
    toxicityThreshold: cfg.toxicityThreshold, targetThreshold: cfg.targetThreshold,
  }), CHECK_TIMEOUT_MS, "The toxicity models are still downloading (first use)");
  result.suggestion = null;
  result.reason = null;
  if (result.toxic && cfg.suggest) {
    const { openaiKey } = await chrome.storage.local.get({ openaiKey: "" });
    if (!openaiKey) {
      result.reason = "Add your OpenAI API key in the extension settings to get a suggested wording.";
    } else {
      try {
        const { suggestion, reason } = finalizeSuggestion(text, await suggestMilder(text, openaiKey, cfg.model));
        result.suggestion = suggestion;
        result.reason = reason;
      } catch (err) {
        result.reason = `Suggestion unavailable: ${err.message}`;
      }
    }
  }
  return result;
}

async function warmup() {
  const cfg = await chrome.storage.sync.get(SETTINGS);
  return toOffscreen({ type: "warmup", toxicityModel: cfg.toxicityModel, targetModel: cfg.targetModel });
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.target === "offscreen") return false; // addressed to the offscreen document
  if (msg?.type === "check") {
    checkDraft(msg.text)
      .then((result) => sendResponse(result.skipped ? { ok: true, skipped: true } : { ok: true, result }))
      .catch((err) => sendResponse({ ok: false, error: String(err.message || err) }));
    return true;
  }
  if (msg?.type === "warmup") {
    warmup().then(() => sendResponse({ ok: true })).catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }
  return false;
});

// Download the models in the background as soon as the extension is installed or Chrome starts.
chrome.runtime.onInstalled.addListener(() => { warmup().catch(() => {}); });
chrome.runtime.onStartup.addListener(() => { warmup().catch(() => {}); });
