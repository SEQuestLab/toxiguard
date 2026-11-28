# Chrome Web Store submission: ToxiGuard 1.0.0

Upload `store/toxiguard-1.0.0.zip` in the Chrome Web Store Developer Dashboard, then copy the fields below.

## Store listing tab

**Name:** ToxiGuard (from the manifest)

**Summary** (from the manifest, 127 characters):
Checks your GitHub comments for toxic language before you post them, in your browser, and suggests a more constructive wording.

**Category:** Developer Tools  **Language:** English

**Description:**

ToxiGuard helps you keep GitHub discussions respectful. When you post a comment on an issue or pull request, it checks
the comment for toxic language first, and if it finds any, privately shows you a warning before anything is posted.

How it works
- Toxicity is detected by two RoBERTa classifiers trained on manually labelled GitHub comments from open-source
  projects. They run entirely in your browser: your draft is not sent anywhere to be checked.
- If you add your own OpenAI API key, ToxiGuard also suggests a more constructive wording that keeps your technical
  points, requests, and questions.
- You stay in control: use the suggestion, keep editing, or post your original comment. ToxiGuard never posts or
  reports anything by itself.

Privacy
- No server, no analytics, no tracking.
- Your OpenAI key is stored only on your device and sent only to api.openai.com, and only when a comment is flagged.
- The models (about 250 MB) are downloaded once from Hugging Face and cached by your browser.

ToxiGuard was developed as part of a research study on toxicity in open-source game and non-game projects.

**Icon:** `extension/icons/icon128.png`

**Screenshots (you need at least one; 1280×800 or 640×400 PNG/JPEG):** take them in your own Chrome after loading the
unpacked extension. Suggested ones:
1. The warning dialog with a suggested wording on a GitHub issue (use a test repository).
2. The settings popup (with the API key field empty).

## Privacy practices tab

**Single purpose:**
Warn GitHub users about potentially toxic language in a comment before they post it, and optionally suggest a more
constructive wording.

**Permission justifications:**
- `storage`: saves the user's settings and, optionally, their own OpenAI API key on their device.
- `offscreen`: runs the toxicity classifiers (WebAssembly) in an offscreen document, because the service worker cannot
  run them.
- Host `https://huggingface.co/*`, `https://*.hf.co/*`: downloads the classifier model files once; they are then cached.
- Host `https://api.openai.com/*`: sends a flagged comment to OpenAI, with the user's own API key, to get a suggested
  wording. Only when the user has added a key.
- Content script on `https://github.com/*`: intercepts the comment submit button on GitHub to check the comment before
  it is posted.

**Remote code:** No, I am not using remote code. (All JavaScript and WebAssembly, including transformers.js and ONNX
Runtime, is bundled in `lib/`. Only model weight files are downloaded, which are data, not code.)

**Data usage** (tick these):
- Website content: yes (the comment text the user is about to post, processed locally; sent to OpenAI only with the
  user's own key).
- Authentication information: yes (the user's own OpenAI API key, stored locally, sent only to OpenAI).
- Everything else: no.

Certify all three: data is not sold to third parties, not used for purposes unrelated to the single purpose, and not
used for creditworthiness or lending.

**Privacy policy URL:** host `store/PRIVACY.md` somewhere public (for example on the lab website or in a public GitHub
repository) and paste the link. Fill in the date and contact first.

## Distribution tab

Visibility: Public (or Unlisted if you only want people with the link, e.g. paper readers, to find it).
