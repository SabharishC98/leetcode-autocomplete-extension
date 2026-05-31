/**
 * LeetCode IntelliSense v4.1 — injector.js
 * Runs in MAIN world at document_start.
 *
 * ── BUGS FIXED IN v4.1 ────────────────────────────────────────
 * 1. window.__lci_registered__ never set → debug panel always showed
 *    "⚡ pending" even when Monaco was fully registered. Fixed by
 *    setting the flag inside registerWithMonaco().
 *
 * 2. Double registration → tryEditorDOMExtraction() internally called
 *    tryDirectMonaco() and tryWebpackRequire(), which could both call
 *    registerWithMonaco() independently before the `registered` flag
 *    propagated. Fixed with a `registering` mutex that locks before
 *    any async-like path can run a second entry.
 *
 * 3. tryAllStrategies() at boot AND MutationObserver both racing →
 *    The mutex ensures only one wins even if both pass the `registered`
 *    check in the same event-loop tick.
 *
 * ── HOW MONACO IS FOUND ───────────────────────────────────────
 * Strategy 1 (PRIMARY): window.monaco — LeetCode now exposes this
 *   globally on problem pages. Confirmed working via debug output.
 *
 * Strategy 2 (FALLBACK): MutationObserver on .monaco-editor DOM node
 *   + DOM property traversal to extract the editor instance.
 *
 * Strategy 3 (LAST RESORT): webpack module cache scanning.
 */
