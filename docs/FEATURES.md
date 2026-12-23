# Features (one `## Section` per feature; append new sections at the END)

Look up by heading: `grep -n "^## " docs/FEATURES.md`, then read only that section.

## Dashboard and project cards
- **What:** `Agent/js/dashboard.js`. Tabs All / In Progress / Delivered / Completed / Group B (Group B is Superuser-only), customer and date filters, grid/list view, swipe between tabs.
- **Rules:** Superuser sees every project plus metrics (gross revenue, expenses, fixed costs, net income). An Agent sees only projects where they are main or co agent, and their own share. Fixed costs are omitted in the In Progress and Delivered tabs. Tax is 8% of sales when `is_taxable`.
- **Share math:** net = sales - (expenses + tax); each agent gets 50% of net, or 1/3 each when there is a co-agent. The same formula exists in `dashboard.js`, `ledger.js` and `URL_API.js` (`handleProfessionalFinanceDashboard`): change all three together.
- **Tests:** fixed-costs denied case in `tools/tests/unit.test.mjs`.

## Projects and ledger
- **What:** `project.js` (create, thumbnail), `ledger.js` (ledger sheet, record form, sub-ledgers, status, tax toggle), Worker actions `createProject`, `getProjectLedger`, `addLedgerEntries`, `addExpense`, `updateProjectStatus`, `toggleProjectTax`.
- **Rules:** record types are Sales, Payment, Expense, Deduction, Abono. Marking Delivered requires invoice number, invoice date and due date. The record form sends all entries in one `addLedgerEntries` request, saved in one `db.batch()`.
- **Tests:** atomic batch, invalid type/amount/empty/one-bad-row cases.

## Quotations
- **What:** `quotation-form.js` (new/edit), `quotation-history.js` (list, status, soft delete), `quotation_pdf.js` (preview and PDF). Worker `processForm`, `editQuotation`, `getUserQuotations`, `deleteQuotation`, `restoreQuotation`, `updateQuotationStatus`, `getQuotationDetail`.
- **Rules:** number is `Q<YYYYMMDD><4-digit seq>`. An Approved quotation can be edited only by a Superuser. Delete is soft and needs the user's password; only a Superuser sees or restores deleted ones. Create and edit are single batches; a number collision retries (the unique index is in the migration).
- **Tests:** collision retry and batch size in `unit.test.mjs`.

## Customers
- **What:** `customer.js`, Worker `getCustomers`, `saveCustomer`, `deleteDbCustomer`. Autocomplete merges D1 with a `localStorage` copy (`etch_customers`).
- **Rules:** name and address required; matching is case-insensitive by name; delete needs the password.

## Statement of Account (SOA)
- **What:** `loadSOA` in `ledger.js` (list), `soa_pdf.js` (preview/PDF), `generateSOAForProject` in `dashboard.js`, Worker `getStatementOfAccount`.
- **Rules:** only Delivered projects with an outstanding balance appear. The Preview button is in the list and on Delivered project cards. Logos come from `sessionLogo1/2`; signature from `sessionSignatureUrl`.

## Login and session
- **What:** `ui.js` (`doLogin`, `restoreSession`, `_applySession`), `globals.js` (`apiCall` sends `token`, `onAuthExpired`), Worker `login`, `getSession`, `updateCredentials`, `updateAccountPassword`.
- **Passwords:** stored as `pbkdf2$100000$<salt>$<hash>` in the existing `accounts.password` column (no schema change). An old plaintext password is upgraded to a hash the first time its owner logs in. Minimum 6 characters. The browser never stores the password: only the signed token (`etch_t`) and the username (`etch_u`). A device that still has an old saved password logs in once, swaps it for a token, and the password is deleted.
- **Session token:** HMAC-SHA256 signed `{uid, role, name, exp}`, valid 7 days, refreshed on every app load by `getSession` (which also re-reads the role from the database, so a demotion takes effect). Stateless: it cannot be cancelled individually; rotating `SESSION_SECRET` signs everyone out. A user who must change their password first gets no token until they do.
- **Access rules (Worker `routeAction`, default deny):** only `login`, `getSession`, `updateCredentials` and `ProfessionalFinanceDashboard` work without a token. Identity comes from the token, never from the request body.
  - Superuser only: `addFixedCost`, `uploadLogo`, `updateProjectCustomer`, `restoreQuotation`, `deleteDbCustomer`; deleted quotations are listed only for a Superuser.
  - Project actions (ledger read, add records, status, tax, thumbnail, SOA) need Superuser or being the project's main/co agent. Agents' records are always booked to themselves.
  - Quotation actions (detail, edit, status, delete) need Superuser or being the preparer; an Agent cannot change an Approved quotation. Delete and restore re-ask for the password.
  - `ProfessionalFinanceDashboard` needs a Superuser token or `data.apiKey` equal to the `FINANCE_API_KEY` secret. With no `FINANCE_API_KEY` configured, only a Superuser token works.
