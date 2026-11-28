# ToxiGuard

A Chrome extension that checks your GitHub comments for toxic language **before you post them**, entirely in your
browser, and (optionally) suggests a more constructive wording that keeps your technical points.

- Two RoBERTa classifiers, trained on manually labelled GitHub comments, run on your device. Your draft is not sent
  anywhere to be checked.
- With your own OpenAI API key, flagged comments get a suggested rewording (billed to your key).
- ToxiGuard never posts, edits, or reports anything by itself. You decide.

## Add ToxiGuard to Chrome

Requirements: a recent version of Google Chrome (or another Chromium browser such as Edge or Brave).

1. **Get the code.** Download or clone this folder. You need the `extension/` folder on your computer.
   (If you have `toxiguard-1.0.0.zip`, unzip it first; the unzipped folder is the one to select.)
2. **Open the extensions page.** Go to `chrome://extensions` in the address bar.
3. **Turn on Developer mode** with the switch in the top-right corner.
4. **Click "Load unpacked"** and select the `extension/` folder (the folder that contains `manifest.json`).
5. **Pin it to the toolbar.** Click the puzzle icon (🧩) at the top right of Chrome, then the pin next to
   **ToxiGuard**. The green shield icon now appears in the toolbar.
6. **Download the models.** Open the settings (see below) and click **Download / test models**. The first time,
   about 250 MB is downloaded from Hugging Face and cached by the browser; this takes up to a minute. Wait until it says
   **Models are ready.**
7. **Try it.** Write a comment on a GitHub issue or pull request (use a test repository) and click **Comment** (or
   press Ctrl/Cmd+Enter). If the comment is flagged, a private dialog lets you **Use suggestion**, **Keep editing**,
   or **Post anyway**.

### Open the settings

Any of these opens the same settings page:

- Click the ToxiGuard shield icon in the toolbar (or the puzzle icon 🧩, then **ToxiGuard**).
- In `chrome://extensions`, click **Details** on the ToxiGuard card, then **Extension options** near the bottom.
- Paste `chrome-extension://<extension ID>/options.html` into the address bar, using the ID shown on the ToxiGuard
  card in `chrome://extensions`.

### Add your OpenAI API key (optional)

Without a key, ToxiGuard still warns you; with a key, it also suggests a more constructive wording.

1. Create a key at <https://platform.openai.com/api-keys> (it starts with `sk-`). Your OpenAI account needs billing
   set up; suggestions are billed to you.
2. In the settings, paste it into **Your OpenAI API key (optional)**.
3. Check that **Suggest a milder wording (uses your OpenAI key)** is ticked (it is by default).
4. Click **Save**. The status line confirms it.

The key is stored only in this browser profile on this device (not synced, not visible to websites) and sent only to
`api.openai.com` when a comment is flagged. **Remove** next to the key field deletes it.

### Settings at a glance

| Setting | What it does |
|---|---|
| Check my comments before posting | Turns ToxiGuard on or off |
| Suggest a milder wording | Asks OpenAI for a rewording of flagged comments (needs a key) |
| Your OpenAI API key | Your own key; stored on this device only |
| OpenAI model | Model used for suggestions (default `gpt-5-nano`) |
| Toxic-language / Contributor-target model | Hugging Face model ids of the classifiers (leave the defaults) |

### Update or remove

- After changing the code, click the reload arrow (↻) on the ToxiGuard card in `chrome://extensions`, then reload
  any open GitHub tabs.
- To uninstall, click **Remove** on the same card. This also deletes the stored key.

### Troubleshooting

| Problem | Fix |
|---|---|
| No warning appears | Make sure **Check my comments before posting** is ticked, the models finished downloading, and you reloaded the GitHub tab after installing or reloading ToxiGuard. |
| "Toxicity models are still downloading" notice | The first download is still running or failed; open the settings and click **Download / test models** again. |
| Warning appears but no suggestion | Add a key, tick **Suggest a milder wording**, and click **Save**. Check that your OpenAI account has billing enabled. |
| "Load unpacked" shows a manifest error | You selected the wrong folder; select `extension/`, the one that contains `manifest.json`. |
| Something else | In `chrome://extensions`, click **service worker** on the ToxiGuard card to open its console and look for errors. |

## How it works

1. On github.com, ToxiGuard intercepts the Comment / Reply submission.
2. The draft is cleaned (`cleaning.js`) and scored with the toxic-language classifier (threshold 0.35) and, if
   toxic, the contributor-target classifier (threshold 0.50). The models run with transformers.js / ONNX Runtime Web
   in an offscreen extension page.
3. Not toxic: the comment is posted as usual. Toxic: a private dialog is shown. Models not ready or any error: the
   comment is posted as usual (fail open), with a short notice.

Models (public on Hugging Face):
[`quest-lab/oss-toxicity-roberta`](https://huggingface.co/quest-lab/oss-toxicity-roberta) and
[`quest-lab/oss-contributor-target-roberta`](https://huggingface.co/quest-lab/oss-contributor-target-roberta).
They can be changed in the settings.

| Held-out test set | Precision | Recall | F1 |
|---|---|---|---|
| Toxic language (988 comments, threshold 0.35) | 0.838 | 0.585 | 0.689 |
| Contributor target (407 toxic comments, threshold 0.50) | 0.832 | 0.839 | 0.836 |

## Files

| Path | Purpose |
|---|---|
| `extension/manifest.json` | Manifest V3 definition |
| `extension/content.js` | Intercepts comment submission on github.com and shows the dialog |
| `extension/background.js` | Coordinates checks; requests a suggestion with the user's own OpenAI key |
| `extension/offscreen.html`, `offscreen.js` | Runs the two classifiers in the browser |
| `extension/cleaning.js` | Comment cleaning (same as the training data) |
| `extension/options.html`, `options.js` | Settings popup (OpenAI key, model ids) |
| `extension/lib/` | transformers.js 3.7.6 and ONNX Runtime WebAssembly, bundled (extensions cannot load remote code) |
| `extension/icons/` | Extension icons (source: `store/icon.svg`) |
| `store/` | Chrome Web Store listing text, privacy policy, and the packaged zip |

## Build the store package

```bash
cd extension && zip -r ../store/toxiguard-1.0.0.zip . -x '.DS_Store' && cd ..
```

Bump `version` in `extension/manifest.json` before uploading a new release.

## Privacy

- No server, no analytics, no tracking.
- Your OpenAI key is kept in `chrome.storage.local` (this device only) and sent only to `api.openai.com`, only for
  flagged comments. Without a key, nothing leaves your browser.
- See [`store/PRIVACY.md`](store/PRIVACY.md).

## Limitations

- The first use downloads about 250 MB; until the models are cached, comments are posted without a check.
- GitHub's page structure changes over time; new layouts may need updated selectors in `content.js`.
- The classifiers make mistakes (toxic-language recall 0.59): some comments are flagged unnecessarily and some toxic
  ones are missed.
