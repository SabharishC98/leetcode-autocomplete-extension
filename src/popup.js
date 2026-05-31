const toggleEl  = document.getElementById('toggle-enabled');
const statusEl  = document.getElementById('status');
const debugBtn  = document.getElementById('btn-debug');
const debugOut  = document.getElementById('debug-output');

function showStatus(msg = 'Settings saved ✓') {
  statusEl.textContent = msg;
  statusEl.classList.add('show');
  setTimeout(() => statusEl.classList.remove('show'), 2000);
}

function saveSettings() {
  const enabled    = toggleEl.checked;
  const insertMode = document.querySelector('input[name="insertMode"]:checked')?.value || 'snippet';
  chrome.runtime.sendMessage({ type: 'SET_SETTINGS', settings: { enabled, insertMode } }, () => {
    showStatus();
    document.body.classList.toggle('disabled', !enabled);
  });
}

// Load settings on popup open
chrome.storage.sync.get({ enabled: true, insertMode: 'snippet' }, s => {
  toggleEl.checked = s.enabled !== false;
  document.body.classList.toggle('disabled', !toggleEl.checked);
  const modeEl = document.getElementById('card-' + (s.insertMode || 'snippet'));
  if (modeEl) {
    const radio = modeEl.querySelector('input[type="radio"]');
    if (radio) radio.checked = true;
  }
});

// Save on any change
toggleEl.addEventListener('change', saveSettings);
document.querySelectorAll('input[name="insertMode"]').forEach(r =>
  r.addEventListener('change', saveSettings)
);

// Debug: check Monaco status on the active LeetCode tab
debugBtn.addEventListener('click', () => {
  debugOut.innerHTML = '<span class="warn">Checking...</span>';
  chrome.tabs.query({ active: true, currentWindow: true }, tabs => {
    const tab = tabs[0];
    if (!tab?.url?.includes('leetcode.com')) {
      debugOut.innerHTML = '<span class="err">⚠ Not on leetcode.com</span>';
      return;
    }
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      world: 'MAIN',
      func: () => {
        const hasEditorDom   = !!document.querySelector('.monaco-editor');
        const hasMonaco      = !!window.monaco?.languages;
        const lciRegistered  = !!window.__lci_registered__; // FIX: now correctly set
        let editorCount = 0;
        try { editorCount = window.monaco?.editor?.getEditors?.()?.length ?? 0; } catch(_){}
        return { hasEditorDom, hasMonaco, lciRegistered, editorCount };
      }
    }, results => {
      if (chrome.runtime.lastError || !results?.[0]?.result) {
        debugOut.innerHTML = '<span class="err">⚠ Could not access page. Try refreshing LeetCode.</span>';
        return;
      }
      const r = results[0].result;
      const lines = [
        `Editor DOM:      <span class="${r.hasEditorDom ? 'ok' : 'err'}">${r.hasEditorDom ? '✓ found' : '✗ not found'}</span>`,
        `window.monaco:   <span class="${r.hasMonaco ? 'ok' : 'warn'}">${r.hasMonaco ? '✓ present' : '✗ absent'}</span>`,
        `Editor instances:<span class="${r.editorCount > 0 ? 'ok' : 'warn'}"> ${r.editorCount}</span>`,
        `LCI registered:  <span class="${r.lciRegistered ? 'ok' : 'warn'}">${r.lciRegistered ? '✓ active' : '⚡ pending (refresh page)'}</span>`,
      ];
      debugOut.innerHTML = lines.join('<br>');
    });
  });
});
