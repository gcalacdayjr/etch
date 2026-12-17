// The Inquiries tab and detail screen in jsdom, driven through the real index.html and scripts.
// (The server-side rules are tested separately against real SQL in inquiries.test.mjs.)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');

let failed = 0, passed = 0;
const ok = (name, cond, detail = '') => { if (cond) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); } };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function loadApp() {
  const root = 'Agent';
  let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const srcs = [...html.matchAll(/<script src="(js\/[^"]+)"><\/script>/g)].map(m => m[1]);
  html = html.replace(/<script[^>]*src="https?:[^"]*"[^>]*><\/script>/g, '').replace(/<script src="js\/[^"]+"><\/script>/g, '').replace(/<link[^>]*>/g, '');
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://etch.test/' });
  const errors = [];
  for (const s of srcs) { try { dom.window.eval(fs.readFileSync(path.join(root, s), 'utf8')); } catch (e) { errors.push(`${s}: ${e.message}`); } }
  return { w: dom.window, doc: dom.window.document, errors };
}

const row = (n, extra = {}) => ({ id: `id-${n}`, ref: `INQ-0000000${n}`, name: `Customer ${n}`, email: `c${n}@example.com`, contact: '0917 123 4567', company: n === 1 ? 'Acme Corp' : '', position: '', referred_by: '', address: n === 1 ? '1 Main St' : '', product: 'Brass Markers', material: 'Brass', quantity: n, delivery_date: '', notes: '', image_url: '', status: 'New', assigned_agent_id: null, assigned_name: null, referred_agent_id: null, internal_notes: '', quotation_number: null, created_at: '2026-12-01 10:00:00', updated_at: null, ...extra });

const { w, doc, errors } = loadApp();
ok('the real app loads with no script errors', errors.length === 0, errors.join(' | '));
const $ = (id) => doc.getElementById(id);
const IM = w.InquiryManager;

// ---------- structure ----------
ok('tab bar: Home, Quotes, +, Inquiries, Profile (Statements moved into Profile)', ['menu-dashboard', 'menu-quotations', 'fabBtn', 'menu-inquiries', 'dock-profile'].every(id => $(id)) && !$('dock-soa'));
ok('the profile page lists Statements of Account', [...doc.querySelectorAll('#accountMenu .profile-row')].some(b => /Statements of Account/.test(b.textContent) && /loadSOA/.test(b.getAttribute('onclick'))));
ok('the Inquiries tab has a badge that starts hidden', $('inquiryBadge').classList.contains('hidden'));
ok('the badge colour has enough contrast (white on red-600)', $('inquiryBadge').classList.contains('bg-red-600'));

// ---------- a scriptable server ----------
let calls = [], handler = null;
w.apiCall = async (action, payload) => { calls.push({ action, payload }); return handler ? handler(action, payload) : { success: true, data: [] }; };
const lastCall = (a) => [...calls].reverse().find(c => c.action === a);
w.sessionToken = 'tok'; w.sessionRole = 'Agent'; w.sessionId = 'a1'; w.sessionName = 'Ann Lee'; w.sessionDisplayName = 'Ann L.';
w.sessionAgents = [{ id: 'a1', name: 'Ann Lee' }, { id: 'a2', name: 'Bob Reyes' }];

let items = [row(1), row(2, { status: 'Contacted', assigned_agent_id: 'a1', assigned_name: 'Ann L.' }), row(3, { name: '<img src=x onerror=alert(1)>Evil', company: '<b>Co</b>' })];
handler = (action, p) => {
  if (action === 'getInquiries') return { success: true, data: { inquiries: items, hasMore: false } };
  if (action === 'getInquiryCounts') return { success: true, data: { new: 3 } };
  return { success: true, data: [] };
};

