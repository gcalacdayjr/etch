# CLAUDE.md - Etch repo: working method + standards

Always read sections 1, 2, 2a, 2b, 3, 6. Standards (UI/UX, install, layout, data safety, security, testing) live in `docs/STANDARDS.md`: run `grep -n "^## " docs/STANDARDS.md` and read only the section the task touches.
| Task touches | Read |
|---|---|
| Pictures and files (Apps Script) | `shared/gas/README.md` |
| The public website (www/) | `www/README.md`, then `docs/FEATURES.md` "Public website" |
| Parked work and known gaps | `docs/KNOWN-GAPS.md` |
| Planned next work (website manager, inquiries inbox, shared Apps Script) | `docs/PLAN-WWW-CONTENT.md` |
| Finding the code to change | `docs/CODEMAP.md` (grep the file name, then read only those lines) |
| Look, spacing, accessibility | STANDARDS: 4 UI/UX |
| Install, routing, caching, offline | STANDARDS: 4b |
| Windows, margins, mobile-app feel | STANDARDS: 4c |
| Saving, double taps, offline writes, concurrency | STANDARDS: 4d |
| Login, routes, files, privacy, secrets | STANDARDS: 4e |
| Writing or fixing tests | STANDARDS: 5 |
| Who can see or do what | section 7d below |
| Before every push | section 6 below |
| What a feature does / its rules | `docs/FEATURES.md` (by heading) |

## 1. What this project is
Monorepo of three independent projects, each on its own subdomain with its own entry point (no shared index, no cross-folder imports). `Agent/` is the Etch Portal: vanilla JS front end (classic `<script>` tags sharing globals, Tailwind CDN, no bundler) on Cloudflare Pages (drag-and-drop upload, `.html/.css/.js` only), one Cloudflare Worker (`Agent/worker/URL_API.js`) with D1, and a Google Apps Script (`Agent/GAS/code.gs`) for Drive uploads. `ai-messenger-bot/` is a Cloudflare Worker (KV `BOT_STATE`) answering Facebook Messenger with Gemini; deployed with `wrangler deploy`. `www/` is the public customer website (main www site): static pages, product search, quote request form, plus one small inquiry Worker that saves requests in the same D1 database.

