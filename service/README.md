# PhishGuard service

The API combines the included URL-only logistic-regression model with optional Google Web Risk lookup. It never receives page text. A model-only score is capped at medium risk; only a Web Risk match can independently return a high-risk score.

## Build and deploy

1. Deploy this directory as a container on a host that gives it an HTTPS URL.
2. Set `PHISHGUARD_EXTENSION_IDS` to the final published Chrome extension ID(s), comma-separated if publishing to more than one store. The browser's extension origin is restricted to these IDs by CORS.
3. Set `WEBRISK_API_KEY` only if you want threat-list lookups. Store it as a secret in the hosting provider; never place it in the extension.
4. Configure gateway rate limits, cost alerts, and abuse monitoring before sharing the service publicly.
5. Visit `/health` and confirm `model_loaded` is `true`; then set the service's HTTPS URL in the extension options.

Build locally:

```sh
docker build -t phishguard-service .
docker run --rm -p 8080:8080 \
  -e PHISHGUARD_EXTENSION_IDS=your-published-extension-id \
  -e WEBRISK_API_KEY=your-server-side-secret \
  phishguard-service
```

The UCI data file is not included in the runtime image. The extension's bundled model runs locally; this service uses its own copy to support direct API clients. To retrain, download the UCI PhiUSIIL CSV, then run `node train_model.mjs path/to/dataset.csv model.json` from this directory and copy the new model into the extension root before rebuilding both artifacts. The script writes the evaluation report into `model.json`.

## Web Risk behavior

With `WEBRISK_API_KEY` unset, the API uses the bundled classifier only. When configured, it sends each checked URL to the Web Risk Lookup API and combines a threat-list match with the model score. URLs matching a threat list are cached until Google's `expireTime`; safe lookup responses are not cached. Set billing alerts: Web Risk Lookup currently provides 100,000 free `uris.search` calls per month, then charges $0.50 per 1,000 calls. This pricing may change; review Google's current [pricing](https://cloud.google.com/web-risk/pricing) before launch.

The included per-IP limit is process-local and is only a basic guard. It does not replace durable gateway quotas, abuse protection, monitoring, or a multi-instance shared cache.
