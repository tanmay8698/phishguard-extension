const result = document.querySelector("#result");
const details = document.querySelector("#details");
const button = document.querySelector("#recheck");

async function checkPage() {
  result.hidden = false;
  result.style.display = "flex";
  result.className = "result pending";
  result.innerHTML = '<div class="spinner"></div><p>Checking this page…</p>';
  details.hidden = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url || !/^https?:/.test(tab.url)) throw new Error("Open a regular website to run a check.");
    let data = { url: tab.url, pageText: "", links: [] };
    try {
      data = await chrome.tabs.sendMessage(tab.id, { type: "PHISHGUARD_PAGE_DATA" });
    } catch { /* Restricted pages do not allow content scripts; URL checks still work. */ }
    const analysis = await chrome.runtime.sendMessage({ type: "PHISHGUARD_ANALYZE", ...data });
    result.hidden = true;
    result.style.display = "none";
    details.hidden = false;
    details.className = analysis.level;
    document.querySelector("#label").textContent = `${analysis.level.toUpperCase()} RISK`;
    document.querySelector("#score").textContent = `${analysis.score}/100`;
    document.querySelector("#meter").style.width = `${analysis.score}%`;
    document.querySelector("#host").textContent = analysis.host;
    document.querySelector("#source").textContent = `Check source: ${analysis.source || "local"}.`;
    const list = document.querySelector("#reasons");
    list.replaceChildren(...analysis.reasons.map(reason => { const li = document.createElement("li"); li.textContent = reason; return li; }));
  } catch (error) {
    result.hidden = false;
    result.className = "result";
    result.style.display = "block";
    result.textContent = error.message || "Could not check this page.";
  }
}
button.addEventListener("click", checkPage);
checkPage();
