// Portal Worker: website content management (Superuser only), on REAL SQL with the real migrations,
// plus an end-to-end check that what is saved here is what the public site's GET /catalog returns.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { d1, newDatabase } from './lib/d1-sqlite.mjs';

let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };

const load = async (file, extra = '') => {
  const tmp = path.join(os.tmpdir(), `etch_wa_${process.pid}_${Math.random().toString(36).slice(2)}.mjs`);
  fs.writeFileSync(tmp, fs.readFileSync(file, 'utf8') + extra);
  const m = await import(tmp); fs.unlinkSync(tmp); return m;
};
const portal = await load('Agent/worker/URL_API.js', '\nexport { signToken };\n');
const publicApi = (await load('www/worker/inquiry-api.js')).default;

const SECRET = 'test-secret-value';
function build({ migrate = true } = {}) {
  const sqlite = newDatabase();
  sqlite.exec(`
    CREATE TABLE accounts (id TEXT PRIMARY KEY, username TEXT, name TEXT, display_name TEXT, role TEXT, status TEXT);
    CREATE TABLE app_config (key TEXT PRIMARY KEY, value TEXT);
    INSERT INTO accounts VALUES ('s1','boss','Boss',NULL,'Superuser','Active'), ('a1','ann','Ann Lee','Ann L.','Agent','Active');
  `);
  if (migrate) for (const f of ['002_site_content.sql', '004_seed_site_content.sql']) sqlite.exec(fs.readFileSync('www/worker/migrations/' + f, 'utf8'));
  return { sqlite, db: d1(sqlite) };
}
const tok = (uid, role, name) => portal.signToken({ SESSION_SECRET: SECRET }, { uid, role, name });
const T = { s1: await tok('s1', 'Superuser', 'Boss'), a1: await tok('a1', 'Agent', 'Ann L.') };
let gasCalls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => { gasCalls.push({ url: String(url), body: JSON.parse(opts.body) }); return { json: async () => ({ success: true, fileUrl: 'https://drive.google.com/file/d/NEWFILE1234567/view?usp=drivesdk', fileId: 'NEWFILE1234567' }) }; };
const callAs = async (db, token, action, data = {}, extraEnv = {}) => JSON.parse(await (await portal.default.fetch(new Request('https://x.test/', { method: 'POST', body: JSON.stringify({ action, data, token }) }), { DB: db, SESSION_SECRET: SECRET, GAS_URL: 'https://gas.test/exec', ...extraEnv })).text());
const catalog = async (db) => JSON.parse(await (await publicApi.fetch(new Request('https://api.test/catalog'), { DB: db })).text());

const good = (o = {}) => ({ name: 'Wood Signs', type: 'letters', materials: ['Wood'], summary: 'Carved wooden signs.', description: 'Long text', sizes: 'Made to size', details: ['one', 'two'], keywords: ['wood', 'carved'], featured: true, published: true, imageUrl: '', ...o });
const types = {}; new Function('window', fs.readFileSync('www/data/catalog.js', 'utf8'))(types);

let { sqlite, db } = build();
const S = (a, d) => callAs(db, T.s1, a, d);

// ---------- access ----------
const actions = ['listSiteProducts', 'saveSiteProduct', 'deleteSiteProduct', 'reorderSiteProducts', 'getSiteSettings', 'saveSiteSettings', 'uploadSiteMedia'];
for (const a of actions) {
  let r = await callAs(db, T.a1, a, good());
  ok(`Agent refused: ${a}`, r.success === false && r.message === 'Not authorized.');
  r = await callAs(db, undefined, a, good());
  ok(`no token refused: ${a}`, r.success === false && r.authError === true);
}
ok('the type list matches the website\'s own list', JSON.stringify(Object.keys(types.ETCH_TYPES)) === JSON.stringify(['letters', 'marker', 'signboard', 'sticker']));

// ---------- list ----------
let r = await S('listSiteProducts');
ok('list: all seeded products in the owner\'s order', r.success && r.data.products.length === 8 && r.data.products[0].slug === 'acrylic-build-up-letters' && r.data.products[0].sort_order === 10);
ok('list: lists come back as real lists and flags as booleans', Array.isArray(r.data.products[0].materials) && r.data.products[0].featured === true && r.data.products[1].featured === false && r.data.products[0].published === true);

