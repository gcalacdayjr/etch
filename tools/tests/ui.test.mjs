// UI behaviour tests in jsdom (no real browser): toasts, dialogs, a11y helper, modal Escape/focus.
// This checks behaviour, not looks: a person still needs to look at the screens on a phone.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { JSDOM } = require('jsdom');

let failed = 0, passed = 0;
function ok(name, condition, detail = '') {
  if (condition) passed++; else { failed++; console.log(`FAIL ${name} ${detail}`); }
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const HTML = `<!DOCTYPE html><html><body>
  <button id="opener">Open</button>
  <div id="winA" class="fixed hidden"><h2>Window A</h2><button id="closeA" onclick="closeFSModal('winA')"><svg id="svgA"></svg></button><input id="inA"></div>
  <div id="winB" class="fixed hidden"><h2>Window B</h2><button onclick="closeFSModal('winB')">Close</button></div>
  <button id="iconOnly" title="Hide/Show Amounts"><svg></svg></button>
  <button id="withText">Save</button>
  <button id="closeLike" onclick="closeFSModal('x')"><svg></svg></button>
  <div id="navMenu"></div><div id="accountMenu"></div><div id="menuBackdrop"></div><div id="loadingOverlay"></div>
</body></html>`;

const dom = new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://etch.test/' });
const w = dom.window;
for (const f of ['globals.js', 'feedback.js', 'ui.js', 'a11y.js']) w.eval(fs.readFileSync('Agent/js/' + f, 'utf8'));
const doc = w.document;
const key = (el, k, opts = {}) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...opts }));

// ---------- toasts ----------
w.toast('<img src=x onerror=alert(1)>Hello', 'info');
const host = doc.getElementById('toastHost');
ok('toast host is a polite live region', host && host.getAttribute('aria-live') === 'polite');
ok('toast shows message as text, never HTML', host.querySelector('img') === null && host.textContent.includes('<img src=x'));
ok("toast host does not use Tailwind's .fixed (router cleanup cannot hide it)", !host.classList.contains('fixed'));
ok('router-style cleanup selector finds no toast', doc.querySelectorAll('.fixed:not(.hidden):not(#winA):not(#winB)').length === 0);
w.toast('Error: bad', undefined); w.toast('Saved!', undefined); w.toast('hello', undefined);
const kids = [...host.children];
ok('max 3 toasts at once', kids.length === 3);
ok('type inferred: error is red, success is green, other is info',
   kids[0].className.includes('red') && kids[1].className.includes('emerald') && kids[2].className.includes('indigo'));
ok('error toast has a screen-reader label (not colour alone)', kids[0].querySelector('.sr-only') && kids[0].textContent.includes('\u2715'));
kids[0].click();
ok('tap dismisses a toast', host.children.length === 2);

// ---------- pending notice after reload ----------
w.Feedback.notifyAfterReload('Signed out for security.', 'info');
w.Feedback.showPendingNotice();
ok('notice saved before reload is shown afterwards', host.textContent.includes('Signed out for security.'));
w.Feedback.showPendingNotice();
const count = host.textContent.split('Signed out for security.').length - 1;
ok('notice is shown only once', count === 1);

// ---------- confirm dialog ----------
const opener = doc.getElementById('opener');
opener.focus();
let p = w.confirmAction({ title: 'Delete?', message: 'Sure?', confirmText: 'Delete', danger: true });
let dlg = doc.querySelector('[role="dialog"][aria-modal="true"]');
ok('confirm dialog is a labelled modal dialog', dlg && dlg.getAttribute('aria-labelledby') && dlg.textContent.includes('Sure?'));
ok('confirm dialog focus starts on the confirm button', doc.activeElement.textContent === 'Delete');
ok('Feedback reports a dialog is open', w.Feedback.isDialogOpen() === true);
[...dlg.querySelectorAll('button')].find(b => b.textContent === 'Delete').click();
ok('confirm resolves true', (await p) === true);
ok('focus returns to the opener', doc.activeElement === opener);
ok('dialog removed afterwards', !doc.querySelector('[role="dialog"]') && w.Feedback.isDialogOpen() === false);