- **Not done:** lockout after repeated failed logins (needs storage), CORS is still `*`.
- **Tests:** `tools/tests/auth.test.mjs` (65 checks: hashing, tokens, no-token refusal, every denied case above, legacy upgrade, demotion).
- **Deploy (in order):** 1) set Worker secret `SESSION_SECRET` (long random string) before deploying, otherwise login refuses; 2) set `FINANCE_API_KEY` and give the same value to the master finance dashboard as `apiKey` (or it will be refused); 3) deploy the Worker; 4) upload `Agent/` (cache `etch-system-v3`); 5) everyone signs in once more, old devices upgrade themselves.

## Hardening pass, November 2026
- **What:** user text escaped in render paths (`escapeHtml`, `jsAttr`); UTC date parsing (`parseDbDate`, `localDateStr`); network-first service worker `etch-system-v2`; SOA script wired in; atomic multi-row writes; fixed costs sent to Superusers only; D1 migration `Agent/worker/migrations/001_indexes_and_constraints.sql`.
- **Tests:** `bash tools/tests/run-tests.sh` (syntax, file references, unit and mocked-Worker checks).
- **Deploy (in order):** 1) run migration 001 in D1 (check for duplicate quotation numbers first), 2) deploy the Worker, 3) upload `Agent/` to Pages, 4) hard-refresh twice.

## Security: sessions, hashed passwords, access rules (November 2026)
See "Login and session" above for the rules, tests and deploy steps. Summary: signed 7-day token, PBKDF2 hashes upgraded at login, default-deny router with per-action rules, Agents confined to their own projects and quotations, new secrets `SESSION_SECRET` and `FINANCE_API_KEY`.

## UI feedback, accessibility and mobile basics (November 2026)
- **What:** `Agent/js/feedback.js` (toasts, confirm and password dialogs), `Agent/js/a11y.js` (labels and touch areas), modal stack in `ui.js`, rules at the end of `Agent/styles.css`.
- **Rules:**
  - Use `toast(message, type?)`, `await confirmAction({...})` and `await askPassword({...})`. Never `alert()`, `confirm()` or `prompt()` (`run-tests.sh` fails if they come back). Messages are shown as text, never HTML.
  - Toasts and dialogs use inline `position:fixed`, not Tailwind's `.fixed`, because the router closes every open `.fixed` window on navigation.
  - To show a message after a reload (sign-out, expired session) use `Feedback.notifyAfterReload(text, type)`.
  - Escape closes the top-most window by pressing its own close button, then returns focus to what opened it. Windows are announced as dialogs.
  - Icon-only buttons get an `aria-label` (from `title`, or "Close") and a ~44px tap area automatically. Give every new icon-only button a `title`.
  - Inputs are 16px on phones (no zoom-on-tap) and pinch zoom is allowed. Headers and floating bars respect the phone notch and home bar. Motion follows the device's reduce-motion setting.
  - Empty lists say why they are empty and what to do next (dashboard, quotations).
- **Also fixed:** loading placeholders (`.skeleton`) had no style and showed nothing.
- **Tests:** `tools/tests/ui.test.mjs` (39 checks in jsdom: toasts, dialogs, focus trap, a11y labels, Escape, focus return). jsdom checks behaviour only, not how screens look: look at them on a phone.
- **Deploy:** upload `Agent/` (cache `etch-system-v4`), hard-refresh twice. No Worker or database change.

