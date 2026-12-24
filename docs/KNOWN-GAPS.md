# Known gaps (parked work)

Things we know about and chose not to do yet. Nothing here is forgotten and nothing here blocks daily use unless a row says so.

**Rules for this file**
- Found something and not fixing it now? Add a row here in the same commit. Finished one? **Keep the row** and start it with **Done (month year)**, so the history stays; say what was built in `docs/FEATURES.md`.
- Size: S = under an hour, M = a few hours, L = a day or more. Priority: H = do soon, M = when convenient, L = nice to have.
- Rows marked **owner action** need something done outside the code (Cloudflare dashboard, D1 console).

## Needs owner action (nothing to code)
| ID | What | Why it matters |
|---|---|---|
| OA-1 | **Done (December 2026, run by the owner).** Run `Agent/worker/migrations/001_indexes_and_constraints.sql` in the D1 console (check for duplicate quotation numbers first, query is in the file) | Faster ledger/dashboard loading, and stops two people getting the same quotation number |
| OA-2 | Set Worker secrets `SESSION_SECRET` and `FINANCE_API_KEY` before deploying the new Worker; give the same `FINANCE_API_KEY` to the master finance dashboard as `apiKey` | Without `SESSION_SECRET` nobody can log in; without the key the finance feed is refused |
| OA-3 | Export the `accounts` table before the first deploy of hashed passwords | After a password is hashed, rolling the Worker back locks that user out |
| OA-5 | Batch A steps, in order: deploy the new `shared/gas/code.gs` as a new version of the same Apps Script deployment; run website migrations `002`, `003`, `004` in D1 (after `001`); deploy the Agent Worker and `etch-www-api`; then set `GAS_SECRET` in the script and in both Workers (see `shared/gas/README.md`) | Closes the open file service and prepares the database for the website manager and inquiries inbox |
| OA-6 | Batch B steps: deploy `etch-www-api`, give it `api.etchsignage.com`, add the free rate-limiting rule (`www/README.md`, "Protect the API"), open `/catalog` on it to check the JSON | The public reads are live; the account-wide 100,000 requests a day is protected |
| OA-7 | Batch C step: set `inquiryUrl` in `www/data/site.js` to the Worker address and upload `www/` again. Until then the site shows only its built-in list | The live catalog, logo, photos, contact details and agent list switch on |
| OA-8 | Batch E steps: make sure migrations `001` and `003` have run, deploy the Agent Worker, upload `Agent/` (cache `etch-system-v8`), then send a test request from the website form and open it under Inquiries | The Inquiries tab works and the badge shows new requests |
| OA-9 | **Decided (December 2026): keep the old Worker `agent-api` as the portal API.** `Agent/worker/wrangler.jsonc` now names it `agent-api`, so `API_URL` and everyone's sign-in stay as they are. Delete the extra Worker `newagentapi` in the dashboard if it exists. A Git deploy of that folder updates `agent-api` and keeps its secrets and variables (`keep_vars`) | Two copies of the portal API would confuse deploys and secrets |
| OA-10 | Batch D steps: follow `docs/DEPLOY.md` (database migrations, Apps Script, secrets, connect each project to GitHub, then the sites). The Website manager edits the same data the public site serves | The Website manager works |
| OA-4 | Upload the latest `Agent/` to Pages and hard-refresh twice (cache name is in `Agent/sw.js`) | Old phones keep old files until the service worker updates |

## Security
| ID | Gap | Impact | Next step | Size | Pri |
|---|---|---|---|---|---|
| SEC-1 | No lockout after repeated failed logins | Password guessing is only slowed by hashing | Count attempts in a small D1 table, or use a Cloudflare rate-limiting rule | M | H |
| SEC-2 | Agent Worker answers any origin (`Access-Control-Allow-Origin: *`) | Any website can call the API (it still needs a valid token) | Allow only the portal origin | S | M |
| SEC-3 | Session tokens are stateless and last 7 days | One token cannot be cancelled; changing `SESSION_SECRET` signs everyone out | Add a `sessions` table only if per-device logout is wanted | M | L |
| SEC-4 | Inline `onclick` handlers and the Tailwind Play CDN | A strict Content-Security-Policy cannot be turned on | Delegated event handlers, then built or hand-written CSS | L | M |
| SEC-5 | Passwords only need 6 characters | Weak passwords allowed | Raise the minimum, add a strength hint | S | L |

