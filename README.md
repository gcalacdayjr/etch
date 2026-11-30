# ETCH Signage Trading — Monorepo

## Working Agreement
1. Before every task, read `CLAUDE.md` (the repo map), then this section. Read other README sections only when needed.
2. Work only inside the folder the task concerns. Folders are independent projects, each deployed on its own subdomain.
3. Commit and push finished work straight to `main` after the tests pass. No zip deliveries.
4. Update `README.md` in the same commit as the change.
5. When a new standing rule is agreed, add it to this Working Agreement.
6. Folder-specific directives live in that folder's README (see `Agent/README.md`).

## Repository Structure

This repository houses the core software systems for **ETCH Signage Trading**. It is a monorepo of independent projects on Cloudflare's edge network. Each folder is deployed on **its own subdomain** with its own entry point, so there is no shared root `index.html` and no cross-folder imports.

```text
etch/
├── Agent/                  # Etch Portal (internal web app, CRM, quotations, ledgers)
│                           #   own subdomain, entry: Agent/index.html
├── ai-messenger-bot/       # Facebook Messenger AI assistant (Cloudflare Worker)
│                           #   own subdomain, entry: src/index.js
├── CLAUDE.md               # Repo map for Claude
└── README.md               # Root repository guide
```

| Project | Deployment | Docs |
|---|---|---|
| `Agent/` | Cloudflare Pages (static) + Worker + D1 | `Agent/README.md` |
| `ai-messenger-bot/` | Cloudflare Worker (`wrangler deploy`), KV `BOT_STATE` | `ai-messenger-bot/wrangler.toml` |
