// The cheap-lookup tools (tools/q.mjs, tools/ship.sh) and the docs they depend on.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };
const q = (...a) => { const r = spawnSync('node', ['tools/q.mjs', ...a], { encoding: 'utf8' }); return { out: r.stdout, code: r.status }; };
const sh = (args, env = {}) => spawnSync('bash', ['tools/ship.sh', ...args], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });

// ---- doc ----
let r = q('doc', 'features');
ok('doc: lists the headings of a doc', r.code === 0 && /Inquiries inbox/.test(r.out) && /Website manager/.test(r.out) && r.out.split('\n').length > 10);
r = q('doc', 'features', 'inquiries', 'inbox');
ok('doc: prints only the matching section, not the whole file', r.code === 0 && /Who sees what/.test(r.out) && !/Website manager for Superusers/.test(r.out) && r.out.split('\n').length < 40);
r = q('doc', 'features', 'zzz-no-such-heading');
ok('doc: an unknown heading says so and how to list the headings', r.code === 1 && /No heading/.test(r.out) && /doc features/.test(r.out));
r = q('doc', 'nope');
ok('doc: an unknown doc name lists the names', /features/.test(r.out) && /roles/.test(r.out));
for (const n of ['deploy', 'roles', 'map', 'lessons', 'changelog', 'standards', 'plan', 'gaps']) { r = q('doc', n); ok(`doc: "${n}" has headings`, r.code === 0 && r.out.trim().length > 20); }
r = q('doc', 'roles', 'who');
ok('doc: the roles table is reachable by heading', /Superuser/.test(r.out) && /Agent/.test(r.out));
r = q('doc', 'features', 'a');
ok('doc: output is capped for a very broad search', r.out.split('\n').length <= 152);

// ---- gaps ----
r = q('gaps');
ok('gaps: lists open rows and counts', /-- \d+ open, \d+ done \(hidden\)/.test(r.out) && /OA-8/.test(r.out));
ok('gaps: finished (Done) rows are hidden but still in the file', !/^OA-1 /m.test(r.out) && /\*\*Done/.test(fs.readFileSync('docs/KNOWN-GAPS.md', 'utf8')));
r = q('gaps', 'INQ-');
ok('gaps: a filter narrows the list', /INQ-1/.test(r.out) && !/OA-8/.test(r.out) && !/WEB-2/.test(r.out));
r = q('gaps', 'OA-8');
ok('gaps: an exact ID prints the whole row', /Batch E steps/.test(r.out) && r.out.split('\n').length > 1);
ok('gaps: each line is short', q('gaps').out.split('\n').every(l => l.length < 175));

// ---- where ----
r = q('where', 'inquiries');
ok('where: finds the files for a feature', /Agent\/js\/inquiries\.js/.test(r.out) && /inquiry-detail\.js/.test(r.out));
r = q('where', 'handleGetInquiries');
ok('where: finds a function by name', /handleGetInquiries/.test(r.out));
r = q('where', 'zzzzqqq');
ok('where: no match says what to try next', /0 matches/.test(r.out) || /No match|Try other/.test(r.out));
ok('where: output is short', q('where', 'js').out.split('\n').length <= 17);

// ---- log ----
r = q('log', '3');
ok('log: the latest changes, newest last', r.out.trim().split('\n').length === 3 && r.out.trim().split('\n').every(l => /^- 20\d\d-\d\d: /.test(l)));

// ---- ship.sh ----
ok('ship.sh: valid bash', spawnSync('bash', ['-n', 'tools/ship.sh']).status === 0);
r = sh(['push']);
ok('ship.sh: push without a message explains the usage and does nothing', r.status === 2 && /usage/.test(r.stdout));
r = sh(['push', 'x']);
ok('ship.sh: push without a token explains how to give one and does nothing', r.status === 2 && /GH_TOKEN/.test(r.stdout));
r = sh([]);
ok('ship.sh: no command shows usage', r.status === 2 && /usage/.test(r.stdout));
ok('ship.sh: the token is scrubbed from any output (checked on a sample)', (() => {
  const s = spawnSync('bash', ['-c', `source <(sed -n '/^scrub()/p' tools/ship.sh); echo 'https://x-access-token:github_pat_SECRET123@github.com/a/b' | scrub`], { encoding: 'utf8' }).stdout;
  return !/SECRET123/.test(s) && /<token>/.test(s);
})());

// ---- the docs the tools and CLAUDE.md rely on ----
const claude = fs.readFileSync('CLAUDE.md', 'utf8');
ok('CLAUDE.md is short (it is read at the start of every task)', claude.length < 9500, String(claude.length));
ok('every doc named in CLAUDE.md exists', [...claude.matchAll(/`((?:docs|shared|www)\/[A-Za-z0-9_\/.-]+\.md)`/g)].every(m => fs.existsSync(m[1])), '');
ok('the moved docs exist and are not empty', ['docs/REPO-MAP.md', 'docs/ROLES.md', 'docs/LESSONS.md', 'docs/CHANGELOG.md'].every(f => fs.existsSync(f) && fs.readFileSync(f, 'utf8').length > 300));
ok('generated files are marked so git diff stays short', /CODEMAP\.md -diff/.test(fs.readFileSync('.gitattributes', 'utf8')) && /node_modules/.test(fs.readFileSync('.gitignore', 'utf8')) && /\.dev\.vars/.test(fs.readFileSync('.gitignore', 'utf8')));

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
