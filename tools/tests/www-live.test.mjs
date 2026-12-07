// Website pages with LIVE data: the built-in list shows first, then the Worker's list swaps in.
// Also covers what happens when the live data is slow, broken, empty, malicious or already saved in the browser.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { JSDOM, ResourceLoader } = require('jsdom');

const WWW = path.resolve('www');
let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const read = (p) => fs.readFileSync(path.join(WWW, p), 'utf8');

class Loader extends ResourceLoader {
  constructor(configured) { super(); this.configured = configured; }
  fetch(url) {
    const u = new URL(url);
    if (u.hostname !== 'www.etchsignage.com') return Promise.resolve(Buffer.from(''));
    const file = path.join(WWW, u.pathname === '/' ? 'index.html' : u.pathname.replace(/^\//, ''));
    let body = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    if (this.configured && u.pathname === '/data/site.js') body = body.replace("inquiryUrl: ''", "inquiryUrl: 'https://api.test/', catalogTimeoutMs: 80");
    return Promise.resolve(Buffer.from(body));
  }
}

// open(page, { query, hash, respond, cache, configured })
async function open(page, o = {}) {
  const { query = '', hash = '', respond, cache, configured = true, wait = 60 } = o;
  const calls = [];
  const urlPath = page === 'index.html' ? '/' : '/' + page.replace('.html', '');
  const dom = new JSDOM(read(page), {
    url: `https://www.etchsignage.com${urlPath}${query}${hash}`, runScripts: 'dangerously', resources: new Loader(configured), pretendToBeVisual: true,
    beforeParse(window) {
      window.fetch = (u, opts) => { calls.push(String(u)); return respond ? respond(u, opts) : Promise.reject(new Error('offline')); };
      if (cache !== undefined) window.localStorage.setItem('etch_catalog_v1', typeof cache === 'string' ? cache : JSON.stringify(cache));
    }
  });
  await new Promise(r => dom.window.addEventListener('load', r));
  await sleep(wait);
  return { w: dom.window, doc: dom.window.document, calls };
}

const product = (n, extra = {}) => ({ slug: `live-${n}`, name: `Live Product ${n}`, type: 'letters', materials: ['Wood'], summary: `Summary ${n}`, description: `Description ${n}`, sizes: '', details: ['d1'], keywords: ['k'], featured: true, image: '', ...extra });
const payload = (over = {}) => ({ success: true, products: [product(1), product(2), product(3), product(4, { featured: false })], settings: { heroImage: '', aboutImage: '', hasLogo: false, contact: { phone: '', email: '', messenger: '', facebook: '' } }, referrers: [], ...over });
const good = (body) => () => Promise.resolve({ ok: true, status: 200, json: async () => body });
const names = (doc) => [...doc.querySelectorAll('#featured h3, #results h3')].map(h => h.textContent);

// ================= loader: parsing and safety =================
let { w } = await open('index.html', { configured: false });
const N = w.EtchCatalog.normalize;
ok('loader: a normal payload passes', N(payload()) !== null && N(payload()).products.length === 4);
ok('loader: failure or odd shapes are refused', N(null) === null && N({ success: false }) === null && N({ success: true, products: 'x' }) === null);
let n = N(payload({ products: [product(1), { ...product(2), slug: 'Bad Slug' }, { ...product(3), materials: [] }, { ...product(4), name: '' }, 'junk', null] }));
ok('loader: bad products are dropped one by one, good ones stay', n.products.length === 1 && n.products[0].slug === 'live-1');
n = N(payload({ products: [] }));
ok('loader: an empty live list keeps the built-in products', n.products.length === 8);
n = N(payload({ products: [product(1, { image: 'javascript:alert(1)' }), product(2, { image: 'http://insecure.test/a.jpg' }), product(3, { image: 'https://ok.test/a.jpg' })] }));
ok('loader: only https pictures are kept', n.products[0].image === '' && n.products[1].image === '' && n.products[2].image === 'https://ok.test/a.jpg');
n = N(payload({ settings: { heroImage: 'javascript:x', aboutImage: 'https://ok.test/a.jpg', hasLogo: 'yes', contact: { phone: 'Call 0917-123 4567 now!', email: 'not an email', messenger: 'javascript:alert(1)', facebook: 'http://insecure.test' } } }));
ok('loader: settings are cleaned: https only, phone digits only, bad email dropped', n.settings.heroImage === '' && n.settings.aboutImage === 'https://ok.test/a.jpg' && n.settings.hasLogo === false && n.settings.contact.phone === '0917-123 4567' && n.settings.contact.email === '' && n.settings.contact.messenger === '' && n.settings.contact.facebook === '');
n = N(payload({ referrers: ['Ann', ' ann ', 'Bob', '', 5, null, '<b>x</b>'] }));
ok('loader: referrers are trimmed, de-duplicated and text only', JSON.stringify(n.referrers) === JSON.stringify(['Ann', 'Bob', '<b>x</b>']));
n = N(payload({ referrers: Array.from({ length: 300 }, (_, i) => 'Name' + i) }));
ok('loader: the referrer list is capped', n.referrers.length === 100);

// ================= no Worker configured =================
let r = await open('products.html', { configured: false, respond: good(payload()) });
ok('not configured: the built-in list is used and nothing is fetched', r.calls.length === 0 && r.doc.querySelectorAll('#results .card').length === 8);

// ================= live data arrives (home) =================
r = await open('index.html', { respond: good(payload({ settings: { heroImage: 'https://drive.google.com/file/d/NEWHERO12345/view', aboutImage: 'https://drive.google.com/file/d/NEWABOUT1234/view', hasLogo: true, contact: { phone: '0917 000 0000', email: 'hello@etch.test', messenger: 'https://m.me/etch', facebook: 'https://facebook.com/etch' } } })) });
ok('live: the catalog is fetched once from the Worker', r.calls.length === 1 && r.calls[0] === 'https://api.test/catalog', r.calls.join());
ok('live: home page shows the live featured products', names(r.doc).join() === 'Live Product 1,Live Product 2,Live Product 3');
ok('live: home photos switch to the live pictures, resized', r.doc.getElementById('hero-photo').getAttribute('src') === 'https://lh3.googleusercontent.com/d/NEWHERO12345=w1000' && r.doc.getElementById('about-photo').getAttribute('src') === 'https://lh3.googleusercontent.com/d/NEWABOUT1234=w900');
const foot = r.doc.getElementById('contact-list');
ok('live: footer shows phone (call link), email, Messenger and Facebook', foot.querySelector('a[href="tel:09170000000"]') && foot.querySelector('a[href="mailto:hello@etch.test"]') && foot.querySelector('a[href="https://m.me/etch"]') && foot.querySelector('a[href="https://facebook.com/etch"]'));
ok('live: header logo comes from the Worker', r.doc.querySelector('.site-header .mark.has-logo img').getAttribute('src') === 'https://api.test/logo?s=96');
ok('live: footer logo is shown', !r.doc.getElementById('footer-logo').hidden && r.doc.getElementById('footer-logo').getAttribute('src') === 'https://api.test/logo?s=96');
ok('live: favicon and home-screen icon use the logo', r.doc.querySelector('link[rel~="icon"]').getAttribute('href') === 'https://api.test/logo?s=64' && r.doc.querySelector('link[rel="apple-touch-icon"]').getAttribute('href') === 'https://api.test/logo?s=192');
r.doc.querySelector('.site-header .mark img').dispatchEvent(new r.w.Event('error'));
ok('live: if the logo fails to load the "E" mark comes back', r.doc.querySelector('.site-header .mark').textContent === 'E' && !r.doc.querySelector('.site-header .mark').classList.contains('has-logo'));
ok('live: the data is saved in the browser for the next visit', (() => { const c = JSON.parse(r.w.localStorage.getItem('etch_catalog_v1')); return c && typeof c.t === 'number' && c.data.products.length === 4; })());

r = await open('index.html', { respond: good(payload({ settings: { hasLogo: false, contact: { messenger: 'javascript:alert(1)', facebook: 'http://insecure.test', phone: '', email: '' } } })) });
ok('live: no logo set: the "E" mark and the built-in favicon stay', r.doc.querySelector('.site-header .mark').textContent === 'E' && /^data:image\/svg/.test(r.doc.querySelector('link[rel~="icon"]').getAttribute('href')) && r.doc.getElementById('footer-logo').hidden);
ok('live: unsafe contact links are never rendered', ![...r.doc.querySelectorAll('#contact-list a')].some(a => /^javascript:|^http:/.test(a.getAttribute('href'))) && r.doc.querySelectorAll('#contact-list li').length === 1);

// ================= live data is unavailable or unusable =================
r = await open('products.html', { respond: () => Promise.reject(new Error('offline')) });
ok('offline: the built-in list stays and the page works', r.doc.querySelectorAll('#results .card').length === 8 && r.calls.length === 1);
r = await open('products.html', { respond: () => Promise.resolve({ ok: false, status: 503, json: async () => ({ success: false }) }) });
ok('server error 503: the built-in list stays', r.doc.querySelectorAll('#results .card').length === 8);
r = await open('products.html', { respond: () => Promise.resolve({ ok: true, status: 200, json: async () => { throw new Error('not json'); } }) });
ok('a reply that is not JSON is ignored', r.doc.querySelectorAll('#results .card').length === 8);
r = await open('products.html', { respond: (u, opts) => new Promise((_, rej) => opts.signal.addEventListener('abort', () => rej(new Error('aborted')))), wait: 200 });
ok('a server that never answers is given up on (timeout) and the built-in list stays', r.doc.querySelectorAll('#results .card').length === 8);
r = await open('index.html', { respond: good(payload({ products: [], referrers: ['Ann'], settings: { contact: { phone: '0917 111 2222' }, hasLogo: false } })) });
ok('an empty live product list keeps the built-in products but still applies the other settings', names(r.doc).length === 4 && !names(r.doc)[0].startsWith('Live') && r.doc.querySelector('#contact-list a[href^="tel:"]'));

// ================= saved copy in the browser =================
const saved = (t) => ({ t, data: { products: [product(9)], settings: { heroImage: '', aboutImage: '', hasLogo: false, contact: { phone: '', email: '', messenger: '', facebook: '' } }, referrers: ['Saved Agent'] } });
r = await open('products.html', { cache: saved(Date.now() - 60 * 1000), respond: good(payload()) });
ok('a fresh saved copy (under 10 minutes) is used with no request at all', r.calls.length === 0 && names(r.doc).join() === 'Live Product 9');
r = await open('products.html', { cache: saved(Date.now() - 3600 * 1000), respond: good(payload()) });
ok('an old saved copy is shown at once, then replaced by the live list', r.calls.length === 1 && names(r.doc).join() === 'Live Product 1,Live Product 2,Live Product 3,Live Product 4');
r = await open('products.html', { cache: '{broken json', respond: good(payload()) });
ok('a damaged saved copy is ignored', r.calls.length === 1 && names(r.doc).length === 4);
r = await open('products.html', { cache: { t: Date.now(), data: { products: [{ slug: 'BAD' }] } }, respond: good(payload()) });
ok('a saved copy with bad products is ignored too', names(r.doc).length === 4 || names(r.doc).length === 8, names(r.doc).join());

// ================= products page =================
r = await open('products.html', { respond: good(payload({ products: [product(1, { image: 'https://drive.google.com/file/d/PRODIMG12345/view' }), product(2, { type: 'plaque-type', materials: ['Glass'] })] })) });
const chips = [...r.doc.querySelectorAll('#material-chips .chip[data-value]')].map(c => c.textContent);
ok('products: filters are rebuilt from the live list', chips.join() === 'Wood,Glass');
ok('products: unknown types still get a filter (labelled with their name)', [...r.doc.querySelectorAll('#type-chips .chip[data-value]')].map(c => c.textContent).join() === 'Letters and logos,plaque-type');
ok('products: card pictures use the resized Google address', r.doc.querySelector('#results .thumb img').getAttribute('src') === 'https://lh3.googleusercontent.com/d/PRODIMG12345=w640');
r = await open('products.html', { query: '?material=Brass&type=marker', respond: good(payload()) });
ok('products: a filter that no longer exists is dropped (nothing hidden by mistake)', r.doc.querySelectorAll('#results .card').length === 4 && !r.w.location.search.includes('Brass'));
r = await open('products.html', { hash: '#live-2', respond: good(payload()) });
ok('products: a shared link to a live-only product opens it once the live list arrives', r.doc.getElementById('product-dialog').open && r.doc.getElementById('dlg-title').textContent === 'Live Product 2');
r = await open('products.html', { hash: '#live-1', respond: good(payload({ products: [product(1, { image: 'https://drive.google.com/file/d/DLGIMG123456/view' })] })) });
ok('products: the dialog shows the product picture', !r.doc.getElementById('dlg-image').hidden && r.doc.getElementById('dlg-image').getAttribute('src') === 'https://lh3.googleusercontent.com/d/DLGIMG123456=w800');
r = await open('products.html', { respond: good(payload({ products: [product(1, { name: '<img src=x onerror=alert(1)>Bad', summary: '<script>alert(1)</script>', description: '<b>d</b>' })] })) });
r.doc.querySelector('#results button[data-slug]').click();
ok('products: live text is shown as text everywhere, never as HTML', !r.doc.querySelector('#results img[src="x"]') && !r.doc.querySelector('#results script') && !r.doc.querySelector('#product-dialog b') && r.doc.getElementById('dlg-title').textContent.includes('<img src=x'));
// a product is open when newer data arrives
r = await open('products.html', { respond: good(payload()), wait: 5 });
r.w.EtchCatalog.get(); // (loader finished or not: drive the update by hand for a clean test)
r = await open('products.html', { configured: false });
r.doc.querySelector('#results button[data-slug="brass-markers"]').click();
ok('products: (built-in) dialog opens for a built-in product', r.doc.getElementById('product-dialog').open);

// ================= quote page =================
const referrerPayload = payload({ referrers: ['Ann L.', 'Bob Reyes', '<b>x</b>'] });
r = await open('quote.html', { respond: good(referrerPayload) });
let ref = r.doc.getElementById('referredBy');
ok('quote: "Referred by" becomes a list of the active agents', ref.tagName === 'SELECT' && [...ref.options].map(o => o.textContent).join('|') === 'Nobody / not sure|Ann L.|Bob Reyes|<b>x</b>' && !r.doc.getElementById('referredBy-help').hidden);
ok('quote: agent names are shown as text only', !ref.querySelector('b'));
ok('quote: the label still points at the field', r.doc.querySelector('label[for="referredBy"]') && r.doc.getElementById('referredBy') === ref);
ok('quote: product list now has the live products', [...r.doc.getElementById('product').options].some(o => o.value === 'Live Product 2'));
r = await open('quote.html', { respond: good(payload({ referrers: [] })) });
ok('quote: no agents yet: it stays a plain text box', r.doc.getElementById('referredBy').tagName === 'INPUT' && r.doc.getElementById('referredBy-help').hidden);
r = await open('quote.html', { configured: false });
ok('quote: built-in mode: text box, built-in products', r.doc.getElementById('referredBy').tagName === 'INPUT' && r.doc.getElementById('product').options.length === 10);
r = await open('quote.html', { cache: saved(Date.now()), respond: good(payload()) });
ok('quote: a saved copy gives the list at once', r.doc.getElementById('referredBy').tagName === 'SELECT' && [...r.doc.getElementById('referredBy').options].some(o => o.value === 'Saved Agent'));
r = await open('quote.html', { query: '?product=live-3', respond: good(payload()) });
ok('quote: a link from a live-only product preselects it once live data arrives', r.doc.getElementById('product').value === 'Live Product 3' && r.doc.getElementById('material').value === 'Wood');
// submit with a referrer
r = await open('quote.html', { respond: good(referrerPayload), wait: 80 });
const sent = [];
r.w.fetch = async (url, opts) => { sent.push({ url, opts }); return { ok: true, status: 201, json: async () => ({ success: true, id: 'INQ-TEST1234' }) }; };
const d = r.doc; const $ = (id) => d.getElementById(id);
$('name').value = 'Ann Lee'; $('email').value = 'ann@example.com'; $('contact').value = '0917 123 4567'; $('product').value = 'Live Product 1'; $('material').value = 'Wood'; $('quantity').value = '2'; $('consent').checked = true; $('referredBy').value = 'Ann L.';
$('quote-form').dispatchEvent(new r.w.Event('submit', { cancelable: true, bubbles: true })); await sleep(40);
ok('quote: the chosen agent is sent with the request', sent.length === 1 && JSON.parse(sent[0].opts.body).referredBy === 'Ann L.' && sent[0].url === 'https://api.test/');
// typed text carried over when the list appears late
r = await open('quote.html', { respond: () => new Promise(res => setTimeout(() => res({ ok: true, status: 200, json: async () => referrerPayload }), 30)), wait: 5 });
r.doc.getElementById('referredBy').value = 'bob reyes';
await sleep(80);
ok('quote: text typed before the list arrived is kept if it matches a name', r.doc.getElementById('referredBy').tagName === 'SELECT' && r.doc.getElementById('referredBy').value === 'Bob Reyes');

// ================= every page picks up the logo and contact details =================
for (const page of ['privacy.html', '404.html']) {
  r = await open(page, { respond: good(payload({ settings: { hasLogo: true, contact: { phone: '0917 000 0000', email: '', messenger: '', facebook: '' } } })) });
  ok(`${page}: also gets the live logo and contact details`, r.doc.querySelector('.site-header .mark img') && r.doc.querySelector('#contact-list a[href^="tel:"]'));
}

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
