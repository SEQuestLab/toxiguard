# ToxiGuard privacy policy

_Last updated: [DATE]_

ToxiGuard is a Chrome extension that checks comments you are about to post on GitHub issues and pull requests for
toxic language and, if you choose, suggests a more constructive wording.

## What ToxiGuard processes

- **The comment you are about to post.** When you submit a comment on github.com, ToxiGuard reads its text and scores it
  with two machine-learning classifiers that run **entirely inside your browser**. For this check, the text is not
  sent anywhere.
- **Your OpenAI API key (optional).** If you enter one, it is stored only in your browser on this device
  (`chrome.storage.local`). It is not synced, not visible to websites, and not sent to us.
- **Your settings** (on/off switches, model names, thresholds) are stored with Chrome's extension storage. A custom
  suggestion prompt, if you write one, is stored only in your browser on this device.

## What leaves your browser

- **Only if you have entered an OpenAI API key and a comment is flagged as potentially toxic**, the text of that
  comment is sent directly from your browser to OpenAI (`api.openai.com`) to generate a suggested wording. This request
  is made with your own key and is subject to [OpenAI's privacy policy](https://openai.com/policies/privacy-policy).
  Without a key, nothing is sent.
- The classifier model files are downloaded once from the Hugging Face Hub (`huggingface.co`) and cached by your
  browser. This download does not include any of your data.

## What we do not do

- We do not operate a server, and we do not collect, store, sell, or share any of your data.
- ToxiGuard contains no analytics, tracking, or advertising.
- ToxiGuard never posts, edits, or reports anything on GitHub by itself. You always decide whether to use a suggestion
  or post your original comment.

## Contact

[CONTACT NAME / EMAIL]