// ---------- create ----------
r = await S('saveSiteProduct', good());
const created = r.data && r.data.product;
ok('create: saved with a link-safe slug, next sort order, and who changed it', r.success && created.slug === 'wood-signs' && created.sort_order === 80 + 10 && created.updated_by === 'Boss' && created.featured === true && created.materials[0] === 'Wood', JSON.stringify(created));
r = await S('saveSiteProduct', good());
ok('create: the same name gets a new slug (wood-signs-2)', r.data.product.slug === 'wood-signs-2');
r = await S('saveSiteProduct', good({ name: 'Brass / Gold!! Plaque (large)' }));
ok('create: slug is cleaned', r.data.product.slug === 'brass-gold-plaque-large');
r = await S('saveSiteProduct', good({ name: 'Ünï Çode ✓✓' }));
ok('create: a name with odd characters still gets a usable slug', /^[a-z0-9-]+$/.test(r.data.product.slug));

// ---------- validation ----------
const bad = async (over, field) => { const x = await S('saveSiteProduct', good(over)); ok(`validation: ${field}`, x.success === false && x.errors && x.errors[field], JSON.stringify(x)); };
await bad({ name: 'A' }, 'name');
await bad({ name: '' }, 'name');
await bad({ type: 'wall' }, 'type');
await bad({ materials: [] }, 'materials');
await bad({ materials: ['x'] }, 'materials');
await bad({ materials: 'Brass' }, 'materials');
await bad({ summary: 'no' }, 'summary');
await bad({ imageUrl: 'http://insecure.test/a.jpg' }, 'imageUrl');
await bad({ imageUrl: 'javascript:alert(1)' }, 'imageUrl');
r = await S('saveSiteProduct', good({ name: '  Spaced\u0007 Name  ', materials: ['A1', 'A1', ...Array.from({ length: 10 }, (_, i) => 'Mat' + i)], details: Array.from({ length: 30 }, (_, i) => 'd' + i), keywords: Array.from({ length: 50 }, (_, i) => 'k' + i), description: 'x'.repeat(5000), published: false, featured: 'yes' }));
const p = r.data.product;
ok('cleaning: control characters removed, name trimmed', p.name === 'Spaced Name');
ok('cleaning: lists are de-duplicated and capped (5 materials, 12 details, 30 keywords)', p.materials.length === 5 && p.materials[0] === 'A1' && p.details.length === 12 && p.keywords.length === 30);
ok('cleaning: description capped at 2000, published false respected, featured only for a real true', p.description.length === 2000 && p.published === false && p.featured === false);

// ---------- update ----------
r = await S('saveSiteProduct', { ...good({ name: 'Wood Signs Deluxe', published: false, imageUrl: 'https://drive.google.com/file/d/IMGAAAA11111/view' }), id: created.id });
ok('update: fields change, the slug does NOT (links stay valid), sort order kept', r.success && r.data.product.name === 'Wood Signs Deluxe' && r.data.product.slug === 'wood-signs' && r.data.product.published === false && r.data.product.sort_order === created.sort_order && r.data.product.image_url.includes('IMGAAAA11111'));
gasCalls = [];
r = await S('saveSiteProduct', { ...good({ imageUrl: 'https://drive.google.com/file/d/IMGBBBB22222/view' }), id: created.id });
ok('update: replacing the picture moves the old one to the Drive trash', r.success && gasCalls.some(c => c.body.action === 'deleteFile' && c.body.data.fileId === 'IMGAAAA11111'));
gasCalls = [];
r = await S('saveSiteProduct', { ...good({ imageUrl: 'https://drive.google.com/file/d/IMGBBBB22222/view' }), id: created.id });
ok('update: keeping the same picture trashes nothing', r.success && !gasCalls.length);
r = await S('saveSiteProduct', { ...good(), id: 'nope' });
ok('update: unknown product', r.success === false && /not found/.test(r.message));

