# Repo map (file by file)

Moved out of CLAUDE.md so it is only read when needed: `node tools/q.mjs doc map`. The generated function-level map is `docs/CODEMAP.md` (search it with `node tools/q.mjs where <words>`). Keep this list current when a file is added or changes job.

## Project map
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