// ---------- list ----------
await IM.load();
await sleep(10);
let rows = [...doc.querySelectorAll('#inquiryList .inq-row')];
ok('list: asks for the New tab first with paging', lastCall('getInquiries').payload.tab === 'new' && lastCall('getInquiries').payload.offset === 0 && lastCall('getInquiries').payload.limit === 30);
ok('list: one row per inquiry with name, company, product, material, quantity, status', rows.length === 3 && rows[0].textContent.includes('Customer 1') && rows[0].textContent.includes('Acme Corp') && rows[0].textContent.includes('Brass Markers') && rows[0].textContent.includes('Brass') && rows[0].textContent.includes('\u00d7 1'));
ok('list: status shown as a word (not colour alone)', rows[0].querySelector('.status-badge').textContent === 'New' && rows[0].querySelector('.status-badge').classList.contains('status-New'));
ok('list: unassigned is flagged, assigned shows the person', /Unassigned/.test(rows[0].textContent) && /Ann L\./.test(rows[1].textContent));
ok('list: shows the reference code', /INQ-00000001/.test(rows[0].textContent));
ok('list: customer text is shown as text, never as HTML', !doc.querySelector('#inquiryList img') && !doc.querySelector('#inquiryList b') && rows[2].textContent.includes('<img src=x'));
ok('list: rows are real buttons (keyboard and screen reader friendly)', rows.every(r => r.tagName === 'BUTTON' && r.dataset.id));
ok('list: the badge was refreshed after loading', $('inquiryBadge').textContent === '3' && !$('inquiryBadge').classList.contains('hidden') && $('menu-inquiries').getAttribute('aria-label') === 'Inquiries, 3 new');

// ---------- tabs, search, paging, errors ----------
items = [];
await IM.switchTab('mine'); await sleep(5);
ok('tabs: Mine asks for Mine and shows its own empty message', lastCall('getInquiries').payload.tab === 'mine' && /Nothing assigned to you/.test($('inquiryList').textContent));
ok('tabs: the pressed tab is marked', $('inq-tab-mine').getAttribute('aria-pressed') === 'true' && $('inq-tab-new').getAttribute('aria-pressed') === 'false' && $('inq-tab-mine').classList.contains('bg-white'));
await IM.switchTab('closed'); await sleep(5);
ok('tabs: Closed has its own empty message', /No closed inquiries/.test($('inquiryList').textContent));
await IM.switchTab('bogus'); ok('tabs: an unknown tab is ignored', IM.state.tab === 'closed');

items = [row(4)];
IM.state.q = '';
const input = $('inquirySearch'); input.value = 'brass'; input.dispatchEvent(new w.Event('input', { bubbles: true }));
await sleep(120);
ok('search: not sent on every keystroke (waits a moment)', lastCall('getInquiries').payload.q !== 'brass');
await sleep(250);
ok('search: sent after a short pause with the text', lastCall('getInquiries').payload.q === 'brass');
items = [];
input.value = 'zzz'; input.dispatchEvent(new w.Event('input', { bubbles: true })); await sleep(330);
ok('search: no result says "No matches"', /No matches/.test($('inquiryList').textContent));

items = Array.from({ length: 30 }, (_, i) => row(100 + i));
handler = (action, p) => action === 'getInquiries' ? { success: true, data: { inquiries: p.offset ? [row(200), row(201)] : items, hasMore: !p.offset } } : { success: true, data: { new: 0 } };
IM.state.q = ''; await IM.switchTab('all'); await sleep(5);
ok('paging: a full page shows Load more', !$('inquiryMore').classList.contains('hidden') && doc.querySelectorAll('#inquiryList .inq-row').length === 30);
$('inquiryMore').click(); await sleep(10);
ok('paging: Load more asks for the next page and adds to the list', lastCall('getInquiries').payload.offset === 30 && doc.querySelectorAll('#inquiryList .inq-row').length === 32 && $('inquiryMore').classList.contains('hidden'));

// slow first answer must not overwrite a newer one
let resolveSlow;
handler = (action, p) => action === 'getInquiries' ? (p.tab === 'new' ? new Promise(r => { resolveSlow = () => r({ success: true, data: { inquiries: [row(900, { name: 'SLOW OLD' })], hasMore: false } }); }) : { success: true, data: { inquiries: [row(901, { name: 'FAST NEW' })], hasMore: false } }) : { success: true, data: { new: 0 } };
const slow = IM.switchTab('new'); await sleep(5);
await IM.switchTab('mine'); await sleep(5);
resolveSlow(); await slow; await sleep(5);
ok('a slow old answer never replaces a newer one', /FAST NEW/.test($('inquiryList').textContent) && !/SLOW OLD/.test($('inquiryList').textContent));

