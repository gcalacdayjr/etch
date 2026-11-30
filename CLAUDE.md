# CLAUDE.md — Repo Map

Read this first, then the "Working Agreement" at the top of `README.md`. Read other README sections only when needed.

## Core idea
Monorepo of **independent projects**. Each top-level folder is deployed on **its own subdomain** with its own entry point. They share no index, no build and no runtime code. Never import across folders.

| Folder | What it is | Deploys to | Entry point |
|---|---|---|---|
| `Agent/` | Etch Portal: internal web app (dashboard, projects, ledgers, quotations, SOA, customers) | Cloudflare Pages (static, drag-and-drop: `.html`/`.css`/`.js` only) + Worker + D1 | `Agent/index.html` |
| `ai-messenger-bot/` | Facebook Messenger AI assistant | Cloudflare Worker (`wrangler deploy`) | `ai-messenger-bot/src/index.js` |

Stack: vanilla JS, Cloudflare Worker + D1 (Agent) / KV (bot). No frameworks, no build step in `Agent/`.

## Agent/
- `index.html`, `styles.css`, `sw.js` — shell, styles, core service worker
- `js/` — `globals.js` (config, session state, `apiCall`), `components.js` (modal injection), `router.js` (hash router), `ui.js` (auth, drawers, modals), `privacy.js` (`fmt`, amount hiding), `dashboard.js`, `project.js`, `ledger.js`, `customer.js`, `quotation-form.js`, `quotation-history.js`, `quotation_pdf.js`, `soa_pdf.js`, `pwa.js`
- `worker/URL_API.js` — single Worker; actions routed by one `switch`; D1 binding `DB`
- `GAS/code.gs` — Google Apps Script file-upload microservice (Drive)
- `README.md` — Agent architecture and development directives

## ai-messenger-bot/
- `src/index.js` — Worker entry (GET verify, POST events)
- `src/modules/webhook/handler.js` — webhook verification and event handling
- `src/modules/ai/` — `gemini.js` (model call), `instructions.js` (system prompt, pricing)
- `src/modules/messenger/client.js` — Meta Send API
- `src/modules/state/kvStore.js` — KV (`BOT_STATE`): pause flags and chat history
- `wrangler.toml`, `package.json`

## Rules of thumb
- Change only the folder the task concerns; keep the other untouched.
- Group logic by domain file; output complete files, never truncated.
- New DB rows use `crypto.randomUUID()`.
- Update `README.md` (and the folder README if architecture changes) in the same commit.
