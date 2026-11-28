// Settings: general options are synced (chrome.storage.sync); the OpenAI key is kept on this device only
// (chrome.storage.local) and is never synced or shown to web pages.
const SETTINGS = {
  enabled: true, suggest: true, model: "gpt-5-nano",
  toxicityModel: "quest-lab/oss-toxicity-roberta",
  targetModel: "quest-lab/oss-contributor-target-roberta",
};
const $ = (id) => document.getElementById(id);
const status = (msg) => { $("status").textContent = msg; };

chrome.storage.sync.get(SETTINGS, (cfg) => {
  for (const k of ["model", "toxicityModel", "targetModel"]) $(k).value = cfg[k];
  $("enabled").checked = cfg.enabled;
  $("suggest").checked = cfg.suggest;
});
chrome.storage.local.get({ openaiKey: "" }, ({ openaiKey }) => { $("openaiKey").value = openaiKey; });

$("toggleKey").onclick = () => {
  const field = $("openaiKey");
  field.type = field.type === "password" ? "text" : "password";
  $("toggleKey").textContent = field.type === "password" ? "Show" : "Hide";
};

$("clearKey").onclick = () => {
  chrome.storage.local.remove("openaiKey", () => { $("openaiKey").value = ""; status("API key removed."); });
};

function save(callback) {
  const key = $("openaiKey").value.trim();
  chrome.storage.sync.set({
    enabled: $("enabled").checked, suggest: $("suggest").checked,
    model: $("model").value.trim() || SETTINGS.model,
    toxicityModel: $("toxicityModel").value.trim() || SETTINGS.toxicityModel,
    targetModel: $("targetModel").value.trim() || SETTINGS.targetModel,
  }, () => {
    const done = () => { status(key ? "Saved." : "Saved (no API key: warnings only, no suggestions)."); callback?.(); };
    if (key) chrome.storage.local.set({ openaiKey: key }, done);
    else chrome.storage.local.remove("openaiKey", done);
  });
}

$("save").onclick = () => save();

$("download").onclick = () => save(() => {
  status("Downloading models (about 250 MB on first use)…");
  chrome.runtime.sendMessage({ type: "warmup" }, (res) => {
    status(res?.ok ? "Models are ready." : `Could not load the models: ${res?.error || chrome.runtime.lastError?.message}`);
  });
});