handler = (action) => action === 'getInquiries' ? { success: false, message: 'Inquiries are not set up yet' } : { success: true, data: { new: 0 } };
await IM.load();
ok('errors: a clear message with Try again, never a blank screen', /Could not load inquiries/.test($('inquiryList').textContent) && /not set up yet/.test($('inquiryList').textContent) && $('inquiryList').querySelector('button'));

// ---------- badge ----------
calls = [];
handler = () => ({ success: true, data: { new: 120 } });
await IM.refreshBadge();
ok('badge: more than 99 shows 99+', $('inquiryBadge').textContent === '99+');
handler = () => ({ success: true, data: { new: 0 } });
await IM.refreshBadge();
ok('badge: zero hides it and clears the label', $('inquiryBadge').classList.contains('hidden') && $('menu-inquiries').getAttribute('aria-label') === 'Inquiries');
calls = []; w.sessionToken = '';
await IM.refreshBadge();
ok('badge: not signed in means no request', calls.length === 0);
w.sessionToken = 'tok';
IM.startPolling(); const timer = IM.state.poll; IM.startPolling();
ok('badge: polling starts once, not twice', IM.state.poll === timer && !!timer);
clearInterval(IM.state.poll);

// ---------- detail: an Agent ----------
const full = row(1, { company: 'Acme Corp', position: 'Buyer', address: '1 Main St\nValenzuela', notes: 'line one\nline two', delivery_date: '2027-01-15', referred_by: 'Ann L.', image_url: 'https://drive.google.com/file/d/IMG1234567890/view?usp=drivesdk' });
items = [full];
handler = (action) => action === 'getInquiries' ? { success: true, data: { inquiries: items, hasMore: false } } : { success: true, data: { new: 1 } };
IM.state.q = ''; await IM.switchTab('new'); await sleep(5);
doc.querySelector('#inquiryList .inq-row').click();
ok('detail: tapping a row opens the full-screen detail', !$('inquiryModal').classList.contains('hidden') && $('inqTitle').textContent === 'Customer 1' && $('inqRef').textContent.startsWith('INQ-00000001'));
ok('detail: status is shown as a word', $('inqStatusBadge').textContent === 'New');
ok('detail: call, text and email are real links', $('inqCall').getAttribute('href') === 'tel:09171234567' && $('inqText').getAttribute('href') === 'sms:09171234567' && $('inqEmail').getAttribute('href') === 'mailto:c1@example.com');
ok('detail: phone and email are also shown as text', $('inqPhone').textContent === '0917 123 4567' && $('inqMail').textContent === 'c1@example.com');
ok('detail: company and position line', $('inqCompany').textContent === 'Acme Corp · Buyer');
const dt = [...$('inqDetails').querySelectorAll('dt')].map(d => d.textContent);
ok('detail: only filled rows are listed', dt.join() === 'Product,Material,Quantity,Preferred date,Address,Referred by,Notes from customer', dt.join());
ok('detail: the picture is shown through Google\'s address and opens the viewer', !$('inqPhotoBtn').classList.contains('hidden') && $('inqPhoto').getAttribute('src') === 'https://lh3.googleusercontent.com/d/IMG1234567890');
$('inqPhotoBtn').click();
ok('detail: tapping the picture opens the big viewer', !$('imageModal').classList.contains('hidden') && $('modalImageSrc').getAttribute('src') === $('inqPhoto').src);
w.closeFSModal('imageModal');
ok('detail: an unassigned inquiry: Claim shown, status chips and notes locked with a hint', !$('inqClaim').classList.contains('hidden') && [...$('inqStatusChips').querySelectorAll('button')].every(b => b.disabled) && $('inqNotes').disabled && $('inqSaveNotes').disabled && !$('inqLockNote').classList.contains('hidden') && $('inqAssign').classList.contains('hidden'));
ok('detail: an Agent does not get the assign list', $('inqAssign').classList.contains('hidden'));

