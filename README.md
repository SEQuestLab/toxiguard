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
2. **Open the extensions page.** Go to `chrome://extensions` in the address bar.
3. **Turn on Developer mode** with the switch in the top-right corner.
4. **Load ToxiGuard.** Click **Load unpacked** and select the `extension/` folder (the one that contains
   `manifest.json`). Or, if you have `toxiguard-1.0.0.zip`, unzip it and drag the unzipped folder onto the
   `chrome://extensions` page (Chrome cannot install the `.zip` file itself). A **ToxiGuard 1.0.0** card appears.
5. **Open the settings.** On the ToxiGuard card, click **Details**, scroll to the bottom, and click
   **Extension options** (↗).
6. **Add your OpenAI API key (optional).** Without a key, ToxiGuard still warns you; with a key, it also suggests a
   more constructive wording.
   - Create a key at <https://platform.openai.com/api-keys> (it starts with `sk-`). Your OpenAI account needs billing
     set up; suggestions are billed to you.
   - Paste it into the box under **Your OpenAI API key (optional)**.
   - Check that **Suggest a milder wording (uses your OpenAI key)** is ticked (it is by default).
   - Click **Save**. The status line says **Saved.**
7. **Check the models (optional).** ToxiGuard downloads its models (about 250 MB, from Hugging Face) automatically
   when it is installed and caches them in the browser; this takes up to a minute. To confirm they are ready, click
   **Download / test models** on the same page and wait for **Models are ready.** Until the download finishes,
   comments are posted without a check.
8. **Try it.** Reload any open GitHub tabs, write a comment on an issue or pull request (use a test repository), and
   click **Comment** (or press Ctrl/Cmd+Enter). If the comment is flagged, a private dialog lets you
   **Use suggestion**, **Keep editing**, or **Post anyway**.

Optional: to keep ToxiGuard in the toolbar, turn on **Pin to toolbar** on the same Details page (or click the puzzle
icon 🧩 and pin **ToxiGuard**).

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

## Privacy

- No server, no analytics, no tracking.
- Your OpenAI key is kept in `chrome.storage.local` (this device only) and sent only to `api.openai.com`, only for
  flagged comments. Without a key, nothing leaves your browser.
- See [`store/PRIVACY.md`](store/PRIVACY.md).

## License

[MIT](LICENSE). The bundled transformers.js and ONNX Runtime files in `extension/lib/` keep their own licenses
(Apache-2.0 and MIT; see `extension/lib/LICENSE-transformers.js.txt`).