## 2. Rules for every task
- Read this file first, then only what the task needs. Find code through `docs/CODEMAP.md` (`grep -n -A20 'dashboard-cards.js' docs/CODEMAP.md` lists a file's functions with line ranges), then print just that function with `node tools/fn.mjs saveProjectCustomer` (also `'#someModal'` for a window's markup, `--find name` to list matches) or `sed -n '70,90p' file`. Never open a whole file to change one function, and never read big docs whole: grep headings, read the section.
- Reply format: what changed, what was tested, what to deploy (in order), one next step. Keep explanations brief.
- Give full replacement files when asked to hand over code.
- Plan briefly, work in small batches, one feature per commit.
- Test first. One command runs everything: `bash tools/tests/run-tests.sh` (syntax, file references, unit, auth rules, jsdom UI behaviour; first run installs jsdom). jsdom cannot show how a screen looks: for any UI change, ask for one manual check on a real phone.
- Commit and push to `main` only after tests pass: `git pull --rebase origin main`, then push. Use `git add -A` (or name new files) so new files are not left out of the commit.
- After adding, renaming or moving a file or function, run `node tools/codemap.mjs` and commit `docs/CODEMAP.md` (a test fails if it is stale).
- Same commit as the code: add a section at the END of `docs/FEATURES.md` (what, rules, tests, deploy steps). Update the map in section 7 when a file is added or changes job.
- Bump `CACHE_NAME` (`etch-system-vN`) in `Agent/sw.js` on every front-end change, and keep its asset list in step with `index.html`.
- A new standing rule agreed in chat goes into the README "Working Agreement".
- Editing files: keep each file's existing line endings (several `Agent/js` files use CRLF). Check `git diff --stat` looks proportionate before committing.

## 2a. When to ask and when to act
- Clear request, or cheap to redo: act now. Say in one line what you are doing, then do it.
- Expensive or hard to undo and the request is ambiguous (large batch, many files, data changes, deletes, a deploy that cannot be rolled back): ask one short question first, with 2-4 concrete options and a recommended one.
- An unclear word ("continue", "that one", "fix it"): restate what you think it means in one line before building. If the last message is the only clue, do what that message asked, not an earlier topic.
- If the person disagrees with what you built, offer to revert it; do not defend it.
- Choices with a conventional default (names, spacing, labels): pick the default from this file and mention it, do not ask.
- Unattended or no answer: take the most reasonable reading, say which one at the top of the reply, and carry on. Stop only for irreversible decisions.

## 2b. Save context (read only what the task needs)
- Start of a task: read this file only. Then find the files with `grep -n` / a glob, and read just the lines needed (`offset`/`limit`). Do not open a whole big file to change ten lines.
- Big docs (`README`, `docs/FEATURES.md`, `docs/FRONTEND.md`): keep the rules at the top of README (first ~35 lines). Everything else is looked up by heading: `grep -n "^## " docs/FEATURES.md`, then read that section only.
- "Where to look" table in section 7: feature name -> files and doc section. Keep it current; it replaces searching.
- Keep files small and single-purpose (aim under ~800 lines; split a file that keeps growing). Small files mean small reads.
- Search before reading: grep for the function, id or class, check the callers, then read only those lines. Quote exact lines when editing so no re-read is needed.
- Do not re-read a file just edited, and do not print large outputs: pipe test output through `tail`/`grep` (for example only FAIL lines and the final summary).
- Generated or built files (compiled CSS, minified prompts) are never read; regenerate them with the script.
- Long searches across many files go to a helper agent that returns only the conclusion. Small lookups are done directly.
- Work in batches of one feature, commit, then move on. After a long session, the summary should hold: standing rules, files touched, open deploy steps, pending ideas.
- Keep a "Recent changes" line per feature here so a new session knows the state without reading history.
- Never paste a whole file into the chat to explain it; name the file and function.

## 3. Code rules
- Keep existing element IDs and public function names. Add, do not rename.
- Escape all user text before putting it in HTML. No native alert/confirm: use the app's toast/confirm helpers.
- All API calls go through one helper that throws the server message. Session state in one place.
- Backend: every route needs an access rule. A route with no rule is owner-only, and every id in the request must belong to the signed-in user.
- Tables and columns are created lazily in code, never as a manual database step. Never bind `undefined` (use null).
- Privacy rules live in the README and must keep holding. A student sees only their own data; share the minimum (for example the first line of a plan topic, not the whole plan).
- Phone first: tap targets at least 44px, no sideways scroll, full-screen windows on phones, dark mode works.

Performance and cost (free-tier limits are real)
- Load heavy libraries only when the feature is used (dynamic import), pinned version. Compress photos before upload and cap their size. Lazy-load long lists in pages (Load more).
- No database query per row inside a loop: use one query with a join or `IN (...)`, or a batch. Count queries per request; keep it small. Add an index for every column used to look up or sort a large table.
- Cap list sizes, upload sizes and request counts in the backend as well as the UI. Cache read-mostly data (settings, lookups) for a short time.
- A feature that adds a request to every screen load needs a reason in its feature note.

Etch specifics and exceptions
- Public website (`www/`): no frameworks, no CDN scripts, no build step; no prices or price formulas anywhere (tests fail); catalog text goes in as text, never HTML; header and footer are repeated in all five pages and must match; change a form rule in `www/js/lib/validate.js` AND `www/worker/inquiry-api.js`.
- Found a gap you are not fixing now? Add a row to `docs/KNOWN-GAPS.md` in the same commit.
- Keep files small: each `Agent/js` file under 24 KB (about 300 lines), `index.html` and `styles.css` under 40 KB; `run-tests.sh` fails otherwise. When a file grows past that, split it by feature. Scripts are classic and share globals, so a new file needs: its `<script>` tag in `index.html` (order matters), its entry in `Agent/sw.js` `CORE_ASSETS`, a bumped `CACHE_NAME`, and a fresh code map. Add methods to an existing manager with `Object.assign(window.DashboardManager, {...})` (see `dashboard-cards.js`). Window markup goes in `Agent/js/modals/<feature>.js` via `AppComponents.register(name, html)`, never inline in a big file.
- `node tools/tests/surface.test.mjs` guards a refactor: every script must load, no global function or element id may disappear, and every inline `onclick` must call something that exists. After an intended change run it with `--update` and commit the snapshot.
- Schema changes are numbered SQL files in `Agent/worker/migrations/` run manually in D1 (not lazy creation). Every migration must be safe to re-run (`IF NOT EXISTS`) and say what to check first.
- Messages and confirmations use `toast()`, `confirmAction()`, `askPassword()` from `js/feedback.js`, never `alert/confirm/prompt`. Give every icon-only button a `title`. Do not use Tailwind's `.fixed` for toasts or dialogs (the router hides every open `.fixed` on navigation).
- Use `escapeHtml()` for text in `innerHTML` and `jsAttr()` for values inside inline `onclick` attributes (both in `Agent/js/globals.js`). Parse DB timestamps with `parseDbDate()`: D1 stores UTC.
- Multi-row writes use `db.batch()`. IDs come from `crypto.randomUUID()`.
- Known gaps against these rules (inline handlers, no login lockout, CORS `*`) are tracked in `docs/STANDARDS.md` "Etch status"; do not add new ones, and close them when touching the code.

## 6. Definition of done (check before every push)
- [ ] Tests pass (`<run-tests>`); UI change also passes the phone-width check; accessibility scan clean.
- [ ] The denied case is tested (another user, another role, bad input), not only the allowed one.
- [ ] Docs section appended to `docs/FEATURES.md` (what, rules, tests, deploy); repo map updated if a file was added or changed job.
- [ ] Cache/version name bumped; built files regenerated and not empty.
- [ ] Existing element IDs and function names kept; user text escaped; no native alert/confirm.
- [ ] No new per-row queries; sizes and limits capped.
- [ ] Reply lists what changed, what was tested, what to deploy (in order), one next step.

## 6b. Deploy checklist (list in every reply)
1. Worker deploy needed (`Agent/worker/URL_API.js`, or `ai-messenger-bot`)? 2. D1 migration to run? 3. Site files uploaded to Pages (cache name bumped)? 4. Apps Script (`code.gs`) redeploy? 5. Secrets / env vars (Website Worker `etch-www-api`: `TURNSTILE_SECRET`, `GAS_URL`, `ALLOWED_ORIGINS`, optional `PAGE_ACCESS_TOKEN`, `OWNER_PSID`, `IP_SALT`; Agent Worker: `SESSION_SECRET`, `FINANCE_API_KEY`, `GAS_URL`; bot: `GEMINI_API_KEY`, `PAGE_ACCESS_TOKEN`, `VERIFY_TOKEN`, `OWNER_PSID`, optional `PRICING_*`, `model`)? 6. One manual check on a real phone.
Deploy order: D1 migration, then Worker, then site files, so a new page never calls an API that is not live.

## 7. Project map
| Area | Files | Owns |
|---|---|---|
| Agent API | `Agent/worker/URL_API.js`, `worker/migrations/` | all actions (router switch), D1 tables accounts, app_config, customers, projects, project_ledger, quotations, quotation_items |
| Shared services | `shared/gas/code.gs`, `shared/gas/README.md` | the ONE Apps Script file service for every project (uploads, delete, secret); contract in its README |
| Agent shell | `index.html`, `styles.css`, `sw.js`, `js/globals.js`, `feedback.js`, `a11y.js`, `router.js`, `ui.js`, `privacy.js` | layout, config/session helpers, toasts/dialogs, accessibility, hash router, windows/menus/profile page/+ sheet, amount hiding |
| Agent windows (markup) | `js/components.js`, `js/modals/<feature>.js` (quotation, soa, project, finance, account, common, ledger, ledger-sheet, customer), `js/components-mount.js` | all modal/window HTML, registered then mounted before other scripts run |
| Agent sign-in | `js/auth.js`, `js/account.js` | login, session restore, logout; account settings forms |
| Agent dashboard | `js/dashboard.js`, `dashboard-cards.js`, `dashboard-metrics.js` | tabs/filters/fetch, project cards and rows, money summary + fixed costs |
| Agent projects and ledger | `js/project.js`, `ledger.js`, `ledger-calc.js`, `ledger-records.js`, `soa.js` | create project, ledger sheet, numbers and payout cards, record form, statement list |
| Agent inquiries | `js/inquiries.js`, `inquiry-detail.js`, `modals/inquiry.js` | Inquiries tab, list/search/badge, detail screen, claim/status/notes, create quotation |
| Agent website manager | `js/website.js`, `website-product.js`, `modals/website.js` | Superuser Website manager: products, order, editor, photos, contact |
| Agent quotations, customers, PDFs | `js/quotation-form.js`, `quotation-history.js`, `quotation_pdf.js`, `soa_pdf.js`, `customer.js` | quotation create/edit/list, PDF previews, customer DB |
| Agent unused | `js/pwa.js` | legacy blob manifest/SW generator, not loaded |
| Public website | `www/*.html`, `css/styles.css`, `js/` (`site.js`, `home.js`, `products-page.js`, `quote-page.js`, `lib/search.js`, `lib/validate.js`), `data/site.js`, `data/catalog.js`, `worker/inquiry-api.js`, `worker/migrations/` | customer pages, product search, quote form, inquiry Worker (table `inquiries`) |
| Messenger bot | `ai-messenger-bot/src/index.js`, `modules/webhook`, `ai`, `messenger`, `state`, `wrangler.toml` | webhook, Gemini reply + pricing prompt, Send API, KV pause/history |
| Tests and tools | `tools/codemap.mjs`, `tools/tests/run-tests.sh`, `unit.test.mjs`, `auth.test.mjs`, `ui.test.mjs`, `shell.test.mjs`, `surface.test.mjs`, `www.test.mjs`, `inquiry.test.mjs`, `gas.test.mjs`, `migrations.test.mjs`, `www-api.test.mjs`, `www-live.test.mjs`, `inquiries.test.mjs`, `inquiries-ui.test.mjs`, `website-admin.test.mjs`, `website-ui.test.mjs`, `refresh.test.mjs` | syntax, file references, shell ids, no native dialogs, helpers, mocked-Worker handlers, access rules, jsdom UI + shell behaviour |
| Docs | `README.md`, `CLAUDE.md`, `docs/FEATURES.md`, `docs/STANDARDS.md`, `Agent/README.md` | working agreement, method, features, standards, Agent architecture |

## 7b. Where to look for a feature
| Feature | Files | Read in docs/FEATURES.md |
|---|---|---|
| Dashboard, tabs, metrics | `js/dashboard.js` | Dashboard and project cards |
| Project create, ledger, records | `js/project.js`, `js/ledger.js` | Projects and ledger |
| Quotations and PDFs | `quotation-*.js`, `quotation_pdf.js` | Quotations |
| Customers | `js/customer.js` | Customers |
| Statement of account | `ledger.js` (`loadSOA`), `soa_pdf.js` | Statement of Account (SOA) |
| Login, session, access rules | `ui.js`, `globals.js` (`apiCall`), Worker `routeAction` | Login and session |
| Public website | `www/` | Public website (www/) |
| Website inquiries (portal) | `Agent/js/inquiries.js` | Inquiries inbox |
| Messenger bot | `ai-messenger-bot/src` | (not yet documented; see `ai-messenger-bot/wrangler.toml`) |

## 7d. Roles and permissions
Roles in the code: `Superuser`, `Agent`. Enforced in the Worker (`routeAction` + per-handler checks; the role comes from the signed token). Every row has a denied-case test in `tools/tests/auth.test.mjs`.
| Data / action | Agent | Superuser |
|---|---|---|
| Own projects and share | read/write | read/write |
| Other agents' projects | none | all |
| Global fixed costs | none (refused / withheld) | read/write |
| Group B tab | none | yes |
| Quotations | own only; cannot edit Approved | all; can edit Approved; sees deleted, restores |
| Website inquiries | assigned to me + unassigned (can claim); work only on mine | all; can reassign |
| Website content (products, photos, contact) | none | read and write (Profile, Website) |
| Customers | read, save | read, save, delete (needs password) |
| Logos, assign customer to project | none | yes |
Rule: the UI hides what a role cannot do, the backend refuses it. Every row here has a test that expects a refusal. Add a rule and its test together.

## 7e. Lessons learned (what happened -> the rule)
- A script rewrote files with LF and turned a 140-line change into a 4,800-line diff -> keep existing line endings and check `git diff --stat` before committing.
- `git commit -am` skipped a new file and it was not pushed -> use `git add -A` and check `git status` after committing.
- An unclear "continue" can be read as a new feature -> restate unclear words first (section 2a).
- A name with an apostrophe broke an inline button -> escape with `escapeHtml`/`jsAttr`.
- The Worker used to trust `role`/`agentId` from the request body -> identity comes only from the verified token; a new action needs an access rule in `routeAction` and a denied-case test.
<add a line here whenever something goes wrong>

## 8. Recent changes (newest last; details in docs/FEATURES.md)
- 2026-11: hardening pass (escaping, UTC dates, network-first SW, SOA wiring, atomic batches, fixed costs superuser-only, D1 migration 001).
- 2026-12: Batch D of `docs/PLAN-WWW-CONTENT.md`: Superuser **Website** manager (Profile, Website): products, order, editor with picture upload, home photos, contact details; live on the public site. Cache `etch-system-v9`.
- 2026-12: Batch E of `docs/PLAN-WWW-CONTENT.md`: Inquiries tab (tab bar is now Home, Quotes, +, Inquiries, Profile), role-filtered list, claim/assign/status/notes, create quotation from an inquiry, New badge. Cache `etch-system-v8`.
- 2026-12: Batch C of `docs/PLAN-WWW-CONTENT.md`: website pages read live data (`catalog-loader.js`) with built-in fallback; "Referred by" dropdown of active agents; logo/favicon from the portal; home photos and contact details from settings. Live only when `inquiryUrl` is set in `www/data/site.js`.
- 2026-12: Batch B of `docs/PLAN-WWW-CONTENT.md`: website Worker serves `GET /catalog` (products, photos, contact, active agent names) and `GET /logo`; quote requests assign the inquiry to the referring agent. Website pages not switched to it yet (Batch C).
- 2026-12: Batch A of `docs/PLAN-WWW-CONTENT.md`: shared Apps Script moved to `shared/gas/` with a secret, `deleteFile`, `ping`; migrations 002 to 004 (site content tables, inquiry workflow columns, seed); `mediaUrl` helper. No visible change yet.
- 2026-12: public website `www/` (home, product search, quote form, privacy, inquiry Worker + `inquiries` table) and `docs/KNOWN-GAPS.md` for parked work. Not live until the owner steps in `www/README.md` are done.
- 2026-11: monolith split for cheaper updates: `components.js` (78 KB) became a registry plus `js/modals/<feature>.js`; `ui.js`, `ledger.js`, `dashboard.js` split by feature; code map, size budget and structure snapshot tests added (cache `etch-system-v7`). Behaviour unchanged: all 249 element ids and all global functions verified identical.
- 2026-11: UI/UX batch 3: screen-fit (`100dvh`), new tab bar (Home, Quotes, +, Statements, Profile) with + action sheet, full-screen profile page, one summary header instead of four cards, Filters sheet, more full-screen windows on phones (cache `etch-system-v6`).
- 2026-11: UI/UX batch 2: app-style look (light top bar, docked tab bar, hero cards, bottom sheets, design tokens in `styles.css`).
- 2026-11: UI/UX batch 1 (toasts and dialogs instead of native alerts, Escape + focus handling, accessibility labels and tap areas, phone safe areas, empty states, loading placeholders fixed; cache `etch-system-v4`).
- 2026-11: sessions + hashed passwords + default-deny access rules (needs `SESSION_SECRET` and `FINANCE_API_KEY` before deploy; cache `etch-system-v3`).
- 2026-11: working method adopted (`CLAUDE.md`, `docs/STANDARDS.md`, `docs/FEATURES.md`, `tools/tests/run-tests.sh`).
