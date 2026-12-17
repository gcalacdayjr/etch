// Portal Worker: the inquiries inbox actions, tested against REAL SQL (SQLite) with the real migrations.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { d1, newDatabase } from './lib/d1-sqlite.mjs';

let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };

const src = fs.readFileSync('Agent/worker/URL_API.js', 'utf8') + '\nexport { signToken };\n';
const tmp = path.join(os.tmpdir(), `etch_inq_portal_${process.pid}.mjs`);
fs.writeFileSync(tmp, src);
const mod = await import(tmp); fs.unlinkSync(tmp);
const worker = mod.default;

const SECRET = 'test-secret-value';
function buildDb({ migrations = true } = {}) {
  const sqlite = newDatabase();
  sqlite.exec(`
    CREATE TABLE accounts (id TEXT PRIMARY KEY, username TEXT, password TEXT, name TEXT, email TEXT, contact TEXT, role TEXT, status TEXT, display_name TEXT);
    CREATE TABLE customers (id TEXT PRIMARY KEY, name TEXT, tin TEXT, address TEXT, created_by_id TEXT, created_at TEXT);
    CREATE TABLE quotations (id TEXT PRIMARY KEY, quotation_number TEXT, customer_name TEXT, customer_tin TEXT, customer_address TEXT, prepared_by TEXT, prepared_by_id TEXT, status TEXT, is_deleted INTEGER DEFAULT 0, created_at TEXT, payment_terms TEXT, customer_id TEXT);
    CREATE TABLE quotation_items (id TEXT PRIMARY KEY, quotation_id TEXT, description TEXT, quantity REAL, unit_cost REAL);
    INSERT INTO accounts (id, username, name, display_name, role, status) VALUES
      ('s1', 'boss', 'Boss', NULL, 'Superuser', 'Active'), ('a1', 'ann', 'Ann Lee', 'Ann L.', 'Agent', 'Active'),
      ('a2', 'bob', 'Bob Reyes', NULL, 'Agent', 'Active'), ('a3', 'cat', 'Cat', NULL, 'Agent', 'New');
  `);
  if (migrations) {
    for (const f of ['001_inquiries.sql', '003_inquiries_workflow.sql']) sqlite.exec(fs.readFileSync('www/worker/migrations/' + f, 'utf8'));
    const ins = sqlite.prepare("INSERT INTO inquiries (id, name, email, contact, company, product, material, quantity, status, assigned_agent_id, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    ins.run('11111111-aaaa', 'Ivy Unassigned', 'ivy@x.test', '0917 111 1111', 'Ivy Co', 'Brass Markers', 'Brass', 2, 'New', null, 'wants a plaque', '2026-12-01 10:00:00');
    ins.run('22222222-aaaa', 'Ann Customer', 'anncust@x.test', '0917 222 2222', null, 'Panaflex Signage', 'Panaflex', 1, 'New', 'a1', null, '2026-12-02 10:00:00');
    ins.run('33333333-aaaa', 'Bob Customer', 'bobcust@x.test', '0917 333 3333', 'Bob Corp', 'Acrylic Letters', 'Acrylic', 5, 'Contacted', 'a2', null, '2026-12-03 10:00:00');
    ins.run('44444444-aaaa', 'Quoted Person', 'q@x.test', '0917 444 4444', null, 'Vinyl Stickers', 'Vinyl', 10, 'Quoted', 'a1', null, '2026-12-04 10:00:00');
    ins.run('55555555-aaaa', 'Spam Person', 'spam@x.test', '0917 555 5555', null, 'Whatever', 'Brass', 1, 'Spam', null, null, '2026-12-05 10:00:00');
    ins.run('66666666-aaaa', '100% Won_Deal', 'won@x.test', '0917 666 6666', null, 'Stainless', 'Stainless Steel', 3, 'Won', 'a2', null, '2026-12-06 10:00:00');
  }
  return { sqlite, db: d1(sqlite) };
}

const env = (db) => ({ DB: db, SESSION_SECRET: SECRET });
const tok = async (uid, role, name) => mod.signToken({ SESSION_SECRET: SECRET }, { uid, role, name });
const T = { s1: await tok('s1', 'Superuser', 'Boss'), a1: await tok('a1', 'Agent', 'Ann L.'), a2: await tok('a2', 'Agent', 'Bob Reyes') };
const call = async (db, action, data = {}, token) => {
  const res = await worker.fetch(new Request('https://x.test/', { method: 'POST', body: JSON.stringify({ action, data, token }) }), env(db));
  return JSON.parse(await res.text());
};
const refs = (r) => (r.data ? r.data.inquiries : []).map(i => i.id.slice(0, 1)).join('');

let { sqlite, db } = buildDb();

// ---------- who sees what ----------
let r = await call(db, 'getInquiries', {}, T.s1);
ok('Superuser: sees all 6, newest first', r.success && refs(r) === '654321', refs(r));
r = await call(db, 'getInquiries', {}, T.a1);
ok('Agent: sees own plus unassigned (not other agents\' inquiries)', refs(r) === '5421', refs(r));
r = await call(db, 'getInquiries', {}, T.a2);
ok('another Agent sees theirs plus unassigned', refs(r) === '6531', refs(r));
r = await call(db, 'getInquiries', { tab: 'new' }, T.a1);
ok('tab New', refs(r) === '21', refs(r));
r = await call(db, 'getInquiries', { tab: 'mine' }, T.a1);
ok('tab Mine: assigned to me and still open', refs(r) === '42', refs(r));
r = await call(db, 'getInquiries', { tab: 'closed' }, T.a1);
ok('tab Closed: Won, Lost or Spam that I may see', refs(r) === '5', refs(r));
r = await call(db, 'getInquiries', { tab: 'closed' }, T.s1);
ok('Superuser tab Closed', refs(r) === '65', refs(r));
r = await call(db, 'getInquiries', { tab: 'mine' }, T.s1);
ok('Superuser tab Mine: only those assigned to them (none)', refs(r) === '', refs(r));
r = await call(db, 'getInquiries', { tab: 'nonsense' }, T.a1);
ok('unknown tab behaves like All', refs(r) === '5421');
r = await call(db, 'getInquiries', { limit: 2 }, T.s1);
ok('paging: limit 2 gives 2 and says there is more', r.data.inquiries.length === 2 && r.data.hasMore === true);
r = await call(db, 'getInquiries', { limit: 2, offset: 4 }, T.s1);
ok('paging: last page has no more', refs(r) === '21' && r.data.hasMore === false);
r = await call(db, 'getInquiries', {}, T.s1);
const one = r.data.inquiries.find(i => i.id.startsWith('2'));
ok('rows carry a reference code and the assigned person\'s name', one.ref === 'INQ-22222222' && one.assigned_name === 'Ann L.');
ok('rows never carry the scrambled network address', !('ip_hash' in one) && !JSON.stringify(r).includes('ip_hash'));
ok('rows carry what the screen needs', ['name', 'email', 'contact', 'company', 'product', 'material', 'quantity', 'status', 'created_at', 'internal_notes', 'quotation_number'].every(k => k in one));

// ---------- search ----------
r = await call(db, 'getInquiries', { q: 'panaflex' }, T.a1); ok('search by product', refs(r) === '2');
r = await call(db, 'getInquiries', { q: 'ivy@x' }, T.a1); ok('search by email', refs(r) === '1');
r = await call(db, 'getInquiries', { q: '0917 222' }, T.a1); ok('search by phone', refs(r) === '2');
r = await call(db, 'getInquiries', { q: 'INQ-22222222' }, T.a1); ok('search by reference code', refs(r) === '2');
r = await call(db, 'getInquiries', { q: 'inq-4444' }, T.a1); ok('reference search ignores capitals', refs(r) === '4');
r = await call(db, 'getInquiries', { q: 'Bob Customer' }, T.a1); ok('search never reaches inquiries the Agent may not see', refs(r) === '');
r = await call(db, 'getInquiries', { q: '%' }, T.s1); ok('a percent sign is searched literally, not as "everything"', refs(r) === '6', refs(r));
r = await call(db, 'getInquiries', { q: '_' }, T.s1); ok('an underscore is searched literally', refs(r) === '6', refs(r));
r = await call(db, 'getInquiries', { q: "'; DROP TABLE inquiries; --" }, T.s1);
ok('SQL in the search box does nothing', r.success && refs(r) === '' && sqlite.prepare('SELECT COUNT(*) n FROM inquiries').get().n === 6);

// ---------- counts (the badge) ----------
r = await call(db, 'getInquiryCounts', {}, T.s1); ok('badge: Superuser counts all New', r.data.new === 2);
r = await call(db, 'getInquiryCounts', {}, T.a1); ok('badge: Agent counts New that they may see', r.data.new === 2);
r = await call(db, 'getInquiryCounts', {}, T.a2); ok('badge: other Agent', r.data.new === 1);

// ---------- default deny ----------
for (const a of ['getInquiries', 'getInquiryCounts', 'claimInquiry', 'updateInquiry']) {
  r = await call(db, a, { id: '11111111-aaaa', status: 'Won' });
  ok(`${a}: no token -> refused`, r.success === false && r.authError === true);
}

// ---------- claim ----------
r = await call(db, 'claimInquiry', { id: '11111111-aaaa' }, T.a1);
ok('Agent claims an unassigned inquiry', r.success && sqlite.prepare("SELECT assigned_agent_id a FROM inquiries WHERE id = '11111111-aaaa'").get().a === 'a1');
r = await call(db, 'claimInquiry', { id: '11111111-aaaa' }, T.a2);
ok('a second Agent cannot take it', r.success === false && /already took/.test(r.message) && sqlite.prepare("SELECT assigned_agent_id a FROM inquiries WHERE id = '11111111-aaaa'").get().a === 'a1');
r = await call(db, 'claimInquiry', { id: '11111111-aaaa' }, T.a1);
ok('claiming your own again is fine', r.success === true);
r = await call(db, 'claimInquiry', { id: '33333333-aaaa' }, T.a1);
ok('an Agent cannot take another Agent\'s inquiry', r.success === false);
r = await call(db, 'claimInquiry', { id: 'nope' }, T.a1);
ok('claiming something that does not exist', r.success === false && /not found/.test(r.message));

// ---------- update ----------
r = await call(db, 'updateInquiry', { id: '22222222-aaaa', status: 'Contacted', notes: '  called, will send sample\u0007  ' }, T.a1);
let row = sqlite.prepare("SELECT status, internal_notes, updated_at FROM inquiries WHERE id = '22222222-aaaa'").get();
ok('Agent updates status and notes on their own inquiry (notes cleaned)', r.success && row.status === 'Contacted' && row.internal_notes === 'called, will send sample' && !!row.updated_at, JSON.stringify(row));
r = await call(db, 'updateInquiry', { id: '22222222-aaaa', status: 'Bogus' }, T.a1);
ok('invalid status refused', r.success === false && /Invalid status/.test(r.message));
r = await call(db, 'updateInquiry', { id: '22222222-aaaa' }, T.a1);
ok('empty update refused', r.success === false && /Nothing/.test(r.message));
r = await call(db, 'updateInquiry', { id: '22222222-aaaa', notes: 'x'.repeat(3000) }, T.a1);
ok('notes are capped at 2000 characters', r.success && sqlite.prepare("SELECT length(internal_notes) n FROM inquiries WHERE id = '22222222-aaaa'").get().n === 2000);
r = await call(db, 'updateInquiry', { id: '33333333-aaaa', status: 'Lost' }, T.a1);
ok('Agent cannot update another Agent\'s inquiry', r.success === false && r.message === 'Not authorized.' && sqlite.prepare("SELECT status s FROM inquiries WHERE id = '33333333-aaaa'").get().s === 'Contacted');
r = await call(db, 'updateInquiry', { id: '55555555-aaaa', status: 'New' }, T.a1);
ok('Agent cannot update an unassigned inquiry (claim it first)', r.success === false && r.message === 'Not authorized.');
r = await call(db, 'updateInquiry', { id: '22222222-aaaa', assignedAgentId: 'a2' }, T.a1);
ok('Agent cannot hand an inquiry to someone else', r.success === false && r.message === 'Not authorized.' && sqlite.prepare("SELECT assigned_agent_id a FROM inquiries WHERE id = '22222222-aaaa'").get().a === 'a1');
r = await call(db, 'updateInquiry', { id: '33333333-aaaa', assignedAgentId: 'a1' }, T.s1);
ok('Superuser reassigns any inquiry', r.success && sqlite.prepare("SELECT assigned_agent_id a FROM inquiries WHERE id = '33333333-aaaa'").get().a === 'a1');
r = await call(db, 'updateInquiry', { id: '33333333-aaaa', assignedAgentId: '' }, T.s1);
ok('Superuser can unassign', r.success && sqlite.prepare("SELECT assigned_agent_id a FROM inquiries WHERE id = '33333333-aaaa'").get().a === null);
r = await call(db, 'updateInquiry', { id: '33333333-aaaa', assignedAgentId: 'ghost' }, T.s1);
ok('reassigning to someone who does not exist is refused', r.success === false && /not an active user/.test(r.message));
r = await call(db, 'updateInquiry', { id: '33333333-aaaa', assignedAgentId: 'a3' }, T.s1);
ok('reassigning to someone who has not finished setup is refused', r.success === false);
r = await call(db, 'updateInquiry', { id: '44444444-aaaa', status: 'Won' }, T.s1);
ok('Superuser updates any inquiry', r.success && sqlite.prepare("SELECT status s FROM inquiries WHERE id = '44444444-aaaa'").get().s === 'Won');
r = await call(db, 'updateInquiry', { id: 'nope', status: 'Won' }, T.s1);
ok('updating something that does not exist', r.success === false && /not found/.test(r.message));

// ---------- create a quotation from an inquiry ----------
const quote = (extra = {}) => ({ customerName: 'Ivy Co', customerTIN: '', customerAddress: 'Somewhere', paymentTerms: '', itemDescription: ['Brass Markers (Brass)'], quantity: ['2'], unitCost: ['1500'], ...extra });
const count = () => sqlite.prepare('SELECT COUNT(*) n FROM quotations').get().n;
const inq = (id) => sqlite.prepare('SELECT status, quotation_number q, assigned_agent_id a FROM inquiries WHERE id = ?').get(id);
({ sqlite, db } = buildDb());
r = await call(db, 'processForm', quote({ inquiryId: '22222222-aaaa' }), T.a1);
let after = inq('22222222-aaaa');
ok('quotation from my inquiry: created, linked, and the inquiry moves to Quoted', r.success && after.q === r.quotationNumber && after.status === 'Quoted' && after.a === 'a1' && count() === 1, JSON.stringify(after));
r = await call(db, 'processForm', quote({ inquiryId: '11111111-aaaa' }), T.a1);
after = inq('11111111-aaaa');
ok('quotation from an unassigned inquiry assigns it to the Agent who made it', r.success && after.a === 'a1' && after.status === 'Quoted');
const before = count();
r = await call(db, 'processForm', quote({ inquiryId: '33333333-aaaa' }), T.a1);
ok('Agent cannot make a quotation from another Agent\'s inquiry (nothing is created)', r.success === false && r.message === 'Not authorized.' && count() === before && inq('33333333-aaaa').q === null);
r = await call(db, 'processForm', quote({ inquiryId: 'nope' }), T.a1);
ok('unknown inquiry: refused, nothing created', r.success === false && /not found/.test(r.message) && count() === before);
r = await call(db, 'processForm', quote({ inquiryId: '66666666-aaaa' }), T.s1);
ok('a Won inquiry stays Won when a quotation is linked', r.success && inq('66666666-aaaa').status === 'Won' && inq('66666666-aaaa').q === r.quotationNumber);
r = await call(db, 'processForm', quote(), T.a1);
ok('a normal quotation (no inquiry) still works', r.success && count() === before + 2);

// ---------- before the migrations were run ----------
({ sqlite, db } = buildDb({ migrations: false }));
r = await call(db, 'getInquiries', {}, T.a1);
ok('no inquiries table yet: a clear message, not a crash', r.success === false && /not set up/.test(r.message));
r = await call(db, 'getInquiryCounts', {}, T.a1);
ok('no inquiries table yet: the badge just shows 0', r.success === true && r.data.new === 0);

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
