#!/usr/bin/env node
// Print just one function / method / window from the code, so a task never has to open a whole file.
//   node tools/fn.mjs saveProjectCustomer        every symbol whose name contains it (up to 3), with its code
//   node tools/fn.mjs DashboardManager.switchTab exact "Owner.method"
//   node tools/fn.mjs '#fixedCostModal'          a window's markup
//   node tools/fn.mjs --find openLedger          just list where matches are (no code)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const findOnly = args.includes('--find');
const query = args.filter(a => a !== '--find')[0];
if (!query) { console.log('usage: node tools/fn.mjs <name> [--find]'); process.exit(2); }

const all = JSON.parse(execFileSync('node', [path.join(ROOT, 'tools/codemap.mjs'), '--json'], { encoding: 'utf8' }));
const q = query.toLowerCase();
const norm = (n) => n.replace(/\(\)$/, '').replace(/ \{\}$/, '');
let hits = all.filter(s => norm(s.name).toLowerCase() === q || norm(s.name).toLowerCase().endsWith('.' + q));
if (!hits.length) hits = all.filter(s => s.name.toLowerCase().includes(q));
if (!hits.length) { console.log(`no symbol matches "${query}". Try: grep -n "${query}" docs/CODEMAP.md`); process.exit(1); }

for (const h of hits.slice(0, findOnly ? 50 : 3)) {
  console.log(`${h.file}:${h.start}-${h.end}  ${h.name}`);
  if (findOnly) continue;
  const lines = fs.readFileSync(path.join(ROOT, h.file), 'utf8').replace(/\r\n/g, '\n').split('\n').slice(h.start - 1, h.end);
  console.log(lines.slice(0, 140).join('\n') + (lines.length > 140 ? `\n... (${lines.length - 140} more lines: sed -n '${h.start + 140},${h.end}p' ${h.file})` : '') + '\n');
}
if (hits.length > 3 && !findOnly) console.log(`(${hits.length - 3} more matches; use --find to list them)`);
