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
| `worker/inquiry-api.js` | The Worker that receives quote requests and saves them in D1 |
| `worker/migrations/001_inquiries.sql` | The table for the requests (run once) |

## Change the products or contact details
1. Edit `data/catalog.js` or `data/site.js`. Leave a contact field empty to hide it.
2. Keep every product `slug` unique (it becomes the link). No prices on the site: the pricing stays private (a test fails if a price appears).
3. Run `bash tools/tests/run-tests.sh`, then upload the folder again (see below).

## Go live (one time)
1. **D1:** open the same D1 database the portal uses, Console, paste `worker/migrations/001_inquiries.sql`, run it.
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

If the quote form says "not switched on yet", `inquiryUrl` in `data/site.js` is still empty.

## Rules for changes (see also CLAUDE.md)
- No frameworks, no build step, no CDN scripts. Keep the whole site under the speed budget in `tools/tests/www.test.mjs`.
- The header and footer are repeated in every page on purpose (no build step); a test fails if they drift apart. Change them in all five pages.
- If you change a form rule in `js/lib/validate.js`, change the same rule in `worker/inquiry-api.js`; a test runs both on the same cases.
- Text from the catalog is always inserted as text, never as HTML.
- Run `bash tools/tests/run-tests.sh` before every push.
