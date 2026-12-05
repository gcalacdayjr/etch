#!/usr/bin/env node
// Generates docs/CODEMAP.md: every source file with size, purpose, and where each function / method / window starts.
// Why: a task can then read this one small file, find the exact function, and read only those lines
// (`sed -n 'START,ENDp' file`) instead of loading whole files.
//   node tools/codemap.mjs          rewrite docs/CODEMAP.md
//   node tools/codemap.mjs --check  exit 1 if docs/CODEMAP.md is out of date (used by run-tests.sh)
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'docs', 'CODEMAP.md');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const exists = (p) => fs.existsSync(path.join(ROOT, p));
const list = (dir, re) => exists(dir) ? fs.readdirSync(path.join(ROOT, dir)).filter(f => re.test(f)).sort().map(f => `${dir}/${f}`) : [];
const stat = (text) => ({ lines: text.split('\n').length - (text.endsWith('\n') ? 1 : 0), bytes: Buffer.byteLength(text) });
const tok = (bytes) => Math.round(bytes / 4);

// First descriptive comment lines of a file (after the banner)
function purpose(text) {
  const title = text.match(/<title>([^<]+)<\/title>/);
  if (title && text.trimStart().startsWith('<!doctype')) return 'Page: ' + title[1].trim();
  const out = [];
  for (const ln of text.split('\n').slice(0, 12)) {
    const m = ln.match(/^\/\/ (.*)$/) || ln.match(/^\/\*\*? ?(.*)$/) || ln.match(/^ \* (.*)$/) || ln.match(/^-- (.*)$/);
    if (!m) { if (out.length) break; else continue; }
    const t = m[1].replace(/\s*\*\/\s*$/, '').trim();
    if (!t || /={3,}/.test(t) || /^=+$/.test(t) || /^[A-Z0-9_./-]+\.(JS|GS|SQL)$/i.test(t) || /^\*\/?$/.test(t)) continue;
    out.push(t.replace(/^Domain: /, ''));
    if (out.length === 2) break;
  }
  return out.join(' ');
}

