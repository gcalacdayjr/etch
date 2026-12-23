#!/usr/bin/env node
// Cheap lookups so nobody has to read whole files.   node tools/q.mjs help
//   doc <name> [words]   list a doc's headings, or print only the sections whose heading has all the words
//   gaps [filter]        open rows of docs/KNOWN-GAPS.md (Done rows hidden), optionally filtered
//   where <words>        which files and functions match (searches the generated code map and the where-to-look table)
//   log [n]              the latest n lines of docs/CHANGELOG.md (default 6)
import fs from 'node:fs';
import { execSync } from 'node:child_process';

const DOCS = { features: 'docs/FEATURES.md', standards: 'docs/STANDARDS.md', gaps: 'docs/KNOWN-GAPS.md', plan: 'docs/PLAN-WWW-CONTENT.md', map: 'docs/REPO-MAP.md',
  roles: 'docs/ROLES.md', deploy: 'docs/DEPLOY.md', lessons: 'docs/LESSONS.md', changelog: 'docs/CHANGELOG.md', claude: 'CLAUDE.md', readme: 'README.md' };
const MAX_LINES = 150;
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const cut = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
const [cmd = 'help', ...args] = process.argv.slice(2);
const matches = (text, words) => words.every(w => text.toLowerCase().includes(w.toLowerCase()));

function headings(lines) {
  const out = [];
  lines.forEach((l, i) => { const m = /^(#{1,4}) (.*)/.exec(l); if (m) out.push({ i, level: m[1].length, title: m[2] }); });
  return out;
}

if (cmd === 'doc') {
  const [name, ...words] = args;
  const file = DOCS[name];
  if (!file) { console.log('Docs: ' + Object.keys(DOCS).join(', ')); process.exit(name ? 1 : 0); }
  const lines = read(file).split('\n');
  const hs = headings(lines);
  const end = (h) => { const next = hs.find(x => x.i > h.i && x.level <= h.level); return next ? next.i : lines.length; };
  if (!words.length) {
    for (const h of hs) console.log(`${'  '.repeat(h.level - 1)}${h.title}  (L${h.i + 1}, ${end(h) - h.i} lines)`);
    process.exit(0);
  }
  const hit = hs.filter(h => matches(h.title, words));
  if (!hit.length) { console.log(`No heading in ${file} has all of: ${words.join(' ')}. Headings: node tools/q.mjs doc ${name}`); process.exit(1); }
  let printed = 0, shown = new Set();
  for (const h of hit) {
    if (shown.has(h.i)) continue;
    const block = lines.slice(h.i, end(h));
    for (let j = h.i; j < end(h); j++) shown.add(j); // a section inside an already printed one is not printed twice
    for (const l of block) { if (printed >= MAX_LINES) break; console.log(l); printed++; }
    if (printed >= MAX_LINES) { console.log(`... (cut at ${MAX_LINES} lines: add more words to narrow, or use: sed -n '${h.i + 1},${end(h)}p' ${file})`); break; }
  }
} else if (cmd === 'gaps') {
  const rows = read(DOCS.gaps).split('\n').filter(l => /^\| [A-Z]+-\d+ \|/.test(l));
  const done = rows.filter(l => /\*\*Done/.test(l)).length;
  const exact = args.length === 1 && rows.find(l => l.startsWith(`| ${args[0].toUpperCase()} |`));
  if (exact) { console.log(exact.split('|').map(x => x.trim()).filter(Boolean).join('\n  ')); process.exit(0); }
  const open = rows.filter(l => !/\*\*Done/.test(l) && (!args.length || matches(l, args)));
  for (const l of open) {
    const c = l.split('|').map(x => x.trim());
    const pri = (c[c.length - 2] || '').replace(/\*/g, '');
    console.log(`${c[1]}  ${/^[HML]$/.test(pri) ? '[' + pri + '] ' : ''} ${cut(c[2].replace(/\*\*/g, ''), 120)}`);
  }
  console.log(`-- ${open.length} open${args.length ? ' matching "' + args.join(' ') + '"' : ''}, ${done} done (hidden). Full row: node tools/q.mjs gaps <ID>`);
} else if (cmd === 'where') {
  if (!args.length) { console.log('Usage: node tools/q.mjs where <words>'); process.exit(1); }
  let n = 0;
  const out = [];
  for (const l of read('CLAUDE.md').split('\n')) if (l.startsWith('| ') && matches(l, args)) out.push('where-to-look: ' + cut(l, 170));
  const map = read('docs/CODEMAP.md').split('\n').filter(l => l.trim() && !l.startsWith('<') && matches(l, args)).map(l => cut(l.replace(/\s+/g, ' '), 170));
  out.push(...map.filter(l => l.startsWith('| `')), ...map.filter(l => !l.startsWith('| `'))); // file rows first, then functions
  if (!out.length) {
    const files = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(f => matches(f, args));
    out.push(...files.slice(0, 15).map(f => 'file: ' + f));
  }
  for (const l of out.slice(0, 15)) { console.log(l); n++; }
  console.log(out.length > 15 ? `-- 15 of ${out.length}: add more words` : `-- ${n} match${n === 1 ? '' : 'es'}${n ? '. One function: node tools/fn.mjs <name>' : '. Try other words, or: grep -rn "<text>" Agent www'}`);
} else if (cmd === 'log') {
  const n = Number(args[0]) || 6;
  const items = read(DOCS.changelog).split('\n').filter(l => l.startsWith('- '));
  for (const l of items.slice(-n)) console.log(cut(l, 220));
} else {
  console.log(read('tools/q.mjs').split('\n').slice(1, 7).map(l => l.replace(/^\/\/ ?/, '')).join('\n'));
}
