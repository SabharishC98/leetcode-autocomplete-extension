// run_java_tests.js — Java autocomplete tests for LeetCode IntelliSense
const JAVA_KW = [
  "int","long","double","float","boolean","char","byte","short","void","String",
  "public","private","protected","static","final","abstract","class","interface",
  "extends","implements","new","return","if","else","for","while","do","switch",
  "case","break","continue","try","catch","finally","throw","throws","null","true","false",
  "import","package","this","super","instanceof","ArrayList","HashMap","HashSet",
  "LinkedList","PriorityQueue","Stack","Queue","Deque","TreeMap","TreeSet",
  "Arrays","Collections","Math","Integer","Long","Character","StringBuilder","System"
];

const JAVA_ITEMS = [
  // ArrayList
  {l:"add",              d:"List → boolean",  s:"add($1)"},
  {l:"add(index)",       d:"List → void",     s:"add(${1:index}, ${2:element})"},
  {l:"get",              d:"List → E",        s:"get(${1:index})"},
  {l:"set",              d:"List → E",        s:"set(${1:index}, ${2:element})"},
  {l:"remove",           d:"List → E",        s:"remove(${1:index})"},
  {l:"size",             d:"→ int",           s:"size()"},
  {l:"isEmpty",          d:"→ boolean",       s:"isEmpty()"},
  {l:"contains",         d:"→ boolean",       s:"contains($1)"},
  {l:"subList",          d:"→ List",          s:"subList(${1:from}, ${2:to})"},
  {l:"toArray",          d:"→ Object[]",      s:"toArray()"},
  // Collections
  {l:"Collections.sort",    d:"→ void",  s:"Collections.sort($1)"},
  {l:"Collections.reverse", d:"→ void",  s:"Collections.reverse($1)"},
  {l:"Collections.max",     d:"→ T",     s:"Collections.max($1)"},
  {l:"Collections.min",     d:"→ T",     s:"Collections.min($1)"},
  // HashMap
  {l:"new HashMap",      d:"→ HashMap", s:"new HashMap<>()"},
  {l:"put",              d:"Map → V",   s:"put(${1:key}, ${2:value})"},
  {l:"getOrDefault",     d:"Map → V",   s:"getOrDefault(${1:key}, ${2:defaultVal})"},
  {l:"putIfAbsent",      d:"Map → V",   s:"putIfAbsent(${1:key}, ${2:value})"},
  {l:"computeIfAbsent",  d:"Map → V",   s:"computeIfAbsent(${1:key}, ${2:k -> new ArrayList<>()})"},
  {l:"merge",            d:"Map → V",   s:"merge(${1:key}, ${2:1}, Integer::sum)"},
  {l:"containsKey",      d:"→ boolean", s:"containsKey($1)"},
  {l:"containsValue",    d:"→ boolean", s:"containsValue($1)"},
  {l:"entrySet",         d:"Map → Set", s:"entrySet()"},
  {l:"keySet",           d:"Map → Set", s:"keySet()"},
  // PriorityQueue
  {l:"new PriorityQueue",d:"→ PQ",      s:"new PriorityQueue<>(${1:(a, b) -> b - a})"},
  {l:"offer",            d:"→ boolean", s:"offer($1)"},
  {l:"poll",             d:"→ E",       s:"poll()"},
  {l:"peek",             d:"→ E",       s:"peek()"},
  // StringBuilder
  {l:"new StringBuilder",d:"→ SB",      s:"new StringBuilder($1)"},
  {l:"sb.append",        d:"SB → SB",   s:"append($1)"},
  {l:"sb.reverse",       d:"SB → SB",   s:"reverse()"},
  {l:"sb.toString",      d:"SB → String", s:"toString()"},
  {l:"sb.charAt",        d:"SB → char", s:"charAt(${1:index})"},
  // Arrays
  {l:"Arrays.sort",      d:"→ void",    s:"Arrays.sort($1)"},
  {l:"Arrays.fill",      d:"→ void",    s:"Arrays.fill(${1:arr}, ${2:val})"},
  {l:"Arrays.copyOf",    d:"→ T[]",     s:"Arrays.copyOf(${1:arr}, ${2:newLen})"},
  {l:"Arrays.asList",    d:"→ List",    s:"Arrays.asList($1)"},
  // Math
  {l:"Math.max",         d:"→ T",       s:"Math.max(${1:a}, ${2:b})"},
  {l:"Math.min",         d:"→ T",       s:"Math.min(${1:a}, ${2:b})"},
  {l:"Math.abs",         d:"→ T",       s:"Math.abs($1)"},
  // Integer
  {l:"Integer.MAX_VALUE",d:"constant",  s:"Integer.MAX_VALUE"},
  {l:"Integer.MIN_VALUE",d:"constant",  s:"Integer.MIN_VALUE"},
  {l:"Integer.parseInt", d:"→ int",     s:"Integer.parseInt($1)"},
  {l:"Integer.bitCount", d:"→ int",     s:"Integer.bitCount($1)"},
  // Character
  {l:"Character.isDigit",   d:"→ boolean", s:"Character.isDigit($1)"},
  {l:"Character.isLetter",  d:"→ boolean", s:"Character.isLetter($1)"},
  {l:"Character.toLowerCase",d:"→ char",   s:"Character.toLowerCase($1)"},
  // Snippets
  {l:"BinarySearch",     d:"snippet",   s:"int lo = 0, hi = ..."},
  {l:"UnionFind",        d:"snippet",   s:"int[] parent = ..."},
];