(function () {
  "use strict";

  // ── State ────────────────────────────────────────────────────────
  let settings     = { enabled: true, insertMode: "snippet" };
  let settingsReady = false;
  let registered   = false;
  let registering  = false; // FIX: mutex — prevents double-registration
  let disposeHandles = [];
  let monacoRef    = null;

  // ── Settings from bridge (ISOLATED world → MAIN world) ───────────
  window.addEventListener("message", e => {
    if (e.source === window && e.data?.__lci_settings__) {
      settings = e.data.settings;
      settingsReady = true;
    }
  });

  // ────────────────────────────────────────────────────────────────
  // COMPLETION DATA
  // ────────────────────────────────────────────────────────────────
  const COMPLETIONS = {
    javascript: {
      keywords: [
        "var","let","const","function","return","if","else","for","while","do",
        "switch","case","break","continue","new","typeof","instanceof","in","of",
        "class","extends","super","this","import","export","default","async","await",
        "try","catch","finally","throw","null","undefined","true","false","NaN","Infinity",
        "console","Object","Array","Map","Set","Promise","Symbol","Proxy","Reflect"
      ],
      items: [
        // ── Array instance ─────────────────────────────────────────
        {l:"push",           d:"arr → number",      s:"push($1)",                                                    doc:"Appends element(s). Returns new length."},
        {l:"pop",            d:"arr → any",          s:"pop()",                                                       doc:"Removes & returns last element."},
        {l:"shift",          d:"arr → any",          s:"shift()",                                                     doc:"Removes & returns first element."},
        {l:"unshift",        d:"arr → number",       s:"unshift($1)",                                                 doc:"Prepends element(s). Returns new length."},
        {l:"splice",         d:"arr → Array",        s:"splice(${1:start}, ${2:deleteCount}${3:, ...items})",         doc:"Mutates: removes/replaces/adds elements."},
        {l:"slice",          d:"arr → Array",        s:"slice(${1:start}, ${2:end})",                                 doc:"Returns shallow copy from start to end (exclusive)."},
        {l:"concat",         d:"arr → Array",        s:"concat($1)",                                                  doc:"Merges arrays; returns new array."},
        {l:"join",           d:"arr → string",       s:"join('${1:,}')",                                              doc:"Joins elements with separator."},
        {l:"reverse",        d:"arr → Array",        s:"reverse()",                                                   doc:"Reverses in-place; returns same array."},
        {l:"sort",           d:"arr → Array",        s:"sort((a, b) => ${1:a - b})",                                  doc:"Sorts in-place. Pass comparator for numeric sort."},
        {l:"fill",           d:"arr → Array",        s:"fill(${1:value}, ${2:start}, ${3:end})",                      doc:"Fills slice with a static value."},
        {l:"copyWithin",     d:"arr → Array",        s:"copyWithin(${1:target}, ${2:start})",                         doc:"Copies part of array to another position in-place."},
        {l:"indexOf",        d:"arr → number",       s:"indexOf($1)",                                                 doc:"First index of value, or -1."},
        {l:"lastIndexOf",    d:"arr → number",       s:"lastIndexOf($1)",                                             doc:"Last index of value, or -1."},
        {l:"includes",       d:"arr → boolean",      s:"includes($1)",                                                doc:"True if value exists in array."},
        {l:"find",           d:"arr → any",          s:"find(${1:x} => ${2:x > 0})",                                  doc:"First element passing predicate, or undefined."},
        {l:"findIndex",      d:"arr → number",       s:"findIndex(${1:x} => ${2:x > 0})",                             doc:"Index of first element passing predicate, or -1."},
        {l:"findLast",       d:"arr → any",          s:"findLast(${1:x} => ${2:x > 0})",                              doc:"Last element passing predicate."},
        {l:"findLastIndex",  d:"arr → number",       s:"findLastIndex(${1:x} => ${2:x > 0})",                         doc:"Index of last element passing predicate."},
        {l:"filter",         d:"arr → Array",        s:"filter(${1:x} => ${2:x > 0})",                               doc:"New array of elements passing predicate."},
        {l:"map",            d:"arr → Array",        s:"map(${1:x} => ${2:x})",                                       doc:"New array with each element transformed."},
        {l:"reduce",         d:"arr → any",          s:"reduce((${1:acc}, ${2:cur}) => ${3:acc + cur}, ${4:0})",       doc:"Reduces to single value left-to-right."},
        {l:"reduceRight",    d:"arr → any",          s:"reduceRight((${1:acc}, ${2:cur}) => ${3:acc + cur}, ${4:0})",  doc:"Reduces right-to-left."},
        {l:"forEach",        d:"arr → void",         s:"forEach(${1:x} => { $2 })",                                   doc:"Executes callback for each element."},
        {l:"some",           d:"arr → boolean",      s:"some(${1:x} => ${2:x > 0})",                                  doc:"True if any element passes predicate."},
        {l:"every",          d:"arr → boolean",      s:"every(${1:x} => ${2:x > 0})",                                 doc:"True if all elements pass predicate."},
        {l:"flat",           d:"arr → Array",        s:"flat(${1:Infinity})",                                          doc:"Flattens nested arrays to given depth."},
        {l:"flatMap",        d:"arr → Array",        s:"flatMap(${1:x} => ${2:[x]})",                                  doc:"Maps then flattens one level."},
        {l:"at",             d:"arr → any",          s:"at(${1:-1})",                                                  doc:"Returns element at index (supports negative)."},
        {l:"entries",        d:"arr → Iterator",     s:"entries()",                                                    doc:"Iterator of [index, value] pairs."},
        {l:"keys",           d:"arr → Iterator",     s:"keys()",                                                       doc:"Iterator of indices."},
        {l:"values",         d:"arr → Iterator",     s:"values()",                                                     doc:"Iterator of values."},
        // ── Array static ───────────────────────────────────────────
        {l:"Array.from",     d:"→ Array",            s:"Array.from(${1:iterable}${2:, x => x})",                      doc:"Creates Array from iterable or array-like."},
        {l:"Array.isArray",  d:"→ boolean",          s:"Array.isArray($1)",                                            doc:"True if value is an Array."},
        {l:"Array.of",       d:"→ Array",            s:"Array.of($1)",                                                 doc:"Creates Array from arguments."},
        // ── Map ───────────────────────────────────────────────────
        {l:"new Map",        d:"→ Map",              s:"new Map(${1:[]})",                                             doc:"Creates a new Map (key-value, any key type)."},
        {l:"map.set",        d:"Map → Map",          s:"set(${1:key}, ${2:value})",                                    doc:"Sets key-value. Returns the Map (chainable)."},
        {l:"map.get",        d:"Map → any",          s:"get($1)",                                                      doc:"Returns value for key, or undefined."},
        {l:"map.has",        d:"Map → boolean",      s:"has($1)",                                                      doc:"True if key exists."},
        {l:"map.delete",     d:"Map → boolean",      s:"delete($1)",                                                   doc:"Removes entry by key. Returns true if existed."},
        {l:"map.clear",      d:"Map → void",         s:"clear()",                                                      doc:"Removes all entries."},
        {l:"map.size",       d:"Map → number",       s:"size",                                                         doc:"Number of key-value pairs."},
        {l:"map.forEach",    d:"Map → void",         s:"forEach((${1:val}, ${2:key}) => { $3 })",                      doc:"Iterates all key-value pairs."},
        {l:"map.entries",    d:"Map → Iterator",     s:"entries()",                                                    doc:"Iterator of [key, value] pairs."},
        {l:"map.keys",       d:"Map → Iterator",     s:"keys()",                                                       doc:"Iterator of keys."},
        {l:"map.values",     d:"Map → Iterator",     s:"values()",                                                     doc:"Iterator of values."},
        // ── Set ───────────────────────────────────────────────────
        {l:"new Set",        d:"→ Set",              s:"new Set(${1:[]})",                                             doc:"Creates a new Set (unique values)."},
        {l:"set.add",        d:"Set → Set",          s:"add($1)",                                                      doc:"Adds value. Chainable."},
        {l:"set.has",        d:"Set → boolean",      s:"has($1)",                                                      doc:"True if value exists."},
        {l:"set.delete",     d:"Set → boolean",      s:"delete($1)",                                                   doc:"Removes value. Returns true if existed."},
        {l:"set.clear",      d:"Set → void",         s:"clear()",                                                      doc:"Removes all values."},
        {l:"set.size",       d:"Set → number",       s:"size",                                                         doc:"Number of elements."},
        {l:"set.forEach",    d:"Set → void",         s:"forEach(${1:v} => { $2 })",                                   doc:"Iterates all values."},
        // ── String ────────────────────────────────────────────────
        {l:"split",          d:"str → Array",        s:"split('${1:}')",                                               doc:"Splits string into array by separator."},
        {l:"trim",           d:"str → string",       s:"trim()",                                                       doc:"Removes leading & trailing whitespace."},
        {l:"trimStart",      d:"str → string",       s:"trimStart()",                                                  doc:"Removes leading whitespace."},
        {l:"trimEnd",        d:"str → string",       s:"trimEnd()",                                                    doc:"Removes trailing whitespace."},
        {l:"replace",        d:"str → string",       s:"replace(${1:/regex/g}, '${2:}')",                              doc:"Replaces first (or all with /g) match."},
        {l:"replaceAll",     d:"str → string",       s:"replaceAll('${1:old}', '${2:new}')",                           doc:"Replaces all literal occurrences."},
        {l:"match",          d:"str → Array|null",   s:"match(${1:/regex/g})",                                         doc:"Returns array of matches, or null."},
        {l:"matchAll",       d:"str → Iterator",     s:"matchAll(${1:/regex/g})",                                      doc:"Iterator of all regex matches."},
        {l:"toLowerCase",    d:"str → string",       s:"toLowerCase()",                                                doc:"Returns lowercase version."},
        {l:"toUpperCase",    d:"str → string",       s:"toUpperCase()",                                                doc:"Returns uppercase version."},
        {l:"charAt",         d:"str → string",       s:"charAt(${1:index})",                                           doc:"Character at index."},
        {l:"charCodeAt",     d:"str → number",       s:"charCodeAt(${1:index})",                                       doc:"UTF-16 code unit at index."},
        {l:"codePointAt",    d:"str → number",       s:"codePointAt(${1:index})",                                      doc:"Unicode code point at index."},
        {l:"String.fromCharCode",  d:"→ string",     s:"String.fromCharCode($1)",                                      doc:"String from UTF-16 code units."},
        {l:"String.fromCodePoint", d:"→ string",     s:"String.fromCodePoint($1)",                                     doc:"String from Unicode code points."},
        {l:"startsWith",     d:"str → boolean",      s:"startsWith('${1:str}')",                                       doc:"True if string starts with value."},
        {l:"endsWith",       d:"str → boolean",      s:"endsWith('${1:str}')",                                         doc:"True if string ends with value."},
        {l:"includes",       d:"str → boolean",      s:"includes('${1:str}')",                                         doc:"True if substring found."},
        {l:"padStart",       d:"str → string",       s:"padStart(${1:len}, '${2:0}')",                                 doc:"Pads start to reach target length."},
        {l:"padEnd",         d:"str → string",       s:"padEnd(${1:len}, '${2:0}')",                                   doc:"Pads end to reach target length."},
        {l:"repeat",         d:"str → string",       s:"repeat(${1:n})",                                               doc:"Returns string repeated n times."},
        {l:"substring",      d:"str → string",       s:"substring(${1:start}, ${2:end})",                              doc:"Characters between indices (no negatives)."},
        {l:"at",             d:"str → string",       s:"at(${1:-1})",                                                  doc:"Character at index (supports negative)."},
        // ── Math ──────────────────────────────────────────────────
        {l:"Math.max",       d:"→ number",           s:"Math.max(${1:...nums})",                                       doc:"Largest of given numbers."},
        {l:"Math.min",       d:"→ number",           s:"Math.min(${1:...nums})",                                       doc:"Smallest of given numbers."},
        {l:"Math.floor",     d:"→ number",           s:"Math.floor($1)",                                               doc:"Rounds down to nearest integer."},
        {l:"Math.ceil",      d:"→ number",           s:"Math.ceil($1)",                                                doc:"Rounds up to nearest integer."},
        {l:"Math.round",     d:"→ number",           s:"Math.round($1)",                                               doc:"Rounds to nearest integer (0.5 → up)."},
        {l:"Math.trunc",     d:"→ number",           s:"Math.trunc($1)",                                               doc:"Integer part, truncates toward zero."},
        {l:"Math.abs",       d:"→ number",           s:"Math.abs($1)",                                                 doc:"Absolute value."},
        {l:"Math.pow",       d:"→ number",           s:"Math.pow(${1:base}, ${2:exp})",                                doc:"base raised to exp. Prefer ** operator."},
        {l:"Math.sqrt",      d:"→ number",           s:"Math.sqrt($1)",                                                doc:"Square root."},
        {l:"Math.cbrt",      d:"→ number",           s:"Math.cbrt($1)",                                                doc:"Cube root."},
        {l:"Math.log",       d:"→ number",           s:"Math.log($1)",                                                 doc:"Natural logarithm (base e)."},
        {l:"Math.log2",      d:"→ number",           s:"Math.log2($1)",                                                doc:"Base-2 logarithm."},
        {l:"Math.log10",     d:"→ number",           s:"Math.log10($1)",                                               doc:"Base-10 logarithm."},
        {l:"Math.sign",      d:"→ number",           s:"Math.sign($1)",                                                doc:"Returns -1, 0, or 1."},
        {l:"Math.hypot",     d:"→ number",           s:"Math.hypot($1)",                                               doc:"sqrt(sum of squares of arguments)."},
        {l:"Math.clz32",     d:"→ number",           s:"Math.clz32($1)",                                               doc:"Leading zero bits in 32-bit int."},
        {l:"Math.PI",        d:"constant",           s:"Math.PI",                                                      doc:"π ≈ 3.14159265358979"},
        {l:"Math.E",         d:"constant",           s:"Math.E",                                                       doc:"Euler's number ≈ 2.71828"},
        {l:"Math.random",    d:"→ number",           s:"Math.random()",                                                doc:"Pseudo-random float in [0, 1)."},
        // ── Number ────────────────────────────────────────────────
        {l:"parseInt",       d:"→ number",           s:"parseInt(${1:str}, ${2:10})",                                  doc:"Parses string to integer with radix."},
        {l:"parseFloat",     d:"→ number",           s:"parseFloat($1)",                                               doc:"Parses string to float."},
        {l:"isFinite",       d:"→ boolean",          s:"isFinite($1)",                                                 doc:"True if value is finite."},
        {l:"isNaN",          d:"→ boolean",          s:"isNaN($1)",                                                    doc:"True if value is NaN."},
        {l:"Number.isInteger",       d:"→ boolean",  s:"Number.isInteger($1)",                                         doc:"True if value is an integer."},
        {l:"Number.MAX_SAFE_INTEGER",d:"constant",   s:"Number.MAX_SAFE_INTEGER",                                      doc:"2^53 − 1 = 9007199254740991"},
        {l:"Number.MIN_SAFE_INTEGER",d:"constant",   s:"Number.MIN_SAFE_INTEGER",                                      doc:"−(2^53 − 1)"},
        {l:"Number.MAX_VALUE",       d:"constant",   s:"Number.MAX_VALUE",                                             doc:"Largest positive number ≈ 1.8 × 10^308"},
        {l:"Number.POSITIVE_INFINITY",d:"constant",  s:"Number.POSITIVE_INFINITY",                                     doc:"Positive infinity."},
        {l:"Number.NEGATIVE_INFINITY",d:"constant",  s:"Number.NEGATIVE_INFINITY",                                     doc:"Negative infinity."},
        // ── Object ────────────────────────────────────────────────
        {l:"Object.keys",    d:"→ string[]",         s:"Object.keys($1)",                                              doc:"Array of own enumerable property names."},
        {l:"Object.values",  d:"→ any[]",            s:"Object.values($1)",                                            doc:"Array of own enumerable property values."},
        {l:"Object.entries", d:"→ [k,v][]",          s:"Object.entries($1)",                                           doc:"Array of own enumerable [key, value] pairs."},
        {l:"Object.assign",  d:"→ object",           s:"Object.assign(${1:target}, ${2:source})",                      doc:"Copies own enumerable props. Mutates target."},
        {l:"Object.fromEntries",d:"→ object",        s:"Object.fromEntries($1)",                                       doc:"Creates object from [key, value] pairs."},
        {l:"Object.freeze",  d:"→ object",           s:"Object.freeze($1)",                                            doc:"Makes object immutable."},
        // ── JSON ──────────────────────────────────────────────────
        {l:"JSON.parse",     d:"→ any",              s:"JSON.parse($1)",                                               doc:"Parses JSON string to value."},
        {l:"JSON.stringify", d:"→ string",           s:"JSON.stringify(${1:value}${2:, null, 2})",                     doc:"Converts value to JSON string."},
        // ── Bitwise ───────────────────────────────────────────────
        {l:">>> 0",          d:"bitwise",            s:">>> 0",                                                        doc:"Converts to unsigned 32-bit int."},
        // ── Algorithm snippets ────────────────────────────────────
        {l:"BinarySearch",   d:"snippet",
          s:"let lo = 0, hi = ${1:nums}.length - 1;\nwhile (lo <= hi) {\n  const mid = (lo + hi) >> 1;\n  if (${1:nums}[mid] === ${2:target}) return mid;\n  else if (${1:nums}[mid] < ${2:target}) lo = mid + 1;\n  else hi = mid - 1;\n}\nreturn -1;",
          doc:"Binary search on sorted array. O(log n)"},
        {l:"DFS",            d:"snippet",
          s:"const dfs = (node) => {\n  if (!node) return;\n  // process node\n  dfs(node.left);\n  dfs(node.right);\n};",
          doc:"Recursive DFS on binary tree."},
        {l:"BFS",            d:"snippet",
          s:"const queue = [${1:root}];\nwhile (queue.length) {\n  const node = queue.shift();\n  if (!node) continue;\n  // process node\n  queue.push(node.left, node.right);\n}",
          doc:"Iterative BFS on binary tree."},
        {l:"BFSGraph",       d:"snippet",
          s:"const visited = new Set([${1:start}]);\nconst queue = [${1:start}];\nwhile (queue.length) {\n  const node = queue.shift();\n  for (const neighbor of graph[node] ?? []) {\n    if (!visited.has(neighbor)) {\n      visited.add(neighbor);\n      queue.push(neighbor);\n    }\n  }\n}",
          doc:"BFS on adjacency list graph."},
        {l:"SlidingWindow",  d:"snippet",
          s:"let left = 0, best = 0;\nfor (let right = 0; right < ${1:s}.length; right++) {\n  // expand: include s[right]\n  while (/* window invalid */) {\n    // shrink\n    left++;\n  }\n  best = Math.max(best, right - left + 1);\n}\nreturn best;",
          doc:"Variable-size sliding window."},
        {l:"TwoPointers",    d:"snippet",
          s:"let left = 0, right = ${1:arr}.length - 1;\nwhile (left < right) {\n  // process arr[left], arr[right]\n  left++;\n  right--;\n}",
          doc:"Two-pointer converging template."},
        {l:"Backtrack",      d:"snippet",
          s:"const result = [];\nfunction backtrack(start, path) {\n  if (/* base case */) { result.push([...path]); return; }\n  for (let i = start; i < ${1:nums}.length; i++) {\n    path.push(${1:nums}[i]);\n    backtrack(i + 1, path);\n    path.pop();\n  }\n}\nbacktrack(0, []);\nreturn result;",
          doc:"Backtracking / subsets / permutations template."},
        {l:"DPTable",        d:"snippet",
          s:"const dp = Array.from({ length: ${1:m} + 1 }, () => new Array(${2:n} + 1).fill(0));\nfor (let i = 1; i <= ${1:m}; i++) {\n  for (let j = 1; j <= ${2:n}; j++) {\n    dp[i][j] = /* transition */;\n  }\n}\nreturn dp[${1:m}][${2:n}];",
          doc:"2D DP table template."},
        {l:"DPMemo",         d:"snippet",
          s:"const memo = new Map();\nfunction dp(${1:i}, ${2:j}) {\n  const key = `${${1:i}},${${2:j}}`;\n  if (memo.has(key)) return memo.get(key);\n  // base cases\n  const result = /* recursive case */;\n  memo.set(key, result);\n  return result;\n}",
          doc:"Top-down DP with memoization."},
        {l:"UnionFind",      d:"snippet",
          s:"const parent = Array.from({ length: ${1:n} }, (_, i) => i);\nconst rank = new Array(${1:n}).fill(0);\nconst find = (x) => parent[x] === x ? x : (parent[x] = find(parent[x]));\nconst union = (x, y) => {\n  const [px, py] = [find(x), find(y)];\n  if (px === py) return false;\n  if (rank[px] < rank[py]) parent[px] = py;\n  else if (rank[px] > rank[py]) parent[py] = px;\n  else { parent[py] = px; rank[px]++; }\n  return true;\n};",
          doc:"Union-Find with path compression + union by rank."},
        {l:"MinHeap",        d:"snippet",
          s:"class MinHeap {\n  constructor() { this.h = []; }\n  push(v) {\n    this.h.push(v);\n    let i = this.h.length - 1;\n    while (i > 0) {\n      const p = (i - 1) >> 1;\n      if (this.h[p] <= this.h[i]) break;\n      [this.h[p], this.h[i]] = [this.h[i], this.h[p]];\n      i = p;\n    }\n  }\n  pop() {\n    const top = this.h[0], last = this.h.pop();\n    if (this.h.length) {\n      this.h[0] = last;\n      let i = 0;\n      while (true) {\n        let s = i, l = 2*i+1, r = 2*i+2;\n        if (l < this.h.length && this.h[l] < this.h[s]) s = l;\n        if (r < this.h.length && this.h[r] < this.h[s]) s = r;\n        if (s === i) break;\n        [this.h[s], this.h[i]] = [this.h[i], this.h[s]];\n        i = s;\n      }\n    }\n    return top;\n  }\n  peek() { return this.h[0]; }\n  size() { return this.h.length; }\n}",
          doc:"Min-Heap (priority queue) implementation."},
        {l:"MaxHeap",        d:"snippet",
          s:"class MaxHeap {\n  constructor() { this.h = []; }\n  push(v) {\n    this.h.push(v);\n    let i = this.h.length - 1;\n    while (i > 0) {\n      const p = (i - 1) >> 1;\n      if (this.h[p] >= this.h[i]) break;\n      [this.h[p], this.h[i]] = [this.h[i], this.h[p]];\n      i = p;\n    }\n  }\n  pop() {\n    const top = this.h[0], last = this.h.pop();\n    if (this.h.length) {\n      this.h[0] = last;\n      let i = 0;\n      while (true) {\n        let s = i, l = 2*i+1, r = 2*i+2;\n        if (l < this.h.length && this.h[l] > this.h[s]) s = l;\n        if (r < this.h.length && this.h[r] > this.h[s]) s = r;\n        if (s === i) break;\n        [this.h[s], this.h[i]] = [this.h[i], this.h[s]];\n        i = s;\n      }\n    }\n    return top;\n  }\n  peek() { return this.h[0]; }\n  size() { return this.h.length; }\n}",
          doc:"Max-Heap (priority queue) implementation."},
        {l:"Trie",           d:"snippet",
          s:"class TrieNode { constructor() { this.children = {}; this.end = false; } }\nclass Trie {\n  constructor() { this.root = new TrieNode(); }\n  insert(word) {\n    let node = this.root;\n    for (const c of word) {\n      node.children[c] ??= new TrieNode();\n      node = node.children[c];\n    }\n    node.end = true;\n  }\n  search(word) {\n    let node = this._traverse(word);\n    return node?.end === true;\n  }\n  startsWith(prefix) { return this._traverse(prefix) !== null; }\n  _traverse(str) {\n    let node = this.root;\n    for (const c of str) {\n      if (!node.children[c]) return null;\n      node = node.children[c];\n    }\n    return node;\n  }\n}",
          doc:"Trie (prefix tree) with insert, search, startsWith."},
        {l:"LRUCache",       d:"snippet",
          s:"class LRUCache {\n  constructor(capacity) {\n    this.cap = capacity;\n    this.cache = new Map();\n  }\n  get(key) {\n    if (!this.cache.has(key)) return -1;\n    const val = this.cache.get(key);\n    this.cache.delete(key);\n    this.cache.set(key, val);\n    return val;\n  }\n  put(key, value) {\n    if (this.cache.has(key)) this.cache.delete(key);\n    else if (this.cache.size >= this.cap) this.cache.delete(this.cache.keys().next().value);\n    this.cache.set(key, value);\n  }\n}",
          doc:"LRU Cache using Map insertion-order."},
        {l:"Dijkstra",       d:"snippet",
          s:"// graph: Map<node, [neighbor, weight][]>\nconst dist = new Map();\nconst heap = [[0, ${1:start}]];\ndist.set(${1:start}, 0);\nwhile (heap.length) {\n  heap.sort((a, b) => a[0] - b[0]);\n  const [cost, u] = heap.shift();\n  if (cost > (dist.get(u) ?? Infinity)) continue;\n  for (const [v, w] of (graph.get(u) ?? [])) {\n    const nc = cost + w;\n    if (nc < (dist.get(v) ?? Infinity)) {\n      dist.set(v, nc);\n      heap.push([nc, v]);\n    }\n  }\n}\nreturn dist;",
          doc:"Dijkstra shortest path (simple array heap)."},
      ]
    },

    python: {
      keywords: [
        "def","class","return","if","elif","else","for","while","break","continue",
        "pass","import","from","as","with","try","except","finally","raise","lambda",
        "and","or","not","in","is","True","False","None","global","nonlocal","yield",
        "async","await","del","assert","print","input","len","range","enumerate","zip",
        "map","filter","sorted","reversed","sum","max","min","abs","any","all",
        "set","list","dict","tuple","int","str","float","bool","chr","ord","bin",
        "hex","round","type","isinstance","hasattr","getattr","setattr","open",
        "collections","heapq","bisect","itertools","functools","math","sys","deque",
      ],
      items: [
        // list
        {l:"append",          d:"list → None",        s:"append($1)",                               doc:"Appends element to end."},
        {l:"extend",          d:"list → None",        s:"extend($1)",                               doc:"Extends list by appending all items from iterable."},
        {l:"insert",          d:"list → None",        s:"insert(${1:i}, ${2:x})",                   doc:"Inserts x before index i."},
        {l:"remove",          d:"list → None",        s:"remove($1)",                               doc:"Removes first occurrence of value."},
        {l:"pop",             d:"list → item",        s:"pop(${1:-1})",                             doc:"Removes and returns item at index (default last)."},
        {l:"clear",           d:"list → None",        s:"clear()",                                  doc:"Removes all items."},
        {l:"index",           d:"list → int",         s:"index($1)",                                doc:"Index of first occurrence of value."},
        {l:"count",           d:"list → int",         s:"count($1)",                                doc:"Number of occurrences of value."},
        {l:"sort",            d:"list → None",        s:"sort(key=${1:None}, reverse=${2:False})",  doc:"Sorts in-place."},
        {l:"reverse",         d:"list → None",        s:"reverse()",                                doc:"Reverses in-place."},
        {l:"copy",            d:"list → list",        s:"copy()",                                   doc:"Returns shallow copy."},
        // dict
        {l:"get",             d:"dict → val",         s:"get(${1:key}, ${2:default})",              doc:"Returns value or default if key absent."},
        {l:"setdefault",      d:"dict → val",         s:"setdefault(${1:key}, ${2:default})",       doc:"Returns value; inserts default if key absent."},
        {l:"update",          d:"dict → None",        s:"update($1)",                               doc:"Updates dict with key-value pairs."},
        {l:"keys",            d:"dict → view",        s:"keys()",                                   doc:"View of all keys."},
        {l:"values",          d:"dict → view",        s:"values()",                                 doc:"View of all values."},
        {l:"items",           d:"dict → view",        s:"items()",                                  doc:"View of (key, value) pairs."},
        {l:"pop",             d:"dict → val",         s:"pop(${1:key}${2:, default})",              doc:"Removes and returns value for key."},
        // string
        {l:"split",           d:"str → list",         s:"split('${1: }')",                          doc:"Splits string by separator."},
        {l:"join",            d:"str → str",          s:"'${1:sep}'.join($2)",                      doc:"Joins iterable with separator string."},
        {l:"strip",           d:"str → str",          s:"strip()",                                  doc:"Removes leading/trailing whitespace."},
        {l:"lstrip",          d:"str → str",          s:"lstrip()",                                 doc:"Removes leading whitespace."},
        {l:"rstrip",          d:"str → str",          s:"rstrip()",                                 doc:"Removes trailing whitespace."},
        {l:"replace",         d:"str → str",          s:"replace('${1:old}', '${2:new}')",          doc:"Replaces all occurrences of old with new."},
        {l:"find",            d:"str → int",          s:"find('${1:sub}')",                         doc:"Index of first occurrence, or -1."},
        {l:"startswith",      d:"str → bool",         s:"startswith('${1:prefix}')",                doc:"True if string starts with prefix."},
        {l:"endswith",        d:"str → bool",         s:"endswith('${1:suffix}')",                  doc:"True if string ends with suffix."},
        {l:"lower",           d:"str → str",          s:"lower()",                                  doc:"Returns lowercase copy."},
        {l:"upper",           d:"str → str",          s:"upper()",                                  doc:"Returns uppercase copy."},
        {l:"isdigit",         d:"str → bool",         s:"isdigit()",                                doc:"True if all characters are digits."},
        {l:"isalpha",         d:"str → bool",         s:"isalpha()",                                doc:"True if all characters are alphabetic."},
        {l:"isalnum",         d:"str → bool",         s:"isalnum()",                                doc:"True if all characters are alphanumeric."},
        {l:"zfill",           d:"str → str",          s:"zfill(${1:width})",                        doc:"Pads with zeros on the left."},
        // heapq
        {l:"heapq.heappush",  d:"→ None",             s:"heapq.heappush(${1:heap}, ${2:item})",     doc:"Pushes item onto heap."},
        {l:"heapq.heappop",   d:"→ item",             s:"heapq.heappop(${1:heap})",                 doc:"Pops and returns smallest item."},
        {l:"heapq.heapify",   d:"→ None",             s:"heapq.heapify(${1:list})",                 doc:"Converts list to heap in-place. O(n)."},
        {l:"heapq.nlargest",  d:"→ list",             s:"heapq.nlargest(${1:n}, ${2:iterable})",    doc:"Returns n largest elements."},
        {l:"heapq.nsmallest", d:"→ list",             s:"heapq.nsmallest(${1:n}, ${2:iterable})",   doc:"Returns n smallest elements."},
        // collections
        {l:"collections.Counter",    d:"→ Counter",   s:"collections.Counter($1)",                  doc:"Dict subclass for counting hashable items."},
        {l:"collections.defaultdict",d:"→ defaultdict",s:"collections.defaultdict(${1:list})",      doc:"Dict with default factory."},
        {l:"collections.deque",      d:"→ deque",     s:"collections.deque(${1:[]}, maxlen=${2:None})", doc:"Double-ended queue."},
        {l:"deque.appendleft",       d:"deque → None",s:"appendleft($1)",                           doc:"Appends to left end."},
        {l:"deque.popleft",          d:"deque → item",s:"popleft()",                                doc:"Removes and returns leftmost item."},
        // bisect
        {l:"bisect.bisect_left",  d:"→ int",          s:"bisect.bisect_left(${1:a}, ${2:x})",       doc:"Leftmost index to insert x in sorted list a."},
        {l:"bisect.bisect_right", d:"→ int",          s:"bisect.bisect_right(${1:a}, ${2:x})",      doc:"Rightmost index to insert x in sorted list a."},
        {l:"bisect.insort",       d:"→ None",         s:"bisect.insort(${1:a}, ${2:x})",            doc:"Inserts x into sorted list a (maintaining order)."},
        // itertools
        {l:"itertools.product",      d:"→ iterator",  s:"itertools.product(${1:a}, repeat=${2:2})", doc:"Cartesian product of input iterables."},
        {l:"itertools.permutations", d:"→ iterator",  s:"itertools.permutations(${1:a}, ${2:r})",   doc:"r-length permutations of elements."},
        {l:"itertools.combinations", d:"→ iterator",  s:"itertools.combinations(${1:a}, ${2:r})",   doc:"r-length combinations, no repeated elements."},
        {l:"itertools.accumulate",   d:"→ iterator",  s:"itertools.accumulate(${1:a})",             doc:"Running totals (or custom function)."},
        // math
        {l:"math.gcd",    d:"→ int",                  s:"math.gcd(${1:a}, ${2:b})",                 doc:"Greatest common divisor."},
        {l:"math.lcm",    d:"→ int",                  s:"math.lcm(${1:a}, ${2:b})",                 doc:"Least common multiple (Python 3.9+)."},
        {l:"math.floor",  d:"→ int",                  s:"math.floor($1)",                           doc:"Floor division."},
        {l:"math.ceil",   d:"→ int",                  s:"math.ceil($1)",                            doc:"Ceiling division."},
        {l:"math.sqrt",   d:"→ float",                s:"math.sqrt($1)",                            doc:"Square root."},
        {l:"math.log",    d:"→ float",                s:"math.log(${1:x}${2:, base})",              doc:"Natural log, or log with given base."},
        {l:"math.inf",    d:"constant",               s:"math.inf",                                 doc:"Positive infinity."},
        // Snippets
        {l:"BinarySearch", d:"snippet",
          s:"lo, hi = 0, len(${1:nums}) - 1\nwhile lo <= hi:\n    mid = (lo + hi) // 2\n    if ${1:nums}[mid] == ${2:target}:\n        return mid\n    elif ${1:nums}[mid] < ${2:target}:\n        lo = mid + 1\n    else:\n        hi = mid - 1\nreturn -1",
          doc:"Binary search. O(log n)"},
        {l:"DFS",          d:"snippet",
          s:"def dfs(node):\n    if not node:\n        return\n    # process node\n    dfs(node.left)\n    dfs(node.right)",
          doc:"Recursive DFS on binary tree."},
        {l:"BFS",          d:"snippet",
          s:"from collections import deque\nqueue = deque([${1:root}])\nwhile queue:\n    node = queue.popleft()\n    if not node:\n        continue\n    # process node\n    queue.append(node.left)\n    queue.append(node.right)",
          doc:"Iterative BFS on binary tree."},
        {l:"UnionFind",    d:"snippet",
          s:"parent = list(range(${1:n}))\nrank = [0] * ${1:n}\n\ndef find(x):\n    if parent[x] != x:\n        parent[x] = find(parent[x])\n    return parent[x]\n\ndef union(x, y):\n    px, py = find(x), find(y)\n    if px == py: return False\n    if rank[px] < rank[py]: px, py = py, px\n    parent[py] = px\n    if rank[px] == rank[py]: rank[px] += 1\n    return True",
          doc:"Union-Find with path compression + union by rank."},
        {l:"TopologicalSort",d:"snippet",
          s:"from collections import deque\nindegree = [0] * ${1:n}\ngraph = [[] for _ in range(${1:n})]\n# build graph...\nqueue = deque(i for i in range(${1:n}) if indegree[i] == 0)\norder = []\nwhile queue:\n    u = queue.popleft()\n    order.append(u)\n    for v in graph[u]:\n        indegree[v] -= 1\n        if indegree[v] == 0:\n            queue.append(v)\nreturn order if len(order) == ${1:n} else []",
          doc:"Kahn's topological sort. Detects cycles."},
      ]
    },

    java: {
      keywords: [
        "int","long","double","float","boolean","char","byte","short","void","String",
        "public","private","protected","static","final","abstract","class","interface",
        "extends","implements","new","return","if","else","for","while","do","switch",
        "case","break","continue","try","catch","finally","throw","throws","null","true","false",
        "import","package","this","super","instanceof","ArrayList","HashMap","HashSet",
        "LinkedList","PriorityQueue","Stack","Queue","Deque","TreeMap","TreeSet",
        "Arrays","Collections","Math","Integer","Long","Character","StringBuilder","System"
      ],
      items: [
        // ArrayList
        {l:"add",              d:"List → boolean",      s:"add($1)",                                              doc:"Appends element to end."},
        {l:"add(index)",       d:"List → void",         s:"add(${1:index}, ${2:element})",                       doc:"Inserts element at index."},
        {l:"get",              d:"List → E",            s:"get(${1:index})",                                     doc:"Returns element at index."},
        {l:"set",              d:"List → E",            s:"set(${1:index}, ${2:element})",                       doc:"Replaces element. Returns old value."},
        {l:"remove",           d:"List → E",            s:"remove(${1:index})",                                  doc:"Removes element at index or by object."},
        {l:"size",             d:"→ int",               s:"size()",                                              doc:"Returns number of elements."},
        {l:"isEmpty",          d:"→ boolean",           s:"isEmpty()",                                           doc:"True if collection has no elements."},
        {l:"contains",         d:"→ boolean",           s:"contains($1)",                                        doc:"True if element exists."},
        {l:"indexOf",          d:"→ int",               s:"indexOf($1)",                                         doc:"First index of object, or -1."},
        {l:"subList",          d:"→ List",              s:"subList(${1:from}, ${2:to})",                         doc:"View of portion from (inclusive) to to (exclusive)."},
        {l:"toArray",          d:"→ Object[]",          s:"toArray()",                                           doc:"Returns array of all elements."},
        {l:"Collections.sort", d:"→ void",              s:"Collections.sort($1)",                                doc:"Sorts list in-place (natural order)."},
        {l:"Collections.reverse",d:"→ void",            s:"Collections.reverse($1)",                            doc:"Reverses list in-place."},
        {l:"Collections.max",  d:"→ T",                 s:"Collections.max($1)",                                doc:"Returns maximum element."},
        {l:"Collections.min",  d:"→ T",                 s:"Collections.min($1)",                                doc:"Returns minimum element."},
        // HashMap
        {l:"new HashMap",      d:"→ HashMap",           s:"new HashMap<>()",                                    doc:"Creates new HashMap."},
        {l:"put",              d:"Map → V",             s:"put(${1:key}, ${2:value})",                          doc:"Associates key with value. Returns old value."},
        {l:"getOrDefault",     d:"Map → V",             s:"getOrDefault(${1:key}, ${2:defaultVal})",            doc:"Returns value or default if key absent."},
        {l:"putIfAbsent",      d:"Map → V",             s:"putIfAbsent(${1:key}, ${2:value})",                  doc:"Puts only if key not already present."},
        {l:"computeIfAbsent",  d:"Map → V",             s:"computeIfAbsent(${1:key}, ${2:k -> new ArrayList<>()})", doc:"Computes value for absent key."},
        {l:"merge",            d:"Map → V",             s:"merge(${1:key}, ${2:1}, Integer::sum)",              doc:"Merges value via remapping function. Great for freq maps."},
        {l:"containsKey",      d:"Map → boolean",       s:"containsKey($1)",                                    doc:"True if key exists."},
        {l:"containsValue",    d:"Map → boolean",       s:"containsValue($1)",                                  doc:"True if value exists."},
        {l:"entrySet",         d:"Map → Set",           s:"entrySet()",                                         doc:"Set of Map.Entry pairs for iteration."},
        {l:"keySet",           d:"Map → Set",           s:"keySet()",                                           doc:"Set of all keys."},
        {l:"values",           d:"Map → Collection",    s:"values()",                                           doc:"Collection of all values."},
        // PriorityQueue
        {l:"new PriorityQueue",d:"→ PriorityQueue",     s:"new PriorityQueue<>(${1:(a, b) -> b - a})",          doc:"Min-heap by default. Pass comparator for max-heap."},
        {l:"offer",            d:"Queue → boolean",     s:"offer($1)",                                          doc:"Inserts element; returns true on success."},
        {l:"poll",             d:"Queue → E",           s:"poll()",                                             doc:"Removes and returns head; null if empty."},
        {l:"peek",             d:"Queue → E",           s:"peek()",                                             doc:"Returns head without removing; null if empty."},
        // StringBuilder
        {l:"new StringBuilder",d:"→ StringBuilder",     s:"new StringBuilder(${1:\"\"})",                      doc:"Creates mutable string."},
        {l:"sb.append",        d:"SB → SB",             s:"append($1)",                                         doc:"Appends string representation. Chainable."},
        {l:"sb.insert",        d:"SB → SB",             s:"insert(${1:offset}, $2)",                           doc:"Inserts at offset."},
        {l:"sb.deleteCharAt",  d:"SB → SB",             s:"deleteCharAt(${1:index})",                          doc:"Removes char at index."},
        {l:"sb.reverse",       d:"SB → SB",             s:"reverse()",                                         doc:"Reverses the sequence."},
        {l:"sb.toString",      d:"SB → String",         s:"toString()",                                        doc:"Returns String representation."},
        {l:"sb.charAt",        d:"SB → char",           s:"charAt(${1:index})",                                doc:"Char at index."},
        {l:"sb.length",        d:"SB → int",            s:"length()",                                          doc:"Number of chars."},
        // Arrays
        {l:"Arrays.sort",      d:"→ void",              s:"Arrays.sort($1)",                                    doc:"Sorts array in-place (natural order)."},
        {l:"Arrays.binarySearch",d:"→ int",             s:"Arrays.binarySearch(${1:arr}, ${2:key})",            doc:"Binary search on sorted array."},
        {l:"Arrays.fill",      d:"→ void",              s:"Arrays.fill(${1:arr}, ${2:val})",                    doc:"Fills array with value."},
        {l:"Arrays.copyOf",    d:"→ T[]",               s:"Arrays.copyOf(${1:arr}, ${2:newLen})",               doc:"Copies array to new length."},
        {l:"Arrays.copyOfRange",d:"→ T[]",              s:"Arrays.copyOfRange(${1:arr}, ${2:from}, ${3:to})",   doc:"Copies range of array."},
        {l:"Arrays.asList",    d:"→ List",              s:"Arrays.asList($1)",                                  doc:"Fixed-size list backed by array."},
        // Math
        {l:"Math.max",         d:"→ T",                 s:"Math.max(${1:a}, ${2:b})",                          doc:"Maximum of two values."},
        {l:"Math.min",         d:"→ T",                 s:"Math.min(${1:a}, ${2:b})",                          doc:"Minimum of two values."},
        {l:"Math.abs",         d:"→ T",                 s:"Math.abs($1)",                                       doc:"Absolute value."},
        {l:"Math.pow",         d:"→ double",            s:"Math.pow(${1:base}, ${2:exp})",                      doc:"base^exp as double."},
        {l:"Math.sqrt",        d:"→ double",            s:"Math.sqrt($1)",                                      doc:"Square root."},
        // Integer
        {l:"Integer.MAX_VALUE",d:"constant",            s:"Integer.MAX_VALUE",                                  doc:"2^31 - 1 = 2147483647"},
        {l:"Integer.MIN_VALUE",d:"constant",            s:"Integer.MIN_VALUE",                                  doc:"-2^31 = -2147483648"},
        {l:"Integer.parseInt", d:"→ int",               s:"Integer.parseInt($1)",                               doc:"Parses string to int."},
        {l:"Integer.toBinaryString",d:"→ String",       s:"Integer.toBinaryString($1)",                        doc:"Binary string representation."},
        {l:"Integer.bitCount", d:"→ int",               s:"Integer.bitCount($1)",                               doc:"Number of 1-bits (popcount)."},
        // Character
        {l:"Character.isDigit",  d:"→ boolean",         s:"Character.isDigit($1)",                              doc:"True if char is digit."},
        {l:"Character.isLetter", d:"→ boolean",         s:"Character.isLetter($1)",                             doc:"True if char is letter."},
        {l:"Character.toLowerCase",d:"→ char",          s:"Character.toLowerCase($1)",                         doc:"Lowercase char."},
        {l:"Character.toUpperCase",d:"→ char",          s:"Character.toUpperCase($1)",                         doc:"Uppercase char."},
        // Snippets
        {l:"BinarySearch",     d:"snippet",
          s:"int lo = 0, hi = ${1:nums}.length - 1;\nwhile (lo <= hi) {\n    int mid = lo + (hi - lo) / 2;\n    if (${1:nums}[mid] == ${2:target}) return mid;\n    else if (${1:nums}[mid] < ${2:target}) lo = mid + 1;\n    else hi = mid - 1;\n}\nreturn -1;",
          doc:"Binary search. O(log n)"},
        {l:"UnionFind",        d:"snippet",
          s:"int[] parent = new int[${1:n}], rank = new int[${1:n}];\nfor (int i = 0; i < ${1:n}; i++) parent[i] = i;\n\nint find(int x) {\n    return parent[x] == x ? x : (parent[x] = find(parent[x]));\n}\n\nboolean union(int x, int y) {\n    int px = find(x), py = find(y);\n    if (px == py) return false;\n    if (rank[px] < rank[py]) { int t = px; px = py; py = t; }\n    parent[py] = px;\n    if (rank[px] == rank[py]) rank[px]++;\n    return true;\n}",
          doc:"Union-Find with path compression."},
      ]
    },

    cpp: {
      keywords: [
        "int","long","double","float","bool","char","void","string","auto","const",
        "unsigned","signed","short","struct","class","public","private","protected",
        "static","virtual","override","final","inline","template","typename","namespace",
        "using","return","if","else","for","while","do","switch","case","break","continue",
        "new","delete","nullptr","true","false","sizeof","typedef","enum","union",
        "try","catch","throw","vector","map","unordered_map","set","unordered_set",
        "queue","deque","stack","priority_queue","pair","tuple","array","list","string",
        "sort","find","lower_bound","upper_bound","min","max","swap","reverse","cout","cin"
      ],
      items: [
        // vector
        {l:"push_back",        d:"vector → void",       s:"push_back($1)",                                     doc:"Appends element to end."},
        {l:"pop_back",         d:"vector → void",       s:"pop_back()",                                        doc:"Removes last element."},
        {l:"emplace_back",     d:"vector → void",       s:"emplace_back($1)",                                  doc:"Constructs element in-place at end."},
        {l:"front",            d:"→ T&",                s:"front()",                                           doc:"Reference to first element."},
        {l:"back",             d:"→ T&",                s:"back()",                                            doc:"Reference to last element."},
        {l:"size",             d:"→ size_t",            s:"size()",                                            doc:"Number of elements."},
        {l:"empty",            d:"→ bool",              s:"empty()",                                           doc:"True if no elements."},
        {l:"resize",           d:"→ void",              s:"resize(${1:n}, ${2:val})",                          doc:"Resizes to n elements."},
        {l:"reserve",          d:"→ void",              s:"reserve(${1:n})",                                   doc:"Reserves capacity (avoids reallocations)."},
        {l:"clear",            d:"→ void",              s:"clear()",                                           doc:"Removes all elements."},
        // map / unordered_map
        {l:"find",             d:"map → iterator",      s:"find($1)",                                          doc:"Returns iterator to key, or end() if not found."},
        {l:"count",            d:"map → size_t",        s:"count($1)",                                         doc:"Returns 1 if key exists, 0 otherwise."},
        {l:"insert",           d:"map → pair",          s:"insert({${1:key}, ${2:val}})",                      doc:"Inserts key-value pair."},
        {l:"erase",            d:"map → void",          s:"erase($1)",                                         doc:"Removes element by key or iterator."},
        {l:"at",               d:"map → V&",            s:"at($1)",                                            doc:"Returns reference; throws if not found."},
        // queue / deque
        {l:"push",             d:"queue → void",        s:"push($1)",                                          doc:"Adds element to back."},
        {l:"pop",              d:"queue → void",        s:"pop()",                                             doc:"Removes front element (queue) or top (stack)."},
        {l:"top",              d:"→ T&",                s:"top()",                                             doc:"Returns reference to top of stack / priority_queue."},
        // algorithms
        {l:"sort",             d:"→ void",              s:"sort(${1:v}.begin(), ${1:v}.end()${2:, comp})",     doc:"Sorts range in-place."},
        {l:"reverse",          d:"→ void",              s:"reverse(${1:v}.begin(), ${1:v}.end())",             doc:"Reverses range in-place."},
        {l:"unique",           d:"→ iterator",          s:"unique(${1:v}.begin(), ${1:v}.end())",              doc:"Removes consecutive duplicates. Use after sort."},
        {l:"lower_bound",      d:"→ iterator",          s:"lower_bound(${1:v}.begin(), ${1:v}.end(), ${2:val})", doc:"First element >= val (sorted range)."},
        {l:"upper_bound",      d:"→ iterator",          s:"upper_bound(${1:v}.begin(), ${1:v}.end(), ${2:val})", doc:"First element > val (sorted range)."},
        {l:"binary_search",    d:"→ bool",              s:"binary_search(${1:v}.begin(), ${1:v}.end(), ${2:val})", doc:"True if val exists in sorted range."},
        {l:"max_element",      d:"→ iterator",          s:"max_element(${1:v}.begin(), ${1:v}.end())",         doc:"Iterator to maximum element."},
        {l:"min_element",      d:"→ iterator",          s:"min_element(${1:v}.begin(), ${1:v}.end())",         doc:"Iterator to minimum element."},
        {l:"accumulate",       d:"→ T",                 s:"accumulate(${1:v}.begin(), ${1:v}.end(), ${2:0})",  doc:"Sum (or custom reduction) of range."},
        {l:"fill",             d:"→ void",              s:"fill(${1:v}.begin(), ${1:v}.end(), ${2:val})",      doc:"Fills range with value."},
        {l:"next_permutation", d:"→ bool",              s:"next_permutation(${1:v}.begin(), ${1:v}.end())",    doc:"Rearranges to next permutation."},
        {l:"__builtin_popcount",d:"→ int",              s:"__builtin_popcount($1)",                            doc:"Number of 1-bits (GCC built-in, int)."},
        {l:"__builtin_clz",    d:"→ int",               s:"__builtin_clz($1)",                                 doc:"Count leading zeros (GCC built-in)."},
        {l:"__gcd",            d:"→ T",                 s:"__gcd(${1:a}, ${2:b})",                             doc:"Greatest common divisor."},
        // Snippets
        {l:"BinarySearch",     d:"snippet",
          s:"int lo = 0, hi = (int)${1:nums}.size() - 1;\nwhile (lo <= hi) {\n    int mid = lo + (hi - lo) / 2;\n    if (${1:nums}[mid] == ${2:target}) return mid;\n    else if (${1:nums}[mid] < ${2:target}) lo = mid + 1;\n    else hi = mid - 1;\n}\nreturn -1;",
          doc:"Binary search. O(log n)"},
        {l:"DFS",              d:"snippet",
          s:"void dfs(TreeNode* node) {\n    if (!node) return;\n    // process\n    dfs(node->left);\n    dfs(node->right);\n}",
          doc:"Recursive DFS on binary tree."},
        {l:"BFS",              d:"snippet",
          s:"queue<TreeNode*> q;\nq.push(${1:root});\nwhile (!q.empty()) {\n    auto node = q.front(); q.pop();\n    if (!node) continue;\n    // process\n    q.push(node->left);\n    q.push(node->right);\n}",
          doc:"Iterative BFS."},
        {l:"UnionFind",        d:"snippet",
          s:"vector<int> parent(${1:n}), rnk(${1:n}, 0);\niota(parent.begin(), parent.end(), 0);\n\nfunction<int(int)> find = [&](int x) -> int {\n    return parent[x] == x ? x : parent[x] = find(parent[x]);\n};\n\nauto unite = [&](int x, int y) {\n    x = find(x); y = find(y);\n    if (x == y) return;\n    if (rnk[x] < rnk[y]) swap(x, y);\n    parent[y] = x;\n    if (rnk[x] == rnk[y]) rnk[x]++;\n};",
          doc:"Union-Find with path compression."},
      ]
    }
  };

  const LANG_MAP = {
    javascript: "javascript",
    typescript: "javascript",
    python:     "python",
    python3:    "python",
    java:       "java",
    cpp:        "cpp",
    "c++":      "cpp",
    c:          "cpp"
  };

  // ────────────────────────────────────────────────────────────────
  // REGISTRATION  — only ONE call can ever win
  // ────────────────────────────────────────────────────────────────
  function registerWithMonaco(monaco) {
    // FIX: Two-level guard.
    // `registering` is the mutex: acquired the instant we enter this function.
    // `registered`  is the permanent flag: set once Monaco providers are wired up.
    if (registered || registering) return;
    registering = true;

    try {
      const langs  = Object.keys(LANG_MAP);
      const Kind   = monaco.languages.CompletionItemKind;
      const ITRule = monaco.languages.CompletionItemInsertTextRule;

      langs.forEach(langId => {
        try {
          const handle = monaco.languages.registerCompletionItemProvider(langId, {
            // Monaco automatically calls all registered providers when the user
            // types a word character. triggerCharacters are for EXTRA non-word
            // chars (like '.') that should also open the suggest widget.
            triggerCharacters: [".", "_"],

            provideCompletionItems(model, position) {
              if (!settings.enabled) return { suggestions: [] };

              const ourLang = LANG_MAP[langId];
              if (!ourLang) return { suggestions: [] };
              const data = COMPLETIONS[ourLang];
              if (!data) return { suggestions: [] };

              const wordInfo  = model.getWordUntilPosition(position);
              const word      = wordInfo.word;
              // BUG FIX: When triggered by '.' the word is empty — still show
              // method suggestions. Only bail if the typed word is 0 chars AND
              // we weren't triggered by a character (i.e. it's a pure re-trigger).
              // We now require at least 1 char for keyword/identifier suggestions
              // but still surface items when word is empty (dot-triggered).
              if (!word && position.column <= 1) return { suggestions: [] };

              const wordLower = word.toLowerCase();
              const range = {
                startLineNumber: position.lineNumber,
                endLineNumber:   position.lineNumber,
                startColumn:     wordInfo.startColumn,
                endColumn:       wordInfo.endColumn
              };

              const suggestions = [];

              // 1. Static methods, built-ins, snippets
              for (const item of data.items) {
                if (!item.l.toLowerCase().startsWith(wordLower)) continue;
                const isSnippet = item.d === "snippet";
                suggestions.push({
                  label:           item.l,
                  kind:            isSnippet ? Kind.Snippet : Kind.Method,
                  detail:          item.d,
                  documentation:   { value: `**\`${item.l}\`**\n\n${item.doc}`, isTrusted: true },
                  insertText:      settings.insertMode === "snippet" ? item.s : item.l,
                  insertTextRules: settings.insertMode === "snippet"
                                    ? ITRule.InsertAsSnippet
                                    : 0,
                  range,
                  sortText:        isSnippet ? "z" + item.l : "a" + item.l
                });
              }

              // 2. Language keywords
              for (const kw of data.keywords) {
                if (!kw.toLowerCase().startsWith(wordLower)) continue;
                suggestions.push({
                  label:      kw,
                  kind:       Kind.Keyword,
                  detail:     "keyword",
                  insertText: kw,
                  range,
                  sortText:   "b" + kw
                });
              }

              // 3. Identifiers already typed in the editor (user variables / fn names)
              try {
                const fullText = model.getValue();
                const seen     = new Set();
                const regex    = /[a-zA-Z_$][a-zA-Z0-9_$]*/g;
                let m;
                let count = 0;
                while ((m = regex.exec(fullText)) !== null && count < 50) {
                  const w = m[0];
                  if (w === word || w.length < 2 || seen.has(w)) continue;
                  if (!w.toLowerCase().startsWith(wordLower)) continue;
                  seen.add(w);
                  count++;
                  suggestions.push({
                    label:      w,
                    kind:       Kind.Variable,
                    detail:     "in file",
                    insertText: w,
                    range,
                    sortText:   "c" + w
                  });
                }
              } catch (_) {}

              return { suggestions };
            }
          });
          disposeHandles.push(handle);
        } catch (err) {
          console.warn(`[LCI v4.1] Failed to register for ${langId}:`, err);
        }
      });

      // Mark fully registered (set BEFORE editor config so no re-entry can sneak in)
      registered = true;
      window.__lci_registered__ = true;
      monacoRef  = monaco;
      console.log("[LCI v4.1] ✅ CompletionItemProvider registered for all languages");

      // ── KEY FIX: LeetCode disables quickSuggestions in its Monaco config. ──
      // We must re-enable it on every editor instance so the suggest widget
      // actually opens when the user types.
      const LCI_EDITOR_OPTIONS = {
        quickSuggestions:          { other: true, comments: true, strings: true },
        quickSuggestionsDelay:     0,
        suggestOnTriggerCharacters: true,
        wordBasedSuggestions:      "off",   // avoid Monaco's generic word list polluting LCI's
        suggest: { showMethods: true, showFunctions: true, showKeywords: true, showSnippets: true }
      };

      // Configure all editors that already exist
      try {
        const editors = monaco.editor.getEditors?.() ?? [];
        for (const ed of editors) {
          try { ed.updateOptions(LCI_EDITOR_OPTIONS); } catch (_) {}
        }
        console.log(`[LCI v4.1] ⚙ Configured ${editors.length} existing editor(s)`);
      } catch (_) {}

      // Configure every editor created in the future (SPA navigation creates new ones)
      try {
        monaco.editor.onDidCreateEditor(ed => {
          try { ed.updateOptions(LCI_EDITOR_OPTIONS); } catch (_) {}
          console.log("[LCI v4.1] ⚙ Configured newly created editor");
        });
      } catch (_) {}

    } catch (err) {
      console.error("[LCI v4.1] Registration error:", err);
      // Release mutex so a retry can attempt again
      registered   = false;
      registering  = false;
    } finally {
      registering = false; // FIX: always release the mutex
    }
  }

  // ────────────────────────────────────────────────────────────────
  // MONACO DISCOVERY — 3 strategies, tried in order of reliability
  // ────────────────────────────────────────────────────────────────

  /**
   * Strategy 1 (PRIMARY): window.monaco
   * LeetCode currently exposes Monaco globally on problem pages.
   * Confirmed working — debug output shows "window.monaco: ✓ present".
   */
  function tryDirectMonaco() {
    if (window.monaco?.languages?.registerCompletionItemProvider) {
      registerWithMonaco(window.monaco);
      return true;
    }
    return false;
  }

  /**
   * Strategy 2 (FALLBACK): Walk DOM node's internal properties.
   * Monaco attaches the editor instance to `.monaco-editor` DOM nodes
   * via keys starting with `__`. The instance has getModel() and other
   * methods. From there we can reach the monaco namespace.
   */
  function tryEditorDOMExtraction() {
    if (registered) return true;
    const editorNode = document.querySelector(".monaco-editor");
    if (!editorNode) return false;

    for (const key of Object.getOwnPropertyNames(editorNode)) {
      if (!key.startsWith("__")) continue;
      try {
        const obj = editorNode[key];
        if (!obj?.getModel || !obj?.onDidChangeModelContent) continue;

        // The editor widget stores a reference to the monaco namespace in its
        // _modelService or _contextKeyService. Walk the service chain.
        const searchInObj = (o, depth = 0, visited = new WeakSet()) => {
          if (depth > 6 || !o || typeof o !== "object") return null;
          if (visited.has(o)) return null;
          visited.add(o);
          if (o.languages?.registerCompletionItemProvider) return o;
          for (const k of Object.getOwnPropertyNames(o)) {
            try {
              const v = o[k];
              if (!v || typeof v !== "object") continue;
              if (v.languages?.registerCompletionItemProvider) return v;
              // Recurse one more level for deeply nested monaco refs
              const found = searchInObj(v, depth + 1, visited);
              if (found) return found;
            } catch (_) {}
          }
          return null;
        };

        const monaco = searchInObj(obj);
        if (monaco) { registerWithMonaco(monaco); return true; }
      } catch (_) {}
    }
    return false;
  }

  /**
   * Strategy 3 (LAST RESORT): Scan webpack chunk globals for Monaco modules.
   */
  function tryWebpackModuleCache() {
    if (registered) return true;
    for (const key of Object.getOwnPropertyNames(window)) {
      if (!key.startsWith("webpackChunk") && !key.includes("webpack")) continue;
      try {
        const chunk = window[key];
        if (!Array.isArray(chunk)) continue;
        for (const entry of chunk) {
          if (!Array.isArray(entry)) continue;
          const mods = entry[1];
          if (!mods || typeof mods !== "object") continue;
          for (const modId of Object.keys(mods)) {
            if (!String(modId).includes("editor")) continue;
            try {
              const exports = {};
              // Webpack module factories expect (module, exports, require)
              // where `module` must be an object with an `exports` property.
              mods[modId]({ exports }, exports, () => {});
              if (exports?.languages?.registerCompletionItemProvider) {
                registerWithMonaco(exports);
                return true;
              }
            } catch (_) {}
          }
        }
      } catch (_) {}
    }
    return false;
  }

  /** Run all strategies in order, stop at first success. */
  function tryAllStrategies() {
    if (registered) return true;
    return tryDirectMonaco()
        || tryEditorDOMExtraction()
        || tryWebpackModuleCache();
  }

  // ────────────────────────────────────────────────────────────────
  // DOM OBSERVER — fires when .monaco-editor appears in the DOM
  // ────────────────────────────────────────────────────────────────
  function startDOMObserver() {
    const observer = new MutationObserver(() => {
      if (registered) { observer.disconnect(); return; }
      if (!document.querySelector(".monaco-editor")) return;

      observer.disconnect();
      // Short delay: let the editor fully initialize before we probe it
      setTimeout(() => {
        if (tryAllStrategies()) return;
        // Retry a few times with increasing delays
        let retries = 0;
        const retry = setInterval(() => {
          if (registered || ++retries > 15) { clearInterval(retry); return; }
          tryAllStrategies();
        }, 400);
      }, 300);
    });

    observer.observe(document.documentElement, { childList: true, subtree: true });
    return observer;
  }

  // ────────────────────────────────────────────────────────────────
  // SPA NAVIGATION HANDLER (LeetCode is a Next.js SPA)
  // On navigation, Monaco is re-initialized — we must re-register.
  // ────────────────────────────────────────────────────────────────
  let lastPath    = location.pathname;
  let domObserver = null;

  function onNavigation() {
    disposeHandles.forEach(h => { try { h?.dispose?.(); } catch(_){} });
    disposeHandles          = [];
    registered              = false;
    registering             = false; // reset mutex on navigation
    monacoRef               = null;
    window.__lci_registered__ = false;

    domObserver?.disconnect();
    domObserver = startDOMObserver();

    // Also try directly in case the editor is already rendered on the new page
    setTimeout(() => tryAllStrategies(), 800);
  }

  // Poll for SPA URL changes every 500ms
  setInterval(() => {
    const cur = location.pathname;
    if (cur !== lastPath) {
      lastPath = cur;
      onNavigation();
    }
  }, 500);

  // ────────────────────────────────────────────────────────────────
  // BOOT
  // ────────────────────────────────────────────────────────────────
  domObserver = startDOMObserver();

  // Try immediately — on problem pages, window.monaco is already present
  tryAllStrategies();

  // Catch-all slow poll (up to 30 seconds)
  let pollCount = 0;
  const pollId  = setInterval(() => {
    if (registered || ++pollCount > 60) { clearInterval(pollId); return; }
    tryAllStrategies();
  }, 500);

  console.log("[LCI v4.1] LeetCode IntelliSense booted ✓ (watching for Monaco)");
})();
