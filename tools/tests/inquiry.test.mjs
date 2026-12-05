// Tests for the public inquiry Worker (www/worker/inquiry-api.js) with a mocked D1 and mocked outside calls.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };

const src = fs.readFileSync('www/worker/inquiry-api.js', 'utf8') + '\nexport { validateInquiry };\n';
const tmp = path.join(os.tmpdir(), `etch_inq_${process.pid}.mjs`);
fs.writeFileSync(tmp, src);
const mod = await import(tmp);
fs.unlinkSync(tmp);
const worker = mod.default;

const ORIGIN = 'https://www.etchsignage.com';
const future = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
const good = { name: ' Ann Lee ', email: 'ann@example.com', contact: '0917 123 4567', product: 'Brass Markers and Plaques', material: 'Brass',
  quantity: '2', deliveryDate: future, notes: 'hello', consent: true, website: '' };

function mockDb({ recent = 0, agents = [], failInsert = null } = {}) {
  const log = { inserts: [], selects: [], attempts: 0, agentQueries: 0 };
  return {
    log,
    prepare: (sql) => ({
      all: async () => { if (/FROM accounts/.test(sql)) { log.agentQueries++; log.agentSql = sql; return { results: agents }; } return { results: [] }; },
      bind: (...a) => ({
        first: async () => { log.selects.push({ sql, a }); return { n: recent }; },
        run: async () => {
          log.attempts++;
          if (failInsert && log.attempts === 1) throw new Error(failInsert);
          log.inserts.push({ sql, a }); return { meta: { changes: 1 } };
        },
      }),
    }),
  };
}

let outside = [];
function mockFetch(handlers = {}) {
  outside = [];
  globalThis.fetch = async (url, opts) => {
    outside.push({ url: String(url), opts });
    for (const [needle, fn] of Object.entries(handlers)) if (String(url).includes(needle)) return fn(url, opts);
    return { ok: true, json: async () => ({}) };
  };
}

