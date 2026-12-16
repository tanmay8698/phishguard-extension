const field = document.querySelector("#service");
const status = document.querySelector("#status");
chrome.storage.local.get("serviceUrl", ({ serviceUrl = "" }) => { field.value = serviceUrl; });
document.querySelector("#save").addEventListener("click", async () => {
  const value = field.value.trim().replace(/\/$/, "");
  if (value && !/^https:\/\//i.test(value) && !/^http:\/\/localhost(?::\d+)?$/i.test(value)) {
    status.textContent = "Use HTTPS (HTTP is allowed only for localhost).";
    status.style.color = "#c4333d";
    return;
  }
  await chrome.storage.local.set({ serviceUrl: value });
  status.textContent = "Saved";
  status.style.color = "#078354";
  setTimeout(() => { status.textContent = ""; }, 2500);
});