## PDFs (decision made, not built)
| ID | Gap | Impact | Next step | Size | Pri |
|---|---|---|---|---|---|
| PDF-1 | Quotation PDF prints only the first 12 items and totals only those | A 13+ item quotation shows a wrong total with no warning | Fixed by PDF-2; until then keep quotations to 12 items | S | **H** |
| PDF-2 | PDFs are a photo of the page (`html2pdf`): large, text not selectable, fixed one-page height cuts off long documents | Slow on old phones, long quotations and statements are truncated | Replace with `pdfmake` in the browser (vendored in `Agent/vendor/`, lazy-loaded, cached by the service worker). Tested: about 30 KB for 12 rows, 38 KB for 60 rows over 2 pages, ₱ prints correctly, no server cost | M | H |
| PDF-3 | Quotation PDF puts item descriptions into the page without escaping | Odd characters can break the layout | Disappears with PDF-2 | S | M |
| PDF-4 | No Share button; custom zoom viewer | Agents send quotations by message, so they save then attach | Web Share API with a download fallback; open the phone's own PDF viewer | S | M |

## Files and images
| ID | Gap | Impact | Next step | Size | Pri |
|---|---|---|---|---|---|
| FILE-1 | `compressImageToWebP` actually outputs PNG | Receipt and logo uploads are larger than needed | Output JPEG or WebP (and fix the Apps Script file type to match) | S | M |
| FILE-2 | Files live in Google Drive through Apps Script and are shown through an `lh3` URL trick | Slow uploads, Apps Script quotas, the URL trick can break | Evaluate Cloudflare R2 (check its free-tier terms first) | L | L |
| FILE-3 | `quotations.pdf_url` column is unused | None | Use it if PDFs are ever stored | S | L |

## Performance and limits
| ID | Gap | Impact | Next step | Size | Pri |
|---|---|---|---|---|---|
| PERF-1 | The portal dashboard reads every ledger row on each load (`SELECT * FROM project_ledger`). D1's free plan allows 5 million rows read per day and has enforced that since 1 September 2026 | Heavy use (many loads times many ledger rows) can make every query fail until midnight UTC | Check the real numbers in the D1 dashboard; then filter by role and date in the query and add paging | M | M |
| PERF-2 | The free Workers plan allows 100,000 requests per day for the whole account (portal, bot and website share it) | A traffic spike or abuse on any public route can stop the portal too | Put public routes on `api.etchsignage.com` with the free rate-limiting rule; see `docs/PLAN-WWW-CONTENT.md` | S | M |

## Code structure
| ID | Gap | Impact | Next step | Size | Pri |
|---|---|---|---|---|---|
| CODE-1 | `Agent/worker/URL_API.js` is one 55 KB file (its size allowance in `run-tests.sh` was raised to 64 KB for the inquiry actions) | Harder to edit, but `tools/fn.mjs` reads it one function at a time for about 500 tokens | `Agent/worker/wrangler.jsonc` now exists, which suggests Git-based deploys that bundle several files, so a split may be possible: confirm how it is deployed first | M | L |
| CODE-2 | Share and tax maths is copied in three places (`dashboard-cards.js`, `ledger-calc.js`, `URL_API.js`) | Changing the rule means editing three files | Compute it once in the Worker and send the numbers | M | M |
| CODE-3 | `quotation-history.js` (21 KB) and `customer.js` (17 KB) are close to the 24 KB limit | Will need splitting at the next big change | Split by feature | S | L |
| CODE-4 | `Agent/js/pwa.js` is not loaded; there is no web app manifest or icons | The portal cannot be installed as an app with a proper icon | Add a static manifest and icons, delete `pwa.js` | S | M |

