// The Superuser "Website" manager in jsdom, driven through the real index.html and scripts.
// (The server rules are tested against real SQL in website-admin.test.mjs.)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');

let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function loadApp() {
  let html = fs.readFileSync('Agent/index.html', 'utf8');
  const srcs = [...html.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]);
  html = html.replace(/<script[^>]*src="https?:[^"]*"[^>]*><\/script>/g, '').replace(/<script src="js\/[^"]+"><\/script>/g, '').replace(/<link[^>]*>/g, '');
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://etch.test/' });
  const errors = [];
  for (const s of srcs) { try { dom.window.eval(fs.readFileSync(path.join('Agent', s), 'utf8')); } catch (e) { errors.push(`${s}: ${e.message}`); } }
  return { w: dom.window, doc: dom.window.document, errors };
}

const prod = (n, extra = {}) => ({ id: `p${n}`, slug: `product-${n}`, name: `Product ${n}`, type: 'letters', materials: ['Brass'], summary: `Summary ${n}`, description: `Desc ${n}`, sizes: 'Made to size', details: ['d1', 'd2'], keywords: ['k1'], featured: false, published: true, image_url: '', sort_order: n * 10, updated_at: '2026-12-01 10:00:00', updated_by: 'Boss', ...extra });

const { w, doc, errors } = loadApp();
ok('the real app loads with no script errors', errors.length === 0, errors.join(' | '));
const $ = (id) => doc.getElementById(id);
const WM = w.WebsiteManager;

let calls = [], handler = null;
w.apiCall = async (action, payload) => { calls.push({ action, payload }); return handler ? handler(action, payload) : { success: true, data: [] }; };
const last = (a) => [...calls].reverse().find(c => c.action === a);
WM.shrinkImage = async () => 'data:image/jpeg;base64,QUJD'; // no canvas in jsdom
w.sessionToken = 'tok'; w.sessionId = 's1'; w.sessionName = 'Boss';

let products = [prod(1, { featured: true, image_url: 'https://drive.google.com/file/d/IMG1234567890/view' }), prod(2, { published: false }), prod(3, { name: '<img src=x onerror=alert(1)>Evil' })];
let settings = { hero_image_url: 'https://drive.google.com/file/d/HERO12345678/view', about_image_url: '', contact_phone: '0917 000 0000', contact_email: 'hello@etch.test', contact_messenger: '', contact_facebook: 'https://facebook.com/etch' };
handler = (action, p) => {
  if (action === 'listSiteProducts') return { success: true, data: { products } };
  if (action === 'getSiteSettings') return { success: true, data: { settings } };
  return { success: true, data: [] };
};

// ---------- who can open it ----------
ok('the Website row exists on the profile page and is hidden by default', $('websiteRow') && $('websiteRow').classList.contains('hidden') && /WebsiteManager\.open/.test($('websiteRow').querySelector('button').getAttribute('onclick')));
w.navigateTo = () => {}; // the page change after sign-in is not under test
w.sessionRole = 'Agent';
try { w.AuthManager.loadMainApp(); } catch (e) { /* the rest of the start-up is not under test */ }
ok('an Agent never sees the Website row', $('websiteRow').classList.contains('hidden'));
w.sessionRole = 'Superuser';
try { w.AuthManager.loadMainApp(); } catch (e) { /* ditto */ }
ok('a Superuser sees the Website row', !$('websiteRow').classList.contains('hidden'));
w.sessionRole = 'Agent'; calls = [];
await WM.open();
ok('if an Agent somehow calls it: refused with a message, nothing opens, no website data is requested', $('websiteModal').classList.contains('hidden') && !calls.some(c => /SiteProducts|SiteSettings/.test(c.action)) && /Only a Superuser/.test($('toastHost').textContent));
w.sessionRole = 'Superuser';