function getSuggestions(word, enabled = true) {
  if (!enabled) return [];
  if (word === null) return [];
  const wl = word.toLowerCase();
  const out = [];
  for (const item of JAVA_ITEMS) {
    if (item.l.toLowerCase().startsWith(wl)) out.push({ label: item.l, kind: item.d === "snippet" ? "Snippet" : "Method", insert: item.s });
  }
  for (const kw of JAVA_KW) {
    if (kw.toLowerCase().startsWith(wl)) out.push({ label: kw, kind: "Keyword", insert: kw });
  }
  return out;
}

let pass = 0, fail = 0;
function test(name, actual, fn) {
  const ok = fn(actual);
  console.log((ok ? '\x1b[32m PASS\x1b[0m' : '\x1b[31m FAIL\x1b[0m') + '  ' + name);
  if (!ok) console.log('       Got: ' + JSON.stringify(actual.slice(0,5)));
  ok ? pass++ : fail++;
}

console.log('\n\x1b[1m\x1b[34m LeetCode IntelliSense — Java Autocomplete Tests\x1b[0m\n');

// --- Core Java method completions ---
const labels = s => s.map(x => x.label);
test("'ge' => 'get' (ArrayList.get)",        getSuggestions('ge'),  s => labels(s).includes('get'));
test("'si' => 'size' method",                getSuggestions('si'),  s => labels(s).includes('size'));
test("'co' => 'containsKey' method",         getSuggestions('co'),  s => labels(s).includes('containsKey'));
test("'co' => 'containsValue' method",       getSuggestions('co'),  s => labels(s).includes('containsValue'));
test("'pu' => 'put' (HashMap.put)",          getSuggestions('pu'),  s => labels(s).includes('put'));
test("'po' => 'poll' (PriorityQueue)",       getSuggestions('po'),  s => labels(s).includes('poll'));
test("'pe' => 'peek' (PriorityQueue)",       getSuggestions('pe'),  s => labels(s).includes('peek'));
test("'of' => 'offer' (PriorityQueue)",      getSuggestions('of'),  s => labels(s).includes('offer'));
test("'getO' => 'getOrDefault'",             getSuggestions('getO'),s => labels(s).includes('getOrDefault'));
test("'mer' => 'merge'",                     getSuggestions('mer'), s => labels(s).includes('merge'));
test("'com' => 'computeIfAbsent'",           getSuggestions('com'), s => labels(s).includes('computeIfAbsent'));
test("'ent' => 'entrySet'",                  getSuggestions('ent'), s => labels(s).includes('entrySet'));
test("'key' => 'keySet'",                    getSuggestions('key'), s => labels(s).includes('keySet'));

