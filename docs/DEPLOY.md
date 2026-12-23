# Deploy guide: every batch, in order (database, Workers, secrets, sites)

Read with `node tools/q.mjs doc deploy <words>`. Owner steps are also tracked as OA-rows in `docs/KNOWN-GAPS.md`. Pushing to `main` deploys nothing: every step below is done by the owner.

## What exists
| Part | What it is | Where it runs |
|---|---|---|
| Portal site | `Agent/` | Cloudflare Pages (upload the folder) |
| Portal API | `Agent/worker/URL_API.js` | Worker `agent-api` (decided December 2026: the old Worker is the one we keep) |
| Website | `www/` without `www/worker/` | Cloudflare Pages (upload the folder) |
| Website API | `www/worker/inquiry-api.js` | Worker `etch-www-api`, address `api.etchsignage.com` |
| Messenger bot | `ai-messenger-bot/` | Worker `etch-auto-reply` (not changed by these batches) |
| File service | `shared/gas/code.gs` | Google Apps Script web app (pictures into Drive) |
| Database | one D1 database (`agentetch`) | **shared**: the portal Worker AND the website Worker bind the same one |

## Settings per part (names are exact and case sensitive)
**Portal Worker**
- Binding: D1 `DB` -> `agentetch`.
- Secrets: `SESSION_SECRET` (required, long random; without it nobody can sign in), `GAS_URL` (the Apps Script web app address), `GAS_SECRET` (after step 6), `FINANCE_API_KEY` (only if the master finance dashboard reads from here; give it the same value there as `apiKey`).
- `Agent/worker/wrangler.jsonc` (Git deploy): `name` is `agent-api` (it must equal the Worker's real name), `main` is `URL_API.js`, binding is `DB`, `keep_vars: true`. The Worker keeps its secrets and variables when deployed from Git. Never rename it: a new name is a new Worker with NO secrets and a new address.
- `API_URL` in `Agent/js/globals.js` is `https://agent-api.gcalacdayjr.workers.dev/` and stays as it is, so nobody has to sign in again. If a second Worker `newagentapi` exists in the dashboard, delete it.

**Website Worker `etch-www-api`**
- Binding: D1 `DB` -> the **same** `agentetch` (it reads `accounts` for the "Referred by" list and `app_config` for the logo).
- Variable: `ALLOWED_ORIGINS` = `https://www.etchsignage.com` (add your `*.pages.dev` address while testing). It is the website's address, not the API's.
- Secrets: `TURNSTILE_SECRET`, `GAS_URL` (same address as the portal), `GAS_SECRET` (same value as the portal). Optional: `PAGE_ACCESS_TOKEN` and `OWNER_PSID` (same as the bot, for a Messenger alert on each request), `IP_SALT` (any random text).
- Domain: custom domain `api.etchsignage.com` plus one free rate-limiting rule (`www/README.md`, "Protect the API").

**Messenger bot** (unchanged): secrets `VERIFY_TOKEN`, `PAGE_ACCESS_TOKEN`, `OWNER_PSID`, `GEMINI_API_KEY`; optional `model`, `PRICING_DATE`, `PRICING_MATRIX`; KV `BOT_STATE`. Without `model` the bot picks its Gemini model by date (it changes on 2027-01-01): set `model` to choose it yourself.

**Apps Script**: Script Property `GAS_SECRET` (same value as both Workers). `ROOT_FOLDER_ID` stays as it is.

**Website files** (`www/data/site.js`, edited before uploading): `inquiryUrl` = the Website Worker address (`https://api.etchsignage.com`), `turnstileSiteKey` = the public Turnstile site key. Contact details are no longer edited here: use the portal (Profile, Website).

## Steps, in this order
1. **Back up.** D1 console: `SELECT * FROM accounts;` and keep the result (or `wrangler d1 export`). Portal migration `001` is already done.
2. **Database.** In the D1 console of `agentetch`, run these files from `www/worker/migrations/` in order: `001_inquiries.sql`, `002_site_content.sql`, `003_inquiries_workflow.sql`, `004_seed_site_content.sql`. `003` runs **once** ("duplicate column name" means it already ran, fine). `001`, `002` and `004` are safe to re-run. Check: `SELECT COUNT(*) FROM site_products;` gives 8, and `PRAGMA table_info(inquiries);` lists `assigned_agent_id`.
3. **Apps Script.** Replace the project's code with `shared/gas/code.gs`, then Deploy, Manage deployments, edit the existing web app, Version: New version (same deployment, so the address does not change). No secret yet, so nothing can break.
4. **Portal Worker** (`agent-api`). Check that `SESSION_SECRET`, `GAS_URL` and (if used) `FINANCE_API_KEY` already exist on it; if `SESSION_SECRET` is missing, create a long random value for it (for example `openssl rand -hex 32`, or a password manager's 40+ character password) Then deploy the new code (Git or paste). Changing `SESSION_SECRET` later signs everyone out.
5. **Website Worker.** Create Turnstile (site key and secret) for `www.etchsignage.com`. Create `etch-www-api`, bind D1 `DB` to the same database, set the variable and secrets, deploy. Test `GET <worker address>/catalog` in a browser: you should see the products. Add `api.etchsignage.com` and the rate-limiting rule.
6. **The shared secret.** Pick one long random value. Set Script Property `GAS_SECRET` in Apps Script, then `GAS_SECRET` on **both** Workers. Check: `ping` answers `secured: true`; upload a picture in the portal to confirm.
7. **Sites.** Upload `Agent/` to the portal Pages project and hard-refresh twice (cache `etch-system-v10`). Fill `inquiryUrl` and `turnstileSiteKey` in `www/data/site.js`, upload `www/` (without `worker/`), and test on the `*.pages.dev` address: search, a product, a test request.
8. **Switch the domain** (`www.etchsignage.com`) from the old host only after step 7 works.
9. **End to end.** Sign in, refresh (stays signed in). Profile, Website: add a product with a picture; it shows on the website within about 10 minutes. Send a request from the website: it appears under Inquiries with the badge; claim it, create a quotation. Profile, Website, Photos and contact: fill in the phone, email and links.

## If something is wrong
| Symptom | Look at |
|---|---|
| Nobody can sign in ("not configured") | `SESSION_SECRET` missing on the Worker `API_URL` points to |
| Signed out on every refresh (pull-to-refresh too), login itself works | **The portal Worker is an old version** (it sends no session token; a red message now says so right after sign-in, and the Inquiries tab shows "Invalid action"): deploy `Agent/worker/URL_API.js` to `agent-api` |
| Signed out on refresh, only sometimes | `SESSION_SECRET` changed or missing, or a different web address; the sign-in page now says which |
| "Referred by" list empty, logo missing | website Worker bound to a different D1 database |
| Quote form says "not switched on yet" | `inquiryUrl` empty in `www/data/site.js` |
| Form refused | `ALLOWED_ORIGINS` does not include the address being used, or wrong `TURNSTILE_SECRET` |
| Pictures do not upload | `GAS_URL`, or `GAS_SECRET` differs between the script and a Worker (delete the Script Property to roll back) |
| "not set up yet" in Inquiries or Website | migrations `001` to `004` not run in the database the Worker is bound to |
