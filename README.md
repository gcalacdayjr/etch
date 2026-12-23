# ETCH Signage Trading — Monorepo

## Working Agreement
1. Before every task, read `CLAUDE.md` (method, rules, where to look; short on purpose), then this section. Look things up with `node tools/q.mjs` (docs by heading, open gaps, where the code is) and `node tools/fn.mjs`; never read a whole doc or a big file. Read `docs/STANDARDS.md` and `docs/FEATURES.md` only by heading, for the part the task touches.
2. Work only inside the folder the task concerns. Folders are independent projects, each deployed on its own subdomain.
3. Test first: `bash tools/tests/run-tests.sh` must pass before any push. UI changes also get one manual phone check until a browser test exists.
4. Commit and push straight to `main` after the tests pass (`git pull --rebase origin main` first). No zip deliveries. `GH_TOKEN=<token> bash tools/ship.sh push "message"` does it in one step (quiet tests, `git add -A` so new files are included, commit, rebase, push).
5. Same commit as the code: update `README.md` if rules or structure changed, append a section to `docs/FEATURES.md`, add a line to `docs/CHANGELOG.md`, and update `docs/REPO-MAP.md` when a file is added or changes job.
6. Bump `CACHE_NAME` in `Agent/sw.js` on every front-end change.
7. Every reply lists: what changed, what was tested, what to deploy (in order: D1 migration, Worker, site files), one next step.
8. Never rename existing element IDs or public function names. Escape all user text. New code uses `db.batch()` for multi-row writes.
9. When a new standing rule is agreed, add it to this Working Agreement.
10. Folder-specific directives live in that folder's README (see `Agent/README.md`).
11. Token diet: `CLAUDE.md` stays under 9.5 KB (a test enforces it); detail goes in `docs/` and is read by heading with `node tools/q.mjs doc <name> <words>`. Finished rows in `docs/KNOWN-GAPS.md` are kept and marked **Done (month year)**.

## Repository Structure

This repository houses the core software systems for **ETCH Signage Trading**. It is a monorepo of independent projects on Cloudflare's edge network. Each folder is deployed on **its own subdomain** with its own entry point, so there is no shared root `index.html` and no cross-folder imports.

```text
etch/
├── Agent/                  # Etch Portal (internal web app, CRM, quotations, ledgers)
│                           #   own subdomain, entry: Agent/index.html
├── www/                    # Public customer website (www.etchsignage.com): search, quote form
│                           #   own subdomain, entry: www/index.html
├── ai-messenger-bot/       # Facebook Messenger AI assistant (Cloudflare Worker)
│                           #   own subdomain, entry: src/index.js
├── CLAUDE.md               # Working method, rules, where to look (short)
├── README.md               # Root guide + Working Agreement
├── docs/                   # FEATURES, STANDARDS, REPO-MAP, ROLES, LESSONS, CHANGELOG, KNOWN-GAPS, CODEMAP (generated)
└── tools/                  # q.mjs (lookups), fn.mjs, ship.sh (quiet tests + push), codemap.mjs, tests/run-tests.sh
```

| Project | Deployment | Docs |
|---|---|---|
| `Agent/` | Cloudflare Pages (static) + Worker + D1 | `Agent/README.md` |
| `www/` | Cloudflare Pages (static) + one small Worker + D1 | `www/README.md` |
| `ai-messenger-bot/` | Cloudflare Worker (`wrangler deploy`), KV `BOT_STATE` | `ai-messenger-bot/wrangler.toml` |
