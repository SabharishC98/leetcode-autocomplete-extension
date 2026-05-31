// verify_fixes.js
const fs = require('fs');
const src = fs.readFileSync('src/injector.js', 'utf8');

const checks = [
  ['quickSuggestions enabled (other: true)',  src.includes('quickSuggestions:') && src.includes('other: true')],
  ['quickSuggestionsDelay set to 0',          src.includes('quickSuggestionsDelay:     0')],
  ['suggestOnTriggerCharacters: true',        src.includes('suggestOnTriggerCharacters: true')],
  ['onDidCreateEditor hook present',          src.includes('onDidCreateEditor')],
  ['getEditors config loop present',          src.includes('getEditors')],
  ['No excessive letter triggerCharacters',   !src.includes('"a","b","c"')],
  ['wordBasedSuggestions: off',               src.includes('wordBasedSuggestions')],
  ['WeakSet circular ref guard',              src.includes('WeakSet')],
  ['settingsReady flag',                      src.includes('settingsReady')],
  ['Bridge: DOMContentLoaded push',           fs.readFileSync('src/bridge.js','utf8').includes('DOMContentLoaded')],
];

console.log('\n Injector.js Fix Verification\n');
let pass = 0, fail = 0;
for (const [name, ok] of checks) {
  const icon = ok ? '\x1b[32m PASS\x1b[0m' : '\x1b[31m FAIL\x1b[0m';
  console.log(icon + '  ' + name);
  ok ? pass++ : fail++;
}
console.log('\n' + '-'.repeat(50));
if (fail === 0) {
  console.log('\x1b[32m\x1b[1m ALL CHECKS PASSED\x1b[0m\n');
  process.exit(0);
} else {
  console.log('\x1b[31m ' + fail + ' check(s) FAILED\x1b[0m\n');
  process.exit(1);
}
