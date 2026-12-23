// "Refreshing the portal keeps you signed in": the real portal screens talk to the real Worker (real SQL) in a simulated browser.
// Browser 1 signs in; browser 2 starts with the same saved storage (that is what a refresh is).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { d1, newDatabase } from './lib/d1-sqlite.mjs';
const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');

let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const tmp = path.join(os.tmpdir(), `etch_refresh_${process.pid}.mjs`);
fs.writeFileSync(tmp, fs.readFileSync('Agent/worker/URL_API.js', 'utf8'));
const worker = (await import(tmp)).default; fs.unlinkSync(tmp);

const sqlite = newDatabase();
sqlite.exec(`
  CREATE TABLE accounts (id TEXT PRIMARY KEY, username TEXT, password TEXT, name TEXT, email TEXT, contact TEXT, role TEXT, status TEXT, signature_url TEXT, display_name TEXT, avatar_url TEXT);
  CREATE TABLE app_config (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE customers (id TEXT PRIMARY KEY, name TEXT, tin TEXT, address TEXT, created_by_id TEXT, created_at TEXT);
  CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT, main_agent TEXT, main_agent_id TEXT, co_agent TEXT, co_agent_id TEXT, status TEXT, thumbnail_url TEXT, is_taxable INTEGER DEFAULT 1, created_at TEXT, invoice_number TEXT, invoice_date TEXT, due_date TEXT, customer_id TEXT);
  CREATE TABLE project_ledger (id TEXT PRIMARY KEY, project_id TEXT, type TEXT, description TEXT, amount REAL, agent_name TEXT, agent_id TEXT, receipt_url TEXT, created_at TEXT);
  CREATE TABLE quotations (id TEXT PRIMARY KEY, quotation_number TEXT, customer_name TEXT, customer_tin TEXT, customer_address TEXT, prepared_by TEXT, prepared_by_id TEXT, status TEXT, is_deleted INTEGER DEFAULT 0, created_at TEXT, payment_terms TEXT, customer_id TEXT, project_id TEXT);
  CREATE TABLE quotation_items (id TEXT PRIMARY KEY, quotation_id TEXT, description TEXT, quantity REAL, unit_cost REAL);
  INSERT INTO accounts (id, username, password, name, role, status) VALUES ('s1', 'boss', 'correct horse 123', 'Boss', 'Superuser', 'Active'), ('a1', 'ann', 'agent pass 1234', 'Ann Lee', 'Agent', 'Active');
`);
for (const f of ['001_inquiries.sql', '003_inquiries_workflow.sql', '002_site_content.sql']) sqlite.exec(fs.readFileSync('www/worker/migrations/' + f, 'utf8'));
const env = { DB: d1(sqlite), SESSION_SECRET: 'a-test-secret-value' };

function browser(storage = {}) {
  let html = fs.readFileSync('Agent/index.html', 'utf8');
  const srcs = [...html.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]);
  html = html.replace(/<script[^>]*src="https?:[^"]*"[^>]*><\/script>/g, '').replace(/<script src="js\/[^"]+"><\/script>/g, '').replace(/<link[^>]*>/g, '');
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://etch.test/' });
  const w = dom.window;
  for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
  const seen = { actions: [], authErrors: [], reloads: 0 };
  w.fetch = async (url, opts) => {
    const body = JSON.parse(opts.body);
    const out = await (await worker.fetch(new Request('https://api.test/', { method: 'POST', body: opts.body }), env)).text();
    const parsed = JSON.parse(out);
    seen.actions.push(body.action);
    if (parsed.authError) seen.authErrors.push(body.action);
    return { json: async () => parsed };
  };
  const errors = [];
  for (const s of srcs) { try { w.eval(fs.readFileSync(path.join('Agent', s), 'utf8')); } catch (e) { errors.push(`${s}: ${e.message}`); } }
  return { w, doc: w.document, seen, errors };
}
const snapshot = (w) => ({ etch_t: w.localStorage.getItem('etch_t'), etch_u: w.localStorage.getItem('etch_u') });

