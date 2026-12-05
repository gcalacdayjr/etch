// Tests for the public read routes of the website Worker: GET /catalog and GET /logo (mocked D1 and mocked Google).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };

const src = fs.readFileSync('www/worker/inquiry-api.js', 'utf8');
const tmp = path.join(os.tmpdir(), `etch_wwwapi_${process.pid}.mjs`);
fs.writeFileSync(tmp, src);
const worker = (await import(tmp)).default;
fs.unlinkSync(tmp);

const rows = {
  products: [
    { slug: 'brass-markers', name: 'Brass Markers', type: 'marker', materials: '["Brass"]', summary: 'S1', description: 'D1', sizes: 'Made to size.', details: '["one","two"]', keywords: '["plaque"]', featured: 1, image_url: 'https://drive.google.com/file/d/ABC123abc123/view' },
    { slug: 'vinyl', name: 'Vinyl Stickers', type: 'sticker', materials: '["Vinyl"]', summary: 'S2', description: null, sizes: null, details: 'not json', keywords: '{"bad":true}', featured: 0, image_url: null }
  ],
  settings: [
    { key: 'hero_image_url', value: 'https://drive.google.com/file/d/HERO12345678/view' }, { key: 'about_image_url', value: 'https://drive.google.com/file/d/ABOUT1234567/view' },
    { key: 'contact_phone', value: '0917 000 0000' }, { key: 'contact_email', value: 'hello@etch.test' }, { key: 'contact_messenger', value: '' }, { key: 'contact_facebook', value: 'https://facebook.com/etch' },
    { key: 'catalog_version', value: '7' }, { key: 'internal_note', value: 'PRIVATE: do not expose' }
  ],
  agents: [
    { id: 'a-2', name: 'bob reyes', display_name: null, username: 'bob', email: 'bob@private.test' },
    { id: 'a-1', name: 'Ann Lee', display_name: 'Ann L.', username: 'ann', email: 'ann@private.test' },
    { id: 'a-3', name: null, display_name: null, username: null }
  ],
  logo: { value: 'https://drive.google.com/file/d/LOGO1234567890/view?usp=drivesdk' }
};

function mockDb(over = {}) {
  const log = { sqls: [] };
  const data = { ...rows, ...over };
  const run = (sql) => {
    log.sqls.push(sql);
    if (over.fail) throw new Error('D1 down');
    if (/FROM site_products/.test(sql)) return { results: data.products };
    if (/FROM site_settings/.test(sql)) return { results: data.settings };
    if (/FROM accounts/.test(sql)) return { results: data.agents };
    return { results: [] };
  };
  return { log, prepare: (sql) => ({ all: async () => run(sql), first: async () => (/app_config/.test(sql) ? (over.fail ? (() => { throw new Error('D1 down'); })() : data.logo) : null) }) };
}

const get = async (p, { env = {}, headers = {} } = {}) => {
  const db = env.DB || mockDb();
  const res = await worker.fetch(new Request('https://api.test' + p, { method: 'GET', headers }), { DB: db, ...env });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch (e) { /* not json */ }
  return { res, text, json, db };
};

