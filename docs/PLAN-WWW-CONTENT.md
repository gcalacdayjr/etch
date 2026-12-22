# Plan: manage the website from the portal, shared files service, inquiries inbox

Status: **Batches A to E built (December 2026); only F (polish) not started.** Decisions marked **D1..D7** have a recommended default; change any of them before Batch A starts.

## What we want
1. A **Website** area for Superusers in the Agent portal to manage the product list, product pictures, the home page photos and the contact details shown on www.
2. **One Google Apps Script (GAS) for every project** (Agent, www, bot) for pictures and other files.
3. Agent's **logo 1** becomes the website's logo and favicon.
4. An **Inquiries inbox** in the portal for staff, fed by the www quote form.
5. The quote form's **"Referred by"** becomes a list of active portal users, shown by name.

## Decisions (defaults in bold)
| ID | Question | Default |
|---|---|---|
| D1 | Where do the new areas live in the app? | Tab bar becomes **Home, Quotes, +, Inquiries (with a New badge), Profile**. Statements moves into the Profile list (it is already there). **Website** is a Superuser-only row at the top of the Profile page, opening a full-screen manager. |
| D2 | Who appears in "Referred by"? | **Accounts with role Agent and status Active**, by display name, plus "None / not listed". Each person can opt out later (Batch F). |
| D3 | Who sees which inquiries? | **Agents see the ones assigned to them (by "Referred by") plus unassigned ones they can claim. Superusers see all.** |
| D4 | "Static photos" (your sentence was cut off: "And for the static photos, the...") | Treated as **named photo slots** in the Website manager: `hero` and `about` now, more later. Please finish the sentence if you meant something else. |
| D5 | Draft or instant? | **Instant.** Each product has a Show/Hide switch. Visitors may see changes up to about 10 minutes later (browser cache). |
| D6 | Pictures per product | **One** now, a gallery later. |
| D7 | Where do website pictures come from? | **Google Drive through the shared GAS**, shown with Google's own resizing (`...=w800`), so pictures cost the Workers quota nothing. If Google ever throttles them, switch to cached copies (Batch F). |

## How it fits together
```
Staff (Agent portal)                     Visitors (www, Cloudflare Pages: static, free, unlimited)
  Website manager ──> Agent Worker ──┐        │  search / quote form
  Inquiries inbox ──> (token, roles) │        v
                                     ├──> D1 (same database) <── etch-www-api Worker
Shared GAS (one Apps Script) <───────┘          tables: site_products, site_settings,    GET /catalog, GET /logo,
  uploadFile / deleteFile, one secret             inquiries, accounts                    POST /  (quote request)
  folders: Agent/, www/, Bot/
```
- The website keeps its built-in `data/catalog.js` as the **fallback**. It shows that (or its last cached copy) instantly, then replaces it with the live list. If the Worker is down the site still works.
- The portal never exposes personal data on public routes. `GET /catalog` returns product text, picture links, contact details and the referrer **names** only.

## Limits that shaped this (Cloudflare docs, December 2026)
| Limit (Free plan) | Value | What it means for us |
|---|---|---|
| Worker requests | 100,000 per day, **for the whole account** | The portal, the bot and the website API share it. Keep public traffic off Workers: pictures from Google, pages from Pages (static asset requests are free and unlimited), catalog cached in the browser for 10 minutes. Put the API on `api.etchsignage.com` and add the free rate-limiting rule. |
| D1 rows read | 5 million per day, **enforced since 1 September 2026** | The catalog reads about 40 rows per call, fine. The portal dashboard scans every ledger row per load (see PERF-1 in `docs/KNOWN-GAPS.md`). |
| D1 rows written | 100,000 per day | Inquiries and edits are tiny. |
| Workers CPU | 10 ms per request | Catalog and inbox calls are simple queries. Keep image work in the browser, never in a Worker. |

## Data model (migrations `002` to `004` in `www/worker/migrations/`, built in Batch A)
- `site_products`: `id`, `slug` (unique), `name`, `type`, `materials` (JSON text), `summary`, `description`, `sizes`, `details` (JSON), `keywords` (JSON), `featured`, `published`, `image_url`, `sort_order`, `updated_at`, `updated_by`.
- `site_settings` (key, value): `hero_image_url`, `about_image_url`, `contact_phone`, `contact_email`, `contact_messenger`, `contact_facebook`, `catalog_version`.
- `inquiries` gains: `assigned_agent_id`, `referred_agent_id`, `internal_notes`, `quotation_number`, `updated_at`. Status values: New, Contacted, Quoted, Won, Lost, Spam.
- `accounts` gains `show_as_referrer` (default 1) for the opt-out.
- Seed: a small tool turns today's `www/data/catalog.js` into SQL so nothing has to be retyped.