## App-style look and feel (November 2026)
- **What:** the design layer at the end of `Agent/styles.css` plus markup changes in `Agent/index.html` (top bar, hero cards, docked tab bar).
- **Look:** design tokens in `:root` (colours, radii, shadows); light frosted top bar with the title and avatar; docked bottom tab bar with icon + label and a raised + button; Net Income (admin) and My Gross Share (agent) as gradient hero cards, Net Income first on phones; rounder cards and softer shadows everywhere; press feedback on everything tappable; screens fade in on tab change.
- **Windows:** full-screen forms (new/edit quotation, SOA, customers, record form) slide up; small pop-up forms become bottom sheets with a grab handle on phones and stay centred cards on larger screens. The photo viewer (`#imageModal`) is excluded from the sheet rules.
- **Rules:** keep the element ids the scripts use (`run-tests.sh` checks them). Style through the tokens and the `html body ...` selectors in `styles.css`, not one-off inline styles. The status bar style is `default` and theme colour is white to match the light header: do not go back to `black-translucent` without a dark header (white status text on white is unreadable).
- **Not done:** dark mode, pull-to-refresh.
- **Tests:** no screenshot test exists. `run-tests.sh` checks the shell ids and the UI behaviour tests still pass; the look itself needs a person to check on a phone.
- **Deploy:** upload `Agent/` (cache `etch-system-v5`), hard-refresh twice.