## Testing
| ID | Gap | Impact | Next step | Size | Pri |
|---|---|---|---|---|---|
| TEST-1 | No real-browser or phone-size screenshot test (only jsdom) | Layout bugs are found by eye | Add Playwright screenshots at 360 px and 768 px, if a browser can be installed | M | M |
| TEST-2 | Messenger bot is only syntax-checked | Regressions in replies go unnoticed | Unit tests for the handler with mocked Meta and Gemini calls | M | M |
| TEST-3 | Apps Script (`code.gs`) has no tests | None until it grows | Keep it tiny | S | L |

## Messenger bot
| ID | Gap | Impact | Next step | Size | Pri |
|---|---|---|---|---|---|
| BOT-1 | Model ids in `ai-messenger-bot/src/modules/ai/gemini.js` (`gemini-3.8-flash`, switching to `gemini-4-hydrogen` on 2027-01-01) were not verified | If an id does not exist every reply becomes the fallback message | Check the ids against Google's current model list, or set the `model` variable | S | **H** |
| BOT-2 | The pricing table is in the repository (`instructions.js`) | Anyone who can read the repo can read the prices | Keep the repo private, or move the table to the `PRICING_MATRIX` variable | S | M |
| BOT-3 | The bot is not described in `docs/FEATURES.md` | New work has no written rules to follow | Write its section | S | L |

## Public website (www/)
| ID | Gap | Impact | Next step | Size | Pri |
|---|---|---|---|---|---|
| WEB-1 | **Owner action:** the site is not live. D1 table, Worker, Turnstile and the Pages upload are listed in `www/README.md` | Customers cannot send requests yet | Follow the "Go live" steps | S | **H** |
| WEB-2 | Contact details (phone, email, Messenger) and the Worker address are empty in `www/data/site.js` | The footer shows no contact info and the quote form says "not switched on yet" | **Contact details: now fill them in the portal (Profile, Website, Photos and contact).** The Worker address (`inquiryUrl`) still goes in `www/data/site.js` | S | **H** |
| WEB-3 | **Done (December 2026, Batch E).** Quote requests were saved in D1 but staff had no screen for them | Requests waited in the database; the only alert was the optional Messenger message | Built: the Inquiries tab (list, claim, status, notes, create quotation, New badge). See `docs/FEATURES.md` | M | Done |
| WEB-4 | Without `TURNSTILE_SECRET` the form relies only on a hidden field and 5 requests per hour per address | Spam can get through | Create the free Turnstile widget and set the secret (step 2 and 3 in the README) | S | H |
| WEB-5 | Product descriptions are drafts (now editable from the portal: Profile, Website) written from what the chat bot and portal say (materials, 1 to 2 week lead time, 3 mm / 1 mm standard thickness) | Wording may not match how the business describes its products | Owner reviews `www/data/catalog.js` | S | H |
| WEB-6 | No product photos yet (the portal Website manager can now upload them; someone has to add them). Cards show a coloured tile. The two photos on the home page are hotlinked from Google Drive | Photos make the catalog much more convincing; Drive links are slow and can break | Add real photos as files (compressed WebP or JPEG) and set `image` per product | M | M |
| WEB-14 | Search engines and social previews still use the built-in favicon and the home photo, because they do not run the page script | The portal logo does not show in Google results or link previews | Once the API address is final, point the static `<link rel="icon">` and `og:image` in all five pages at `/logo` (needs a short tracked change in the HTML) | S | M |
| WEB-7 | **Done (December 2026, Batch C).** The old site's "Referred by" list was a free-text box here | Referrers were not validated | Built: a dropdown of active agents; choosing one assigns the inquiry to them | S | Done |
| WEB-15 | Pictures chosen in the Website manager are uploaded at once. If the person then leaves without saving, that file stays in Drive (replaced, removed and deleted ones are trashed) | A few unused files over time | A scheduled clean-up that lists `www/` files not referenced by any product or setting | M | L |
| WEB-16 | No draft or preview: a saved change is live at once (a product can be hidden with the switch) | A typo is public until fixed | A "preview" link or a draft flag, only if it becomes a problem | M | L |
| WEB-17 | One picture per product; the product link (slug) cannot be changed after creation | No gallery; a misspelt link stays | Gallery and a safe rename (keep the old link working) | M | L |
| WEB-18 | `test.etchsignage.com` is public and has the same pages as the live site (its canonical links point to www, which limits harm) | Search engines might list the test address | After go-live, remove the test domain or put it behind Cloudflare Access | S | L |
| WEB-8 | Privacy notice is a plain-language draft | May not meet Philippine Data Privacy Act requirements | Have it reviewed by someone qualified before relying on it | S | M |
| WEB-9 | No analytics | No idea which searches fail or which products people open | Cloudflare Web Analytics is free and cookie-free; add its snippet and a search-miss count | S | M |
| WEB-10 | Reference picture upload goes through Apps Script and Drive (FILE-2) and is stored as JPEG data labelled PNG (FILE-1) | Works, but is slow for the customer on a weak signal | Same fix as FILE-1 and FILE-2 | M | L |
| WEB-11 | No offline mode or service worker for the public site | A repeat visitor on a bad connection reloads everything | Add a small cache-first worker for the static files once the content settles | S | L |
| WEB-12 | Header and footer are copied into five pages | Changing them means editing five files (a test catches drift) | A tiny generator script, only if it becomes a nuisance | S | L |
| WEB-13 | Search covers the catalog only (no past customers, orders or quotations) | If "customers to search" meant tracking a quotation or order, that is not built | Decide what customers should be able to look up, then add a status lookup page | M | M |