## Contracts
**Shared GAS** (`shared/gas/code.gs`, replaces `Agent/GAS/code.gs`): `uploadFile {base64, fileName, subFolder}` (today's call, unchanged), `deleteFile {fileId}`, `ping`. New: a shared secret (`GAS_SECRET`, a Script Property) that every Worker sends; until the property is set GAS accepts old calls, so the rollout cannot break uploads. Sub-folders per project: `Agent/...`, `www/...`, `Bot/...` (existing folders keep working).
**Public (www Worker):** `GET /catalog` returns `{version, products[], settings{}, referrers[]}` with 10 minute cache headers; `GET /logo?s=64|192|512` serves logo 1 at that size (favicon, header, social image); `POST /` quote request (exists), now also validating `referred_by` against the active list and storing `referred_agent_id`.
**Portal (Agent Worker, Superuser only):** `listSiteProducts`, `saveSiteProduct`, `deleteSiteProduct`, `reorderSiteProducts`, `getSiteSettings`, `saveSiteSettings`, `uploadSiteMedia`.
**Portal (any signed-in user, role-filtered):** `getInquiries`, `getInquiryCounts`, `claimInquiry`, `updateInquiry` (status, notes; Superuser can reassign).

## Batches (each one is deployable and tested on its own)
| Batch | What | Owner actions | Size |
|---|---|---|---|
| **A. Foundations (built)** | Move GAS to `shared/gas/`, add the secret, `deleteFile`, `ping`; Agent and www Workers send the secret; migration `002` plus seed SQL; a shared `mediaUrl()` helper for picture links. Tests: GAS contract with mocks, migration shape. | Redeploy the Apps Script (new version), run migration `002` and the seed, later set `GAS_SECRET` in the Script Properties and in both Workers | M |
| **B. Public API (built)** | `GET /catalog`, `GET /logo`, referrer list, cache headers, origin checks, referrer validation in the quote POST. Tests with mocked D1. | Deploy `etch-www-api`; add `api.etchsignage.com` and the free rate-limiting rule | M |
| **C. Website on live data (built)** | Catalog loader (cached copy, 4 second timeout, static fallback), "Referred by" dropdown, logo and favicon from `/logo`, home photos and contact info from settings, `og:image` from the logo. Update page tests. | Upload `www/` again | M |
| **D. Website manager (Superuser) (built)** | Portal actions and a full-screen manager: product list (reorder, show/hide, featured), edit screen with picture upload (shrunk in the browser to about 1200 px), photo slots, contact details, "Open website" link. Access-rule tests (Agents refused). | Deploy the Agent Worker and `Agent/` | L |
| **E. Inquiries inbox (built)** | Role-filtered list with tabs (New, Mine, All, Closed), search, detail screen (tap to call, text or email; picture; status; notes; assign or claim), **Create quotation** that pre-fills the New Quotation form, New badge on the tab bar. Tab bar change (D1). | Deploy the Agent Worker and `Agent/` | L |
| **F. Polish** | Referrer opt-out switch in Profile, delete replaced pictures, Messenger alert names the assigned agent, free Cloudflare Web Analytics, optional switch to a static published catalog if traffic ever nears the Worker limit. | Small | S to M |

**Suggested order:** A, B, C (the site is then on live data), then **E** (staff start receiving inquiries), then **D** (staff stop needing code for content), then F. D and E can swap if content editing matters more than the inbox.

## Risks and how each batch handles them
- **Public list of staff names** (D2): names only, no ids or contacts; opt-out in Batch F; the list is empty-safe (the form still works).
- **Personal data in inquiries**: role-filtered in the Worker (not just hidden in the screen), tested with denied cases; a retention rule is still to be decided (see `docs/KNOWN-GAPS.md`).
- **Drive picture throttling**: only matters at high traffic; fallback is cached copies (Batch F).
- **GAS has no login today**: anyone who learns its address could upload files. Batch A closes this with the secret.
- **Shared 100,000 requests per day**: see the limits table; the catalog is cached, pictures bypass Workers, and the rate-limiting rule protects the API.
- **Changing the catalog shape later**: the loader reads one JSON shape; moving to a static published file only changes its address.
