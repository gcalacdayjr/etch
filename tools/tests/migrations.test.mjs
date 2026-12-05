// Runs the real SQL migrations (and the SQL the inquiry Worker uses) against an in-memory SQLite, which is what D1 is.
// Catches typos, wrong column names and "not safe to re-run" mistakes before they reach the real database.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');

let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };
const sql = (p) => fs.readFileSync(p, 'utf8');
const M = 'www/worker/migrations/';

const db = new DatabaseSync(':memory:');
// Tables the portal already has (only the columns the migrations touch)
db.exec(`
CREATE TABLE accounts (id TEXT PRIMARY KEY, username TEXT, password TEXT, name TEXT, email TEXT, contact TEXT, role TEXT, status TEXT, display_name TEXT);
CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT, main_agent_id TEXT, co_agent_id TEXT, status TEXT, customer_id TEXT);
CREATE TABLE project_ledger (id TEXT PRIMARY KEY, project_id TEXT, type TEXT, amount REAL, created_at TEXT);
CREATE TABLE quotations (id TEXT PRIMARY KEY, quotation_number TEXT, prepared_by_id TEXT);
CREATE TABLE quotation_items (id TEXT PRIMARY KEY, quotation_id TEXT);
`);
const run = (label, file) => { try { db.exec(sql(file)); return true; } catch (e) { console.log(`FAIL ${label}: ${e.message}`); failed++; return false; } };
const cols = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map(c => c.name);
const idx = () => db.prepare("SELECT name FROM sqlite_master WHERE type='index'").all().map(r => r.name);

ok('portal indexes migration (Agent 001) runs', run('Agent 001', 'Agent/worker/migrations/001_indexes_and_constraints.sql'));
ok('inquiries table migration (www 001) runs', run('www 001', M + '001_inquiries.sql'));
ok('site content migration (www 002) runs', run('www 002', M + '002_site_content.sql'));
ok('inquiries workflow migration (www 003) runs', run('www 003', M + '003_inquiries_workflow.sql'));
ok('seed migration (www 004) runs', run('www 004', M + '004_seed_site_content.sql'));

ok('site_products has every column the plan needs', ['id', 'slug', 'name', 'type', 'materials', 'summary', 'description', 'sizes', 'details', 'keywords', 'featured', 'published', 'image_url', 'sort_order', 'updated_at', 'updated_by'].every(c => cols('site_products').includes(c)));
ok('site_settings has key/value', ['key', 'value', 'updated_at', 'updated_by'].every(c => cols('site_settings').includes(c)));
ok('inquiries gained the workflow columns', ['assigned_agent_id', 'referred_agent_id', 'internal_notes', 'quotation_number', 'updated_at'].every(c => cols('inquiries').includes(c)));
ok('indexes exist', ['idx_site_products_order', 'idx_inquiries_assigned', 'idx_inquiries_ip_time', 'ux_quotations_number'].every(i => idx().includes(i)));

// seed content matches the catalog file
const w = {}; new Function('window', sql('www/data/catalog.js'))(w);
const products = db.prepare('SELECT * FROM site_products ORDER BY sort_order').all();
ok('seed: every catalog product is in the table, in order', products.map(p => p.slug).join() === w.ETCH_CATALOG.map(p => p.slug).join());
ok('seed: JSON columns hold valid lists', products.every(p => Array.isArray(JSON.parse(p.materials)) && JSON.parse(p.materials).length && Array.isArray(JSON.parse(p.details)) && Array.isArray(JSON.parse(p.keywords))));
ok('seed: featured and published flags carried over', products.filter(p => p.featured).length === w.ETCH_CATALOG.filter(p => p.featured).length && products.every(p => p.published === 1));
ok('seed: ids are unique, stable-looking uuids', new Set(products.map(p => p.id)).size === products.length && products.every(p => /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(p.id)));
const settings = Object.fromEntries(db.prepare('SELECT key, value FROM site_settings').all().map(r => [r.key, r.value]));
ok('seed: settings include both home photos, contact keys and a version', /^https:\/\/lh3\.googleusercontent\.com\/d\//.test(settings.hero_image_url) && /^https:\/\/lh3\.googleusercontent\.com\/d\//.test(settings.about_image_url) && 'contact_phone' in settings && 'contact_email' in settings && settings.catalog_version === '1', JSON.stringify(settings));

// safe to re-run, and never overwrites later edits
db.prepare("UPDATE site_products SET name = 'Edited in the portal' WHERE slug = 'brass-markers'").run();
db.prepare("UPDATE site_settings SET value = '0917 000 0000' WHERE key = 'contact_phone'").run();
ok('002 can be re-run', run('002 again', M + '002_site_content.sql'));
ok('004 can be re-run', run('004 again', M + '004_seed_site_content.sql'));
ok('re-running the seed does not duplicate rows', db.prepare('SELECT COUNT(*) n FROM site_products').get().n === w.ETCH_CATALOG.length && db.prepare('SELECT COUNT(*) n FROM site_settings').get().n === 7);
ok('re-running the seed keeps portal edits', db.prepare("SELECT name FROM site_products WHERE slug = 'brass-markers'").get().name === 'Edited in the portal' && db.prepare("SELECT value FROM site_settings WHERE key = 'contact_phone'").get().value === '0917 000 0000');
let second = null; try { db.exec(sql(M + '003_inquiries_workflow.sql')); } catch (e) { second = e.message; }
ok('003 is documented as run-once and really fails on a second run', /duplicate column/i.test(second || ''), String(second));
ok('003 says so in its header', /RUN ONCE/.test(sql(M + '003_inquiries_workflow.sql')));
ok('slug stays unique', (() => { try { db.prepare("INSERT INTO site_products (id, slug, name, type) VALUES ('x', 'brass-markers', 'dup', 'marker')").run(); return false; } catch (e) { return /UNIQUE/i.test(e.message); } })());

// the SQL the inquiry Worker runs must match the real table
const worker = sql('www/worker/inquiry-api.js');
const insert = /db\.prepare\(`(INSERT INTO inquiries[\s\S]*?)`\)/.exec(worker.replaceAll('env.DB.prepare', 'db.prepare'));
ok('worker: found the INSERT statement', !!insert);
if (insert) {
  const placeholders = (insert[1].match(/\?/g) || []).length;
  try {
    db.prepare(insert[1]).run(...Array.from({ length: placeholders }, (_, i) => (i === 10 ? 2 : `v${i}`)));
    ok('worker: INSERT matches the inquiries table', db.prepare('SELECT COUNT(*) n FROM inquiries').get().n === 1);
  } catch (e) { ok('worker: INSERT matches the inquiries table', false, e.message); }
}
const rate = /prepare\("(SELECT COUNT\(\*\) AS n FROM inquiries[^"]*)"\)/.exec(worker);
ok('worker: rate-limit query runs on the real table', !!rate && (() => { try { return db.prepare(rate[1]).get('hash', '-60 minutes').n >= 0; } catch (e) { console.log(e.message); return false; } })());

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
