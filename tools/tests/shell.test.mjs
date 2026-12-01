// App shell behaviour in jsdom: profile page, + action sheet, avatars, dashboard filters and default view.
// Checks behaviour only. How it looks on a phone still needs a person.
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
  <div id="appView">
    <header><span id="displayUserName"></span><img id="headerAvatar"></header>
    <aside id="accountMenu" class="fixed translate-y-full" inert aria-hidden="true" tabindex="-1">
      <img id="menuAvatar"><h2 id="menuName"></h2><p id="menuUsername"></p><p id="menuEmail"></p><span id="menuSigStatus"></span>
    </aside>
    <div id="dashboardView" class="block">
      <div id="dashTabs"><button id="dash-btn-all" class="tab-btn">All</button><button id="dash-btn-active" class="tab-btn active">In Progress</button>
        <button id="dash-btn-completed" class="tab-btn">Completed</button><button id="dash-btn-taxable" class="tab-btn hidden">Group B</button></div>
      <div id="adminDashboard" class="hidden"></div><div id="agentDashboard" class="hidden"></div><span id="agentGrossShare"></span>
      <button id="dashFilterBtn"></button><span id="dashFilterBadge" class="hidden">0</span><span id="dashCount"></span>
      <button id="projViewToggleGrid" aria-pressed="true"></button><button id="projViewToggleList" aria-pressed="false"></button>
      <div id="dashProjectsContainer"></div>
    </div>
    <div id="dashFilterModal"><select id="dashCustomerFilter"><option value="">All Customers</option><option value="c1">Acme</option></select>
      <input type="date" id="dashStartDate"><input type="date" id="dashEndDate"></div>
    <div id="menuBackdrop" class="hidden"></div><div id="navMenu"></div>
    <div id="fabScrim" class="hidden"></div>
    <div id="bottomNavContainer">
      <div id="fabMenu" class="hidden"></div>
      <button id="fabBtn" aria-expanded="false"><svg id="fabIcon"></svg></button>
      <button id="dock-profile"><img id="dockAvatar"></button>
    </div>
  </div>
  <div id="loadingOverlay"></div>
