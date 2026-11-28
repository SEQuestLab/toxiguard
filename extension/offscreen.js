// Offscreen document: runs the study's two classifiers in the browser with transformers.js (ONNX Runtime Web).
// It lives in an offscreen page because Chrome's extension service worker cannot load the WebAssembly runtime.
// Models are downloaded once from the Hugging Face Hub and cached by the browser; drafts never leave the device here.

import { AutoTokenizer, AutoModelForSequenceClassification, env } from "./lib/transformers.min.js";
import { cleanCommentText } from "./cleaning.js";

env.allowLocalModels = false;
env.useBrowserCache = true;
env.backends.onnx.wasm.wasmPaths = chrome.runtime.getURL("lib/");
env.backends.onnx.wasm.numThreads = 1; // extension pages are not cross-origin isolated

const loaded = new Map(); // repo id -> Promise<{tok, model}>

function load(repo) {
  if (!loaded.has(repo)) {
    loaded.set(repo, (async () => ({
      tok: await AutoTokenizer.from_pretrained(repo),
      model: await AutoModelForSequenceClassification.from_pretrained(repo, { dtype: "q8" }),
    }))().catch((err) => { loaded.delete(repo); throw err; }));
  }
  return loaded.get(repo);
}

async function positiveScore(repo, text) {
  const { tok, model } = await load(repo);
  const { logits } = await model(await tok(text, { truncation: true, max_length: 256 }));
  const l = Array.from(logits.data);
  const m = Math.max(...l);
  const e = l.map((v) => Math.exp(v - m));
  return e[1] / e.reduce((a, b) => a + b, 0); // label 1 = toxic / contributor_within_project
}

async function classify({ text, toxicityModel, targetModel, toxicityThreshold, targetThreshold }) {
  const cleaned = cleanCommentText(text);
  if (!cleaned) return { toxic: false, toxicity_score: 0, contributor_directed: false, contributor_target_score: null };
  const tox = await positiveScore(toxicityModel, cleaned);
  const toxic = tox >= toxicityThreshold;
  const tgt = toxic ? await positiveScore(targetModel, cleaned) : null;
  return {
    toxic,
    toxicity_score: Math.round(tox * 1000) / 1000,
    contributor_directed: Boolean(toxic && tgt >= targetThreshold),
    contributor_target_score: tgt === null ? null : Math.round(tgt * 1000) / 1000,
  };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.target !== "offscreen") return false;
  const job = msg.type === "warmup"
    ? Promise.all([load(msg.toxicityModel), load(msg.targetModel)]).then(() => ({ ready: true }))
    : classify(msg);
  job.then((result) => sendResponse({ ok: true, result }))
     .catch((err) => sendResponse({ ok: false, error: String(err?.message || err) }));
  return true;
});