## App shell, profile page and fewer cards (November 2026)
- **What:** `Agent/index.html` (tab bar, profile page, summary header, toolbar, ledger summary), `Agent/js/components.js` (filter sheet), `Agent/js/ui.js` (profile page, + sheet), `Agent/js/dashboard.js`, `Agent/js/quotation-history.js`, end of `Agent/styles.css`.
- **Fits the screen:** the app is exactly one screen tall (`100dvh`, which excludes the phone browser's address bar) and never wider than the screen. Only the lists scroll, with room under the last item for the tab bar. Tab strips scroll sideways inside themselves; money values truncate instead of pushing the layout.
- **Tab bar:** Home, Quotes, raised +, Statements, Profile (shows the user's photo). Home and Quotes also close the profile page and the + sheet, because tapping the tab you are already on does not change the route. The ledger sheet has the same docked style (Prev, +, Next, with the project counter above it).
- **+ button:** opens an action sheet above the bar (New Quotation, New Project, each with a one-line description) with a dimmed screen behind it. Escape or tapping the screen closes it.
- **Profile:** a full-screen page that slides up above the tab bar (`#accountMenu`), replacing the right-hand drawer. It holds the photo, name, settings rows and Sign Out. While open it is `inert` and `aria-hidden` is set so it cannot be tabbed into when closed. Statements stays a tab and also opens the full-screen statement window.
- **Fewer cards:**
  - The four dashboard number cards are one summary header: Net Income large, with Revenue, Expenses and Fixed costs as tappable chips that open their breakdowns.
  - The tab strip is no longer inside a card.
  - The date range and customer filters moved into a Filters sheet (the Filters button shows how many are on, with a project count beside it).
  - The ledger's thumbnail/status card and net-profit card are one summary card, and the cash view's two cards are one.
  - On phones the project and quotation lists start in compact list view; the person's own choice is always kept (`_viewChosen`).
- **Full-screen windows on phones:** new project, update profile, manage logos, fixed-cost list, gross revenue breakdown, expenses breakdown (plus the ones that already were: new/edit quotation, statements, customers, record form). Short forms stay bottom sheets. Larger screens keep centred cards. To make another window full screen on phones, add its id to the list at the end of `styles.css`.
- **Rules:** the ids in `index.html` and `components.js` that scripts use are checked by `run-tests.sh` (add new ones there). Keep Escape working for every layer: dialog, window, + sheet, profile page.
- **Tests:** `tools/tests/shell.test.mjs` (28 checks: profile page, + sheet, photo sync, filter badge and count, default view, empty state). Looks still need a person on a phone.
- **Deploy:** upload `Agent/` (cache `etch-system-v6`), hard-refresh twice. No Worker or database change.

## Code structure for cheaper updates (November 2026)
- **Why:** reading a 78 KB file to change one window wasted most of the working budget. Files are now split by feature, and a generated code map says where everything is.
- **What changed:** `components.js` is a 25-line registry; the window markup is in `js/modals/<feature>.js` and mounted by `components-mount.js`. `ui.js` was split into `ui.js` (shell), `auth.js` (sign-in/session) and `account.js` (settings forms). `ledger.js` became `ledger.js`, `ledger-calc.js`, `ledger-records.js` plus `soa.js` (also took `generateSOAForProject` from the dashboard). `dashboard.js` became core + `dashboard-cards.js` + `dashboard-metrics.js`. The ledger screen markup moved from `index.html` to `js/modals/ledger-sheet.js`.
- **Behaviour is unchanged.** Checked by loading the old and new app in jsdom: all 25 windows have identical markup, all 249 element ids have identical markup (only the container that now holds the ledger screen differs), and no global function was lost.
- **Tools:** `node tools/codemap.mjs` (writes `docs/CODEMAP.md`), `node tools/tests/surface.test.mjs [--update]`, size budget in `run-tests.sh`.
- **Rules:** see CLAUDE.md section 3 (small files, how to add a script, `Object.assign` for manager methods, markup via `AppComponents.register`).
- **Not done:** `Agent/worker/URL_API.js` (about 48 KB) is still one file. Splitting it needs the deploy method decided (see below). `quotation-history.js` and `customer.js` are the next biggest scripts.
- **Deploy:** upload `Agent/` (cache `etch-system-v7`), hard-refresh twice. No Worker or database change.

## Public website (www/) (December 2026)
- **What:** `www/` is the customer-facing site for www.etchsignage.com, a separate project on its own subdomain. Pages: home, products (search), quote request, privacy, 404. Details and go-live steps are in `www/README.md`.
- **Why it is fast and free:** static files on Cloudflare Pages, hand-written CSS (about 15 KB), no frameworks, no CDN scripts, no build step. CSS + JS + data are under 60 KB together and each page is under 16 KB (a test enforces both). One small free-plan Worker handles requests.
- **Search:** `www/js/lib/search.js`, runs in the browser over `www/data/catalog.js`. Forgiving: plurals, synonyms (ss, tarpaulin, plaque, decal...), a missing, extra or swapped letter, every word must match, name matches rank first. Material and type filters. The address keeps the search (`?q=&material=&type=`) and the open product (`#slug`), so any view can be shared.
- **Quote form:** same fields as the old site, plus a consent box. Rules in `www/js/lib/validate.js`, repeated in the Worker. The reference picture is shrunk in the browser to 1600 px JPEG before upload (limit 5 MB). Spam defence: hidden field, free Turnstile check, 5 requests per hour per network address (stored only as a scrambled value).
- **Worker (`www/worker/inquiry-api.js`):** one route, POST. Checks the origin, validates, verifies Turnstile if its secret is set, applies the rate limit, uploads the picture through the Apps Script uploader, saves the row in the `inquiries` table of the same D1 database, optionally alerts the owner on Messenger. If the picture upload fails the request is still saved (a lead is never lost). Responses are never cached and never return personal data.
- **Privacy of pricing:** the site shows no prices and no price formulas; a test fails if a price, currency sign or formula wording appears.
- **Rules:** no frameworks or CDN scripts; text from the catalog is inserted as text, never HTML; header and footer are repeated in all five pages (a test fails if they drift); a form rule changed in `validate.js` must change in the Worker too (a test runs both on 39 cases).
- **Tests:** `tools/tests/www.test.mjs` (230 checks: page structure and accessibility, catalog data, search, form rules, page behaviour, speed budget) and `tools/tests/inquiry.test.mjs` (36 checks on the Worker).
- **Not done / owner action:** see "Public website" in `docs/KNOWN-GAPS.md` (go-live steps, contact details, an inquiries screen in the portal, product photos).

## Shared file service and website content tables (Batch A, December 2026)
- **What:** `shared/gas/code.gs` is now the single Apps Script for all projects (moved from `Agent/GAS/`). New in it: a shared secret, `deleteFile` (only inside the shared folder), `ping`, nested `folderPath`, and the real file type kept (a JPEG is no longer labelled PNG). Both Workers send the secret when their `GAS_SECRET` setting exists. Contract and rollout: `shared/gas/README.md`.
- **Database:** `www/worker/migrations/002_site_content.sql` (`site_products`, `site_settings`), `003_inquiries_workflow.sql` (assignment, notes, quotation link on `inquiries`), `004_seed_site_content.sql` (generated from `www/data/catalog.js` by `tools/seed-catalog.mjs`; safe to re-run, never overwrites later edits).
- **Picture links:** `www/js/lib/media.js` (`mediaUrl`) gives Google-resized addresses; checked to match the portal's `formatImageUrl`.
- **Nothing changes for visitors or staff yet.** These are the foundations for Batches B to F in `docs/PLAN-WWW-CONTENT.md`.
- **Tests:** `gas.test.mjs` (24), `migrations.test.mjs` (24: runs every migration and the Worker's own SQL in SQLite), plus secret checks in `auth.test.mjs` and `inquiry.test.mjs`.
- **Owner steps, in this order:** 1) deploy the new `code.gs` as a new version of the same deployment; 2) run `002`, `003`, `004` in the D1 console (after `001` if it has not run); 3) deploy the Agent Worker and `etch-www-api` (unchanged behaviour); 4) set `GAS_SECRET` in the script and in both Workers; 5) check a portal upload still works.

