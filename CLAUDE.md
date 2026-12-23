# CLAUDE.md - Etch repo: working method (short on purpose: read it all, then look things up)

## 0. Token diet: look things up, do not read them
- Start of a task: this file and the README "Working Agreement". Nothing else until you know what the task touches.
- Find code: `node tools/q.mjs where <words>` (feature or file -> files and functions). `node tools/fn.mjs <name>` prints one function. For a range use `sed -n 'A,Bp' file`. Never open a whole big file (`Agent/worker/URL_API.js`, `Agent/index.html`, anything in `docs/`).
- Read a doc by heading: `node tools/q.mjs doc <name> [words]`. Names: features, standards, gaps, plan, map, roles, deploy, lessons, changelog. No words = list the headings.
- Open work: `node tools/q.mjs gaps [filter]` (open rows only). Project state: `node tools/q.mjs log [n]` (latest changes).
- Test: `bash tools/ship.sh test` (one line; details only on a failure). Ship: `GH_TOKEN=<token> bash tools/ship.sh push "message"` (tests, `git add -A`, commit, pull --rebase, push; prints one line).
- `docs/CODEMAP.md` and `tools/tests/surface.snapshot.json` are generated: never read them whole or edit them. Regenerate with `node tools/codemap.mjs` and `node tools/tests/surface.test.mjs --update`.
- This file stays under 9.5 KB (a test enforces it). Put detail in `docs/` and add a row to the table below.

| Task touches | Read |
|---|---|
| Who can see or do what | `node tools/q.mjs doc roles` |
| Deploying: database, Workers, secrets | `node tools/q.mjs doc deploy` |
| What a feature does / its rules | `node tools/q.mjs doc features <words>` |
| File-by-file map | `node tools/q.mjs doc map` |
| Lessons learned | `node tools/q.mjs doc lessons` |
| Look, spacing, accessibility | `doc standards "4. "` (UI/UX); install, routing, caching: `4b`; windows and margins: `4c`; saving, double taps, concurrency: `4d`; login, privacy, secrets: `4e`; tests: `5` |
| Pictures and files (Apps Script) | `shared/gas/README.md` |
| The public website (www/) | `www/README.md`, then `doc features "Public website"` |
| Parked work, known gaps, planned work | `q.mjs gaps`, `q.mjs doc plan` |

## 1. What this project is
Monorepo of three independent projects, each on its own subdomain with its own entry point (no shared index, no cross-folder imports). `Agent/` is the Etch Portal: vanilla JS single-page app on Cloudflare Pages, one Worker (`Agent/worker/URL_API.js`) and D1. `www/` is the public customer website (static, one small Worker). `ai-messenger-bot/` is the Facebook Messenger assistant (Worker + KV). `shared/gas/` is the shared Apps Script file service.

## 2. Rules for every task
- Reply format: what changed, what was tested, what to deploy (in order), one next step. Brief.
- Plan briefly, work in small batches, one feature per commit. Give full replacement files when asked to hand over code.
- After adding, renaming or moving a file or function: `node tools/codemap.mjs` (a test fails if the map is stale).
- Same commit as the code: a section at the END of `docs/FEATURES.md` (what, rules, tests, deploy; about 12 lines), one line in `docs/CHANGELOG.md`, and `docs/REPO-MAP.md` if a file was added or changed job.
- Bump `CACHE_NAME` (`etch-system-vN`) in `Agent/sw.js` on every front-end change, and keep its asset list equal to the scripts in `index.html`.
- A new standing rule agreed in chat goes into the README "Working Agreement". A gap you are not fixing now goes into `docs/KNOWN-GAPS.md` as a row; a finished one stays and is marked **Done (month year)**.
- Keep each file's line endings (several `Agent/js` files use CRLF). Check `git diff --stat` looks proportionate.

## 2a. When to ask and when to act
- Clear request, or cheap to redo: act, saying in one line what you are doing.
- Expensive or hard to undo and ambiguous (large batch, data changes, deletes, a deploy that cannot be rolled back): ask one short question first.
- An unclear word ("continue", "that one"): restate your reading in one line, then act on it.
- If the person disagrees with what you built, offer to revert it; do not defend it.
- A choice with a conventional default (names, spacing, labels): pick it and mention it.

