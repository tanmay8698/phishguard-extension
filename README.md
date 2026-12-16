# PhishGuard browser extension

PhishGuard is a Manifest V3 Chromium extension that automatically checks ordinary pages with a bundled URL model and local warning rules, shows a risk badge, and explains the score when opened. The default checks run on-device and do not send page data to a server.

## Install for development

1. Download or copy this `phishguard` folder to your computer.
2. In Chrome, open `chrome://extensions`; in Edge, open `edge://extensions`.
3. Turn on **Developer mode**.
4. Choose **Load unpacked** and select this folder.
5. Open a regular website and click the PhishGuard toolbar icon.

The release archive is available at [PhishGuard-Extension-1.0.0.zip](https://github.com/tanmay8698/phishguard-extension/releases/download/v1.0.0/PhishGuard-Extension-1.0.0.zip). For manual installation, extract the archive first and select its extracted folder with **Load unpacked**.

## What it checks

HTTPS usage, raw IP addresses, encoded domains, URL user-info, suspicious account-related URL terms, lookalike use of a few popular brand names, shortened links, and page/link context. The bundled supervised URL classifier runs locally using `model.json`; the score also combines transparent warning rules. The classifier checks URL text only. Because lexical URL models can over-score legitimate paths such as `/privacy-policy`, model-only findings are capped at medium risk; the full-page warning requires corroborating local warning signs or a confirmed threat-list match.

## Optional reputation service

The `service/` folder contains a FastAPI reputation service. Deploy it behind HTTPS and set `PHISHGUARD_EXTENSION_IDS` to the final published extension ID(s). For Google Web Risk lookups, set `WEBRISK_API_KEY` as a server secret. Never put the provider key in extension code. A Web Risk lookup sends the checked URL to Google; disclose that data flow in the privacy policy and enable it only with clear user notice/consent. The service has a small in-memory per-IP limit; production hosting should also enforce quotas and abuse controls at its gateway. To connect the extension, open its details page, choose **Extension options**, and enter the service URL. Leaving this blank keeps checks local.

## Model and data

`model.json` is a logistic-regression classifier trained on URL strings from UCI's PhiUSIIL dataset; `service/train_model.mjs` reproduces training from the dataset CSV, which is intentionally not bundled in this repository. Download the CSV from the [UCI dataset page](https://archive.ics.uci.edu/dataset/967/phiusil-phishing-url-dataset); it contains 235,795 labeled records and is CC BY 4.0. See [DATASET_ATTRIBUTION.txt](DATASET_ATTRIBUTION.txt) for citation and label details. The training script uses a hostname-hash holdout split and writes its metrics into the model artifact. The current run used 188,869 training URLs and 46,926 held-out URLs. See [MODEL_CARD.md](MODEL_CARD.md) for scores and limitations. This benchmark score is not a guarantee of live-world performance; the source corpus is dated and can contain dataset-specific patterns. The model is URL-only and receives no page text.

To retrain from this folder, run `node service/train_model.mjs PhiUSIIL_Phishing_URL_Dataset.csv model.json`, then copy the resulting `model.json` into `service/model.json` and rebuild the extension archive.

## Scope and limitations

This is a release candidate and has not been submitted to a public store. It is not a full antivirus product. It does not scan downloaded files or guarantee a site is safe. Store release still needs browser QA, real listing screenshots, publisher store accounts, accurate disclosures, and store review. The optional Web Risk service also needs deployment if that integration is desired. `host_permissions` and content scripts are broad so automatic checks can inspect ordinary webpages; users can restrict site access in browser extension settings.

## Remaining release work

- Run security and cross-browser QA, including false-positive review and extension permission review.
- Deploy the service, configure quotas/monitoring, and validate the model on a fresh time-based test set.
- The public privacy policy is available at [the PhishGuard policy site](https://tanmay8698.github.io/phishguard-privacy-policy/); the Edge-specific policy is [here](https://tanmay8698.github.io/phishguard-privacy-policy/edge-privacy.html).
- Add user-configurable site access, allowlists, and false-positive reporting before broad rollout.
- See [STORE_RELEASE_CHECKLIST.md](STORE_RELEASE_CHECKLIST.md) for the Chrome and Edge submission package and remaining account/asset steps.
