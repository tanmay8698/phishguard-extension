// Offline inference for the small logistic-regression model shipped with PhishGuard.
(() => {
  const brands = { paypal: "paypal.com", google: "google.com", microsoft: "microsoft.com", apple: "apple.com", amazon: "amazon.com", facebook: "facebook.com", instagram: "instagram.com", netflix: "netflix.com", sbi: "sbi.co.in" };
  const shorteners = new Set(["bit.ly", "t.co", "tinyurl.com", "is.gd", "cutt.ly", "rb.gy"]);
  const tokens = ["login", "signin", "verify", "account", "password", "secure", "update", "wallet", "billing", "confirm", "bank", "payment", "recover"];
  function features(rawUrl) {
    let url; try { url = new URL(rawUrl); } catch { return new Array(28).fill(0); }
    const host = url.hostname.toLowerCase().replace(/^www\./, ""), full = `${host}${url.pathname}${url.search}`.toLowerCase();
    const labels = host.split("."), digits = (full.match(/\d/g) || []).length, special = (full.match(/[^a-z0-9]/g) || []).length;
    const counts = new Map(); for (const c of host) counts.set(c, (counts.get(c) || 0) + 1);
    const entropy = host.length ? [...counts.values()].reduce((sum, n) => { const p = n / host.length; return sum - p * Math.log2(p); }, 0) : 0;
    const brandSpoof = Number(Object.entries(brands).some(([brand, domain]) => host.includes(brand) && host !== domain && !host.endsWith(`.${domain}`)));
    return [Math.log1p(rawUrl.length), Math.log1p(host.length), Math.log1p(url.pathname.length), Math.log1p((host.match(/\./g) || []).length), Math.max(0, labels.length - 2), (host.match(/-/g) || []).length, (full.match(/_/g) || []).length, Number(full.includes("@")), digits / Math.max(full.length, 1), special / Math.max(full.length, 1), (url.search.match(/[&;]/g) || []).length + Number(Boolean(url.search)), (full.match(/%[0-9a-f]{2}/g) || []).length, Number(/^(\d{1,3}\.){3}\d{1,3}$/.test(host)), Number(url.protocol === "https:"), Number(host.includes("xn--")), tokens.reduce((n, token) => n + Number(full.includes(token)), 0), (url.pathname.match(/\//g) || []).length, Number(Boolean(url.port)), labels.at(-1)?.length || 0, host.length / Math.max(labels.length, 1), (full.match(/(.)\1{3,}/g) || []).length, entropy, Number(shorteners.has(host)), brandSpoof, Number(host.startsWith("www.")), Number(Boolean(url.port && !["80", "443"].includes(url.port))), Number(Boolean(url.hash)), Number(/%40|%2f|%5c/i.test(rawUrl))];
  }
  function probability(rawUrl, model) {
    if (!model || !Number.isFinite(model.bias) || !Array.isArray(model.mean) ||
        !Array.isArray(model.scale) || !Array.isArray(model.weights) ||
        model.mean.length !== 28 || model.scale.length !== 28 || model.weights.length !== 28) return null;
    const x = features(rawUrl); let z = model.bias;
    for (let i = 0; i < x.length; i++) {
      if (!Number.isFinite(model.mean[i]) || !Number.isFinite(model.scale[i]) ||
          model.scale[i] === 0 || !Number.isFinite(model.weights[i])) return null;
      z += ((x[i] - model.mean[i]) / model.scale[i]) * model.weights[i];
    }
    if (!Number.isFinite(z)) return null;
    return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
  }
  globalThis.PHISHGUARD_ML = { probability };
})();