## Public catalog and logo routes, referrer assignment (Batch B, December 2026)
- **What:** `www/worker/inquiry-api.js` gained `GET /catalog` and `GET /logo`, and the quote request now assigns the inquiry to an agent. Plan: `docs/PLAN-WWW-CONTENT.md`.
- **`GET /catalog`:** published products in the owner's order (same shape as `www/data/catalog.js`), the two home photos, contact details, `hasLogo`, and the names of active agents (role Agent, status Active). Only whitelisted settings are exposed. Browsers cache it 10 minutes, `ETag` gives cheap 304s, any website may read it (it is public), and database trouble answers 503 uncached so the site falls back to its built-in list.
- **`GET /logo?s=`:** logo 1 (portal Manage Logos) as a stable address for the favicon, header logo and social image. Sizes 32, 64, 96, 192, 512 only. Only Google Drive pictures are fetched (no server-side request forgery), only images are returned, and Cloudflare caches the Google fetch.
- **Referred by:** a typed name matching an active agent (any capitals) is stored under their proper name and sets `referred_agent_id` and `assigned_agent_id`. Any other text is kept as written and assigned to nobody, so no lead is refused. The owner's Messenger alert now says who referred the customer.
- **Safe before migration 003:** if the new columns do not exist yet the Worker saves the request without them instead of failing.
- **Tests:** `www-api.test.mjs` (33), more in `inquiry.test.mjs` (47), and `migrations.test.mjs` (31) now runs the Worker's real SQL against the real tables.
- **Not changed yet:** the website pages still use their built-in catalog and a typed "Referred by" box (Batch C).
- **Owner steps:** run `002`, `003`, `004` (Batch A steps) first; deploy `etch-www-api`; give it `api.etchsignage.com` and the free rate-limiting rule (`www/README.md`, "Protect the API"); open `https://<worker address>/catalog` to see the live JSON.

