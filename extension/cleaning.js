// Comment cleaning for the classifiers: a JavaScript port of the parts of preprocessing/07_clean_comments.py
// (clean_comment_text) that apply to comments typed on GitHub. It removes HTML comments, fenced code blocks, quoted
// (replied-to) lines, reply-attribution lines, images, links, and URLs, replaces @-mentions and email addresses with
// <USER>, and normalizes whitespace, so drafts reach the classifiers in the same form as the training data.
// Not ported (rare in drafts typed on GitHub): pasted email threads and footers, Reviewable markup, log lines.

const USER_TOKEN = "<USER>";
const URL_RE = /https?:\/\/\S+|www\.\S+/gi;
const MARKDOWN_IMAGE_RE = /!\[[^\]]*\]\([^)]+\)/gi;
const MARKDOWN_LINK_RE = /\[([^\]]+)\]\((?:https?:\/\/|www\.)[^)]+\)/gi;
const HTML_IMG_RE = /<img\b[^>]*>/gi;
const HTML_ANCHOR_RE = /<a\b[^>]*>([\s\S]*?)<\/a>/gi;
const EMAIL_IMAGE_PLACEHOLDER_RE = /\[image:[^\]]*\]/gi;
const EMAIL_RE = /\b[\w.+-]+@[\w.-]+\.\w+\b/gi;
const MENTION_RE = /(?<!\w)@([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)(?![A-Za-z0-9-]|\/)/g;
const MARKDOWN_SEPARATOR_RE = /^\s*(?:-{3,}|_{3,}|\*{3,})\s*$/;

const lines = (text) => text.replace(/\r\n?/g, "\n").split("\n");

function stripHtmlComments(text) {
  return text.replace(/<!--[\s\S]*?-->/g, "").replace(/<!--[\s\S]*$/, "");
}

function stripFencedCodeBlocks(text) {
  const kept = [];
  let fence = null;
  for (const line of lines(text)) {
    const marker = line.trimStart().match(/^(`{3,}|~{3,})/);
    if (marker) {
      const char = marker[1][0];
      if (fence === null) fence = char;
      else if (char === fence) fence = null;
      continue;
    }
    if (fence === null) kept.push(line);
  }
  return kept.join("\n");
}

function stripBlockquotes(text) {
  return lines(text).filter((line) => !/^\s*>/.test(line)).join("\n");
}

function stripReplyAttribution(text) {
  const all = lines(text);
  const kept = [];
  for (let i = 0; i < all.length; i++) {
    const s = all[i].trim();
    if (/^on .+ wrote:$/i.test(s)) continue;
    if (/^on /i.test(s) && i + 1 < all.length && all[i + 1].trim().toLowerCase() === "wrote:") { i++; continue; }
    kept.push(all[i]);
  }
  return kept.join("\n");
}

function stripLinksAndEmbeds(text) {
  return text.replace(MARKDOWN_IMAGE_RE, "").replace(HTML_IMG_RE, "").replace(EMAIL_IMAGE_PLACEHOLDER_RE, "")
    .replace(MARKDOWN_LINK_RE, "$1").replace(HTML_ANCHOR_RE, "$1").replace(URL_RE, "");
}

function replaceUsernamesAndEmails(text) {
  return text.replace(EMAIL_RE, USER_TOKEN).replace(MENTION_RE, USER_TOKEN);
}

function stripMarkup(text) {
  return lines(text)
    .filter((line) => !MARKDOWN_SEPARATOR_RE.test(line))
    .map((line) => line.replace(/^\s*[-*]\s+\[[ xX]\]\s*/, ""))
    .join("\n");
}

function normalizeWhitespace(text) {
  let t = lines(text).map((l) => l.trim()).join("\n");
  t = t.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n");
  t = t.replace(/^\s*[<>]\s*$/gm, "").replace(/^\s*[—–]\s*$/gm, "").replace(/\n{3,}/g, "\n\n");
  return t.trim();
}

export function cleanCommentText(text) {
  let t = String(text ?? "");
  t = stripHtmlComments(t);
  t = stripFencedCodeBlocks(t);
  t = stripBlockquotes(t);
  t = stripReplyAttribution(t);
  t = stripLinksAndEmbeds(t);
  t = replaceUsernamesAndEmails(t);
  t = stripMarkup(t);
  return normalizeWhitespace(t);
}