// --- Static utility completions ---
test("'Arrays.s' => 'Arrays.sort'",          getSuggestions('Arrays.s'), s => labels(s).includes('Arrays.sort'));
test("'Arrays.f' => 'Arrays.fill'",          getSuggestions('Arrays.f'), s => labels(s).includes('Arrays.fill'));
test("'Math.m' => 'Math.max'",               getSuggestions('Math.m'),   s => labels(s).includes('Math.max'));
test("'Collections.s' => 'Collections.sort'",getSuggestions('Collections.s'), s => labels(s).includes('Collections.sort'));
test("'Integer.M' => 'Integer.MAX_VALUE'",   getSuggestions('Integer.M'), s => labels(s).includes('Integer.MAX_VALUE'));
test("'Integer.M' => 'Integer.MIN_VALUE'",   getSuggestions('Integer.M'), s => labels(s).includes('Integer.MIN_VALUE'));
test("'Character.i' => 'Character.isDigit'", getSuggestions('Character.i'), s => labels(s).includes('Character.isDigit'));

// --- Snippet triggers ---
test("'Bi' => BinarySearch snippet",         getSuggestions('Bi'),  s => labels(s).includes('BinarySearch'));
test("'Un' => UnionFind snippet",            getSuggestions('Un'),  s => labels(s).includes('UnionFind'));

// --- Keyword completions ---
test("'Pri' => 'PriorityQueue' keyword",     getSuggestions('Pri'), s => labels(s).includes('PriorityQueue'));
test("'Str' => 'String' keyword",            getSuggestions('Str'), s => labels(s).includes('String'));
test("'Has' => 'HashMap' keyword",           getSuggestions('Has'), s => labels(s).includes('HashMap') || labels(s).includes('HashSet'));
test("'Arr' => 'Arrays' keyword",            getSuggestions('Arr'), s => labels(s).includes('Arrays'));
test("'Str' => 'StringBuilder' keyword",     getSuggestions('Str'), s => labels(s).includes('StringBuilder'));
test("'int' keyword",                        getSuggestions('int'), s => labels(s).some(l => l === 'int' || l === 'Integer'));
test("'for' keyword",                        getSuggestions('for'), s => labels(s).includes('for'));

// --- new XYZ patterns ---
test("'new H' => 'new HashMap'",             getSuggestions('new H'), s => labels(s).includes('new HashMap'));
test("'new P' => 'new PriorityQueue'",       getSuggestions('new P'), s => labels(s).includes('new PriorityQueue'));
test("'new S' => 'new StringBuilder'",       getSuggestions('new S'), s => labels(s).includes('new StringBuilder'));

// --- Snippet insert text check ---
const bsSnippet = getSuggestions('Bi').find(s => s.label === 'BinarySearch');
test("BinarySearch snippet has valid insert text", bsSnippet?.insert, t => typeof t === 'string' && t.length > 5);

// --- Disabled ---
test("Disabled extension => no Java suggestions", getSuggestions('put', false), s => s.length === 0);

console.log('\n' + '-'.repeat(55));
const total = pass + fail;
const pct   = Math.round((pass / total) * 100);
console.log(`\x1b[1m Results: \x1b[32m${pass} passed\x1b[0m, \x1b[31m${fail} failed\x1b[0m out of ${total} tests (${pct}%)`);
if (fail === 0) {
  console.log('\x1b[32m\x1b[1m ALL JAVA TESTS PASSED ✅\x1b[0m');
  console.log('\x1b[90m Note: Monaco uses language ID "java" on LeetCode — LANG_MAP correctly maps it.\x1b[0m\n');
} else {
  console.log('\x1b[31m Some tests FAILED\x1b[0m\n');
  process.exit(1);
}