// ---------- reorder ----------
const all = (await S('listSiteProducts')).data.products;
const reversed = all.map(x => x.id).reverse();
r = await S('reorderSiteProducts', { ids: reversed });
const after = (await S('listSiteProducts')).data.products.map(x => x.id);
ok('reorder: the new order is kept', r.success && after.join() === reversed.join());
r = await S('reorderSiteProducts', { ids: [] }); ok('reorder: empty list refused', r.success === false);
r = await S('reorderSiteProducts', { ids: 'x' }); ok('reorder: wrong shape refused', r.success === false);
r = await S('reorderSiteProducts', { ids: ['ghost-1', 'ghost-2'] }); ok('reorder: unknown ids change nothing and do no harm', r.success === true && (await S('listSiteProducts')).data.products.length === all.length);

// ---------- delete ----------
gasCalls = [];
r = await S('deleteSiteProduct', { id: created.id });
ok('delete: removed, and its picture goes to the trash', r.success && !sqlite.prepare('SELECT 1 FROM site_products WHERE id = ?').get(created.id) && gasCalls.some(c => c.body.data.fileId === 'IMGBBBB22222'));
r = await S('deleteSiteProduct', { id: created.id }); ok('delete: twice is "not found"', r.success === false && /not found/.test(r.message));
r = await S('deleteSiteProduct', {}); ok('delete: no id refused', r.success === false);

// ---------- settings ----------
r = await S('getSiteSettings');
ok('settings: only the website keys come back', r.success && Object.keys(r.data.settings).every(k => ['hero_image_url', 'about_image_url', 'contact_phone', 'contact_email', 'contact_messenger', 'contact_facebook'].includes(k)) && 'hero_image_url' in r.data.settings && !('catalog_version' in r.data.settings));
r = await S('saveSiteSettings', { values: { contact_phone: 'Call 0917-123 4567 now!', contact_email: 'hello@etch.test', contact_messenger: 'https://m.me/etch', contact_facebook: 'https://facebook.com/etch', catalog_version: '999', evil_key: 'x' } });
let st = (await S('getSiteSettings')).data.settings;
ok('settings: saved with the phone cleaned; unknown keys are ignored', r.success && st.contact_phone === '0917-123 4567' && st.contact_email === 'hello@etch.test' && st.contact_messenger === 'https://m.me/etch' && !sqlite.prepare("SELECT 1 FROM site_settings WHERE key IN ('evil_key')").get() && sqlite.prepare("SELECT value FROM site_settings WHERE key = 'catalog_version'").get().value === '1');
r = await S('saveSiteSettings', { values: { contact_email: 'nope', contact_messenger: 'http://x.test', contact_facebook: 'javascript:alert(1)', hero_image_url: 'ftp://x' } });
ok('settings: bad email and non-https links are refused field by field, and nothing is saved', r.success === false && r.errors.contact_email && r.errors.contact_messenger && r.errors.contact_facebook && r.errors.hero_image_url && (await S('getSiteSettings')).data.settings.contact_email === 'hello@etch.test');
r = await S('saveSiteSettings', { values: { contact_phone: '', contact_facebook: '' } });
st = (await S('getSiteSettings')).data.settings;
ok('settings: a field can be cleared', r.success && st.contact_phone === '' && st.contact_facebook === '' && st.contact_email === 'hello@etch.test');
r = await S('saveSiteSettings', { values: {} }); ok('settings: nothing to save is refused', r.success === false);
gasCalls = [];
r = await S('saveSiteSettings', { values: { hero_image_url: 'https://drive.google.com/file/d/NEWHERO1234567/view' } });
ok('settings: a new home photo is saved (the old Drive file is trashed best-effort)', r.success && (await S('getSiteSettings')).data.settings.hero_image_url.includes('NEWHERO1234567') && gasCalls.some(c => c.body.action === 'deleteFile'));

