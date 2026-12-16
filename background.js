// PhishGuard's first version uses transparent local heuristics.
importScripts("model-runtime.js");
const classifierModelPromise = fetch(chrome.runtime.getURL("model.json"))
  .then(response => response.ok ? response.json() : null).catch(() => null);
const BRAND_DOMAINS = {
  paypal: "paypal.com", google: "google.com", microsoft: "microsoft.com",
  apple: "apple.com", amazon: "amazon.com", facebook: "facebook.com",
  instagram: "instagram.com", netflix: "netflix.com", sbi: "sbi.co.in"
};
const SHORTENERS = new Set(["bit.ly", "t.co", "tinyurl.com", "is.gd", "cutt.ly", "rb.gy"]);
const tabCheckGeneration = new Map();

function analyze(rawUrl, pageText = "", links = []) {
  let url;
  try { url = new URL(rawUrl); } catch { return { score: 100, level: "high", reasons: ["The page address could not be parsed safely."], host: rawUrl }; }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { score: 0, level: "low", reasons: ["PhishGuard checks web pages only; this local or browser page was skipped."], host: url.hostname || "Local page" };
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const reasons = [];
  let score = 0;
  const add = (points, reason) => { score += points; reasons.push(reason); };
  if (url.protocol === "http:") add(20, "The page does not use HTTPS encryption.");
  if (url.username || url.password) add(30, "The address contains user-info that can disguise the real destination.");
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host)) add(25, "The site uses a raw IP address instead of a normal domain.");
  if (host.split(".").length > 4) add(10, "The domain has an unusually deep subdomain structure.");
  if (host.includes("xn--")) add(20, "The domain uses encoded characters that can hide lookalike names.");
  if (SHORTENERS.has(host)) add(15, "This is a shortened link, so its final destination is hidden.");
  if (/(login|verify|secure|account|password|billing|wallet|update|recover)/i.test(url.pathname + url.search)) add(10, "The address uses terms often seen in credential or account-bait pages.");
  if ((host.match(/-/g) || []).length >= 2) add(8, "The domain contains several hyphens, which can be used in lookalike domains.");

  for (const [brand, canonical] of Object.entries(BRAND_DOMAINS)) {
    if (host.includes(brand) && host !== canonical && !host.endsWith(`.${canonical}`)) {
      add(30, `The domain mentions “${brand}” but is not the expected ${canonical} domain.`);
      break;
    }
  }
  if (pageText && /password|sign in|log in|verify your account/i.test(pageText) && url.protocol === "http:") {
    add(20, "The page appears to request account credentials over an unencrypted connection.");
  }
  const externalTargets = links.filter(link => {
    try { return new URL(link, url).hostname.replace(/^www\./, "") !== host; } catch { return false; }
  });
  if (externalTargets.length > 15) add(5, "The page links to many other domains.");

  score = Math.min(100, score);
  const level = score >= 50 ? "high" : score >= 25 ? "medium" : "low";
  if (!reasons.length) reasons.push("No common phishing warning signs were detected by the local checks.");
  return { score, level, reasons, host };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PHISHGUARD_ANALYZE") {
    analyzeWithService(message).then(sendResponse);
    return true;
  }
  if (message?.type === "PHISHGUARD_AUTOCHECK") {
    const tabId = _sender.tab?.id;
    if (tabId !== undefined) {
      const generation = tabCheckGeneration.get(tabId) || 0;
      analyzeWithService(message).then(async analysis => {
        try {
          if (generation !== (tabCheckGeneration.get(tabId) || 0)) return;
          const tab = await chrome.tabs.get(tabId);
          if (generation !== (tabCheckGeneration.get(tabId) || 0) || tab.url !== message.url) return;
          const badge = analysis.level === "high" ? "!" : analysis.level === "medium" ? "?" : "";
          await chrome.action.setBadgeText({ tabId, text: badge });
          await chrome.action.setBadgeBackgroundColor({ tabId, color: analysis.level === "high" ? "#c4333d" : analysis.level === "medium" ? "#a56800" : "#078354" });
          await chrome.storage.local.set({ [`result:${tabId}`]: { ...analysis, url: message.url } });
          await chrome.tabs.sendMessage(tabId, { type: "PHISHGUARD_RESULT", analysis, url: message.url }).catch(() => {});
        } catch { /* The tab may have closed while its page was being checked. */ }
      }).catch(() => {});
    }
  }
});

chrome.tabs.onRemoved.addListener(tabId => {
  tabCheckGeneration.delete(tabId);
  chrome.storage.local.remove(`result:${tabId}`);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status !== "loading") return;
  tabCheckGeneration.set(tabId, (tabCheckGeneration.get(tabId) || 0) + 1);
  // A tab's previous result is no longer valid once it starts navigating.
  chrome.action.setBadgeText({ tabId, text: "" }).catch(() => {});
  chrome.storage.local.remove(`result:${tabId}`).catch(() => {});
});

async function analyzeWithService(data) {
  const local = analyze(data.url, data.pageText, data.links);
  // Local/browser pages are outside the extension's web-scanning scope.
  // Do not send them to the optional service or score their page text with the URL model.
  if (!/^https?:\/\//i.test(data.url)) {
    return { ...local, ml_probability: null, source: "local checks" };
  }
  const model = await classifierModelPromise;
  const mlProbability = PHISHGUARD_ML.probability(data.url, model);
  if (mlProbability !== null) {
    // A lexical model match alone must not open the full-page warning.
    // Keep it as a medium-level signal until independent rules corroborate it.
    const modelOnlyScore = Math.min(49, Math.round(mlProbability * 49));
    local.score = Math.max(local.score, modelOnlyScore);
    local.level = local.score >= 50 ? "high" : local.score >= 25 ? "medium" : "low";
    local.reasons.unshift(`The trained URL model marked this address as suspicious (${Math.round(mlProbability * 100)}% model probability). Model-only results are capped at medium risk unless other warning signs support them.`);
  }
  const { serviceUrl = "" } = await chrome.storage.local.get("serviceUrl");
  if (!serviceUrl) return { ...local, ml_probability: mlProbability, source: mlProbability === null ? "local checks" : "local checks + trained URL model" };
  try {
    const response = await fetch(`${serviceUrl.replace(/\/$/, "")}/v1/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: data.url }),
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) throw new Error(`Service returned ${response.status}`);
    const remote = await response.json();
    const remoteMalicious = remote.malicious === true;
    const rawRemoteScore = Number(remote.score);
    const remoteScore = Number.isFinite(rawRemoteScore) ? Math.min(49, Math.max(0, Math.round(rawRemoteScore))) : 0;
    const score = Math.max(local.score, remoteMalicious ? 90 : remoteScore);
    const level = score >= 50 ? "high" : score >= 25 ? "medium" : "low";
    const reasons = [...local.reasons];
    if (remoteMalicious) {
      const threatTypes = Array.isArray(remote.threat_types) ? remote.threat_types.filter(type => typeof type === "string") : [];
      reasons.unshift(`Threat intelligence reports this address as ${threatTypes.join(", ") || "unsafe"}.`);
    }
    const sources = ["local checks"];
    if (mlProbability !== null) sources.push("trained URL model");
    if (remote.threat_lookup === true) sources.push("Web Risk");
    return { ...local, ml_probability: mlProbability, score, level, reasons, source: sources.join(" + ") };
  } catch {
    return { ...local, source: "local (threat service unavailable)" };
  }
}
