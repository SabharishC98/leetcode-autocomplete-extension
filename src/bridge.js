// bridge.js — Runs in ISOLATED world (has chrome.* access).
// Pushes settings into MAIN world via postMessage so injector.js can read them.

function pushSettings() {
  chrome.storage.sync.get({ enabled: true, insertMode: "snippet" }, settings => {
    window.postMessage({ __lci_settings__: true, settings }, "*");
  });
}

// Push immediately, at DOMContentLoaded, and at 500ms to beat any race
// between bridge.js and injector.js both running at document_start.
pushSettings();
document.addEventListener("DOMContentLoaded", pushSettings);
setTimeout(pushSettings, 500);

// Also re-push whenever the user changes settings in the popup
chrome.storage.onChanged.addListener(pushSettings);