## Planned (written down, not started)
| ID | What | Where |
|---|---|---|
| PLAN-1 | Website manager for Superusers, Agent logo as the site's logo and favicon, "Referred by" from active users, inquiries inbox | `docs/PLAN-WWW-CONTENT.md`. **Batches A, B, C, D and E are built** (shared file service, tables, seed, public routes, website on live data, Website manager, inquiries inbox). Only F (polish) is not started. |

## Inquiries inbox
| ID | Gap | Impact | Next step | Size | Pri |
|---|---|---|---|---|---|
| INQ-1 | Only the owner gets a Messenger alert for a new inquiry; the agent it is assigned to is not told | An assigned agent finds out only when they open the Inquiries tab (the badge helps while the app is open) | Web push notifications (see IDEA-4) or a per-agent alert if agents' Messenger ids are ever stored | M | M |
| INQ-2 | No retention rule: inquiries (names, phones, emails, pictures) are kept forever | Personal data kept longer than needed | Decide a period (for example 12 months for Lost and Spam) and add a scheduled clean-up, including the pictures in Drive | M | M |
| INQ-3 | Agents can see the contact details of unassigned inquiries (policy decision D3) | Wider sharing of customer details than strictly needed | Show only the product and city until claimed, if wanted | S | L |
| INQ-4 | Status names and flow are fixed (New, Contacted, Quoted, Won, Lost, Spam); no reminders or follow-up dates | Easy to forget to chase an inquiry | Add a follow-up date and a "due" tab | M | L |
| INQ-5 | Inquiry pictures stay in Drive after an inquiry is closed | Orphan files | Use the shared file service's `deleteFile` in the clean-up of INQ-2 | S | L |

## Product ideas (not started)
| ID | Idea | Notes |
|---|---|---|
| IDEA-1 | Dark mode in the portal | Colours already come from tokens in `Agent/styles.css` |
| IDEA-2 | Pull-to-refresh on the dashboard and lists | |
| IDEA-3 | Offline queue for ledger records (save when the signal returns) | Agents work in the field |
| IDEA-4 | Push notifications (quotation approved, invoice overdue) | iPhones need the portal installed first (CODE-4) |
| IDEA-5 | Customer approval link: the customer taps Approve and the quotation turns Approved | Needs a public Worker route and a secret link |