// ---------- /catalog ----------
let r = await get('/catalog');
ok('catalog: 200 JSON', r.res.status === 200 && r.json.success === true && /application\/json/.test(r.res.headers.get('Content-Type')));
ok('catalog: only published products, in the owner\'s order', /published = 1/.test(r.db.log.sqls[0]) && /ORDER BY sort_order/.test(r.db.log.sqls[0]));
const p0 = r.json.products[0];
ok('catalog: products have the same shape the website already uses', p0.slug === 'brass-markers' && Array.isArray(p0.materials) && p0.materials[0] === 'Brass' && p0.details.join() === 'one,two' && p0.keywords[0] === 'plaque' && p0.featured === true && /drive\.google\.com/.test(p0.image));
const p1 = r.json.products[1];
ok('catalog: bad or empty values never crash (lists become [], text becomes empty, no image becomes "")', p1.details.length === 0 && p1.keywords.length === 0 && p1.description === '' && p1.sizes === '' && p1.image === '' && p1.featured === false);
ok('catalog: settings carry the photos and contact details', r.json.settings.heroImage.includes('HERO12345678') && r.json.settings.aboutImage.includes('ABOUT1234567') && r.json.settings.contact.phone === '0917 000 0000' && r.json.settings.contact.email === 'hello@etch.test' && r.json.settings.contact.messenger === '' && r.json.settings.contact.facebook === 'https://facebook.com/etch');
ok('catalog: only whitelisted settings leave the server', !r.text.includes('PRIVATE') && !r.text.includes('internal_note') && !r.text.includes('catalog_version'));
ok('catalog: referrers are names only, sorted, blanks dropped', JSON.stringify(r.json.referrers) === JSON.stringify(['Ann L.', 'bob reyes']), JSON.stringify(r.json.referrers));
ok('catalog: only active agents are asked for', /role = 'Agent'/.test(r.db.log.sqls.find(s => /FROM accounts/.test(s))) && /status = 'Active'/.test(r.db.log.sqls.find(s => /FROM accounts/.test(s))));
ok('catalog: no ids, emails or login names leak through the referrer list', !/a-1|a-2|private\.test|"ann"|"bob"|password|token/i.test(r.text));
ok('catalog: hasLogo is true when logo 1 is a Drive picture', r.json.settings.hasLogo === true);
ok('catalog: browsers may cache it for 10 minutes, and any website may read it', /public/.test(r.res.headers.get('Cache-Control')) && /max-age=600/.test(r.res.headers.get('Cache-Control')) && r.res.headers.get('Access-Control-Allow-Origin') === '*');
const etag = r.res.headers.get('ETag');
ok('catalog: has an ETag', /^W\/"[0-9a-f]{16}"$/.test(etag || ''));
r = await get('/catalog', { headers: { 'If-None-Match': etag } });
ok('catalog: unchanged data answers 304 with no body', r.res.status === 304 && r.text === '' && r.res.headers.get('ETag') === etag);
r = await get('/catalog', { env: { DB: mockDb({ products: [{ ...rows.products[0], name: 'Renamed' }] }) }, headers: { 'If-None-Match': etag } });
ok('catalog: changed data has a new ETag and returns the new content', r.res.status === 200 && r.res.headers.get('ETag') !== etag && r.json.products[0].name === 'Renamed');
r = await get('/catalog', { headers: { Origin: 'https://evil.example' } });
ok('catalog: public data, so another website may read it', r.res.status === 200 && r.res.headers.get('Access-Control-Allow-Origin') === '*');
r = await get('/catalog', { env: { DB: mockDb({ logo: null }) } });
ok('catalog: hasLogo false when no logo is set', r.json.settings.hasLogo === false);
r = await get('/catalog', { env: { DB: mockDb({ logo: { value: 'https://example.com/not-drive.png' } }) } });
ok('catalog: hasLogo false for a non-Drive link', r.json.settings.hasLogo === false);
r = await get('/catalog', { env: { DB: mockDb({ products: [], agents: [], settings: [] }) } });
ok('catalog: an empty database still answers cleanly (the site keeps its built-in list)', r.res.status === 200 && r.json.products.length === 0 && r.json.referrers.length === 0 && r.json.settings.contact.phone === '');
console.error = () => {}; // the next test breaks the database on purpose
r = await get('/catalog', { env: { DB: mockDb({ fail: true }) } });
ok('catalog: database trouble gives 503, never cached', r.res.status === 503 && r.res.headers.get('Cache-Control') === 'no-store' && r.json.success === false);

// ---------- /logo ----------
let upstream = [];
const mockGoogle = (handler) => { upstream = []; globalThis.fetch = async (url, opts) => { upstream.push({ url: String(url), opts }); return handler(url, opts); }; };
const png = () => new Response('PNGBYTES', { status: 200, headers: { 'Content-Type': 'image/png' } });
mockGoogle(png);
r = await get('/logo');
ok('logo: serves the picture bytes with its type', r.res.status === 200 && r.text === 'PNGBYTES' && r.res.headers.get('Content-Type') === 'image/png');
ok('logo: default size 192, fetched from Google\'s resizer', upstream[0].url === 'https://lh3.googleusercontent.com/d/LOGO1234567890=s192');
ok('logo: asks Cloudflare to cache the Google fetch', upstream[0].opts && upstream[0].opts.cf && upstream[0].opts.cf.cacheEverything === true);
ok('logo: cached for a day by browsers, embeddable anywhere', /max-age=86400/.test(r.res.headers.get('Cache-Control')) && r.res.headers.get('Access-Control-Allow-Origin') === '*' && r.res.headers.get('Cross-Origin-Resource-Policy') === 'cross-origin');
mockGoogle(png); r = await get('/logo?s=64');
ok('logo: allowed sizes pass through', upstream[0].url.endsWith('=s64'));
mockGoogle(png); r = await get('/logo?s=9999');
ok('logo: unknown sizes fall back to 192 (no arbitrary sizes)', upstream[0].url.endsWith('=s192'));
mockGoogle(png); r = await get('/logo?s=64%3Bevil');
ok('logo: the size cannot inject anything into the address', upstream[0].url === 'https://lh3.googleusercontent.com/d/LOGO1234567890=s192');
mockGoogle(png); r = await get('/logo', { env: { DB: mockDb({ logo: null }) } });
ok('logo: none set: 404 and no outside call', r.res.status === 404 && upstream.length === 0);
mockGoogle(png); r = await get('/logo', { env: { DB: mockDb({ logo: { value: 'https://evil.example/internal' } }) } });
ok('logo: a non-Drive address is never fetched (no server-side request forgery)', r.res.status === 404 && upstream.length === 0);
mockGoogle(() => new Response('nope', { status: 403 })); r = await get('/logo');
ok('logo: Google refuses: 404, cached only briefly', r.res.status === 404 && /max-age=60/.test(r.res.headers.get('Cache-Control')));
mockGoogle(() => new Response('<html>', { status: 200, headers: { 'Content-Type': 'text/html' } })); r = await get('/logo');
ok('logo: anything that is not an image is refused', r.res.status === 404);
mockGoogle(() => { throw new Error('network'); }); r = await get('/logo');
ok('logo: a network failure is a calm 404', r.res.status === 404);

// ---------- other ----------
r = await get('/admin');
ok('unknown GET path is 404', r.res.status === 404);
r = await get('/catalog?x=1');
ok('query strings on /catalog are harmless', r.res.status === 200);

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
