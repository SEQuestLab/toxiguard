// Built-in defaults, shared by the service worker (background.js) and the settings page (options.js).
// Users can override any of these in the settings; clearing a field or clicking "Reset" brings back these values.

// Synced settings (chrome.storage.sync).
const DEFAULTS = {
  enabled: true,
  suggest: true,
  // Which toxic comments to warn about: "all" (both classes: aimed at a contributor or not) or
  // "contributor" (only toxicity directed at another contributor).
  flagScope: "all",
  model: "gpt-5-nano",
  reasoningEffort: "low", // "minimal", "low", "medium", "high", or "" for models without reasoning (e.g. gpt-4.1-mini)
  toxicityModel: "quest-lab/oss-toxicity-roberta",
  targetModel: "quest-lab/oss-contributor-target-roberta",
  toxicityThreshold: 0.35,
  targetThreshold: 0.5,
};

// The instructions sent to OpenAI to suggest a milder wording. A custom prompt is stored in chrome.storage.local as
// "customPrompt" (it can exceed the sync storage size limit); an empty value means "use this default".
// Whatever the prompt, the response is constrained to JSON with "suggestion" and "reason".
const DEFAULT_PROMPT = `You edit open-source discussion comments so that they are respectful and constructive.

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