// ---------- products list ----------
await WM.open();
let rows = [...doc.querySelectorAll('#webProductList .web-row')];
ok('open: the manager opens and loads products and settings', !$('websiteModal').classList.contains('hidden') && !!last('listSiteProducts') && !!last('getSiteSettings'));
ok('list: one row per product, in order', rows.length === 3 && rows[0].textContent.includes('Product 1') && rows[1].textContent.includes('Product 2'));
ok('list: hidden and featured products are labelled with words', /Featured/.test(rows[0].textContent) && /Hidden/.test(rows[1].textContent) && rows[1].classList.contains('opacity-70'));
ok('list: a picture shows as a small thumbnail, no picture shows an initial', rows[0].querySelector('img') && rows[0].querySelector('img').getAttribute('src') === 'https://lh3.googleusercontent.com/d/IMG1234567890' && !rows[1].querySelector('img') && rows[1].querySelector('span[aria-hidden="true"]').textContent === 'P');
ok('list: names are shown as text, never HTML', !doc.querySelector('#webProductList img[src="x"]') && rows[2].textContent.includes('<img src=x'));
ok('list: first row cannot move up, last cannot move down; buttons are named', rows[0].querySelector('[data-act="up"]').disabled && rows[2].querySelector('[data-act="down"]').disabled && /Move Product 1 down/.test(rows[0].querySelector('[data-act="down"]').getAttribute('aria-label')));
ok('list: the note about the 10 minute delay is shown', /about 10 minutes/.test($('webPanelProducts').textContent));

// ---------- reorder ----------
calls = [];
rows[0].querySelector('[data-act="down"]').click(); await sleep(10);
ok('reorder: moving down sends the whole new order and re-draws the list', last('reorderSiteProducts').payload.ids.join() === 'p2,p1,p3' && doc.querySelector('#webProductList .web-row').dataset.id === 'p2');
handler = (action) => action === 'reorderSiteProducts' ? { success: false, message: 'Server said no.' } : action === 'listSiteProducts' ? { success: true, data: { products } } : { success: true, data: { settings } };
doc.querySelectorAll('#webProductList .web-row')[1].querySelector('[data-act="up"]').click(); await sleep(15);
ok('reorder: if saving fails the person is told and the list is reloaded from the server', /Server said no/.test($('toastHost').textContent) && doc.querySelector('#webProductList .web-row').dataset.id === 'p1');
handler = (action, p) => action === 'listSiteProducts' ? { success: true, data: { products } } : action === 'getSiteSettings' ? { success: true, data: { settings } } : { success: true, data: [] };

// ---------- photos and contact ----------
doc.getElementById('web-tab-content').click();
ok('tabs: Photos and contact shows its panel and marks the tab pressed', !$('webPanelContent').classList.contains('hidden') && $('webPanelProducts').classList.contains('hidden') && $('web-tab-content').getAttribute('aria-pressed') === 'true');
ok('photos: the current photo is shown, an empty slot says so', !$('webHeroImg').classList.contains('hidden') && $('webHeroImg').getAttribute('src') === 'https://lh3.googleusercontent.com/d/HERO12345678' && $('webAboutImg').classList.contains('hidden') && !$('webAboutEmpty').classList.contains('hidden'));
ok('contact: boxes are filled from the settings', $('webPhone').value === '0917 000 0000' && $('webEmail').value === 'hello@etch.test' && $('webMessenger').value === '' && $('webFacebook').value === 'https://facebook.com/etch');
calls = [];
$('webPhone').value = '  0918 111 2222 '; $('webMessenger').value = 'https://m.me/etch';
$('webSaveContact').click(); await sleep(10);
ok('contact: saves all four values, trimmed', JSON.stringify(last('saveSiteSettings').payload.values) === JSON.stringify({ contact_phone: '0918 111 2222', contact_email: 'hello@etch.test', contact_messenger: 'https://m.me/etch', contact_facebook: 'https://facebook.com/etch' }) && /Contact details saved/.test($('toastHost').textContent));
handler = (action) => action === 'saveSiteSettings' ? { success: false, message: 'Please fix the highlighted fields.', errors: { contact_email: 'Please enter a valid email address.', contact_facebook: 'The address must start with https://.' } } : { success: true, data: [] };
$('webSaveContact').click(); await sleep(10);
ok('contact: server messages appear under the right boxes', $('web-err-contact_email').textContent === 'Please enter a valid email address.' && !$('web-err-contact_email').hidden && !$('web-err-contact_facebook').hidden && $('web-err-contact_phone').hidden);