// ---------- picture upload ----------
const png = 'data:image/png;base64,' + Buffer.from('tiny').toString('base64');
gasCalls = [];
r = await S('uploadSiteMedia', { kind: 'product', image: png });
ok('upload: a product picture goes to www/products and the link is returned', r.success && /drive\.google\.com/.test(r.data.url) && JSON.stringify(gasCalls[0].body.data.folderPath) === '["www","products"]' && gasCalls[0].body.action === 'uploadFile');
r = await S('uploadSiteMedia', { kind: 'photo', image: png });
ok('upload: a home photo goes to www/photos', JSON.stringify(gasCalls[1].body.data.folderPath) === '["www","photos"]');
r = await S('uploadSiteMedia', { kind: 'other', image: png }); ok('upload: unknown kind refused', r.success === false);
r = await S('uploadSiteMedia', { kind: 'photo', image: 'data:text/html;base64,PGI+' }); ok('upload: not a picture refused', r.success === false);
r = await S('uploadSiteMedia', { kind: 'photo', image: 'data:image/png;base64,' + 'A'.repeat(Math.ceil((5 * 1024 * 1024 + 50) * 4 / 3)) }); ok('upload: over 5 MB refused', r.success === false && /too large/.test(r.message));
r = await callAs(db, T.s1, 'uploadSiteMedia', { kind: 'photo', image: png }, { GAS_URL: undefined }); ok('upload: no file service configured is a clear message', r.success === false && /GAS_URL/.test(r.message));
globalThis.fetch = async () => { throw new Error('down'); };
r = await S('uploadSiteMedia', { kind: 'photo', image: png }); ok('upload: file service down is a calm error', r.success === false && /did not work/.test(r.message));
globalThis.fetch = async (url, opts) => { gasCalls.push({ url: String(url), body: JSON.parse(opts.body) }); return { json: async () => ({ success: true, fileUrl: 'https://drive.google.com/file/d/X1234567890AB/view' }) }; };

// ---------- end to end: what is saved here is what the public site serves ----------
({ sqlite, db } = build());
await callAs(db, T.s1, 'saveSiteProduct', good({ name: 'Visible Item', imageUrl: 'https://drive.google.com/file/d/PUBIMG1234567/view' }));
await callAs(db, T.s1, 'saveSiteProduct', good({ name: 'Hidden Item', published: false }));
await callAs(db, T.s1, 'saveSiteSettings', { values: { contact_phone: '0917 000 0000', hero_image_url: 'https://drive.google.com/file/d/HEROPUB123456/view' } });
const all2 = (await callAs(db, T.s1, 'listSiteProducts')).data.products;
await callAs(db, T.s1, 'reorderSiteProducts', { ids: [all2.find(p => p.name === 'Visible Item').id, ...all2.filter(p => p.name !== 'Visible Item').map(p => p.id)] });
let pub = await catalog(db);
ok('public site: the new product is live, first in the order the manager set', pub.products[0].name === 'Visible Item' && pub.products[0].image.includes('PUBIMG1234567') && pub.products[0].slug === 'visible-item');
ok('public site: a hidden product is not served, and nothing about it leaks', !pub.products.some(p => p.name === 'Hidden Item') && !JSON.stringify(pub).includes('Hidden Item'));
ok('public site: contact details and home photo come through', pub.settings.contact.phone === '0917 000 0000' && pub.settings.heroImage.includes('HEROPUB123456'));
await callAs(db, T.s1, 'saveSiteProduct', { ...good({ name: 'Hidden Item', published: true }), id: all2.find(p => p.name === 'Hidden Item').id });
pub = await catalog(db);
ok('public site: showing a hidden product makes it appear', pub.products.some(p => p.name === 'Hidden Item'));
await callAs(db, T.s1, 'deleteSiteProduct', { id: all2.find(p => p.name === 'Visible Item').id });
pub = await catalog(db);
ok('public site: a deleted product disappears', !pub.products.some(p => p.name === 'Visible Item'));

// ---------- before the migrations ----------
({ sqlite, db } = build({ migrate: false }));
r = await callAs(db, T.s1, 'listSiteProducts'); ok('no tables yet: a clear message', r.success === false && /not set up/.test(r.message));
r = await callAs(db, T.s1, 'saveSiteProduct', good()); ok('no tables yet: save says so too', r.success === false && /not set up/.test(r.message));
r = await callAs(db, T.s1, 'getSiteSettings'); ok('no tables yet: settings too', r.success === false && /not set up/.test(r.message));

globalThis.fetch = realFetch;
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