## Website on live data (Batch C, December 2026)
- **What:** every page reads `GET /catalog` through `www/js/catalog-loader.js` (`EtchCatalog.subscribe`). Pages: `home.js`, `products-page.js`, `quote-page.js` re-render whenever newer data arrives; `site.js` applies photos, contact details, logo and favicon.
- **Speed and safety:** built-in list (or the browser's saved copy, key `etch_catalog_v1`) first, live swap-in after, 4 second timeout, saved copy used without a request for 10 minutes. Anything bad is ignored: non-https pictures and links, malformed products, unusable replies. An empty live product list keeps the built-in products.
- **Referred by:** a dropdown of active agents' names ("Nobody / not sure" first); a typed name entered before the list arrives is kept if it matches. No agents means the old text box. The chosen name is what the Worker uses to assign the inquiry.
- **Logo:** the portal's logo 1 (`/logo`) becomes the header mark, footer logo, favicon and home-screen icon, and falls back to the "E" mark if it fails to load.
- **Pictures:** Drive links become Google-resized addresses (`=w1000` hero, `=w900` about, `=w640` cards, `=w800` dialog) and the static home photos were switched to resized addresses too.
- **Rules:** `inquiryUrl` in `www/data/site.js` is the only address; live text is always inserted as text; per-page download budget is 64 KB before compression (`www.test.mjs`).
- **Tests:** `www-live.test.mjs` (49: parsing, safety, fallback, timeout, saved copy, logo, referrers, every page), `www.test.mjs` (246, budget now measured per page).
- **Owner steps:** deploy the Worker (Batch B) and set `inquiryUrl` in `www/data/site.js` to its address, then upload `www/` to Pages. Nothing changes for visitors until `inquiryUrl` is set.

## Inquiries inbox (Batch E, December 2026)
- **What:** a new **Inquiries** tab (tab bar is now Home, Quotes, +, Inquiries, Profile; Statements of Account moved into the Profile list). It shows the quote requests customers send from the website. Files: `Agent/js/inquiries.js` (list, tabs, search, badge), `Agent/js/inquiry-detail.js` (detail screen and actions), `Agent/js/modals/inquiry.js` (detail markup), Worker actions in `Agent/worker/URL_API.js` (`getInquiries`, `getInquiryCounts`, `claimInquiry`, `updateInquiry`, and `inquiryId` on `processForm`). Route `/inquiries`.
- **Who sees what (enforced in the Worker, in the SQL):** a Superuser sees every inquiry. An Agent sees inquiries assigned to them plus unassigned ones. A website "Referred by" that matches an agent assigns the inquiry to that agent automatically (Batch B). An Agent can **Claim** an unassigned inquiry; until it is theirs the status chips and notes are locked. Only a Superuser can reassign or unassign. An Agent cannot update, claim or quote from another Agent's inquiry.
- **List:** tabs New, Mine, All, Closed (Won, Lost, Spam); search by name, company, email, phone, product or the INQ- reference (special characters are searched literally); 30 per page with Load more; newest first; a "just now / 3 h ago" age. A red badge on the tab shows how many are New (refreshed on sign-in, every 90 seconds while the app is open and visible, when the app returns to the foreground, and after any change).
- **Detail screen (full screen):** big Call, Text and Email buttons (only when the number or address is usable), the request (product, material, quantity, date, address, referred by, notes), the customer's picture (tap to enlarge), assigned person, status chips (New, Contacted, Quoted, Won, Lost, Spam), internal notes (never shown to customers, up to 2000 characters), and **Create quotation**.
- **Create quotation:** opens the New Quotation form with the customer, address and first item filled in; the agent adds prices. When it is saved the Worker links the inquiry to the quotation number and moves it to Quoted (a Won inquiry stays Won), and assigns it to the agent if it had nobody. The link is forgotten if the form is closed without saving, so a later normal quotation is never linked by mistake.
- **Before the database migrations are run:** the screen says "not set up yet" and the badge stays at 0; nothing breaks.
- **Tests:** `inquiries.test.mjs` (56 checks of the Worker actions against real SQL and the real migrations, including every denied case), `inquiries-ui.test.mjs` (58 checks of the tab and detail screen in jsdom). `tools/tests/lib/d1-sqlite.mjs` is a small stand-in for D1 built on SQLite so Worker tests can run real SQL. Looks still need a person on a phone.
- **Owner steps:** migrations `001` and `003` must have run (Batch A steps). Deploy the Agent Worker and upload `Agent/` (cache `etch-system-v8`), hard-refresh twice. Then send a test request from the website form and find it under Inquiries.
- **Also:** `Agent/worker/wrangler.jsonc` (added by the owner for Git-based deploys) was corrected: the entry point is `URL_API.js` (same folder) and the D1 binding must be named `DB`, because the Worker code reads `env.DB`.

## Website manager for Superusers (Batch D, December 2026)
- **What:** Profile, **Website** (visible to Superusers only) opens a full-screen manager with two sections. Files: `Agent/js/website.js` (list, order, photos, contact), `Agent/js/website-product.js` (product editor), `Agent/js/modals/website.js` (markup), Worker actions in `Agent/worker/URL_API.js`: `listSiteProducts`, `saveSiteProduct`, `deleteSiteProduct`, `reorderSiteProducts`, `getSiteSettings`, `saveSiteSettings`, `uploadSiteMedia` (every one refuses non-Superusers in the router).
- **Products:** list with picture or initial, type and materials, **Hidden** and **Featured** labels, and up/down arrows that save the order at once. **+ Add product** and tapping a row open the full-screen editor: name, type (Letters and logos, Markers and plaques, Signboards, Stickers), materials, short summary, description, sizes, detail points (one per line), search words, picture, "Show on the website", "Feature on the home page". Delete asks first and suggests hiding instead.
- **Rules (server side):** name 2 to 120 characters; type from the fixed list; 1 to 5 materials; summary 5 to 300; description up to 2000; up to 12 detail points and 30 search words (duplicates and control characters removed); picture addresses must start with https://. The link (`slug`) is made from the name once and **never changes**, so shared links keep working; a repeated name gets `-2`. New products go to the end of the list.
- **Photos and contact (second tab):** replace the two home page photos (main and about) and edit phone, email, Messenger and Facebook links shown in the website footer. A box left empty hides that item. Phone numbers are cleaned, email must look like an email, links must start with https://.
- **Pictures:** chosen in the app, shrunk in the browser (about 1200 px products, 1400 to 1600 px photos, JPEG), uploaded through the shared Apps Script into `www/products` or `www/photos`, and the link is saved with the product or setting. A replaced or removed picture, and the picture of a deleted product, is moved to the Drive trash (best effort; the file service refuses anything outside its folder).
- **Live at once:** the public `GET /catalog` reads the same tables, so saved changes are what the website serves (browsers may keep the old list for up to 10 minutes). A test proves a new product appears first when put first, a hidden one is not served, a deleted one disappears, and the contact details and photo come through.
- **Tests:** `website-admin.test.mjs` (65 checks on real SQL: access, validation, cleaning, slug rules, reorder, delete, settings, upload, end to end with the public catalog, before the migrations) and `website-ui.test.mjs` (41 checks of the screens). Looks still need a person on a phone.
- **Owner steps:** migrations `002` and `004` must have run (Batch A). The Agent Worker needs `GAS_URL` (and `GAS_SECRET` once it is set). Deploy the Agent Worker and upload `Agent/` (cache `etch-system-v9`), hard-refresh twice, then open Profile, Website.

## Staying signed in after a refresh (December 2026)
- **How it works:** signing in saves a signed token in the browser (`etch_t`). Every page load sends it to `getSession`, which checks it and returns a renewed 7-day token. The token is kept per web address, so the portal must be opened from the same address you signed in on.
- **What the person sees now when it does not work:** if the server does **not accept** the saved sign-in (expired, or the Worker's `SESSION_SECRET` is missing or was changed), the sign-in page says "Please sign in again. Your saved sign-in has expired or was not accepted." with the username filled in. If the server **cannot be reached** or errors, the saved sign-in is **kept** and the page says so with a **Try again** button, so a bad connection no longer looks like a logout.
- **Test:** `tools/tests/refresh.test.mjs` signs in as a Superuser and as an Agent with the real screens, the real Worker and real SQL, refreshes twice, and checks the person stays signed in with no "session expired" answer; it also covers a damaged saved session and an unreachable server with Try again.
- **Old server:** if sign-in works but the server sends no session token, it is an older portal API: the person sees a red message right after signing in saying so, and a refresh will return to the sign-in page until the Worker is updated (`docs/DEPLOY.md`, step 4).
- **If people are still signed out on refresh in real use:** (1) check the message above, (2) `SESSION_SECRET` must exist on the exact Worker that `API_URL` in `Agent/js/globals.js` points to, and must not be changed or recreated (a renamed or new Worker starts with no secrets), (3) always open the portal from the same address, because `pages.dev` and a custom domain keep separate saved sign-ins, (4) private tabs and in-app browsers (inside Messenger or Facebook) can clear saved data.
