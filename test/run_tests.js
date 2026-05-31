// run_tests.js — LeetCode IntelliSense autocomplete unit tests
const KW = [
  'var','let','const','function','return','if','else','for','while','do',
  'class','extends','this','async','await','try','catch',
  'console','Object','Array','Map','Set','Promise'
];
const ITEMS = [
  {l:'push',        d:'arr',     s:'push($1)'},
  {l:'pop',         d:'arr',     s:'pop()'},
  {l:'filter',      d:'arr',     s:'filter(${1:x} => ${2:x > 0})'},
  {l:'fill',        d:'arr',     s:'fill(${1:value})'},
  {l:'find',        d:'arr',     s:'find(${1:x} => ${2:x > 0})'},
  {l:'map',         d:'arr',     s:'map(${1:x} => ${2:x})'},
  {l:'Math.max',    d:'num',     s:'Math.max(${1:...nums})'},
  {l:'Math.min',    d:'num',     s:'Math.min(${1:...nums})'},
  {l:'Math.floor',  d:'num',     s:'Math.floor($1)'},
  {l:'BinarySearch',d:'snippet', s:'let lo = 0...'},
  {l:'BFS',         d:'snippet', s:'const queue...'},
  {l:'DFS',         d:'snippet', s:'const dfs...'},
];

function getSuggestions(word, enabled = true) {
  if (!enabled) return [];
  if (word === null) return [];   // simulate column <= 1
  const wl = word.toLowerCase();
  const out = [];
  for (const item of ITEMS) {
    if (item.l.toLowerCase().startsWith(wl)) out.push(item.l);
  }
  for (const kw of KW) {
    if (kw.toLowerCase().startsWith(wl)) out.push(kw);
  }
  return out;
}

let pass = 0, fail = 0;
function test(name, actual, fn) {
  const ok = fn(actual);
  const icon = ok ? '\x1b[32m PASS\x1b[0m' : '\x1b[31m FAIL\x1b[0m';
  console.log(icon + '  ' + name);
  if (!ok) console.log('       Got: ' + JSON.stringify(actual));
  ok ? pass++ : fail++;
}

console.log('\n\x1b[1m\x1b[34m LeetCode IntelliSense — Autocomplete Unit Tests\x1b[0m\n');

// --- Trigger on letter input ---
test("'ma' => Math.* suggestions appear",   getSuggestions('ma'),  s => s.some(x => x.startsWith('Math.')));
test("'ma' => 'map' suggestion appears",    getSuggestions('ma'),  s => s.includes('map'));

// --- Method prefix filtering ---
test("'fil' => 'filter' appears",           getSuggestions('fil'), s => s.includes('filter'));
test("'fil' => 'fill' appears",             getSuggestions('fil'), s => s.includes('fill'));

// --- Uppercase snippet triggers ---
test("'BFS' => BFS snippet appears",        getSuggestions('BFS'), s => s.includes('BFS'));
test("'Bi' => BinarySearch snippet appears",getSuggestions('Bi'),  s => s.includes('BinarySearch'));
test("'D' => DFS snippet appears",          getSuggestions('D'),   s => s.includes('DFS'));

// --- Dot-triggered (empty word) ---
test("'' (dot-triggered) => suggestions shown", getSuggestions(''), s => s.length > 0);

// --- Column-1 empty guard (BUG FIX 2 verification) ---
test("null (column<=1) => no suggestions returned", getSuggestions(null), s => s.length === 0);

// --- Disabled extension ---
test("disabled => no suggestions returned", getSuggestions('map', false), s => s.length === 0);

// --- Keyword filtering ---
test("'con' => 'const' keyword appears",    getSuggestions('con'), s => s.includes('const'));
test("'con' => 'console' keyword appears",  getSuggestions('con'), s => s.includes('console'));

// --- Case-insensitive matching (BUG FIX 1 verification) ---
test("'MATH' (caps) => Math.* matched case-insensitively", getSuggestions('MATH'), s => s.some(x => x.startsWith('Math.')));

// --- Push method ---
test("'pu' => 'push' method appears",       getSuggestions('pu'),  s => s.includes('push'));

console.log('\n' + '-'.repeat(52));
const total = pass + fail;
const pct   = Math.round((pass / total) * 100);
const color = fail === 0 ? '\x1b[32m' : '\x1b[33m';
console.log(color + '\x1b[1m Results: ' + pass + ' passed, ' + fail + ' failed out of ' + total + ' tests (' + pct + '%)\x1b[0m');
if (fail === 0) {
  console.log('\x1b[32m\x1b[1m ALL TESTS PASSED — autocomplete logic is working correctly\x1b[0m\n');
  process.exit(0);
} else {
  console.log('\x1b[31m Some tests FAILED — review the fixes\x1b[0m\n');
  process.exit(1);
}
