# ETCH public website (www)

The customer-facing site for **www.etchsignage.com**: fast, modern, free to run. Customers search products and send a quote request. It is its own project on its own subdomain, separate from `Agent/` (the staff portal).

**Zero cost, almost no limits:** static files on Cloudflare Pages (free, unlimited bandwidth), one small Worker on the free plan, D1 for the requests, Turnstile for spam. No frameworks, no build step, no third-party scripts. Everything the browser downloads is under 60 KB before compression.

## What is in here
| Path | What it is |
|---|---|
| `index.html` | Home: hero with search, popular products, how it works, about, questions, call to action |
| `products.html` | Search and filter all products; details open in a dialog; every view has a shareable link |
| `quote.html` | Quote request form (the same fields as the old site) with picture upload |
| `privacy.html`, `404.html`, `robots.txt`, `sitemap.xml` | Privacy notice, not-found page, search engine files |
| `css/styles.css` | All styling, colours are variables at the top (light and dark mode included) |
| `js/` | `site.js` (shared), `home.js`, `products-page.js`, `quote-page.js`; `lib/search.js` and `lib/validate.js` are pure and tested |
| `data/site.js` | **Edit this** for phone, email, Messenger link, the Worker address and the Turnstile key |
| `data/catalog.js` | **Edit this** to add, remove or reword products |
| `worker/inquiry-api.js` | The Worker: `POST` saves quote requests; `GET /catalog` and `GET /logo` are the public reads (see below) |
| `worker/migrations/` | `001` inquiries, `002` site content tables, `003` inquiry workflow columns (run once), `004` seed (generated, safe to re-run) |

## Change the products or contact details
1. Edit `data/catalog.js` or `data/site.js`. Leave a contact field empty to hide it.
2. Keep every product `slug` unique (it becomes the link). No prices on the site: the pricing stays private (a test fails if a price appears).
3. Run `bash tools/tests/run-tests.sh`, then upload the folder again (see below).

## Go live (one time)

> The current, complete steps (GitHub deploys, secrets, `test.etchsignage.com` first, then `www.etchsignage.com`) are in `docs/DEPLOY.md`. The list below is the older Pages-upload version, kept for reference.
1. **D1:** open the same D1 database the portal uses, Console, and run these files from `worker/migrations/` in order: `001`, `002`, `003`, `004`.
2. **Spam check (free):** Cloudflare dashboard, Turnstile, add a widget for `www.etchsignage.com`. Put the **site key** in `data/site.js` (`turnstileSiteKey`) and keep the **secret** for step 3.
3. **Worker:** create a Worker named `etch-www-api`, paste `worker/inquiry-api.js`, add the D1 binding named `DB`, then add settings:
   - `TURNSTILE_SECRET` (secret) from step 2
   - `GAS_URL` (secret) the same Apps Script address the portal uses (stores the reference picture in Drive)
   - `ALLOWED_ORIGINS` = `https://www.etchsignage.com` (add your `*.pages.dev` test address while testing)
   - optional `PAGE_ACCESS_TOKEN` and `OWNER_PSID` (same as the Messenger bot) to get a Messenger alert for each request
   - optional `IP_SALT` any random text
   Copy the Worker address into `inquiryUrl` in `data/site.js`.
4. **Pages:** Cloudflare dashboard, Workers and Pages, create a Pages project by direct upload, upload the contents of `www/` **without the `worker/` folder**. Test on the `*.pages.dev` address: search, a product dialog, and send a test request (check the row in D1).
5. **Switch the domain:** only after step 4 works. Remove `www.etchsignage.com` from the old host, then add it as a custom domain on the Pages project. Keep the old site's content until the new one is confirmed.

## Public routes of the Worker
| Route | What it returns | Cache |
|---|---|---|
| `GET /catalog` | Published products, the two home photos, contact details, `hasLogo`, and the **names** of active agents (for "Referred by") | Browsers keep it 10 minutes; `ETag` makes a repeat check cost a tiny 304 |
| `GET /logo?s=64` | Logo 1 from the portal's Manage Logos at size 32, 64, 96, 192 (default) or 512. Only Google Drive pictures are ever fetched | Browsers keep it a day |
| `POST /` | Saves a quote request. If "Referred by" matches an active agent's name the inquiry is assigned to that agent | never cached |

Nothing private leaves through the public routes: no ids, emails, phone numbers or internal settings, and a test checks this. Every page uses them (see below). The built-in `data/catalog.js` stays as the fallback.

## How the pages use live data
- Each page shows the built-in list (or the copy saved in the visitor's browser) **instantly**, then swaps in the live list from `GET /catalog`. If the Worker is slow, down or returns something unusable, the site simply keeps what it has. A saved copy younger than 10 minutes is used with no request at all.
- From the live data: the product list and filters, the two home photos, the footer contact details, the logo (header, footer, favicon and home-screen icon) and the "Referred by" list of active agents. With no agents on the list it stays a plain text box.
- Safety: only `https` pictures and links are accepted, phone numbers and emails are cleaned, a bad product is dropped on its own, and an empty live product list keeps the built-in products. Search engines and social previews still see the built-in favicon and home photo (they do not run the page script).
- `inquiryUrl` in `data/site.js` is the one address for all of it.

## Protect the API (free)
The Cloudflare free plan allows 100,000 Worker requests a day for the **whole account** (portal, bot and website together), so keep this Worker behind a rule:
1. Give it its own address: Worker, Settings, Domains and Routes, add custom domain `api.etchsignage.com`.
2. Cloudflare dashboard for the domain, Security, WAF, Rate limiting rules: add a rule for hostname `api.etchsignage.com` that limits each visitor to a modest number of requests per 10 seconds. The free plan includes one rule; check the options it offers.
3. Put the new address in `inquiryUrl` in `data/site.js` and add it to nothing else: `ALLOWED_ORIGINS` is about the website's own address, not the API's.

If the quote form says "not switched on yet", `inquiryUrl` in `data/site.js` is still empty.

## Rules for changes (see also CLAUDE.md)
- No frameworks, no build step, no CDN scripts. Keep the whole site under the speed budget in `tools/tests/www.test.mjs`.
- The header and footer are repeated in every page on purpose (no build step); a test fails if they drift apart. Change them in all five pages.
- If you change a form rule in `js/lib/validate.js`, change the same rule in `worker/inquiry-api.js`; a test runs both on the same cases.
- Text from the catalog is always inserted as text, never as HTML.
- Run `bash tools/tests/run-tests.sh` before every push.
