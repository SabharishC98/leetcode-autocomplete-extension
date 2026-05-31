// background.js — Service worker: manages settings persistence
chrome.runtime.onInstalled.addListener(details => {
  if (details.reason === "install") {
    chrome.storage.sync.set({ enabled: true, insertMode: "snippet" });
    console.log("[LCI v4.1] Extension installed, defaults set.");
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
  if (msg.type === "GET_SETTINGS") {
    chrome.storage.sync.get({ enabled: true, insertMode: "snippet" }, s => {
      respond({ settings: s });
    });
    return true;
  }
  if (msg.type === "SET_SETTINGS") {
    chrome.storage.sync.set(msg.settings, () => respond({ ok: true }));
    return true;
  }
});