items = [row(5, { contact: 'n/a', email: 'not-an-email' })];
await IM.load(); doc.querySelector('#inquiryList .inq-row').click();
ok('detail: unusable phone and email are not turned into links', !$('inqCall').hasAttribute('href') && $('inqCall').getAttribute('aria-disabled') === 'true' && !$('inqEmail').hasAttribute('href') && !$('inqText').hasAttribute('href'));
w.closeFSModal('inquiryModal');

items = [row(1)];
await IM.load(); doc.querySelector('#inquiryList .inq-row').click();
handler = (action, p) => action === 'claimInquiry' ? { success: false, message: 'Someone else already took this inquiry.' } : action === 'getInquiries' ? { success: true, data: { inquiries: [row(1, { assigned_agent_id: 'a9', assigned_name: 'Other' })], hasMore: false } } : { success: true, data: { new: 0 } };
$('inqClaim').click(); await sleep(15);
ok('claim: if someone else was faster the person is told and the list refreshes', /already took/.test($('toastHost').textContent) && lastCall('getInquiries'));
items = [row(1)];
handler = (action) => action === 'getInquiries' ? { success: true, data: { inquiries: items, hasMore: false } } : { success: true, data: { new: 0 } };
await IM.load(); doc.querySelector('#inquiryList .inq-row').click();
handler = (action, p) => action === 'claimInquiry' ? { success: true } : { success: true, data: { new: 0 } };
$('inqClaim').click(); await sleep(15);
ok('claim: sends the id, then the screen unlocks', lastCall('claimInquiry').payload.id === 'id-1' && $('inqClaim').classList.contains('hidden') && $('inqAssigned').textContent === 'Ann L.' && ![...$('inqStatusChips').querySelectorAll('button')].some(b => b.disabled) && !$('inqNotes').disabled && $('inqLockNote').classList.contains('hidden'));
ok('claim: the list shows the new owner too', /Ann L\./.test($('inquiryList').textContent));

// status and notes
calls = [];
[...$('inqStatusChips').querySelectorAll('button')].find(b => b.dataset.status === 'Contacted').click(); await sleep(15);
ok('status: tapping a status saves it, updates the badge and the list', lastCall('updateInquiry').payload.status === 'Contacted' && $('inqStatusBadge').textContent === 'Contacted' && doc.querySelector('#inquiryList .status-badge').textContent === 'Contacted' && [...$('inqStatusChips').querySelectorAll('button')].find(b => b.dataset.status === 'Contacted').getAttribute('aria-pressed') === 'true');
calls = [];
[...$('inqStatusChips').querySelectorAll('button')].find(b => b.dataset.status === 'Contacted').click(); await sleep(10);
ok('status: tapping the current status does nothing', !lastCall('updateInquiry'));
$('inqNotes').value = '  called, sending sample  '; $('inqSaveNotes').click(); await sleep(15);
ok('notes: saved and shown again trimmed', lastCall('updateInquiry').payload.notes === '  called, sending sample  ' && IM.state.current.internal_notes === 'called, sending sample');
handler = (action) => action === 'updateInquiry' ? { success: false, message: 'Invalid status.' } : { success: true, data: { new: 0 } };
[...$('inqStatusChips').querySelectorAll('button')].find(b => b.dataset.status === 'Won').click(); await sleep(15);
ok('status: a server refusal shows a message and keeps the old status', /Invalid status/.test($('toastHost').textContent) && $('inqStatusBadge').textContent === 'Contacted');
w.closeFSModal('inquiryModal');