// Symbols: top-level functions, manager methods, registered modal ids, CSS sections
function symbols(file, text) {
  const L = text.split('\n');
  const syms = [];
  const add = (name, i) => syms.push({ name, line: i + 1 });
  let owner = null;
  L.forEach((l, i) => {
    let m;
    if ((m = l.match(/^(?:export )?(?:async )?function ([A-Za-z_$][\w$]*)\(/))) { add(`${m[1]}()`, i); return; }
    if ((m = l.match(/^window\.([A-Za-z_$][\w$]*) = (?:async )?function/))) { add(`${m[1]}()`, i); return; }
    if ((m = l.match(/^(?:const|let|var) ([A-Za-z_$][\w$]*) = (\{|\(|async)/)) && /^[A-Z]/.test(m[1]) && m[2] === '{') { owner = m[1]; add(`${m[1]} {}`, i); return; }
    if ((m = l.match(/^Object\.assign\((?:window\.)?([A-Z][\w$]*),\s*\{$/))) { owner = m[1]; add(`${m[1]} += {}`, i); return; }
    if (/^(\};?|\}\);)$/.test(l)) owner = null;
    if (owner && (m = l.match(/^    (?:async )?([A-Za-z_$][\w$]*)\(.*\) \{$/)) && !/^(if|for|while|switch|catch)$/.test(m[1])) add(`${owner}.${m[1]}()`, i);
    if (file.endsWith('.css') && (m = l.match(/^\/\* =+ (.+?) =+ \*\/$/))) add(`/* ${m[1]} */`, i);
    if (file.endsWith('.css') && (m = l.match(/^\/\* ={3,}$/))) { const nx = (L[i + 1] || '').replace(/^\s*|\s*$/g, ''); if (nx && !/^=+/.test(nx)) add(`/* ${nx.replace(/\*\/$/, '').trim()} */`, i); }
    if (file.includes('/modals/') && (m = l.match(/^\s*<div id="([^"]+)"/)) && /^(\s{12}|)<div id/.test(l) && (l.match(/^\s*/)[0].length <= 12)) add(`#${m[1]}`, i);
    if (file.endsWith('.sql') && (m = l.match(/^CREATE (?:UNIQUE )?INDEX IF NOT EXISTS (\w+)/))) add(m[1], i);
  });
  syms.forEach((s, k) => { s.end = (syms[k + 1] ? syms[k + 1].line - 1 : L.length - (text.endsWith('\n') ? 1 : 0)); });
  return syms;
}

function workerActions(text) {
  const out = [];
  for (const m of text.matchAll(/^\s*case '([^']+)':\s*(?:return\s+)?(?:\{|)?\s*(.*)$/gm)) {
    const h = (m[2].match(/\b(handle\w+)\(/) || [])[1] || (/NOT_AUTHORIZED/.test(m[2]) ? 'guard' : '');
    out.push(`${m[1]}${h ? ' -> ' + h : ''}`);
  }
  return out;
}

const indexHtml = read('Agent/index.html');
const loadOrder = [...indexHtml.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => 'Agent/' + m[1]);

const sections = [];
const row = (f, text) => { const s = stat(text); return { f, text, ...s }; };

const groups = [
  ['Agent frontend: scripts, in the order index.html loads them (shared globals, order matters)', loadOrder.filter(exists)],
  ['Agent frontend: shell and styles', ['Agent/index.html', 'Agent/styles.css', 'Agent/sw.js'].filter(exists)],
  ['Shared services (used by every project)', ['shared/gas/code.gs'].filter(exists)],
  ['Agent backend (Cloudflare Worker + D1)', ['Agent/worker/URL_API.js', ...list('Agent/worker/migrations', /\.sql$/)].filter(exists)],
  ['Public website: customer-facing www site (own subdomain, no build step)', [...list('www', /\.html$/), 'www/css/styles.css', ...list('www/js/lib', /\.js$/), ...list('www/js', /\.js$/), ...list('www/data', /\.js$/), 'www/worker/inquiry-api.js', ...list('www/worker/migrations', /\.sql$/)].filter(exists)],
  ['Messenger bot (separate Worker)', ['ai-messenger-bot/src/index.js', ...['webhook', 'ai', 'messenger', 'state'].flatMap(d => list(`ai-messenger-bot/src/modules/${d}`, /\.js$/))].filter(exists)],
  ['Tests and tools', [...list('tools/tests', /\.(mjs|sh)$/), 'tools/codemap.mjs'].filter(exists)],
  ['Docs', ['CLAUDE.md', 'README.md', 'Agent/README.md', ...list('docs', /\.md$/).filter(f => f !== 'docs/CODEMAP.md')].filter(exists)],
];

if (process.argv.includes('--json')) {
  const all = [];
  for (const [, files] of groups) for (const f of files) {
    if (!/\.(js|mjs|css|sql|gs)$/.test(f) || /^tools\//.test(f)) continue;
    const t = read(f);
    for (const sy of symbols(f, t)) all.push({ file: f, name: sy.name, start: sy.line, end: sy.end });
  }
  console.log(JSON.stringify(all));
  process.exit(0);
}

let md = `# Code map

Generated by \`node tools/codemap.mjs\` (checked by \`run-tests.sh\`). Do not edit by hand.

**How to use it:** find the file or function below, then read only those lines, for example \`sed -n '70,90p' Agent/js/dashboard.js\`.
Never open a whole file just to change one function. \`~tok\` is roughly bytes / 4.

`;

for (const [title, files] of groups) {
  md += `## ${title}\n\n| file | lines | ~tok | what it is |\n|---|---:|---:|---|\n`;
  const rows = files.map(f => row(f, read(f)));
  for (const r of rows) md += `| \`${r.f}\` | ${r.lines} | ${tok(r.bytes)} | ${purpose(r.text).replace(/\|/g, '/')} |\n`;
  md += '\n';
  for (const r of rows) {
    const syms = /\.(js|mjs|css|sql|gs)$/.test(r.f) && !/^tools\//.test(r.f) ? symbols(r.f, r.text) : [];
    const actions = r.f === 'Agent/worker/URL_API.js' ? workerActions(r.text) : [];
    if (!syms.length && !actions.length) continue;
    md += `<details><summary><code>${r.f}</code></summary>\n\n`;
    if (actions.length) md += `Worker actions: ${actions.map(a => '`' + a + '`').join(', ')}\n\n`;
    md += syms.map(s => `- \`${s.name}\` L${s.line}${s.end > s.line ? '-' + s.end : ''}`).join('\n') + '\n\n</details>\n\n';
  }
}
md = md.replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';

if (process.argv.includes('--check')) {
  const cur = exists('docs/CODEMAP.md') ? read('docs/CODEMAP.md') : '';
  if (cur !== md) { console.log('FAIL docs/CODEMAP.md is out of date: run `node tools/codemap.mjs` and commit it'); process.exit(1); }
  console.log('code map is up to date');
} else {
  fs.writeFileSync(OUT, md);
  console.log(`wrote docs/CODEMAP.md (${stat(md).lines} lines, ~${tok(stat(md).bytes)} tokens)`);
}
