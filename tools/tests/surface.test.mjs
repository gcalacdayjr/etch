// Structure safety net for refactors: loads the real index.html script list in jsdom and checks
//  1. every script loads without error,
//  2. the global functions/objects the page depends on still exist (snapshot: tools/tests/surface.snapshot.json),
//  3. every element id the page had is still there,
//  4. every inline handler (onclick="fn(...)") in index.html and in the scripts' templates calls something that exists.
// After an intended change: node tools/tests/surface.test.mjs --update
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const SNAP = path.join(ROOT, 'tools/tests/surface.snapshot.json');
const update = process.argv.includes('--update');
let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };

// ---- load the app exactly as index.html does (external CDN scripts removed) ----
let html = fs.readFileSync(path.join(ROOT, 'Agent/index.html'), 'utf8');
const srcs = [...html.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]);
html = html.replace(/<script[^>]*src="https?:[^"]*"[^>]*><\/script>/g, '').replace(/<script src="js\/[^"]+"><\/script>/g, '').replace(/<link[^>]*>/g, '');
const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://etch.test/' });
const w = dom.window;
const base = new Set(Object.getOwnPropertyNames(w));
const loadErrors = [];
for (const s of srcs) {
  try { w.eval(fs.readFileSync(path.join(ROOT, 'Agent', s), 'utf8')); } catch (e) { loadErrors.push(`${s}: ${e.message}`); }
}
ok('every script loads without error', loadErrors.length === 0, loadErrors.join(' | '));

const globals = Object.getOwnPropertyNames(w).filter(k => !base.has(k)).sort();
const ids = [...w.document.querySelectorAll('[id]')].map(e => e.id).sort();
const snap = { globals, ids };

if (update) {
  fs.writeFileSync(SNAP, JSON.stringify(snap, null, 1) + '\n');
  console.log(`snapshot updated (${globals.length} globals, ${ids.length} ids)`);
  process.exit(0);
}
if (!fs.existsSync(SNAP)) { console.log('FAIL no snapshot: run node tools/tests/surface.test.mjs --update'); process.exit(1); }
const old = JSON.parse(fs.readFileSync(SNAP, 'utf8'));
const missingG = old.globals.filter(g => !globals.includes(g));
const missingI = old.ids.filter(i => !ids.includes(i));
ok('no global function/object was lost', missingG.length === 0, 'missing: ' + missingG.join(', '));
ok('no element id was lost', missingI.length === 0, 'missing: ' + missingI.join(', '));
const addedG = globals.filter(g => !old.globals.includes(g)), addedI = ids.filter(i => !old.ids.includes(i));
if (addedG.length || addedI.length) console.log(`note: new since snapshot -> globals: [${addedG.join(', ')}] ids: [${addedI.join(', ')}] (run --update to accept)`);
ok('no duplicate element ids', new Set(ids).size === ids.length, ids.filter((x, i) => ids.indexOf(x) !== i).join(', '));

// ---- inline handlers must call things that exist ----
const files = ['Agent/index.html', ...fs.readdirSync(path.join(ROOT, 'Agent/js'), { recursive: true }).filter(f => f.endsWith('.js')).map(f => 'Agent/js/' + f)];
const SKIP = new Set(['if', 'let', 'const', 'var', 'this', 'event', 'document', 'window', 'parseInt', 'parseFloat', 'Math', 'navigator', 'JSON', 'return', 'function', 'else', 'new']);
const unknown = new Set();
// Top-level `const Foo = {...}` objects are global in a browser but invisible to separate evals here: check them in the source instead.
const allJs = files.filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
const constObjects = new Set([...allJs.matchAll(/^const ([A-Z]\w*) = \{/gm)].map(m => m[1]));
for (const f of files) {
  const text = fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
  for (const m of text.matchAll(/\bon(?:click|change|input|submit|keyup|keydown)="([^"]*)"/g)) {
    const handler = m[1].replace(/\$\{[^}]*\}/g, 'X');
    for (let stmt of handler.split(';')) {
      stmt = stmt.trim().replace(/^(?:\w+\s*&&\s*)/, '');
      const c = stmt.match(/^(?:window\.)?([A-Za-z_$][\w$]*)(?:\.([A-Za-z_$][\w$]*))?\s*\(/);
      if (!c || SKIP.has(c[1])) continue;
      const [, a, b] = c;
      const target = w[a];
      const exists = b
        ? ((target && typeof target[b] === 'function') || (constObjects.has(a) && new RegExp('\\b' + b + '\\(').test(allJs)))
        : typeof target === 'function';
      if (!exists) unknown.add(`${f}: ${a}${b ? '.' + b : ''}()`);
    }
  }
}
ok('every inline handler calls an existing function', unknown.size === 0, [...unknown].join(' | '));

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
