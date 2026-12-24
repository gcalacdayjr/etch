# Changelog (newest last)

One line per change; details are in `docs/FEATURES.md`. Latest entries: `node tools/q.mjs log`.

## Changes
- 2026-11: hardening pass (escaping, UTC dates, network-first SW, SOA wiring, atomic batches, fixed costs superuser-only, D1 migration 001).
- 2026-12: Batch E of `docs/PLAN-WWW-CONTENT.md`: Inquiries tab (tab bar is now Home, Quotes, +, Inquiries, Profile), role-filtered list, claim/assign/status/notes, create quotation from an inquiry, New badge. Cache `etch-system-v8`.
- 2026-12: Batch D of `docs/PLAN-WWW-CONTENT.md`: Superuser **Website** manager (Profile, Website): products, order, editor with picture upload, home photos, contact details; live on the public site. Cache `etch-system-v9`.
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
- 2026-12: Batch D built: Superuser Website manager; Inquiries screen markup now loads through `AppComponents.registerView`.
- 2026-12: staying signed in after a refresh: end-to-end `refresh.test.mjs`, a clear message on the sign-in page, and a Try again button when the server cannot be reached.
- 2026-12: token diet: slim `CLAUDE.md`, `tools/q.mjs` (doc, gaps, where, log), `tools/ship.sh` (quiet tests and one-step push), `.gitignore`, `.gitattributes`; map, roles, lessons and changelog moved to `docs/`.
- 2026-12: `docs/DEPLOY.md`: one ordered deploy guide for every batch (database, Workers, secrets and variables, Apps Script, both sites) with a troubleshooting table.
- 2026-12: the portal API stays on the existing Worker `agent-api` (`Agent/worker/wrangler.jsonc` name changed from `newagentapi`); the website Worker and the bot are separate Workers.
- 2026-12: sign-in against an older portal Worker (no session token) now shows a clear red message, because that is why a refresh signs the person out; cache `etch-system-v10`.
- 2026-12: deploy from GitHub: `www/worker/wrangler.jsonc` (website API, domain and ALLOWED_ORIGINS), `Agent/wrangler.jsonc` and `www/wrangler.jsonc` (the two sites as static-asset Workers) with `.assetsignore`, guarded by `deploy-config.test.mjs`; `docs/DEPLOY.md` rewritten Git-first.
