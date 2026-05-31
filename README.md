# LeetCode IntelliSense v4.1

Real Monaco-native autocomplete for LeetCode. Works with JS, TypeScript, Python, Java, and C++.

---

## What it provides

- **Method completions**: `Array`, `Map`, `Set`, `String`, `Math`, `Object`, `heapq`, `collections`, `ArrayList`, `HashMap`, `vector`, `unordered_map`, and many more — with full signatures and docs.
- **Algorithm snippets**: Type `BFS`, `DFS`, `UnionFind`, `MinHeap`, `Trie`, `LRUCache`, `Dijkstra`, `Backtrack`, `SlidingWindow`, etc. to insert full implementations.
- **Keyword completions**: Language keywords for all 5 languages.
- **In-file variable names**: Any identifier you've already typed in the editor is suggested.

---

## Installation (Load Unpacked — for personal use / testing)

1. Download or clone this folder.
2. Open Chrome and go to `chrome://extensions/`.
3. Enable **Developer mode** (toggle in top-right).
4. Click **Load unpacked**.
5. Select the `leetcode-intellisense` folder (the one containing `manifest.json`).
6. Navigate to any LeetCode problem page.
7. Start typing in the editor — suggestions appear automatically.

> If suggestions don't appear on first load, click the extension icon and press **Check Monaco Status**. If it shows "LCI registered: ✓ active", everything is working. If it shows "pending", refresh the LeetCode page.

---

## How to use

| Action | Result |
|---|---|
| Type any prefix (e.g. `Ma`) | Shows all matching methods and snippets |
| Type `BFS`, `DFS`, `Trie`... | Inserts full algorithm implementation |
| Press `Tab` after inserting a snippet | Jumps to next parameter placeholder |
| `Ctrl + Space` | Force-opens suggestion dropdown |
| Toggle in popup | Enable / disable without reloading |

---

## Publishing to Chrome Web Store

### Step 1 — Prepare assets

You need:
- **Extension zip**: zip the entire `leetcode-intellisense/` folder contents (not the folder itself — zip `manifest.json`, `src/`, `icons/` directly).
- **Screenshots**: At least 1 screenshot of the extension in action (1280×800 or 640×400 px).
- **Promo tile**: 440×280 px PNG (optional but recommended).

To create the zip on Windows:
  Open the `leetcode-intellisense` folder → Select All (Ctrl+A) → Right-click → Send to → Compressed folder.

On Mac/Linux:
  `cd leetcode-intellisense && zip -r ../lci-v4.1.zip .`

### Step 2 — Create a developer account

1. Go to https://chrome.google.com/webstore/devconsole
2. Sign in with a Google account.
3. Pay the one-time $5 registration fee.

### Step 3 — Submit the extension

1. Click **New Item** in the Developer Dashboard.
2. Upload your zip file.
3. Fill in the store listing:
   - **Name**: LeetCode IntelliSense
   - **Short description** (132 chars max): Real Monaco autocomplete for LeetCode — methods, snippets, and keywords for JS, Python, Java, C++.
   - **Detailed description**: Copy from this README or write your own.
   - **Category**: Developer Tools
   - **Screenshots**: Upload at least one.
4. Under **Privacy**, explain that the extension:
   - Only runs on `leetcode.com`
   - Uses `storage` permission only to save your settings (enabled/mode)
   - Does not collect or transmit any user data
5. Click **Submit for Review**.

Review typically takes 1–3 business days.

### Step 4 — Justification for permissions (required by Google)

When submitting, Google requires written justification for each permission:

| Permission | Justification |
|---|---|
| `storage` | Saves user preferences (enabled toggle, insert mode) using `chrome.storage.sync` |
| `scripting` | Required to run the debug check in the popup (reads Monaco status from the page) |
| `activeTab` | Required by `scripting` — limits script injection to the currently active tab |
| `host_permissions: leetcode.com/*` | Extension only operates on LeetCode pages |

---

## Project structure

```
leetcode-intellisense/
├── manifest.json          — Extension manifest (MV3)
├── src/
│   ├── background.js      — Service worker: settings persistence
│   ├── bridge.js          — Isolated world: pushes settings to MAIN world
│   ├── injector.js        — MAIN world: Monaco discovery + provider registration
│   ├── popup.html         — Extension popup UI
│   ├── popup.css          — Popup styles
│   └── popup.js           — Popup logic
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## Bugs fixed in v4.1

1. **`window.__lci_registered__` never set** — Debug panel showed "⚡ pending" even when Monaco was fully registered. Fixed by setting the flag inside `registerWithMonaco()`.

2. **Double registration** — `tryEditorDOMExtraction()` internally called `tryDirectMonaco()` which could both race before the `registered` flag propagated. Fixed with a `registering` mutex.

3. **Mutex not released on error** — If `registerWithMonaco()` threw an error mid-way, `registering` would never reset to `false`, permanently blocking future retries. Fixed with a `try/finally` block.