async function call(body, { env = {}, headers = {}, method = 'POST', raw } = {}) {
  const db = env.DB || mockDb();
  const waits = [];
  const req = new Request('https://api.test/', { method, headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'CF-Connecting-IP': '203.0.113.7', ...headers }, body: method === 'POST' ? (raw !== undefined ? raw : JSON.stringify(body)) : undefined });
  const res = await worker.fetch(req, { ...env, DB: db }, { waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  let json = null; try { json = JSON.parse(await res.text()); } catch (e) { /* not json */ }
  return { res, json, db };
}

mockFetch();

// ---------- happy path ----------
let r = await call(good);
ok('valid request is accepted (201) with a reference', r.res.status === 201 && r.json.success && /^INQ-[0-9A-F]{8}$/.test(r.json.id), JSON.stringify(r.json));
ok('exactly one row is stored', r.db.log.inserts.length === 1);
const bound = r.db.log.inserts[0].a;
ok('name is trimmed and quantity stored as a number', bound[1] === 'Ann Lee' && bound[10] === 2, JSON.stringify(bound));
ok('only a scrambled network address is stored, never the raw one', /^[0-9a-f]{32}$/.test(bound[14]) && !bound.includes('203.0.113.7'));
ok('no referrer typed: no agent lookup and nobody assigned', r.db.log.agentQueries === 0 && bound[15] === null && bound[16] === null);
ok('allowed origin gets a CORS header', r.res.headers.get('Access-Control-Allow-Origin') === ORIGIN);
ok('responses are not cached', r.res.headers.get('Cache-Control') === 'no-store');

// ---------- "Referred by" assigns the inquiry to an active agent ----------
const agents = [{ id: 'a2', name: 'Bob Reyes', display_name: null, username: 'bob' }, { id: 'a1', name: 'Ann Lee', display_name: 'Ann L.', username: 'ann' }];
r = await call({ ...good, referredBy: '  ann l. ' }, { env: { DB: mockDb({ agents }) } });
let rb = r.db.log.inserts[0].a;
ok('referrer matched by name (any capitals): stored under the agent\'s proper name and assigned to them', r.res.status === 201 && rb[4] === 'Ann L.' && rb[15] === 'a1' && rb[16] === 'a1', JSON.stringify(rb));
ok('only active agents are looked up', /role = 'Agent'/.test(r.db.log.agentSql) && /status = 'Active'/.test(r.db.log.agentSql));
r = await call({ ...good, referredBy: 'Bob Reyes' }, { env: { DB: mockDb({ agents }) } });
ok('an agent without a display name is matched by their name', r.db.log.inserts[0].a[15] === 'a2');
r = await call({ ...good, referredBy: 'Somebody Else' }, { env: { DB: mockDb({ agents }) } });
rb = r.db.log.inserts[0].a;
ok('a name that is not on the list is kept as written and assigned to nobody (no lost lead)', r.res.status === 201 && rb[4] === 'Somebody Else' && rb[15] === null && rb[16] === null);

// ---------- migration 003 not run yet: the request must still be saved ----------
r = await call(good, { env: { DB: mockDb({ failInsert: 'table inquiries has no column named referred_agent_id' }) } });
ok('missing new columns: falls back to the old insert and still saves (201)', r.res.status === 201 && r.db.log.attempts === 2 && r.db.log.inserts.length === 1 && r.db.log.inserts[0].a.length === 15);
console.error = () => {}; // the next test makes the database fail on purpose
r = await call(good, { env: { DB: mockDb({ failInsert: 'database is locked' }) } });
ok('any other database error is a server error (500), not silently swallowed', r.res.status === 500 && r.json.success === false);

// ---------- bots, bad input, wrong origin ----------
r = await call({ ...good, website: 'http://spam.example' });
ok('filled honeypot: looks like success but nothing is stored', r.res.status === 200 && r.json.success && r.db.log.inserts.length === 0);
r = await call({ ...good, email: 'nope', quantity: 0 });
ok('invalid fields: 400 with field messages, nothing stored', r.res.status === 400 && r.json.errors.email && r.json.errors.quantity && r.db.log.inserts.length === 0);
r = await call({ ...good, consent: false });
ok('consent is required', r.res.status === 400 && r.json.errors.consent);
r = await call(null, { raw: '{not json' });
ok('broken JSON: 400', r.res.status === 400);
r = await call(null, { raw: '[1,2]' });
ok('JSON that is not an object: 400', r.res.status === 400);
r = await call(good, { headers: { 'content-length': String(9 * 1024 * 1024) } });
ok('oversized body: 413', r.res.status === 413);
r = await call(good, { headers: { Origin: 'https://evil.example' } });
ok('a browser on another website is refused (403) and nothing stored', r.res.status === 403 && r.db.log.inserts.length === 0 && !r.res.headers.get('Access-Control-Allow-Origin'));
r = await call(good, { headers: { Origin: '' } });
ok('requests without an Origin (tools) still go through the other checks', r.res.status === 201);
r = await call(null, { method: 'GET' });
ok('GET on an unknown path is 404 (the public reads are /catalog and /logo)', r.res.status === 404);
r = await call(null, { method: 'PUT' });
ok('other methods are not allowed (405)', r.res.status === 405);
r = await call(null, { method: 'OPTIONS' });
ok('preflight from the site: 204 with CORS', r.res.status === 204 && r.res.headers.get('Access-Control-Allow-Origin') === ORIGIN && /POST/.test(r.res.headers.get('Access-Control-Allow-Methods')));
r = await call(null, { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } });
ok('preflight from another site: no CORS permission', !r.res.headers.get('Access-Control-Allow-Origin'));
r = await call(good, { env: { ALLOWED_ORIGINS: 'https://staging.pages.dev, https://www.etchsignage.com' }, headers: { Origin: 'https://staging.pages.dev' } });
ok('ALLOWED_ORIGINS can list several sites (staging)', r.res.status === 201 && r.res.headers.get('Access-Control-Allow-Origin') === 'https://staging.pages.dev');

// ---------- rate limit ----------
r = await call(good, { env: { DB: mockDb({ recent: 5 }) } });
ok('5 requests in the last hour from one address: 429, nothing stored', r.res.status === 429 && r.json.success === false);
r = await call(good, { env: { DB: mockDb({ recent: 4 }) } });
ok('4 recent requests are still fine', r.res.status === 201);
const sel = r.db.log.selects[0];
ok('rate limit looks at a one-hour window', sel.a[1] === '-60 minutes' && /ip_hash = \?/.test(sel.sql));