p = w.confirmAction({ title: 'x' });
key(doc.activeElement, 'Escape');
ok('Escape cancels the confirm (false)', (await p) === false);
p = w.confirmAction({ title: 'x' });
[...doc.querySelectorAll('[role="dialog"] button')].find(b => b.textContent === 'Cancel').click();
ok('Cancel resolves false', (await p) === false);
p = w.confirmAction({ title: 'x', message: '<b>bold</b>' });
ok('dialog message is text, not HTML', doc.querySelector('[role="dialog"] b') === null);
key(doc.activeElement, 'Escape'); await p;

// ---------- password dialog ----------
p = w.askPassword({ title: 'Password', confirmText: 'OK' });
const input = doc.querySelector('[role="dialog"] input[type="password"]');
ok('password field exists, labelled, 16px', input && input.getAttribute('aria-label') && input.style.fontSize === '16px');
ok('focus starts in the password field', doc.activeElement === input);
key(input, 'Enter');
await sleep(5);
ok('Enter with an empty password does not submit', w.Feedback.isDialogOpen() === true);
input.value = 'secret';
key(input, 'Enter');
ok('Enter submits the typed password', (await p) === 'secret');
p = w.askPassword({ title: 'Password' });
key(doc.activeElement, 'Escape');
ok('Escape on the password dialog resolves null', (await p) === null);

// focus trap
p = w.confirmAction({ title: 'x' });
const btns = [...doc.querySelectorAll('[role="dialog"] button')];
btns[btns.length - 1].focus();
const tab = new w.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
btns[btns.length - 1].dispatchEvent(tab);
ok('Tab from the last button wraps to the first (focus trap)', doc.activeElement === btns[0] && tab.defaultPrevented);
key(doc.activeElement, 'Escape'); await p;

// ---------- a11y helper ----------
w.A11y.enhance();
const iconOnly = doc.getElementById('iconOnly');
ok('icon-only button gets aria-label from its title', iconOnly.getAttribute('aria-label') === 'Hide/Show Amounts');
ok('icon-only button gets the larger tap area', iconOnly.classList.contains('tap-expand'));
ok('close-style icon button is labelled Close', doc.getElementById('closeLike').getAttribute('aria-label') === 'Close');
ok('button with text is left alone', !doc.getElementById('withText').classList.contains('tap-expand') && !doc.getElementById('withText').hasAttribute('aria-label'));
ok('decorative svg icons are hidden from screen readers', doc.getElementById('svgA').getAttribute('aria-hidden') === 'true');
const late = doc.createElement('button'); late.title = 'Later'; late.innerHTML = '<svg></svg>'; doc.body.appendChild(late);
await sleep(60);
ok('buttons added later are enhanced too (MutationObserver)', late.getAttribute('aria-label') === 'Later' && late.classList.contains('tap-expand'));

// ---------- modal windows: stack, Escape, focus ----------
const A = doc.getElementById('winA'), B = doc.getElementById('winB');
opener.focus();
w.openFSModal('winA');
ok('openFSModal shows the window', !A.classList.contains('hidden'));
ok('window is announced as a dialog and named from its heading', A.getAttribute('role') === 'dialog' && A.getAttribute('aria-label') === 'Window A');
ok('focus moves into the window, not into a field (no phone keyboard)', doc.activeElement === A);
w.openFSModal('winB');
key(doc, 'Escape');
ok('Escape closes only the top window', B.classList.contains('hidden') && !A.classList.contains('hidden'));
key(doc, 'Escape');
ok('second Escape closes the next window', A.classList.contains('hidden'));
ok('closing returns focus to what opened it', doc.activeElement === opener);
key(doc, 'Escape'); // nothing open: must not throw
ok('Escape with nothing open does nothing', true);

w.openFSModal('winA');
const pd = w.confirmAction({ title: 'x' });
key(doc.activeElement, 'Escape');
await pd;
ok('Escape inside a dialog closes only the dialog, not the window behind', !A.classList.contains('hidden'));
w.closeFSModal('winA');

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
