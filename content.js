// Provides the popup a small, bounded sample of visible page text and links.
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PHISHGUARD_PAGE_DATA") {
    const pageText = (document.body?.innerText || "").slice(0, 12000);
    const links = Array.from(document.querySelectorAll("a[href]"))
      .slice(0, 100).map(a => a.href);
    sendResponse({ url: location.href, title: document.title, pageText, links });
  }
});

// Run a local URL/page check automatically as each ordinary page loads.
// The score is stored by the extension service worker and shown on its icon.
function sendPageForAutomaticCheck() {
  if (location.protocol !== "http:" && location.protocol !== "https:") return;
  chrome.runtime.sendMessage({
    type: "PHISHGUARD_AUTOCHECK",
    url: location.href,
    pageText: (document.body?.innerText || "").slice(0, 12000),
    links: Array.from(document.querySelectorAll("a[href]"))
      .slice(0, 100).map(a => a.href)
  }).catch(() => {});
}
sendPageForAutomaticCheck();

chrome.runtime.onMessage.addListener(message => {
  if (message?.type !== "PHISHGUARD_RESULT" || message.analysis?.level !== "high") return;
  showWarning(message.analysis);
});

function showWarning(analysis) {
  if (document.getElementById("phishguard-warning-host")) return;
  const host = document.createElement("div");
  host.id = "phishguard-warning-host";
  host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647";
  const shadow = host.attachShadow({ mode: "closed" });
  const wrap = document.createElement("div");
  wrap.innerHTML = `<style>
    *{box-sizing:border-box} .veil{position:fixed;inset:0;background:#101827d9;display:grid;place-items:center;padding:20px;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#172033}
    .card{width:min(510px,100%);background:#fff;border-radius:20px;padding:28px;box-shadow:0 25px 90px #0007}.tag{color:#c4333d;font-size:12px;font-weight:800;letter-spacing:.1em}
    h1{font-size:24px;margin:7px 0}p{color:#586273;margin:8px 0 18px}.host{font-size:13px;overflow-wrap:anywhere;background:#f4f6f9;padding:10px;border-radius:8px;color:#303a4c}
    ul{padding-left:20px;color:#454f60}li{margin:5px 0}.actions{display:flex;gap:10px;margin-top:22px}.actions button{border:0;border-radius:9px;padding:11px 15px;font:inherit;font-weight:700;cursor:pointer}
    .leave{background:#b52e38;color:white}.continue{background:#edf0f5;color:#384255}.foot{font-size:11px;color:#788292;margin:14px 0 0}
  </style><div class="veil" role="alertdialog" aria-modal="true" aria-labelledby="pg-title"><section class="card"><div class="tag">PHISHGUARD · HIGH RISK</div><h1 id="pg-title">This page may be unsafe</h1><p>Our checks found strong warning signs. Avoid entering passwords, payment details, or personal information.</p><div class="host"></div><ul></ul><div class="actions"><button class="leave">Leave this page</button><button class="continue">Continue anyway</button></div><p class="foot">This warning is based on automated checks and may be incorrect.</p></section></div>`;
  wrap.querySelector(".host").textContent = analysis.host;
  const list = wrap.querySelector("ul");
  for (const reason of analysis.reasons.slice(0, 4)) {
    const li = document.createElement("li"); li.textContent = reason; list.append(li);
  }
  const unsafeUrl = location.href;
  wrap.querySelector(".leave").addEventListener("click", () => {
    history.back();
    setTimeout(() => { if (location.href === unsafeUrl) location.replace("about:blank"); }, 500);
  });
  wrap.querySelector(".continue").addEventListener("click", () => host.remove());
  shadow.append(wrap);
  document.documentElement.append(host);
}
