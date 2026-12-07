// Public website (www/) tests: page structure, catalog data, search, the quote-form rules (browser and Worker agree),
// and page behaviour in jsdom. Looks still need a person on a phone.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { JSDOM, ResourceLoader } = require('jsdom');

const WWW = path.resolve('www');
let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const read = (p) => fs.readFileSync(path.join(WWW, p), 'utf8');

const pages = fs.readdirSync(WWW).filter(f => f.endsWith('.html')).sort();
ok('the five pages exist', ['404.html', 'index.html', 'privacy.html', 'products.html', 'quote.html'].every(p => pages.includes(p)), pages.join(','));

// ---------- page structure (every page) ----------
const blocks = {};
for (const f of pages) {
  const dom = new JSDOM(read(f));
  const d = dom.window.document;
  const t = (s) => d.querySelector(s);
  ok(`${f}: lang is set`, d.documentElement.lang === 'en');
  const title = d.title;
  ok(`${f}: title is present and not too long`, title.length >= 10 && title.length <= 70, title);
  const desc = (t('meta[name="description"]') || {}).content || '';
  ok(`${f}: meta description 50-170 chars`, desc.length >= 50 && desc.length <= 170, String(desc.length));
  ok(`${f}: canonical points at the real domain`, /^https:\/\/www\.etchsignage\.com\//.test((t('link[rel="canonical"]') || {}).href || ''));
  const vp = (t('meta[name="viewport"]') || {}).content || '';
  ok(`${f}: viewport allows pinch zoom`, /width=device-width/.test(vp) && !/user-scalable\s*=\s*no|maximum-scale/.test(vp), vp);
  ok(`${f}: exactly one h1`, d.querySelectorAll('h1').length === 1);
  ok(`${f}: has skip link and #main`, t('a.skip[href="#main"]') && t('main#main'));
  ok(`${f}: every image has alt`, [...d.querySelectorAll('img')].every(i => i.hasAttribute('alt')));
  ok(`${f}: no inline event handlers`, ![...d.querySelectorAll('*')].some(e => [...e.attributes].some(a => /^on/i.test(a.name))));
  ok(`${f}: no external scripts or styles in the page`, ![...d.querySelectorAll('script[src],link[rel="stylesheet"]')].some(e => /^https?:/.test(e.getAttribute('src') || e.getAttribute('href'))));
  ok(`${f}: scripts are deferred`, [...d.querySelectorAll('script[src]')].every(s => s.defer));
  const ids = [...d.querySelectorAll('[id]')].map(e => e.id);
  ok(`${f}: ids are unique`, new Set(ids).size === ids.length, ids.filter((x, i) => ids.indexOf(x) !== i).join(','));
  ok(`${f}: every form field has a label`, [...d.querySelectorAll('input,select,textarea')].filter(e => e.type !== 'hidden' && e.type !== 'submit').every(e => d.querySelector(`label[for="${e.id}"]`) || e.closest('label') || e.getAttribute('aria-label')));
  for (const e of d.querySelectorAll('[href],[src]')) {
    const v = e.getAttribute('href') || e.getAttribute('src');
    if (/^(https?:|mailto:|tel:|data:|#)/.test(v)) continue;
    const file = v.split('#')[0].split('?')[0];
    if (file) ok(`${f}: local link ${v} exists`, fs.existsSync(path.join(WWW, file)));
  }
  for (const s of d.querySelectorAll('script[type="application/ld+json"]')) { let good = true; try { JSON.parse(s.textContent); } catch (e) { good = false; } ok(`${f}: JSON-LD parses`, good); }
  for (const a of d.querySelectorAll('a[href^="#"]')) ok(`${f}: in-page link ${a.getAttribute('href')} has a target`, d.getElementById(a.getAttribute('href').slice(1)));
  const norm = (el) => el.outerHTML.replace(/\s+aria-current="page"/g, '');
  blocks[f] = { header: norm(t('header.site-header')), footer: norm(t('footer.site-footer')) };
}
ok('header is identical on every page', new Set(Object.values(blocks).map(b => b.header)).size === 1);
ok('footer is identical on every page', new Set(Object.values(blocks).map(b => b.footer)).size === 1);
ok('home page has the business and FAQ structured data', (read('index.html').match(/application\/ld\+json/g) || []).length === 2);
ok('robots.txt and sitemap.xml list the real pages', /Sitemap: https:\/\/www\.etchsignage\.com\/sitemap\.xml/.test(read('robots.txt')) && ['', 'products', 'quote', 'privacy'].every(u => read('sitemap.xml').includes(`<loc>https://www.etchsignage.com/${u}</loc>`)));

// ---------- trade secret: no prices or price formulas anywhere on the public site ----------
const allText = [...pages, 'data/catalog.js', 'data/site.js'].map(read).join('\n');
ok('no prices, currency or price formulas on the public site', !/₱|\bPHP\b|per\s*(sq|square)|sq\.?\s*(inch|ft|in)\b|per\s*mm\b|\/\s*sq/i.test(allText));
ok('no internal fee wording (premium, minimum, setup)', !/minimum (order|setup|fee)|setup fee|premium fee/i.test(allText));

// ---------- catalog data ----------
const ctx = { window: {} };
new Function('window', read('data/catalog.js'))(ctx.window);
const CATALOG = ctx.window.ETCH_CATALOG, TYPES = ctx.window.ETCH_TYPES;
const slugs = CATALOG.map(p => p.slug);
ok('catalog: slugs are unique and link-safe', new Set(slugs).size === slugs.length && slugs.every(s => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)));
ok('catalog: every product has what the pages need', CATALOG.every(p => p.name && p.summary && p.description && Array.isArray(p.materials) && p.materials.length && TYPES[p.type] && Array.isArray(p.keywords) && Array.isArray(p.details)));
ok('catalog: summaries are short enough for a card', CATALOG.every(p => p.summary.length <= 120), CATALOG.filter(p => p.summary.length > 120).map(p => p.slug).join(','));
ok('catalog: 3 to 6 featured products for the home page', CATALOG.filter(p => p.featured).length >= 3 && CATALOG.filter(p => p.featured).length <= 6);
const siteCtx = { window: {} }; new Function('window', read('data/site.js'))(siteCtx.window);
ok('site settings: shape is right and nothing secret is in it', siteCtx.window.ETCH_SITE.contact && 'inquiryUrl' in siteCtx.window.ETCH_SITE && !/secret|token|password/i.test(read('data/site.js').replace(/\/\/.*$/gm, '')));

// ---------- search ----------
const Search = require('../../www/js/lib/search.js');
const names = (q, o) => Search.search(CATALOG, { q, ...(o || {}) }).map(p => p.slug);
ok('search: empty query returns everything in catalog order', names('').join() === slugs.join());
ok('search: "ss letters" finds stainless letters only', names('ss letters').join() === 'stainless-steel-build-up-letters');
ok('search: plurals and synonyms (tarpaulin -> panaflex)', names('tarpaulin').join() === 'panaflex-signage' && names('stickers').join() === 'vinyl-stickers');
ok('search: "plaque brass" finds brass markers', names('plaque brass').join() === 'brass-markers');
ok('search: a missing, extra or swapped letter still finds it', names('stainles').length === 2 && names('acrylc').length === 2 && names('acyrlic').length === 2 && names('brasss').length === 2);
ok('search: gibberish returns nothing', names('xyzzy').length === 0);
ok('search: every word must match (AND)', names('brass acrylic').length === 0);
ok('search: name matches rank above description-only matches', names('letters').slice(0, 3).every(x => x.endsWith('letters')) && names('letters')[3] === 'brass-markers');
ok('search: material filter', names('', { materials: ['Brass'] }).join() === 'brass-build-up-letters,brass-markers');
ok('search: type filter plus material filter combine', names('', { materials: ['Brass', 'Acrylic'], type: 'marker' }).join() === 'acrylic-markers,brass-markers');
ok('search: query plus filter combine', names('letters', { materials: ['Brass'] })[0] === 'brass-build-up-letters' && !names('letters', { materials: ['Brass'] }).includes('acrylic-build-up-letters'));
ok('search: case, spaces and punctuation are ignored', names('  BRASS!!  ').join() === 'brass-build-up-letters,brass-markers');
ok('search: facets list materials and types', Search.facets(CATALOG).materials.length === 5 && Search.facets(CATALOG).types.length === 4);
ok('search: withinOneEdit', Search.withinOneEdit('brass', 'brasss') && Search.withinOneEdit('brass', 'bras') && !Search.withinOneEdit('brass', 'glass'));

// ---------- form rules: browser and Worker must agree ----------
const V = require('../../www/js/lib/validate.js');
const wsrc = fs.readFileSync('www/worker/inquiry-api.js', 'utf8') + '\nexport { validateInquiry };\n';
const tmp = path.join(os.tmpdir(), `etch_www_${process.pid}.mjs`);
fs.writeFileSync(tmp, wsrc);
const W = await import(tmp); fs.unlinkSync(tmp);
const today = '2026-12-02';
const base = { name: 'Ann Lee', email: 'ann@example.com', contact: '0917 123 4567', product: 'Brass Markers', material: 'Brass', quantity: 2, deliveryDate: '2027-01-15', consent: true };
const cases = {
  valid: base, 'minimal valid': { ...base, deliveryDate: '' },
  'no name': { ...base, name: ' ' }, 'one-letter name': { ...base, name: 'A' }, 'bad email': { ...base, email: 'ann@' }, 'email with space': { ...base, email: 'a b@c.com' },
  'short phone': { ...base, contact: '12345' }, 'letters in phone': { ...base, contact: 'call me' }, '+63 phone': { ...base, contact: '+63 917 123 4567' }, 'long phone': { ...base, contact: '1'.repeat(16) },
  'no product': { ...base, product: '' }, 'other product ok': { ...base, product: V.OTHER, productOther: 'Light box' }, 'other product empty': { ...base, product: V.OTHER, productOther: '' },
  'no material': { ...base, material: '' }, 'other material ok': { ...base, material: V.OTHER, materialOther: 'Wood' }, 'other material empty': { ...base, material: V.OTHER },
  'qty 0': { ...base, quantity: 0 }, 'qty 1.5': { ...base, quantity: '1.5' }, 'qty text': { ...base, quantity: 'two' }, 'qty big': { ...base, quantity: 100001 }, 'qty string ok': { ...base, quantity: '12' },
  'past date': { ...base, deliveryDate: '2026-12-01' }, 'today ok': { ...base, deliveryDate: today }, 'fake date': { ...base, deliveryDate: '2027-02-30' }, 'bad date text': { ...base, deliveryDate: 'soon' }, 'far date': { ...base, deliveryDate: '2031-01-01' },
  'no consent': { ...base, consent: false }, 'consent string': { ...base, consent: 'true' },
  'control chars': { ...base, name: 'Ann\u0007 Lee\u0000', notes: 'a\u001Fb' }, 'too long notes': { ...base, notes: 'x'.repeat(2500) }, 'long company': { ...base, company: 'c'.repeat(200) },
  'null input': null, empty: {}
};
let same = true, firstDiff = '';
for (const [label, input] of Object.entries(cases)) {
  const a = V.validateInquiry(input, { today }), b = W.validateInquiry(input, { today });
  if (JSON.stringify(a) !== JSON.stringify(b)) { same = false; firstDiff = firstDiff || label; }
}
ok('browser and Worker validation give identical results on all cases', same, firstDiff);
ok('rules: valid passes, past date fails, +63 phone passes', V.validateInquiry(base, { today }).ok && !V.validateInquiry(cases['past date'], { today }).ok && V.validateInquiry(cases['+63 phone'], { today }).ok);
ok('rules: "Something else" fields are used as the value', V.validateInquiry(cases['other product ok'], { today }).clean.product === 'Light box');
ok('rules: control characters are stripped', V.validateInquiry(cases['control chars'], { today }).clean.name === 'Ann Lee');
ok('rules: notes are capped at 2000', V.validateInquiry(cases['too long notes'], { today }).clean.notes.length === 2000);
ok('picture rules', V.validateImage({ type: 'image/png', size: 1000 }) === null && !!V.validateImage({ type: 'application/pdf', size: 10 }) && !!V.validateImage({ type: 'image/jpeg', size: 6 * 1024 * 1024 }) && V.validateImage(null) === null);

// ---------- picture links (shared with the portal's formatImageUrl) ----------
const Media = require('../../www/js/lib/media.js');
const ID = '1MRpXuKrbQ1-S5QLv-lDtPOnQ_nUCBtRu';
ok('media: a Drive share link becomes a resized image address', Media.mediaUrl(`https://drive.google.com/file/d/${ID}/view?usp=drivesdk`, { w: 800 }) === `https://lh3.googleusercontent.com/d/${ID}=w800`);
ok('media: open?id= and uc?id= links work too', Media.driveId(`https://drive.google.com/open?id=${ID}`) === ID && Media.driveId(`https://drive.google.com/uc?export=view&id=${ID}`) === ID);
ok('media: an lh3 link can be resized again without stacking sizes', Media.mediaUrl(`https://lh3.googleusercontent.com/d/${ID}=w200`, { w: 640 }) === `https://lh3.googleusercontent.com/d/${ID}=w640`);
ok('media: no width gives the plain image address', Media.mediaUrl(`https://drive.google.com/file/d/${ID}/view`) === `https://lh3.googleusercontent.com/d/${ID}`);
ok('media: other addresses and empty values pass through safely', Media.mediaUrl('https://example.com/a.jpg', { w: 300 }) === 'https://example.com/a.jpg' && Media.mediaUrl('') === '' && Media.mediaUrl(null) === '');
ok('media: width is capped', Media.mediaUrl(`https://drive.google.com/file/d/${ID}/view`, { w: 99999 }).endsWith('=w2000'));
const agentFormat = new Function(/function formatImageUrl\(url\) \{[\s\S]*?\n\}/.exec(fs.readFileSync('Agent/js/globals.js', 'utf8'))[0] + '; return formatImageUrl;')();
const sameLinks = [`https://drive.google.com/file/d/${ID}/view?usp=drivesdk`, `https://drive.google.com/file/d/${ID}/view`];
ok('media: same result as the portal for the links Apps Script returns (no width)', sameLinks.every(u => Media.mediaUrl(u) === agentFormat(u)));

// ---------- page behaviour in jsdom ----------
class Loader extends ResourceLoader {
  fetch(url) {
    const u = new URL(url);
    if (u.hostname !== 'www.etchsignage.com') return Promise.resolve(Buffer.from(''));
    const file = path.join(WWW, u.pathname === '/' ? 'index.html' : u.pathname.replace(/^\//, ''));
    return Promise.resolve(fs.existsSync(file) ? fs.readFileSync(file) : Buffer.from(''));
  }
}
async function open(page, query = '', hash = '') {
  const urlPath = page === 'index.html' ? '/' : '/' + page.replace('.html', '');
  const dom = new JSDOM(read(page), { url: `https://www.etchsignage.com${urlPath}${query}${hash}`, runScripts: 'dangerously', resources: new Loader(), pretendToBeVisual: true });
  await new Promise(r => dom.window.addEventListener('load', r));
  await sleep(10);
  return dom.window;
}

// home
let w = await open('index.html');
let doc = w.document;
const cards = [...doc.querySelectorAll('#featured .card')];
ok('home: popular products are filled from the catalog', cards.length === 4 && cards.every(c => c.querySelector('h3').textContent));
ok('home: card links go to the product details and the quote form', cards[0].querySelector('a[href^="products.html#"]') && cards[0].querySelector('a[href^="quote.html?product="]'));
ok('home: current page is marked in the header', doc.querySelector('.nav a[href="index.html"]').getAttribute('aria-current') === 'page');
ok('home: search box submits to the products page with ?q', doc.querySelector('form[role="search"]').getAttribute('action') === 'products.html' && doc.querySelector('#home-q').name === 'q');
ok('home: footer year is filled', doc.getElementById('year').textContent === String(new Date().getFullYear()));
const evil = w.EtchUI.productCard({ slug: 'x', name: '<img src=x onerror=alert(1)>', summary: '<b>s</b>', materials: ['<i>m</i>'], type: 'letters' }, 'link');
ok('cards show text only, never HTML (editing the catalog cannot inject script)', !evil.querySelector('img') && !evil.querySelector('b') && evil.textContent.includes('<img src=x'));

// products
w = await open('products.html'); doc = w.document;
const cnt = () => doc.querySelectorAll('#results .card').length;
const type = async (v) => { const i = doc.getElementById('q'); i.value = v; i.dispatchEvent(new w.Event('input', { bubbles: true })); await sleep(180); };
ok('products: shows everything at first, with a count', cnt() === CATALOG.length && doc.getElementById('count').textContent === `${CATALOG.length} products` && doc.getElementById('empty').hidden);
await type('ss letters');
ok('products: typing filters live and updates the count', cnt() === 1 && doc.getElementById('count').textContent === '1 product found');
ok('products: the search is kept in the address (shareable)', w.location.search === '?q=ss+letters', w.location.search);
await type('xyzzy');
ok('products: no match shows the helpful empty state with a quote link', cnt() === 0 && !doc.getElementById('empty').hidden && doc.querySelector('#empty a[href="quote.html"]'));
doc.getElementById('reset').click();
ok('products: clear brings everything back and empties the box', cnt() === CATALOG.length && doc.getElementById('q').value === '' && doc.getElementById('empty').hidden);
const chip = (group, label) => [...doc.querySelectorAll(`#${group} .chip[data-value]`)].find(b => b.textContent === label);
chip('material-chips', 'Brass').click();
ok('products: material chip filters and shows it is pressed', cnt() === 2 && chip('material-chips', 'Brass').getAttribute('aria-pressed') === 'true');
chip('type-chips', 'Markers and plaques').click();
ok('products: material and type chips combine', cnt() === 1 && w.location.search.includes('material=Brass') && w.location.search.includes('type=marker'));
chip('material-chips', 'Brass').click(); chip('type-chips', 'Markers and plaques').click();
ok('products: pressing a chip again turns it off', cnt() === CATALOG.length);
doc.querySelector('#results button[data-slug="brass-markers"]').click();
const dlg = doc.getElementById('product-dialog');
ok('products: Details opens the dialog with the product', dlg.open && doc.getElementById('dlg-title').textContent === 'Brass Markers and Plaques' && w.location.hash === '#brass-markers');
ok('products: dialog quote button carries the product to the form', doc.getElementById('dlg-quote').getAttribute('href') === 'quote.html?product=brass-markers');
doc.getElementById('dlg-close').click();
ok('products: closing the dialog clears the link hash', !dlg.open && w.location.hash === '');
w = await open('products.html', '?q=brass', '#stainless-steel-markers'); doc = w.document;
ok('products: a shared link restores the search and opens the product', doc.getElementById('q').value === 'brass' && doc.getElementById('product-dialog').open && doc.getElementById('dlg-title').textContent.startsWith('Stainless Steel Markers'));
w = await open('products.html', '?material=Nope&type=bogus'); doc = w.document;
ok('products: unknown filter values in the address are ignored', doc.querySelectorAll('#results .card').length === CATALOG.length);

// quote form
w = await open('quote.html', '?product=brass-markers'); doc = w.document;
const $ = (id) => doc.getElementById(id);
ok('quote: product and material lists come from the catalog (+ placeholder + other)', $('product').options.length === CATALOG.length + 2 && $('material').options.length === 5 + 2);
ok('quote: ?product= preselects the product and its only material', $('product').value === 'Brass Markers and Plaques' && $('material').value === 'Brass');
ok('quote: "something else" reveals a text box', $('productOther-wrap').hidden && (($('product').value = w.EtchValidate.OTHER), $('product').dispatchEvent(new w.Event('change')), !$('productOther-wrap').hidden));
$('product').value = 'Brass Markers and Plaques'; $('product').dispatchEvent(new w.Event('change'));
ok('quote: delivery date cannot be in the past', /^\d{4}-\d{2}-\d{2}$/.test($('deliveryDate').min));
ok('quote: honeypot field is hidden from people and screen readers', $('website').closest('.hp').getAttribute('aria-hidden') === 'true' && $('website').tabIndex === -1);

let calls = [];
const submit = async () => { $('quote-form').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true })); await sleep(30); };
w.fetch = async (url, opts) => { calls.push({ url, opts }); return { ok: true, status: 201, json: async () => ({ success: true, id: 'INQ-TEST1234' }) }; };
await submit();
ok('quote: empty form shows messages, marks fields, sends nothing', calls.length === 0 && !$('err-name').hidden && $('name').getAttribute('aria-invalid') === 'true' && !$('err-consent').hidden);
ok('quote: focus moves to the first problem', doc.activeElement === $('name'));
const fill = () => { $('name').value = '  Ann Lee '; $('email').value = 'ann@example.com'; $('contact').value = '0917 123 4567'; $('quantity').value = '3'; $('consent').checked = true; };
fill();
await submit();
ok('quote: valid but site not configured: friendly notice, nothing sent', calls.length === 0 && !$('form-banner').hidden && /not switched on/.test($('form-banner').textContent));
w.ETCH_SITE.inquiryUrl = 'https://api.test/inquiry';
await submit();
ok('quote: valid form is posted as JSON to the configured URL', calls.length === 1 && calls[0].url === 'https://api.test/inquiry' && calls[0].opts.method === 'POST');
const sent = JSON.parse(calls[0].opts.body);
ok('quote: payload is cleaned and includes consent and the honeypot', sent.name === 'Ann Lee' && sent.consent === true && sent.website === '' && sent.product === 'Brass Markers and Plaques' && sent.quantity === 3);
ok('quote: success hides the form and shows the reference', $('quote-form').hidden && !$('success').hidden && $('ref').textContent === 'INQ-TEST1234' && !$('submit').disabled);

w = await open('quote.html'); doc = w.document; calls = [];
w.ETCH_SITE.inquiryUrl = 'https://api.test/inquiry';
const reply = (status, body) => { w.fetch = async () => ({ ok: status < 300, status, json: async () => body }); };
const fill2 = () => { $('name').value = 'Ann Lee'; $('email').value = 'ann@example.com'; $('contact').value = '0917 123 4567'; $('product').value = $('product').options[1].value; $('material').value = $('material').options[1].value; $('quantity').value = '1'; $('consent').checked = true; };
const submit2 = async () => { $('quote-form').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true })); await sleep(30); };
fill2(); reply(400, { success: false, errors: { email: 'Server says no.' } }); await submit2();
ok('quote: field messages from the server are shown on the field', $('err-email').textContent === 'Server says no.' && !$('quote-form').hidden);
reply(429, { success: false }); await submit2();
ok('quote: too many requests gets a clear message', /Too many requests/.test($('form-banner').textContent));
reply(413, { success: false }); await submit2();
ok('quote: picture too large gets a clear message', /too large/.test($('form-banner').textContent));
reply(500, { success: false }); await submit2();
ok('quote: server error gets a calm message and the form stays usable', /went wrong/.test($('form-banner').textContent) && !$('submit').disabled);
w.fetch = async () => { throw new Error('offline'); }; await submit2();
ok('quote: no network gets a calm message', /could not reach/.test($('form-banner').textContent) && !$('submit').disabled);
reply(403, { success: false }); await submit2();
ok('quote: failed spam check gets a message', /spam check/.test($('form-banner').textContent));

// ---------- size budget: fast by design ----------
const sizeOf = (f) => fs.statSync(path.join(WWW, f)).size;
// what a visitor actually downloads for a page: the page itself + its CSS + its scripts (before compression, which cuts it by about two thirds)
const weight = (page) => {
  const html = read(page);
  const files = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).concat([...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m => m[1]));
  return sizeOf(page) + files.reduce((sum, f) => sum + sizeOf(f), 0);
};
ok('speed budget: every page downloads under 64 KB in total before compression (page + CSS + scripts)', pages.every(p => weight(p) < 64 * 1024), pages.map(p => p + ':' + weight(p)).join(' '));
ok('speed budget: each page stays under 16 KB', pages.every(p => sizeOf(p) < 16 * 1024), pages.map(p => p + ':' + sizeOf(p)).join(' '));
ok('speed budget: no third-party code is bundled (no frameworks, no CDN scripts)', !/cdn\.|unpkg|jsdelivr|tailwind|jquery|bootstrap/i.test(allText + read('js/site.js') + read('js/quote-page.js').replace('challenges.cloudflare.com', '')));

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
