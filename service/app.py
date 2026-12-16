"""PhishGuard URL reputation proxy. Keeps the Web Risk API key server-side."""
import os
import json
import math
import re
import time
from datetime import datetime
from collections import defaultdict, deque
from urllib.parse import urlparse

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="PhishGuard Reputation Service", version="1.0.0")
extension_ids = os.getenv("PHISHGUARD_EXTENSION_IDS", os.getenv("PHISHGUARD_EXTENSION_ID", ""))
origins = [f"chrome-extension://{extension_id.strip()}" for extension_id in extension_ids.split(",") if extension_id.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["POST", "GET"], allow_headers=["content-type"])
hits: dict[str, deque[float]] = defaultdict(deque)
threat_cache: dict[str, tuple[float, list[str]]] = {}
try:
    with open(os.getenv("PHISHGUARD_MODEL_PATH", "model.json"), encoding="utf-8") as model_file:
        MODEL = json.load(model_file)
except (OSError, json.JSONDecodeError):
    MODEL = None

BRANDS = {"paypal": "paypal.com", "google": "google.com", "microsoft": "microsoft.com", "apple": "apple.com", "amazon": "amazon.com", "facebook": "facebook.com", "instagram": "instagram.com", "netflix": "netflix.com", "sbi": "sbi.co.in"}
SHORTENERS = {"bit.ly", "t.co", "tinyurl.com", "is.gd", "cutt.ly", "rb.gy"}
TOKENS = ["login", "signin", "verify", "account", "password", "secure", "update", "wallet", "billing", "confirm", "bank", "payment", "recover"]


def model_probability(raw_url: str):
    if MODEL is None:
        return None
    from urllib.parse import urlparse
    import ipaddress
    try:
        parsed = urlparse(raw_url)
        host = (parsed.hostname or "").lower().removeprefix("www.")
        full = f"{host}{parsed.path}{parsed.query}".lower()
        labels = host.split(".")
        try:
            ipaddress.ip_address(host); is_ip = 1
        except ValueError:
            is_ip = 0
        digits = sum(c.isdigit() for c in full)
        special = sum(not c.isalnum() for c in full)
        counts = {c: host.count(c) for c in set(host)}
        entropy = sum(-(n / len(host)) * math.log2(n / len(host)) for n in counts.values()) if host else 0
        brand_spoof = int(any(b in host and host != d and not host.endswith("." + d) for b, d in BRANDS.items()))
        features = [
            math.log1p(len(raw_url)), math.log1p(len(host)), math.log1p(len(parsed.path)),
            math.log1p(host.count(".")), max(0, len(labels) - 2), host.count("-"),
            full.count("_"), int("@" in full), digits / max(len(full), 1), special / max(len(full), 1),
            sum(parsed.query.count(c) for c in "&;") + int(bool(parsed.query)), len(re.findall(r"%[0-9a-f]{2}", full)), is_ip,
            int(parsed.scheme == "https"), int("xn--" in host), sum(int(token in full) for token in TOKENS),
            parsed.path.count("/"), int(bool(parsed.port)), len(labels[-1]) if labels else 0,
            len(host) / max(len(labels), 1), len(re.findall(r"(.)\1{3,}", full)), entropy,
            int(host in SHORTENERS), brand_spoof, int(host.startswith("www.")),
            int(bool(parsed.port and parsed.port not in (80, 443))), int(bool(parsed.fragment)),
            int(bool(re.search(r"%40|%2f|%5c", raw_url, re.I)))
        ]
    except (ValueError, TypeError):
        return None
    z = MODEL["bias"]
    for x, mean, scale, weight in zip(features, MODEL["mean"], MODEL["scale"], MODEL["weights"]):
        z += ((x - mean) / scale) * weight
    z = max(-30, min(30, z))
    return 1 / (1 + math.exp(-z))


class CheckRequest(BaseModel):
    url: str = Field(min_length=8, max_length=4096)


@app.get("/health")
async def health():
    return {"ok": True, "model_loaded": MODEL is not None, "web_risk_enabled": bool(os.getenv("WEBRISK_API_KEY"))}


@app.post("/v1/check")
async def check(payload: CheckRequest, request: Request):
    try:
        parsed = urlparse(payload.url)
        hostname = parsed.hostname
        _ = parsed.port
    except ValueError:
        raise HTTPException(status_code=400, detail="The URL is malformed or has an invalid port.")
    if parsed.scheme not in {"http", "https"} or not hostname:
        raise HTTPException(status_code=400, detail="Only absolute HTTP(S) URLs can be checked.")
    # Small per-IP guard; production deployments should also apply gateway quotas.
    now = time.time()
    client = request.client.host if request.client else "unknown"
    bucket = hits[client]
    while bucket and now - bucket[0] > 60:
        bucket.popleft()
    if len(bucket) >= 30:
        raise HTTPException(status_code=429, detail="Rate limit exceeded.")
    bucket.append(now)

    probability = model_probability(payload.url)
    threat_types = []
    api_key = os.getenv("WEBRISK_API_KEY")
    if api_key:
        cached = threat_cache.get(payload.url)
        if cached and cached[0] > now:
            threat_types = cached[1]
        else:
            params = {"uri": payload.url, "threatTypes": ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"], "key": api_key}
            try:
                async with httpx.AsyncClient(timeout=4.0) as client:
                    response = await client.get("https://webrisk.googleapis.com/v1/uris:search", params=params)
                response.raise_for_status()
                data = response.json()
                threat_types = data.get("threat", {}).get("threatTypes", [])
                expires = data.get("threat", {}).get("expireTime")
                if threat_types and expires:
                    expiration = datetime.fromisoformat(expires.replace("Z", "+00:00")).timestamp()
                    if expiration > now:
                        if len(threat_cache) > 10000:
                            threat_cache.clear()
                        threat_cache[payload.url] = (expiration, threat_types)
            except (httpx.HTTPError, ValueError):
                if probability is None:
                    raise HTTPException(status_code=502, detail="Threat provider is temporarily unavailable.")
    if probability is None and not api_key:
        raise HTTPException(status_code=503, detail="No classifier model or threat lookup is configured.")
    # A URL-model score alone is only a supporting signal. Keep it below the
    # extension's high-risk threshold unless Web Risk confirms a threat.
    score = max(min(round((probability or 0) * 49), 49), 90 if threat_types else 0)
    return {"malicious": bool(threat_types), "score": score, "ml_probability": probability, "threat_lookup": bool(api_key), "threat_types": threat_types}
