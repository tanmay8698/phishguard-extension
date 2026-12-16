# PhishGuard store listing draft

**Target stores:** Chrome Web Store and Microsoft Edge Add-ons  
**Package:** `../PhishGuard-Extension-1.0.0.zip`  
**Shared promo tile:** `store-assets/promo-440x280.png`  
**Edge logo:** `store-assets/edge-logo-300.png`
**Publisher display name:** Tanmay Akre  
**Support contact:** tanmayakre9@gmail.com  
**Chrome Web Store privacy policy:** https://tanmay8698.github.io/phishguard-privacy-policy/
**Microsoft Edge privacy policy:** https://tanmay8698.github.io/phishguard-privacy-policy/edge-privacy.html

## Name

PhishGuard: Phishing Protection

## Short description

Get clear warnings about suspicious websites using a trained URL classifier and transparent local checks, with optional reputation lookups.

## Full description

PhishGuard checks ordinary webpages for common phishing warning signs and explains why a page may be risky. A toolbar badge shows the result, and high-risk pages receive a warning that you can dismiss.

- Local URL and page-signal checks run in your browser.
- Optional hosted reputation service can add Google Web Risk lookups.
- No password or form-entry values are collected by PhishGuard.
- The optional service sends the checked page URL to its operator; if Web Risk is enabled, the operator sends that URL to Google for the verdict.

PhishGuard is an additional warning layer. It does not scan downloaded files, replace built-in browser protections, or guarantee that a website is safe.

## Permission rationale

- `storage`: save the optional service URL and open-tab risk results on-device.
- `activeTab`: read the active tab after the user opens the extension popup.
- Host access to ordinary webpages: run local URL and limited visible-page/link checks automatically and show warnings on high-risk pages. Users can restrict site access in browser settings.

## Data disclosures to reconcile before submission

- Local analysis reads the current URL, a bounded amount of visible text, and up to 100 links.
- Page text and link samples stay on-device.
- Optional reputation service receives the current URL automatically when configured.
- Web Risk receives the URL only when that integration is enabled on the service.
- Local storage contains the service URL and temporary risk results per open tab.
- Replace the draft privacy policy with a public publisher-specific policy URL.

## Assets still needed

- Capture at least one 1280×800 screenshot of the actual extension running after browser QA. Do not use an illustrative mockup as a product screenshot.
- Chrome listing: upload the 128×128 package icon, at least one screenshot, and the 440×280 promo tile.
- Edge listing: upload the 300×300 extension logo and complete its required listing and privacy sections; the 440×280 tile is available if desired.