// photo replace
const jpeg = { type: 'image/jpeg', size: 200000 };
handler = (action, p) => action === 'uploadSiteMedia' ? { success: true, data: { url: 'https://drive.google.com/file/d/NEWPHOTO12345/view' } } : { success: true, data: [] };
calls = [];
await WM.replacePhoto('about', jpeg);
ok('photo: uploads as kind "photo", then saves the new address in the right setting, and shows it', last('uploadSiteMedia').payload.kind === 'photo' && last('uploadSiteMedia').payload.image === 'data:image/jpeg;base64,QUJD' && last('saveSiteSettings').payload.values.about_image_url === 'https://drive.google.com/file/d/NEWPHOTO12345/view' && $('webAboutImg').getAttribute('src') === 'https://lh3.googleusercontent.com/d/NEWPHOTO12345' && !$('webAboutImg').classList.contains('hidden'));
calls = [];
await WM.replacePhoto('hero', { type: 'application/pdf', size: 10 });
ok('photo: a file that is not a picture is refused before anything is sent', calls.length === 0 && /PNG, JPG or WebP/.test($('toastHost').textContent));
await WM.replacePhoto('hero', { type: 'image/png', size: 20 * 1024 * 1024 });
ok('photo: a huge file is refused before anything is sent', calls.length === 0 && /too large/.test($('toastHost').textContent));
handler = (action) => action === 'uploadSiteMedia' ? { success: false, message: 'The upload did not work. Please try again.' } : { success: true, data: [] };
await WM.replacePhoto('hero', jpeg);
ok('photo: a failed upload shows the reason and saves nothing', !last('saveSiteSettings') || calls.filter(c => c.action === 'saveSiteSettings').length === 0, JSON.stringify(calls.map(c => c.action)));
WM.shrinkImage = async () => { throw new Error('unreadable'); };
calls = []; await WM.replacePhoto('hero', jpeg);
ok('photo: an unreadable picture gets a friendly message', /could not read that picture/.test($('toastHost').textContent) && !calls.some(c => c.action === 'uploadSiteMedia'));
WM.shrinkImage = async () => 'data:image/jpeg;base64,QUJD';

// ---------- product editor: new ----------
doc.getElementById('web-tab-products').click();
handler = (action, p) => action === 'saveSiteProduct' ? { success: true, data: { product: prod(9, { id: 'new-id', slug: 'wood-signs', name: p.name, materials: p.materials, type: p.type }) } } : { success: true, data: [] };
$('webAddProduct').click();
ok('new product: the editor opens with sensible defaults', !$('websiteProductModal').classList.contains('hidden') && $('webpTitle').textContent === 'New product' && $('webpPublished').checked && !$('webpFeatured').checked && $('webpDelete').classList.contains('hidden') && $('webpSlug').classList.contains('hidden') && $('webpName').value === '');
calls = [];
$('webpSave').click(); await sleep(10);
ok('new product: saving an empty form shows the messages and sends nothing', calls.length === 0 && !$('webp-err-name').hidden && !$('webp-err-materials').hidden && !$('webp-err-summary').hidden);
$('webpName').value = '  Wood Signs '; $('webpType').value = 'marker'; $('webpMaterials').value = 'Wood, Pine ,, Wood'; $('webpSummary').value = 'Carved wooden signs.'; $('webpDescription').value = 'Long text';
$('webpDetails').value = 'one\n\n two \n'; $('webpKeywords').value = 'wood, carved'; $('webpFeatured').checked = true;
$('webpSave').click(); await sleep(15);
const sent = last('saveSiteProduct').payload;
ok('new product: sends clean lists (commas and lines split, blanks dropped), flags and type', sent.id === undefined && sent.type === 'marker' && JSON.stringify(sent.materials) === JSON.stringify(['Wood', 'Pine', 'Wood']) && JSON.stringify(sent.details) === JSON.stringify(['one', 'two']) && JSON.stringify(sent.keywords) === JSON.stringify(['wood', 'carved']) && sent.featured === true && sent.published === true && sent.imageUrl === '');
ok('new product: saved: the editor closes, the row is added to the list, a message confirms', $('websiteProductModal').classList.contains('hidden') && doc.querySelectorAll('#webProductList .web-row').length === 4 && /Product saved/.test($('toastHost').textContent));

// server field errors
handler = () => ({ success: false, message: 'Please fix the highlighted fields.', errors: { type: 'Please choose a type.' } });
WM.openProduct(null); $('webpName').value = 'Ok name'; $('webpMaterials').value = 'Brass'; $('webpSummary').value = 'Fine summary';
$('webpSave').click(); await sleep(15);
ok('server field errors show under the right field and the editor stays open', !$('webp-err-type').hidden && !$('websiteProductModal').classList.contains('hidden') && !$('webpSave').disabled);
handler = () => ({ success: false, message: 'Database exploded.' });
$('webpSave').click(); await sleep(15);
ok('other server errors show a message', /Database exploded/.test($('toastHost').textContent));
w.closeFSModal('websiteProductModal');

