// Settings: general options are synced (chrome.storage.sync); the OpenAI key and a custom prompt are kept on this
// device only (chrome.storage.local). The key is never synced or shown to web pages.
// Defaults (DEFAULTS, DEFAULT_PROMPT) come from defaults.js, shared with the service worker.
const $ = (id) => document.getElementById(id);
const status = (msg) => { $("status").textContent = msg; };
const TEXT_FIELDS = ["model", "toxicityModel", "targetModel"];
const NUMBER_FIELDS = ["toxicityThreshold", "targetThreshold"];

function showPromptState() {
  const custom = $("prompt").value.trim() !== DEFAULT_PROMPT.trim();
  $("promptState").textContent = custom ? "Using your custom prompt." : "Using the built-in prompt.";
}

function fill(cfg, customPrompt) {
  for (const k of [...TEXT_FIELDS, ...NUMBER_FIELDS]) $(k).value = cfg[k];
  $("reasoningEffort").value = cfg.reasoningEffort;
  $("flagScope").value = cfg.flagScope;
  $("enabled").checked = cfg.enabled;
  $("suggest").checked = cfg.suggest;
  $("prompt").value = customPrompt.trim() || DEFAULT_PROMPT;
  if (customPrompt.trim()) $("promptSection").open = true;
  showPromptState();
}

chrome.storage.sync.get(DEFAULTS, (cfg) => {
  chrome.storage.local.get({ openaiKey: "", customPrompt: "" }, ({ openaiKey, customPrompt }) => {
    $("openaiKey").value = openaiKey;
    fill(cfg, customPrompt);
  });
});

$("prompt").oninput = showPromptState;

$("toggleKey").onclick = () => {
  const field = $("openaiKey");
  field.type = field.type === "password" ? "text" : "password";
  $("toggleKey").textContent = field.type === "password" ? "Show" : "Hide";
};

$("clearKey").onclick = () => {
  chrome.storage.local.remove("openaiKey", () => { $("openaiKey").value = ""; status("API key removed."); });
};

$("resetPrompt").onclick = () => {
  $("prompt").value = DEFAULT_PROMPT;
  showPromptState();
  status("Built-in prompt restored. Click Save to apply.");
};

$("resetAll").onclick = () => {
  fill(DEFAULTS, "");
  status("Defaults restored (your API key is kept). Click Save to apply.");
};

const threshold = (id) => {
  const v = parseFloat($(id).value);
  return Number.isFinite(v) && v >= 0 && v <= 1 ? v : DEFAULTS[id];
};

function save(callback) {
  const key = $("openaiKey").value.trim();
  const prompt = $("prompt").value.trim();
  // Store only a prompt that differs from the built-in one, so users on the default get future improvements.
  const customPrompt = prompt && prompt !== DEFAULT_PROMPT.trim() ? prompt : "";
  const settings = {
    enabled: $("enabled").checked, suggest: $("suggest").checked,
    reasoningEffort: $("reasoningEffort").value, flagScope: $("flagScope").value,
    toxicityThreshold: threshold("toxicityThreshold"), targetThreshold: threshold("targetThreshold"),
  };
  for (const k of TEXT_FIELDS) settings[k] = $(k).value.trim() || DEFAULTS[k];
  chrome.storage.sync.set(settings, () => {
    const local = { customPrompt, ...(key ? { openaiKey: key } : {}) };
    chrome.storage.local.set(local, () => {
      const finish = () => {
        fill(settings, customPrompt); // show the values actually saved (e.g. a corrected threshold)
        status(key ? "Saved." : "Saved (no API key: warnings only, no suggestions).");
        callback?.();
      };
      if (key) finish();
      else chrome.storage.local.remove("openaiKey", finish);
    });
  });
}

$("save").onclick = () => save();

$("download").onclick = () => save(() => {
  status("Downloading models (about 250 MB on first use)…");
  chrome.runtime.sendMessage({ type: "warmup" }, (res) => {
    status(res?.ok ? "Models are ready." : `Could not load the models: ${res?.error || chrome.runtime.lastError?.message}`);
  });
});
