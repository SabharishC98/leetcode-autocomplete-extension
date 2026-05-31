# ⚡ LeetCode IntelliSense

> Smart autocomplete for LeetCode's code editor — method suggestions, algorithm snippet templates, and keyword completions for JavaScript, Python, Java, and C++.


---

## 🎯 Why This Exists

LeetCode's editor doesn't suggest method names as you type. No `.filter()`, no `.hasOwnProperty()`, no `heapq.heappush()` — just you and your memory. After retyping the same methods hundreds of times (and making dumb spelling mistakes at 2am), I built this.

---

## ✨ Features

- 🔤 **Method completions** — Array, String, Map, Set, Math, JSON, and more
- 🧩 **Algorithm snippet templates** — BinarySearch, DFS, BFS, TwoPointers, SlidingWindow, Backtrack, DPTable
- 🔑 **Keyword completions** — all language keywords suggested as you type
- 📝 **In-file word completions** — variables and function names you've already typed
- 🌐 **Multi-language** — JavaScript, TypeScript, Python, Java, C++
- 📖 **Inline docs** — each suggestion shows return type and a description
- ⚙️ **Snippet mode** — insert with tab-stop placeholders or plain label
- 🔀 **SPA-aware** — re-registers on every problem navigation

---

## 🚀 Installation (Developer Mode)

1. Clone or download this repo
   ```bash
   git clone https://github.com/SabharishC98/leetcode-autocomplete-extension.git
   ```

2. Open Chrome and go to `chrome://extensions`

3. Enable **Developer mode** (top right toggle)

4. Click **Load unpacked** and select the repo folder

5. Navigate to any LeetCode problem and start typing!

---

## 🗂️ Project Structure

```
leetcode-autocomplete-extension/
├── manifest.json          # Chrome extension manifest (v3)
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── src/
    ├── content.js         # MAIN world — registers Monaco CompletionItemProvider
    ├── bridge.js          # ISOLATED world — syncs settings via postMessage
    ├── background.js      # Service worker — handles storage defaults
    ├── popup.html         # Extension popup UI
    ├── popup.js           # Popup logic
    ├── popup.css          # Popup styles
    └── autocomplete.css   # Floating suggestion popup styles
```

---

## 🧠 How It Works

LeetCode uses Monaco Editor (the same engine that powers VS Code), but loads it through a **private webpack bundle** — meaning `window.monaco` is not globally accessible and standard DOM injection approaches don't work.

### The correct approach

```
content.js (MAIN world)
  └── Polls for window.monaco (set by LeetCode's bundle)
       └── Calls monaco.languages.registerCompletionItemProvider()
            └── Monaco's native suggestion engine triggers on every keystroke
```

This hooks directly into Monaco's internal completion system — no DOM hacks, no fake popups, no fighting with `keyup` events. It works exactly like VS Code IntelliSense.

### Why other approaches fail

| Approach | Why it fails |
|---|---|
| `window.monaco.editor.getEditors()` | Returns `[]` — LeetCode doesn't register editors globally |
| Listening to `.inputarea` keyup | Monaco swallows events before they bubble |
| CSS cursor selector hacks | Selectors break on every LeetCode UI deploy |
| AMD `require(['vs/editor/editor.main'])` | Scoped inside LeetCode's private bundle |

---

## ⚙️ Settings

Click the extension icon to access:

| Setting | Options |
|---|---|
| **Enable / Disable** | Toggle autocomplete on or off |
| **Insert Mode** | `Snippet` (with tab-stop placeholders) or `Plain` (label only) |

---

## 📦 Supported Completions

### JavaScript / TypeScript
`push` `pop` `shift` `unshift` `splice` `slice` `map` `filter` `reduce` `forEach` `find` `findIndex` `sort` `reverse` `flat` `flatMap` `includes` `indexOf` `some` `every` `Array.from` `Array.isArray` `set` `get` `has` `delete` `add` `split` `trim` `replace` `replaceAll` `startsWith` `endsWith` `padStart` `padEnd` `Math.max` `Math.min` `Math.floor` `Math.ceil` `Math.abs` `Math.sqrt` `parseInt` `JSON.parse` `JSON.stringify` + snippets

### Python
`append` `extend` `insert` `remove` `pop` `sort` `sorted` `reverse` `get` `items` `keys` `values` `split` `join` `strip` `replace` `lower` `upper` `startswith` `endswith` `len` `range` `enumerate` `zip` `map` `filter` `sum` `max` `min` `any` `all` `chr` `ord` `heappush` `heappop` `heapify` `Counter` `defaultdict` `deque` + snippets

### Java
`add` `remove` `get` `set` `size` `isEmpty` `contains` `put` `getOrDefault` `containsKey` `offer` `poll` `peek` `push` `pop` `Arrays.sort` `Arrays.fill` `Collections.sort` `charAt` `substring` `toCharArray` `Integer.parseInt` `Integer.MAX_VALUE` `Math.max` `Math.min` + snippets

### C++
`push_back` `pop_back` `front` `back` `size` `empty` `clear` `find` `count` `insert` `erase` `push` `top` `sort` `reverse` `lower_bound` `upper_bound` `binary_search` `max` `min` `abs` `swap` `accumulate` `to_string` `stoi` `INT_MAX` `INT_MIN` `make_pair` + snippets

---

## ⚠️ Known Limitations

- LeetCode ships silent UI updates that can break Monaco access temporarily — the extension polls and self-heals
- Works on problem pages (`leetcode.com/problems/...`) only
- Requires Chrome 88+ (Manifest V3 + `world: MAIN` support)

---

## 🛠️ Built With

- Chrome Extensions Manifest V3
- Monaco Editor `CompletionItemProvider` API
- Vanilla JS (zero dependencies, zero build step)

---

## 📖 What I Learned Building This

This project taught me more about browser internals than I expected:

- How Chrome's **MAIN vs ISOLATED** content script worlds work and why they matter
- Why **CSP headers** silently kill injected scripts
- How Monaco's **CompletionItemProvider** API works under the hood
- Why **"it worked before"** means nothing in a Next.js SPA that ships silent deploys
- The difference between AMD module scoping and global window scope



---

## 📄 License

MIT — use it, fork it, improve it.

---

## 🤝 Contributing

PRs welcome! Especially for:
- More method completions per language
- TypeScript-specific completions
- Rust / Go support
- Better snippet templates