// ---------- product editor: edit ----------
handler = (action, p) => action === 'saveSiteProduct' ? { success: true, data: { product: { ...prod(1), ...p, id: 'p1', slug: 'product-1', details: p.details, keywords: p.keywords, image_url: p.imageUrl } } } : { success: true, data: [] };
WM.openProduct('p1');
ok('edit: every field is filled from the product, with the link note and a Delete button', $('webpTitle').textContent === 'Edit product' && $('webpName').value === 'Product 1' && $('webpMaterials').value === 'Brass' && $('webpDetails').value === 'd1\nd2' && $('webpFeatured').checked && !$('webpDelete').classList.contains('hidden') && /products#product-1/.test($('webpSlug').textContent) && !$('webpImg').classList.contains('hidden'));
$('webpName').value = 'Product One'; calls = [];
$('webpSave').click(); await sleep(15);
ok('edit: saving sends the id and keeps the existing picture', last('saveSiteProduct').payload.id === 'p1' && /IMG1234567890/.test(last('saveSiteProduct').payload.imageUrl) && WM.state.products.find(p => p.id === 'p1').name === 'Product One');

// picture in the editor
handler = (action, p) => action === 'uploadSiteMedia' ? { success: true, data: { url: 'https://drive.google.com/file/d/PRODPIC123456/view' } } : action === 'saveSiteProduct' ? { success: true, data: { product: { ...prod(2), image_url: p.imageUrl } } } : { success: true, data: [] };
WM.openProduct('p2'); calls = [];
ok('picture: none yet: the empty note and "Choose picture"', !$('webpImgEmpty').classList.contains('hidden') && $('webpPicBtn').textContent === 'Choose picture' && $('webpPicRemove').classList.contains('hidden'));
await WM.chooseProductPicture(jpeg);
ok('picture: uploaded as kind "product", shown at once, button changes to Replace', last('uploadSiteMedia').payload.kind === 'product' && !$('webpImg').classList.contains('hidden') && $('webpImg').getAttribute('src') === 'https://lh3.googleusercontent.com/d/PRODPIC123456' && $('webpPicBtn').textContent === 'Replace picture' && /Tap Save product/.test($('toastHost').textContent));
$('webpSave').click(); await sleep(15);
ok('picture: the saved product carries the new picture address', /PRODPIC123456/.test(last('saveSiteProduct').payload.imageUrl));
WM.openProduct('p1'); $('webpPicRemove').click();
ok('picture: Remove clears the preview', $('webpImg').classList.contains('hidden') && WM.state.editing.image_url === '');
calls = []; await WM.chooseProductPicture({ type: 'image/gif', size: 5 });
ok('picture: a wrong file type is refused locally', calls.length === 0 && /PNG, JPG or WebP/.test($('toastHost').textContent));
w.closeFSModal('websiteProductModal');

// ---------- delete ----------
WM.openProduct('p1'); calls = [];
let pending = WM.deleteProduct(); await sleep(10);
const dialog = doc.querySelector('[aria-labelledby^="dlgTitle"]');
ok('delete: asks first, in plain words, and offers Hide instead', dialog && /Delete "Product One"/.test(dialog.textContent) && /Show on the website/.test(dialog.textContent));
[...dialog.querySelectorAll('button')].find(b => b.textContent === 'Cancel').click(); await pending;
ok('delete: Cancel sends nothing and keeps the editor open', !calls.some(c => c.action === 'deleteSiteProduct') && !$('websiteProductModal').classList.contains('hidden'));
handler = (action) => action === 'deleteSiteProduct' ? { success: true } : { success: true, data: [] };
pending = WM.deleteProduct(); await sleep(10);
[...doc.querySelectorAll('[aria-labelledby^="dlgTitle"] button')].find(b => b.textContent === 'Delete').click(); await pending; await sleep(10);
ok('delete: Confirm deletes, removes the row and closes the editor', last('deleteSiteProduct').payload.id === 'p1' && !WM.state.products.some(p => p.id === 'p1') && $('websiteProductModal').classList.contains('hidden'));

// ---------- keyboard ----------
w.openFSModal('websiteModal'); // (the page's own start-up can have closed it earlier in this simulated browser)
WM.openProduct('p3');
doc.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
ok('Escape closes the editor (back to the product list)', $('websiteProductModal').classList.contains('hidden') && !$('websiteModal').classList.contains('hidden'));

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