// ---------- Turnstile ----------
mockFetch({ siteverify: async () => ({ ok: true, json: async () => ({ success: true }) }) });
r = await call(good, { env: { TURNSTILE_SECRET: 's3cret' } });
ok('secret set but no token: 403, no outside call needed', r.res.status === 403 && r.db.log.inserts.length === 0);
r = await call({ ...good, turnstileToken: 'tok123' }, { env: { TURNSTILE_SECRET: 's3cret' } });
const verify = outside.find(o => o.url.includes('siteverify'));
ok('valid token: accepted', r.res.status === 201);
ok('the check sends the secret, the token and the visitor address', verify && String(verify.opts.body).includes('secret=s3cret') && String(verify.opts.body).includes('response=tok123') && String(verify.opts.body).includes('203.0.113.7'));
mockFetch({ siteverify: async () => ({ ok: true, json: async () => ({ success: false }) }) });
r = await call({ ...good, turnstileToken: 'bad' }, { env: { TURNSTILE_SECRET: 's3cret' } });
ok('token rejected by Cloudflare: 403', r.res.status === 403 && r.db.log.inserts.length === 0);
mockFetch({ siteverify: async () => { throw new Error('network'); } });
r = await call({ ...good, turnstileToken: 'x' }, { env: { TURNSTILE_SECRET: 's3cret' } });
ok('if the check cannot be reached the request is refused, not let through', r.res.status === 403);

// ---------- picture ----------
const png = 'data:image/png;base64,' + Buffer.from('tiny image bytes').toString('base64');
mockFetch({ 'script.test': async () => ({ ok: true, json: async () => ({ success: true, fileUrl: 'https://drive.test/file/1' }) }) });
r = await call({ ...good, image: png }, { env: { GAS_URL: 'https://script.test/exec' } });
ok('picture is uploaded and its link is stored', r.res.status === 201 && r.json.imageSaved === true && r.db.log.inserts[0].a.includes('https://drive.test/file/1'));
const up = JSON.parse(outside.find(o => o.url.includes('script.test')).opts.body);
ok('upload goes to www/Inquiries with the reference in the name', up.action === 'uploadFile' && JSON.stringify(up.data.folderPath) === '["www","Inquiries"]' && /^Inquiry_INQ-/.test(up.data.fileName));
ok('no secret is sent while GAS_SECRET is not configured', up.secret === undefined);
r = await call({ ...good, image: png }, { env: { GAS_URL: 'https://script.test/exec', GAS_SECRET: 'shared-secret' } });
ok('the shared secret is sent to the file service once it is configured', JSON.parse(outside.filter(o => o.url.includes('script.test')).pop().opts.body).secret === 'shared-secret');
mockFetch({ 'script.test': async () => { throw new Error('down'); } });
r = await call({ ...good, image: png }, { env: { GAS_URL: 'https://script.test/exec' } });
ok('if the upload fails the request is still saved (no lost lead), flagged imageSaved:false', r.res.status === 201 && r.json.imageSaved === false && r.db.log.inserts.length === 1);
r = await call({ ...good, image: png }, {});
ok('no uploader configured: still saved', r.res.status === 201 && r.json.imageSaved === false);
r = await call({ ...good, image: 'data:text/html;base64,PGI+' });
ok('a non-image upload is refused (400)', r.res.status === 400 && r.json.errors.image);
r = await call({ ...good, image: 'data:image/png;base64,' + 'A'.repeat(Math.ceil((5 * 1024 * 1024 + 10) * 4 / 3)) });
ok('a picture over 5 MB is refused (413)', r.res.status === 413 && r.db.log.inserts.length === 0);

// ---------- owner alert ----------
mockFetch({ 'graph.facebook.com': async () => ({ ok: true, json: async () => ({}) }) });
r = await call(good, { env: { PAGE_ACCESS_TOKEN: 'PAT', OWNER_PSID: '999' } });
const g = outside.find(o => o.url.includes('graph.facebook.com'));
const gm = g && JSON.parse(g.opts.body);
ok('owner is alerted on Messenger with the reference and the request', gm && gm.recipient.id === '999' && gm.message.text.includes(r.json.id) && gm.message.text.includes('Brass Markers and Plaques'));
ok('the alert is marked as a bot message so the chat bot ignores the echo', gm && gm.message.metadata === 'BOT_REPLY');
mockFetch({ 'graph.facebook.com': async () => ({ ok: true, json: async () => ({}) }) });
r = await call({ ...good, referredBy: 'Ann L.' }, { env: { PAGE_ACCESS_TOKEN: 'PAT', OWNER_PSID: '999', DB: mockDb({ agents }) } });
ok('the alert says who the customer was referred by', JSON.parse(outside.find(o => o.url.includes('graph.facebook.com')).opts.body).message.text.includes('Referred by: Ann L.'));
console.warn = () => {}; // the next test fails the alert on purpose
mockFetch({ 'graph.facebook.com': async () => { throw new Error('meta down'); } });
r = await call(good, { env: { PAGE_ACCESS_TOKEN: 'PAT', OWNER_PSID: '999' } });
ok('a failed alert never fails the customer request', r.res.status === 201);
mockFetch();
r = await call(good);
ok('no alert settings: no Meta call', !outside.some(o => o.url.includes('graph.facebook.com')));

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