// ---------- detail: a Superuser ----------
w.sessionRole = 'Superuser'; w.sessionId = 's1';
items = [row(6, { assigned_agent_id: 'a2', assigned_name: 'Bob Reyes' })];
handler = (action) => action === 'getInquiries' ? { success: true, data: { inquiries: items, hasMore: false } } : { success: true, data: { new: 0 } };
await IM.load(); doc.querySelector('#inquiryList .inq-row').click();
ok('Superuser: sees the assign list with everyone, and chips are not locked', !$('inqAssign').classList.contains('hidden') && [...$('inqAssign').options].map(o => o.textContent).join() === 'Unassigned,Ann Lee,Bob Reyes' && $('inqAssign').value === 'a2' && ![...$('inqStatusChips').querySelectorAll('button')].some(b => b.disabled));
$('inqAssign').value = 'a1'; $('inqAssign').dispatchEvent(new w.Event('change')); await sleep(15);
ok('Superuser: assigning sends the person and updates the screen', lastCall('updateInquiry').payload.assignedAgentId === 'a1' && $('inqAssigned').textContent === 'Ann Lee');
$('inqAssign').value = ''; $('inqAssign').dispatchEvent(new w.Event('change')); await sleep(15);
ok('Superuser: choosing Unassigned unassigns', lastCall('updateInquiry').payload.assignedAgentId === '' && $('inqAssigned').textContent === 'Nobody yet' && !$('inqClaim').classList.contains('hidden'));
w.closeFSModal('inquiryModal');
w.sessionRole = 'Agent'; w.sessionId = 'a1';

// ---------- create a quotation from an inquiry ----------
items = [row(1, { company: 'Acme Corp', address: '1 Main St', notes: 'for the lobby', quantity: 3, assigned_agent_id: 'a1', assigned_name: 'Ann L.' })];
await IM.load(); doc.querySelector('#inquiryList .inq-row').click();
$('inqCreateQuote').click();
ok('quotation: the New Quotation form opens pre-filled from the inquiry', !$('newQuotationModal').classList.contains('hidden') && $('customerName').value === 'Acme Corp' && $('customerAddress').value === '1 Main St');
const desc = doc.querySelector('#lineItemsContainer input[name="itemDescription"]'), qty = doc.querySelector('#lineItemsContainer input[name="quantity"]');
ok('quotation: the first item is the product, material and notes; quantity carried over; price left for the agent', desc.value === 'Brass Markers (Brass) - for the lobby' && qty.value === '3' && doc.querySelector('#lineItemsContainer input[name="unitCost"]').value === '');
ok('quotation: a note says where it came from', /INQ-00000001/.test($('quoteInquiryNote').textContent));
doc.querySelector('#lineItemsContainer input[name="unitCost"]').value = '1500';
calls = [];
handler = (action) => action === 'processForm' ? { success: true, quotationNumber: 'Q202612020001' } : action === 'getInquiries' ? { success: true, data: { inquiries: [], hasMore: false } } : action === 'getUserQuotations' ? { success: true, data: [], deletedData: [] } : { success: true, data: { new: 0 } };
$('quotationForm').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true })); await sleep(40);
ok('quotation: the request carries the inquiry id so the Worker links it', lastCall('processForm') && lastCall('processForm').payload.inquiryId === 'id-1');
ok('quotation: afterwards the inbox and badge refresh', !!lastCall('getInquiryCounts') || !!lastCall('getInquiries'));
ok('quotation: the link is forgotten after sending', w.QuotationFormManager.state.pendingInquiryId === null && !$('quoteInquiryNote'));
calls = [];
w.openNewQuotationModal();
ok('quotation: a normal New Quotation afterwards is NOT linked and has no note', w.QuotationFormManager.state.pendingInquiryId === null && !$('quoteInquiryNote'));
IM.state.current = items[0]; w.QuotationFormManager.prefillFromInquiry(items[0]);
w.closeFSModal('newQuotationModal'); w.openNewQuotationModal();
ok('quotation: abandoning the pre-filled form does not leak the link into the next one', w.QuotationFormManager.state.pendingInquiryId === null && !$('quoteInquiryNote'));
w.QuotationFormManager.prefillFromInquiry({ ...items[0], name: '<b>x</b>', ref: '<i>r</i>' });
ok('quotation: the note shows the reference as text', !doc.querySelector('#quoteInquiryNote i'));

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
