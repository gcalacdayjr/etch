# Deploy guide: everything deploys from GitHub (database, Workers, secrets, sites)

Read with `node tools/q.mjs doc deploy <words>`. Owner steps are tracked as OA-rows in `docs/KNOWN-GAPS.md`. A push to `main` rebuilds every connected Cloudflare project that watches the changed folder, so do the database steps BEFORE pushing code that needs them.

## The five Cloudflare projects (all connected to the same GitHub repo `gcalacdayjr/etch`, branch `main`)
| Cloudflare project (its name must equal `name` in the config file) | Root directory | Config file | Serves | Address |
|---|---|---|---|---|
| `agent-api` (Worker, the existing one) | `Agent/worker` | `wrangler.jsonc` | portal API | `agent-api.gcalacdayjr.workers.dev` (unchanged) |
| `etch-www-api` (Worker) | `www/worker` | `wrangler.jsonc` | website API | `api.etchsignage.com` (set by the config) |
| `etch-auto-reply` (Worker) | `ai-messenger-bot` | `wrangler.toml` | Messenger bot | `chat-api.etchsignage.com` (set by the config) |
| `etch-portal` (Worker with static files) | `Agent` | `wrangler.jsonc` + `.assetsignore` | portal site | `agent.etchsignage.com` |
| `etch-website` (Worker with static files) | `www` | `wrangler.jsonc` + `.assetsignore` | public website | `test.etchsignage.com` first, then `www.etchsignage.com` (the bare `etchsignage.com` redirects to www) |

Not from Git: the **D1 database** `agentetch` (SQL files are run by hand) and the **Apps Script** file service (`shared/gas/code.gs` is pasted in by hand).
The `.assetsignore` files keep the `worker/` folders, config files and READMEs out of the published sites. In each project the Build settings are: Root directory as above, Build command empty, Deploy command left at `npx wrangler deploy`.

## Variables and secrets (the part that is easy to get wrong)
- Set them in the Worker's **Settings, Variables and Secrets** (runtime). Do NOT use Settings, Build, "Build variables and secrets": those exist only while building and the running Worker cannot see them.
- A Git deploy keeps existing secrets. Plain variables written in a config file (`vars`) are re-applied on every deploy, so change them in the file, not in the dashboard.
- Names are exact and case sensitive. Make long random values with `openssl rand -hex 32` or a password manager (40+ characters).

| Worker | Binding | Plain variable (in the repo config) | Secrets (dashboard) |
|---|---|---|---|
| `agent-api` | D1 `DB` -> `agentetch` | none | `SESSION_SECRET` (required), `GAS_URL`, `GAS_SECRET`, `FINANCE_API_KEY` (only if the finance dashboard reads from here) |
| `etch-www-api` | D1 `DB` -> the same `agentetch` | `ALLOWED_ORIGINS` = `https://www.etchsignage.com`, `https://etchsignage.com`, `https://test.etchsignage.com` | `TURNSTILE_SECRET`, `GAS_URL`, `GAS_SECRET`; optional `PAGE_ACCESS_TOKEN`, `OWNER_PSID` (same as the bot), `IP_SALT` |
| `etch-auto-reply` | KV `BOT_STATE` (in its toml) | optional `model`, `PRICING_DATE`, `PRICING_MATRIX` | `VERIFY_TOKEN`, `PAGE_ACCESS_TOKEN`, `OWNER_PSID`, `GEMINI_API_KEY` |
| Apps Script | none | none | Script Property `GAS_SECRET` (same value as both API Workers); `ROOT_FOLDER_ID` stays |
| `etch-portal`, `etch-website` | none | none | none (static files). The website's two settings live in `www/data/site.js`: `inquiryUrl` = `https://api.etchsignage.com`, `turnstileSiteKey` = the public Turnstile site key |

Notes: `GAS_URL` is the same Apps Script web app address in both API Workers. The Gemini model changes by date on 2027-01-01 unless `model` is set. Contact details, product list and photos are no longer files: they are edited in the portal (Profile, Website).

