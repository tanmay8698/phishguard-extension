# Chrome and Edge release checklist

## Prepared

- Shared Chromium Manifest V3 extension archive: `../PhishGuard-Extension-1.0.0.zip`
- Chrome package icons: `icons/16.png`, `icons/32.png`, `icons/48.png`, `icons/128.png`
- Edge listing logo: `store-assets/edge-logo-300.png`
- Shared promotional tile: `store-assets/promo-440x280.png`
- Draft listing and privacy copy: `STORE_LISTING_DRAFT.md` and `PRIVACY_POLICY_DRAFT.md`
- Publisher display name and contact are filled in as **Tanmay Akre** and **tanmayakre9@gmail.com**. A static policy page is ready at `PRIVACY_POLICY.html`.
- Optional Web Risk service source and deployment notes: `service/`
- JavaScript syntax checks pass for extension and service inference scripts. The optional Python API source was updated but could not be executed here because no Python interpreter is installed. In Brave, the unpacked extension loaded and returned **LOW RISK, 2/100** for `example.com`; the popup loading-state bug was fixed and visually rechecked.
- Fixed and rechecked the policy-page false positive in Brave: local `file://` pages are excluded from extension injection, the URL model, and the optional reputation service, and the local `PRIVACY_POLICY.html` page loads without a warning overlay. The safe `https://example.com/privacy-policy` sample returns **MEDIUM RISK, 49/100**. URL paths can receive extreme raw model probabilities, so model-only results are capped at medium; the optional service follows the same rule unless Web Risk confirms a threat. Malformed service scores are treated as zero, and only an explicit malicious verdict can independently trigger a high-risk result. Invalid model artifacts now fail closed to local rule checks. Navigation clears stale badges/results and late checks are ignored, including across same-URL reloads. The optional API returns HTTP 400 for malformed URLs. An offline synthetic phishing URL still scores high from corroborating warning rules.
- Offline model smoke check returned 1–2% on four benign sample domains and 100% on one deliberately suspicious synthetic URL; this is not a validation study.

## Required before either submission

1. Install and QA the unpacked extension in current Chrome and Edge builds; review browser permissions and false positives.
2. Capture a real 1280×800 screenshot of the running extension. Do not submit a UI mockup as a product screenshot.
3. Public policy pages are hosted and verified without login: Chrome at https://tanmay8698.github.io/phishguard-privacy-policy/ and Edge at https://tanmay8698.github.io/phishguard-privacy-policy/edge-privacy.html. Verify disclosures against the exact service configuration before submission.
4. Decide whether the public build points to a publisher-hosted reputation service or ships with the default local-only checks. If using Web Risk, deploy the service, set both published extension IDs in `PHISHGUARD_EXTENSION_IDS`, protect the API key as a hosting secret, and configure quotas/billing alerts.
5. Use the publisher's own accounts to complete the store submissions. Do not share account passwords or secret API keys in chat.

## Chrome Web Store

- Upload `../PhishGuard-Extension-1.0.0.zip`.
- Provide the 128×128 icon and at least one real screenshot of the working extension. The included 440×280 small promo tile is optional.
- Complete privacy disclosures, permission justifications, support information, and the public privacy-policy URL.
- Official references: [listing assets](https://developer.chrome.com/docs/webstore/images/) and [listing requirements](https://developer.chrome.com/docs/webstore/program-policies/listing-requirements/).

## Microsoft Edge Add-ons

- Upload the same Chromium ZIP through Partner Center.
- Provide the included 300×300 logo. The 440×280 promotional tile and screenshots are optional; add screenshots for a clear product listing.
- Complete the required description and privacy sections, including single purpose, permissions, remote-code declaration, data usage, and public policy URL.
- Official references: [publish an Edge extension](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension).

## Not done yet

No store account has been accessed and no extension was submitted. Brave smoke QA passed on `example.com`; this does not replace Chrome and Edge testing, and it does not verify phishing-warning behavior against a live malicious site. No genuine store screenshot has been saved as a listing asset. Chrome and Edge were not installed in this environment. The publisher contact details and public privacy policy URLs are ready. The package is prepared for those steps, not published.