</body></html>`;

const dom = new JSDOM(HTML, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://etch.test/' });
const w = dom.window;
for (const f of ['globals.js', 'feedback.js', 'router.js', 'ui.js', 'privacy.js', 'dashboard.js', 'dashboard-cards.js', 'dashboard-metrics.js'])
  w.eval(fs.readFileSync('Agent/js/' + f, 'utf8'));
const doc = w.document;
const key = (el, k) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
const UI = w.UIManager;
const menu = doc.getElementById('accountMenu');
const nav = doc.getElementById('bottomNavContainer');
w.sessionDisplayName = 'Ann Lee'; w.sessionName = 'Ann Lee'; w.sessionUser = 'ann'; w.sessionEmail = 'ann@x.test'; w.sessionHasSig = true;

// ---------- profile page ----------
ok('profile page starts closed and inert', menu.classList.contains('translate-y-full') && menu.hasAttribute('inert') && menu.getAttribute('aria-hidden') === 'true');
w.toggleAccountMenu();
ok('profile page opens (slides up)', !menu.classList.contains('translate-y-full'));
ok('profile page becomes interactive and announced', !menu.hasAttribute('inert') && menu.getAttribute('aria-hidden') === 'false');
ok('tab bar marks the profile tab active', nav.classList.contains('profile-open'));
ok('profile page shows the user', doc.getElementById('menuName').innerText === 'Ann Lee' && doc.getElementById('menuUsername').innerText === '@ann');
ok('photo is kept in step in the page, header and tab bar',
   ['menuAvatar', 'headerAvatar', 'dockAvatar'].every(id => doc.getElementById(id).src.includes('ui-avatars.com')));
w.toggleAccountMenu();
ok('tapping Profile again closes it', menu.classList.contains('translate-y-full') && menu.hasAttribute('inert') && !nav.classList.contains('profile-open'));
w.toggleAccountMenu(); key(doc, 'Escape');
ok('Escape closes the profile page', menu.classList.contains('translate-y-full'));
w.toggleAccountMenu(); w.closeAllMenus();
ok('closeAllMenus (used by Home/Quotes taps and the router) closes it', menu.classList.contains('translate-y-full'));
UI._setAvatars('https://img.test/me.png');
ok('_setAvatars updates all three photos', ['menuAvatar', 'headerAvatar', 'dockAvatar'].every(id => doc.getElementById(id).src === 'https://img.test/me.png'));

// ---------- + action sheet ----------
const fab = doc.getElementById('fabMenu'), scrim = doc.getElementById('fabScrim'), fabBtn = doc.getElementById('fabBtn');
w.toggleFAB();
ok('+ opens the action sheet with a dimmed screen behind it', !fab.classList.contains('hidden') && !scrim.classList.contains('hidden'));
ok('+ button reports expanded and the icon turns into a close mark', fabBtn.getAttribute('aria-expanded') === 'true' && doc.getElementById('fabIcon').classList.contains('rotate-45'));
key(doc, 'Escape');
ok('Escape closes the + sheet', fab.classList.contains('hidden') && scrim.classList.contains('hidden') && fabBtn.getAttribute('aria-expanded') === 'false');
w.toggleFAB(); w.closeAllMenus();
ok('navigating (closeAllMenus) also closes the + sheet', fab.classList.contains('hidden'));
w.toggleFAB(); w.toggleFAB();
ok('+ toggles back closed', fab.classList.contains('hidden') && !doc.getElementById('fabIcon').classList.contains('rotate-45'));
w.toggleFAB(); w.toggleAccountMenu();
ok('opening the profile closes the + sheet first', fab.classList.contains('hidden') && !menu.classList.contains('translate-y-full'));
w.closeAllMenus();

// ---------- dashboard: default view, count, filters ----------
w.sessionRole = 'Agent'; w.sessionId = 'a1';
const projects = [
  { id: 'p1', name: 'Alpha', status: 'In Progress', created_at: '2026-11-01 00:00:00', customer_id: 'c1', customer_name: 'Acme', transactions: [], is_taxable: 1 },
  { id: 'p2', name: 'Beta',  status: 'In Progress', created_at: '2026-11-02 00:00:00', customer_id: 'c2', customer_name: 'Other', transactions: [], is_taxable: 1 }];
w.apiCall = async () => ({ success: true, data: { projects, fixedCosts: [], customers: [{ id: 'c1', name: 'Acme' }, { id: 'c2', name: 'Other' }] } });
w.matchMedia = () => ({ matches: true }); // pretend this is a phone
const DM = w.DashboardManager;
await DM.fetchAndRender();
ok('first load on a phone defaults to the compact list view', DM.state.viewMode === 'list');
ok('list toggle is shown as selected', doc.getElementById('projViewToggleList').getAttribute('aria-pressed') === 'true' && doc.getElementById('projViewToggleGrid').getAttribute('aria-pressed') === 'false');
ok('list view uses the compact row layout', doc.getElementById('dashProjectsContainer').className.includes('flex-col'));
ok('project count shown in the toolbar', doc.getElementById('dashCount').innerText === '2 projects', doc.getElementById('dashCount').innerText);
ok('no filters: badge hidden', doc.getElementById('dashFilterBadge').classList.contains('hidden'));

doc.getElementById('dashCustomerFilter').value = 'c1';
w.renderDashboardUI();
ok('one filter on: badge shows 1 and the count drops', doc.getElementById('dashFilterBadge').innerText === '1' && !doc.getElementById('dashFilterBadge').classList.contains('hidden') && doc.getElementById('dashCount').innerText === '1 project');
doc.getElementById('dashStartDate').value = '2026-01-01';
w.renderDashboardUI();
ok('customer + date range: badge shows 2', doc.getElementById('dashFilterBadge').innerText === '2');
doc.getElementById('dashCustomerFilter').value = 'c2'; doc.getElementById('dashStartDate').value = '2027-01-01';
w.renderDashboardUI();
ok('no match: friendly empty state with a Clear filters button', doc.getElementById('dashProjectsContainer').textContent.includes('No projects match') && doc.getElementById('dashProjectsContainer').querySelector('button'));
w.clearDashFilters();
ok('Clear resets the badge and the list', doc.getElementById('dashFilterBadge').classList.contains('hidden') && doc.getElementById('dashCount').innerText === '2 projects');

w.setProjectViewMode('grid');
ok('person choosing grid is respected', DM.state.viewMode === 'grid' && doc.getElementById('projViewToggleGrid').getAttribute('aria-pressed') === 'true');
DM._viewChosen = true; await DM.fetchAndRender();
ok('a later reload does not override their choice', DM.state.viewMode === 'grid');

// tab strip class strings stay in step with the markup (fits the screen: no fixed 80px minimum)
w.switchDashTab('completed');
ok('tab strip tabs use the compact sizing', doc.getElementById('dash-btn-all').className.includes('min-w-[72px]') && doc.getElementById('dash-btn-completed').className.includes('bg-white'));

console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