## Steps, in this order
1. **Back up.** In the D1 console run `SELECT * FROM accounts;` and keep the result (old plaintext passwords are upgraded to hashes at each person's next sign-in). Portal migration `001` is already done.
2. **Database.** In the D1 console of `agentetch`, run the files in `www/worker/migrations/` in order: `001_inquiries.sql`, `002_site_content.sql`, `003_inquiries_workflow.sql`, `004_seed_site_content.sql`. `003` runs once ("duplicate column name" means it already ran); the others are safe to re-run. Check: `SELECT COUNT(*) FROM site_products;` is 8 and `PRAGMA table_info(inquiries);` lists `assigned_agent_id`.
3. **Apps Script.** Replace the project code with `shared/gas/code.gs`, then Deploy, Manage deployments, edit the existing web app, Version: New version (same deployment, same address).
4. **Create the secrets, then connect Git, one Worker at a time** (Workers & Pages, the Worker, Settings, Build, Connect Git repository; first time only: install the Cloudflare GitHub app on the repo). Start with `agent-api` (existing: connect, root `Agent/worker`, check `SESSION_SECRET` and `GAS_URL` exist), then `etch-www-api` (Create, Import a repository, root `www/worker`; add its secrets; create the Turnstile widget first, with the hostnames `test.etchsignage.com`, `www.etchsignage.com` and `etchsignage.com`), then `etch-auto-reply` if you want the bot on Git too. If a Worker of that name already exists from pasted code, connect Git to that one instead of creating another.
5. **Check the APIs before the sites.** Open `https://api.etchsignage.com/catalog` (products appear). Add the free rate-limiting rule for that hostname (`www/README.md`, "Protect the API"). Sign in to the portal: it works and a refresh keeps you signed in.
6. **The shared file secret.** Choose one long random value: put it in the Apps Script Property `GAS_SECRET`, then in `GAS_SECRET` on **both** API Workers. Check: upload a picture in the portal (Profile, Website). To roll back, delete the Script Property.
7. **Test site first (`test.etchsignage.com`).** Put `inquiryUrl` and `turnstileSiteKey` into `www/data/site.js` and push. Create `etch-website` (root `www`) from the repo and try it on its `*.workers.dev` address (the quote form will not send from there: only the three real addresses are allowed). Then move the test address: remove `test.etchsignage.com` from whatever serves it now (old project, Custom domains), and add it to `etch-website` (Settings, Domains and Routes, Add, Custom domain). Test search, a product, a test request.
8. **Portal site (`agent.etchsignage.com`).** Create `etch-portal` (root `Agent`) from the repo and sign in on its `*.workers.dev` address. Then move the domain: remove `agent.etchsignage.com` from the old project, add it to `etch-portal` (a few minutes at most). Hard-refresh the portal twice.
9. **Go live (`www.etchsignage.com`).** Only after step 7 is fully tested. Remove `www.etchsignage.com` from the old host (for example the Blogger CNAME), add it to `etch-website` as a custom domain. For the bare `etchsignage.com`: add a proxied DNS record for it (type A, name `@`, address `192.0.2.1`, proxied: a placeholder that never receives traffic) and a Redirect Rule: when the host is `etchsignage.com`, redirect (301) to `https://www.etchsignage.com` keeping the path and query. The site's canonical links already name `www`.
10. **End to end.** A test request from the website appears under Inquiries with the badge; claim it and create a quotation. In Profile, Website add a product with a picture, set the contact details and the two photos; they show on the website within about 10 minutes.

Later updates: push to `main`; each project rebuilds when its folder changed (optional watch paths in Settings, Build: portal site include `Agent/*` exclude `Agent/worker/*`; website include `www/*` exclude `www/worker/*`). After a portal change, hard-refresh once.

## If something is wrong
| Symptom | Look at |
|---|---|
| Build fails "name must match" | the Worker's dashboard name differs from `name` in its config file |
| Build fails "Missing entry-point" | Root directory wrong (must hold the config file) |
| Nobody can sign in ("not configured") | `SESSION_SECRET` missing on `agent-api` (set under Variables and Secrets, not Build variables) |
| Signed out on every refresh, login itself works | `agent-api` is an old version (no session token; a red message says so after sign-in; the Inquiries tab shows "Invalid action"): deploy it |
| Signed out only sometimes | `SESSION_SECRET` changed or missing, a different web address, or a private or in-app browser |
| "Referred by" empty, logo missing | `etch-www-api` bound to a different D1 database |
| Quote form says "not switched on yet" | `inquiryUrl` empty in `www/data/site.js` |
| Form refused | `ALLOWED_ORIGINS` lacks the address in use, or wrong `TURNSTILE_SECRET` |
| Pictures do not upload | `GAS_URL`, or `GAS_SECRET` differs between the script and a Worker |
| "not set up yet" in Inquiries or Website | migrations `001` to `004` not run in the database the Worker is bound to |
| A site shows 404 or an empty page | the config's `assets.directory` or the Root directory is wrong |