for (const [who, user, pass, role] of [['Superuser', 'boss', 'correct horse 123', 'Superuser'], ['Agent', 'ann', 'agent pass 1234', 'Agent']]) {
  const b1 = browser();
  ok(`${who}: the app loads with no script errors`, b1.errors.length === 0, b1.errors.join(' | '));
  await sleep(30);
  await b1.w.AuthManager.doLogin(user, pass);
  await sleep(150);
  const saved = snapshot(b1.w);
  ok(`${who}: signing in shows the app and saves a session`, !b1.doc.getElementById('appView').classList.contains('hidden') && !!saved.etch_t, JSON.stringify(saved));

  // ---- the refresh ----
  const b2 = browser(saved);
  await sleep(400);
  ok(`${who}: after a refresh the app is shown and the sign-in page is not`, !b2.doc.getElementById('appView').classList.contains('hidden') && b2.doc.getElementById('loginView').classList.contains('hidden'), 'actions: ' + b2.seen.actions.join(','));
  ok(`${who}: after a refresh the server never says "session expired"`, b2.seen.authErrors.length === 0, b2.seen.authErrors.join(','));
  ok(`${who}: after a refresh the saved session is kept (and renewed)`, !!b2.w.localStorage.getItem('etch_t'));
  ok(`${who}: after a refresh the person is still the same user with the same role`, b2.w.sessionRole === role && b2.w.sessionName.length > 0);

  // ---- and again, with the renewed session ----
  const b3 = browser(snapshot(b2.w));
  await sleep(400);
  ok(`${who}: a second refresh also keeps the person signed in`, !b3.doc.getElementById('appView').classList.contains('hidden') && b3.seen.authErrors.length === 0);
}

// a refresh with a damaged session goes to the sign-in page, calmly, and says why
const bad = browser({ etch_t: 'garbage.token', etch_u: 'boss' });
await sleep(300);
ok('a damaged saved session shows the sign-in page, with the username kept', !bad.doc.getElementById('loginView').classList.contains('hidden') && !bad.w.localStorage.getItem('etch_t') && bad.doc.getElementById('loginUser').value === 'boss');
ok('...and a message says to sign in again (not a silent logout)', /sign in again/i.test(bad.doc.getElementById('loginFeedback').textContent));

// a refresh while the server cannot be reached keeps the saved sign-in and offers Try again
const first = browser();
await sleep(30); await first.w.AuthManager.doLogin('boss', 'correct horse 123'); await sleep(150);
const net = browser(snapshot(first.w));
let down = true; const realFetch = net.w.fetch;
net.w.fetch = async (u, o) => { if (down) throw new Error('Failed to fetch'); return realFetch(u, o); };
await sleep(300);
ok('server unreachable on refresh: the saved sign-in is kept and the page offers Try again', !!net.w.localStorage.getItem('etch_t') && !!net.doc.getElementById('restoreRetry') && /Could not reach the server/.test(net.doc.getElementById('loginFeedback').textContent));
down = false;
net.doc.getElementById('restoreRetry').click();
await sleep(400);
ok('Try again signs the person straight back in once the server answers', !net.doc.getElementById('appView').classList.contains('hidden') && net.w.sessionRole === 'Superuser');

// an OLD portal server (login works but sends no session token): the person is told why a refresh will sign them out
const old = browser();
const goodFetch = old.w.fetch;
old.w.fetch = async (u, o) => { const r = await goodFetch(u, o); if (JSON.parse(o.body).action !== 'login') return r; const data = await r.json(); delete data.token; return { json: async () => data }; };
old.w.onAuthExpired = () => {}; // an old server ignores tokens, so it never answers "expired"
await sleep(30); await old.w.AuthManager.doLogin('ann', 'agent pass 1234'); await sleep(150);
ok('old server: the person can still sign in and use the app', !old.doc.getElementById('appView').classList.contains('hidden'));
ok('old server: nothing is saved, so the person is told clearly why a refresh will sign them out', !old.w.localStorage.getItem('etch_t') && /older version/.test(old.doc.getElementById('toastHost').textContent) && /URL_API\.js/.test(old.doc.getElementById('toastHost').textContent));
ok('a current server shows no such warning', !/older version/.test((first.doc.getElementById('toastHost') || { textContent: '' }).textContent));

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
