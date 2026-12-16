const BRAND_DOMAINS = { paypal: "paypal.com", google: "google.com", microsoft: "microsoft.com", apple: "apple.com", amazon: "amazon.com", facebook: "facebook.com", instagram: "instagram.com", netflix: "netflix.com", sbi: "sbi.co.in" };
const SHORTENERS = new Set(["bit.ly", "t.co", "tinyurl.com", "is.gd", "cutt.ly", "rb.gy"]);
const TOKENS = ["login", "signin", "verify", "account", "password", "secure", "update", "wallet", "billing", "confirm", "bank", "payment", "recover"];

export function features(rawUrl) {
  let url;
  try { url = new URL(rawUrl); } catch { return new Array(28).fill(0); }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const full = `${host}${url.pathname}${url.search}`.toLowerCase();
  const labels = host.split(".");
  const digits = (full.match(/\d/g) || []).length;
  const special = (full.match(/[^a-z0-9]/g) || []).length;
  const entropy = (() => {
    if (!host.length) return 0;
    const counts = new Map(); for (const c of host) counts.set(c, (counts.get(c) || 0) + 1);
    return [...counts.values()].reduce((sum, n) => { const p = n / host.length; return sum - p * Math.log2(p); }, 0);
  })();
  let brandSpoof = 0;
  for (const [brand, canonical] of Object.entries(BRAND_DOMAINS)) {
    if (host.includes(brand) && host !== canonical && !host.endsWith(`.${canonical}`)) { brandSpoof = 1; break; }
  }
  const depth = Math.max(0, labels.length - 2);
  return [
    Math.log1p(rawUrl.length), Math.log1p(host.length), Math.log1p(url.pathname.length),
    Math.log1p((host.match(/\./g) || []).length), depth, (host.match(/-/g) || []).length,
    (full.match(/_/g) || []).length, full.includes("@") ? 1 : 0,
    digits / Math.max(full.length, 1), special / Math.max(full.length, 1),
    (url.search.match(/[&;]/g) || []).length + (url.search ? 1 : 0),
    (full.match(/%[0-9a-f]{2}/g) || []).length, /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) ? 1 : 0,
    url.protocol === "https:" ? 1 : 0, host.includes("xn--") ? 1 : 0,
    TOKENS.reduce((n, token) => n + (full.includes(token) ? 1 : 0), 0),
    (url.pathname.match(/\//g) || []).length, url.port ? 1 : 0,
    labels.at(-1)?.length || 0, host.length / Math.max(labels.length, 1),
    (full.match(/(.)\1{3,}/g) || []).length, entropy,
    SHORTENERS.has(host) ? 1 : 0, brandSpoof,
    host.startsWith("www.") ? 1 : 0,
    url.port && !["80", "443"].includes(url.port) ? 1 : 0,
    url.hash ? 1 : 0, /%40|%2f|%5c/i.test(rawUrl) ? 1 : 0
  ];
}

export function probability(rawUrl, model) {
  const x = features(rawUrl);
  let z = model.bias;
  for (let i = 0; i < x.length; i++) z += ((x[i] - model.mean[i]) / model.scale[i]) * model.weights[i];
  return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
}