## 3. Code rules
- Keep existing element IDs and public function names. Add, do not rename.
- Escape all user text: `escapeHtml()` in `innerHTML`, `jsAttr()` inside inline `onclick` (both in `Agent/js/globals.js`). Parse DB timestamps with `parseDbDate()` (D1 stores UTC).
- Messages and confirmations use `toast()`, `confirmAction()`, `askPassword()` from `js/feedback.js`, never `alert/confirm/prompt`. Icon-only buttons get a `title`. Do not use Tailwind's `.fixed` for toasts or dialogs (the router hides every open `.fixed` on navigation).
- Backend: every action needs an access rule; identity comes from the signed token, never from the request body. Never bind `undefined` (use null). Multi-row writes use `db.batch()`. IDs come from `crypto.randomUUID()`.
- Schema changes are numbered SQL files in `Agent/worker/migrations/` (portal) or `www/worker/migrations/` (website), run manually in D1, safe to re-run (`IF NOT EXISTS`), saying what to check first.
- Phone first: tap targets at least 44px, no sideways scroll, full-screen windows on phones, dark mode works.
- Performance (free-tier limits are real): load heavy libraries only when used (pinned version); compress photos before upload; lazy-load long lists; no query per row in a loop (use a join, `IN (...)` or a batch); cap list, upload and request sizes in the backend as well as the UI; add an index for every looked-up or sorted column of a large table. A feature that adds a request to every screen load needs a reason in its feature note.
- Public website (`www/`): no frameworks, no CDN scripts, no build step; no prices or price formulas anywhere (tests fail); catalog text goes in as text, never HTML; header and footer are repeated in all five pages and must match; change a form rule in `www/js/lib/validate.js` AND `www/worker/inquiry-api.js`.
- Keep files small: each `Agent/js` file under 24 KB, `index.html` and `styles.css` under 40 KB (`run-tests.sh` fails otherwise). Split by feature: a new script needs its `<script>` tag in `index.html` (order matters), its entry in `Agent/sw.js` `CORE_ASSETS`, a bumped `CACHE_NAME` and a fresh code map. Add methods to an existing manager with `Object.assign(window.XManager, {...})`. Window markup goes in `Agent/js/modals/<feature>.js` via `AppComponents.register(name, html)` (a whole tab screen: `registerView`), never inline in a big file.
- `node tools/tests/surface.test.mjs` guards refactors (scripts load, no global function or element id disappears, inline `onclick` targets exist). After an intended change run it with `--update` and commit the snapshot.
- Known gaps against these rules are tracked in `docs/STANDARDS.md` "Etch status"; add none, close them when touching the code.

## 6. Definition of done (check before every push)
- [ ] Tests pass; a UI change also passes the phone-width check; accessibility scan clean.
- [ ] The denied case is tested (another user, another role, bad input), not only the allowed one.
- [ ] Docs: FEATURES section, CHANGELOG line, repo map if a file was added or changed job.
- [ ] Cache name bumped; generated files regenerated and not empty.
- [ ] Existing IDs and function names kept; user text escaped; no native alert/confirm.
- [ ] No new per-row queries; sizes and limits capped.
- [ ] Reply lists what changed, what was tested, what to deploy (in order), one next step.

## 6b. Deploy checklist (list in every reply)
1. Worker deploy (`Agent/worker/URL_API.js`, `www/worker/inquiry-api.js`, `ai-messenger-bot`)? 2. D1 migration to run? 3. Site files uploaded to Pages (cache name bumped)? 4. Apps Script (`shared/gas/code.gs`) redeploy? 5. Secrets / environment variables? Order: D1 migration, then Worker, then site files, so a new page never calls an API that is not live.

## 7b. Where to look for a feature
| Feature | Files | `q.mjs doc features ...` |
|---|---|---|
| Dashboard, tabs, metrics | `js/dashboard*.js` | Dashboard and project cards |
| Project create, ledger, records | `js/project.js`, `js/ledger*.js` | Projects and ledger |
| Quotations and PDFs | `quotation-*.js`, `quotation_pdf.js` | Quotations |
| Customers | `js/customer.js` | Customers |
| Statement of account | `js/soa.js`, `soa_pdf.js` | Statement of Account (SOA) |
| Login, session, access rules | `auth.js`, `globals.js` (`apiCall`), Worker `routeAction` | Login and session |
| Public website | `www/` | Public website (www/) |
| Website inquiries (portal) | `inquiries.js`, `inquiry-detail.js` | Inquiries inbox |
| Website manager (Superuser) | `website.js`, `website-product.js` | Website manager |
| Messenger bot | `ai-messenger-bot/src` | (see `ai-messenger-bot/wrangler.toml`) |
