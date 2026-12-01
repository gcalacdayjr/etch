# Standards (UI/UX, install, layout, data safety, security, testing)

Moved out of `CLAUDE.md` to keep that file short. Read only the section the task touches (`grep -n "^## " docs/STANDARDS.md`).
Sections are the shared standard; the table below records where Etch does not meet them yet, so new work moves toward the standard instead of copying the gap.

## Etch status against this standard (update when a gap closes)
| Standard | Etch today | Gap |
|---|---|---|
| Escape user text | Done in all render paths touched Nov 2026 (`escapeHtml`, `jsAttr` in `Agent/js/globals.js`) | Re-check new screens |
| No native alert/confirm | Done: `toast`, `confirmAction`, `askPassword` in `js/feedback.js`; a test fails if native dialogs return | None |
| No inline event handlers / strict CSP | Inline `onclick` everywhere; Tailwind Play CDN | Needs delegated handlers + built CSS before a strict CSP |
| Backend access rules | Done: signed token, default-deny router, ownership checks (`Agent/worker/URL_API.js` `routeAction`) | Lockout after repeated failures; CORS is still `*` |
| Passwords hashed | Done: PBKDF2 in `accounts.password`, upgraded at login; browser keeps only the token | None |
| PWA manifest + icons | No static manifest; `pwa.js` is unused | Add `manifest.webmanifest` + icons, wire `pwa.js` or remove it |
| Service worker | `Agent/sw.js`, network-first, `etch-system-vN` | Standard asks cache-first shell + bump on every change; Etch chose network-first so users always get fresh files |
| Atomic writes | `db.batch()` for ledger entries and quotations | Unique-key migration must be run in D1 |
| Dark mode | None | Optional |
| Tests | `tools/tests/run-tests.sh` (syntax, file refs, unit, auth + access rules with a mocked D1, jsdom UI behaviour) | No real-browser / phone-width screenshot test yet |

## 4. UI/UX standard (reuse in every project where it applies)
Look and feel
- Mobile first, then tablet/PC. Cards with soft borders and rounded corners (`rounded-xl`), one strong primary button per screen (indigo), secondary buttons outlined in grey, destructive buttons outlined in red.
- Status chips: small rounded pills with icon + word, never colour alone (green Present, amber Late, blue Excused, red Absent).
- Icons: Font Awesome, always `aria-hidden` with a text label next to them.
- Dark mode through one `dark.css`; colours are tokens, not hard-coded per screen.
- Same words everywhere: one name per feature (for example "Activity caller", not three names). Short labels: Import, Export, Template, Undo, Redo, Clear all.

Screens and windows
- On phones every window is a full-screen "app page": sticky header with a back/close button, scrolling body. On tablet/PC it is a centred panel. Copy the markup from an existing window, do not invent a new one.
- Use one overlay helper for all windows (focus trap, Escape, system back button close, focus returns to the opener). Do not hand-roll modals.
- Back always returns to where the user came from (print preview to the print dialog, Present to the exam menu).
- Long forms: collapsible sections (header bar with chevron and a small ON badge), remember today's choices, compact controls, sticky timer or totals at the top.
- Menus: show the 3-4 main actions on the card, put the rest under "More". Do not repeat on a card what the Edit screen already does.
- Lists: search box, sort and filter at the top, "Load more" directly after the last loaded item, never at the very bottom of a long page.

Feedback and safety
- Toasts for results, a confirm dialog for destructive actions, then offer Undo (history of about 5 steps). No native alert/confirm.
- Offline or stale data: show the saved copy with a small "offline, saved copy" note.
- Empty states say what to do next. Errors say what went wrong in plain words.

Accessibility
- Tap targets at least 44px. Every input has a label (aria-label if no visible one). Text contrast at least 4.5:1 (grey-500 or darker on white; white on green-700, not green-600). Respect reduced motion. Run the axe scan and fix serious/critical findings.

Adopting this in a new project: copy the shared files (overlay/toast helpers, dark.css, a11y.js, the phone-width test script) and the window markup, keep the same class names, then build screens from them. If a screen needs something different, say why in the feature note in `docs/FEATURES.md`.

## 4b. Install (PWA), routing and cache
Install
- Static `manifest.webmanifest` (name, short_name, `start_url`, `display: standalone`, theme/background colour) and PNG icons: 192, 512 and a maskable 512. Generate icons with one script (`tools/make-icons.cjs`) so they stay in step.
- One module (`pwa.js`) registers the service worker and handles the install prompt: capture `beforeinstallprompt`, show a small "Install app" button, hide it once installed. iPhone has no prompt: show a one-line "Share, then Add to Home Screen" hint. Android shortcuts keep the old icon until reinstalled: say so in the deploy notes when icons change.
- Test: the manifest loads, icons exist at the sizes listed, the service worker registers, no console errors.

Routing
- Hash routes (`#dashboard`, `#class/<id>`) in one `router.js`: a table of route -> screen function, one place for the default route and for "not signed in" redirects. No framework needed, and it works on static hosting.
- Every screen has a route or a window id. Full-screen windows push a history entry so the system back button closes them; the router and the overlay helper must not both handle the same back press (list the exceptions, for example presentations, in one constant).
- Role checks live in the router and again in the backend. Never rely on hiding a button.

Cache (three layers, each with one job)
1. Service worker shell cache `portal-shell-vNN`: HTML, JS, CSS, icons. Cache-first for these files. **Bump `vNN` on every front-end change**; the activate step deletes old caches. Never cache API calls here.
2. Saved copy in `localStorage` for screens that must open fast or offline (dashboard, class list): paint the saved copy first, then fetch fresh data and repaint (stale-while-revalidate). Key it per user, clear it on sign-out, wrap every read/write in try/catch, and show a small "saved copy" note while offline or until fresh data arrives.
3. Queue for offline writes (for example attendance marks): keep them on the device, sync when online, show how many are waiting, never drop them silently.
- API requests add a cache-busting `_t=<timestamp>` only where freshness matters. Responses with private data are never stored by the service worker.
- Deploy order: Worker/backend first, then site files with the new `vNN`, so a new page never calls an API that is not live yet. After deploy, reload twice (or close the app) to pick up the new shell.
- If a user reports "I do not see the change": check `vNN` was bumped, then clear site data once.

## 4c. Layout, margins, windows and mobile-app styling
Margins and spacing
- One spacing scale only (Tailwind 1, 2, 3, 4, 6). Page gutter 16px on phones (`px-4`), 24px on tablet/PC; content max width about 64rem centred. Cards `p-4` on phones, `p-5` from `sm`. Gap between cards `gap-3` on phones, `gap-6` on PC. Do not mix other values per screen.
- Never allow sideways scroll: long text uses `break-words`, rows use `flex-wrap`, tables sit in their own `overflow-x-auto` box. The phone test fails on any sideways scroll.
- Keep room for the bottom bar and the phone notch: pad the page bottom by the nav height plus `env(safe-area-inset-bottom)`, headers by `env(safe-area-inset-top)`.

Windows (modals)
- Phone: full screen (`inset-0`, no rounded corners, no outer margin), sticky header (back/close left, title, one action right), body scrolls, footer actions sticky at the bottom. Tablet/PC: centred panel with a dimmed backdrop (`sm:max-w-xl`, `sm:rounded-lg`), same markup.
- Stack order is a fixed list of z-levels (menu 70s, windows 80-200, preview 260, toast top). A window opened from another window sits above it, and closing returns to the one below. Keep a single table of z-levels in this file.
- Lock the page scroll behind an open window, restore it on close, and return focus to the opener.
- A window never owns data: it reads from and writes to the screen's state, so closing and reopening shows the same thing. Unsaved work asks before closing, or is kept as a draft.
- Collapsible sections ("windowing" inside a screen) use a header button with `aria-expanded`, a chevron that rotates, and remember open/closed per screen.

Mobile-app feel
- Bottom navigation with 4-5 items (icon above a short label), active item highlighted; top bar only for the page title and back.
- Tap, not hover: every action works with a tap, hover is only decoration. Use `active:` states for feedback, `touch-action: manipulation` to remove the tap delay, and 16px inputs so iPhone does not zoom.
- Number and date fields use the right keyboard (`inputmode="numeric"`, `type="date"`). Dropdowns instead of free typing when there is a fixed list.
- Skeleton placeholders while loading, never a blank screen. Respect `prefers-reduced-motion`. Large text and system fonts so it feels native.

## 4d. Race conditions and data safety
- Double tap: disable the button and show progress while a request runs; re-enable in `finally`. Writes are safe to repeat (idempotent) where possible, for example "set seat" replaces, not appends.
- Stale answers: when a screen can trigger a second request before the first returns (typing, switching tabs, picking another course), tag each request with a counter and ignore any response that is not the latest.
- Close during save: finish or flush the pending save before the window closes or the screen re-renders (flush a debounced draft first).
- Offline writes: queue them with an id so a retry cannot create a duplicate; the backend ignores an id it already processed.
- Backend: enforce uniqueness and limits in the database (unique keys, `INSERT ... ON CONFLICT`), not only in the UI. Check-then-write must be one statement or a batch, because two phones can act at the same moment (two students taking the same seat, two lecturers saving the same activity).
- Timers and deadlines use the server clock and one time zone (GMT+8 here); the phone clock is only for display.
- Event handlers: attach once at start-up, never inside a render function, or one tap fires many times. Use one delegated click handler per screen.

## 4e. Security
- Secrets (session secret, service keys) only as server secrets; the front end never contains them. Tokens are signed and expire; store the token in `localStorage` only if the CSP is strict.
- Every backend route has an access rule (who, self, enrolled, owner). Default is deny: a route without a rule is owner-only. Check ownership of every id in the request, not just that the user is signed in.
- Strict Content-Security-Policy, no inline event handlers, no `eval`. Third-party scripts only from a short allow list, with a fixed version.
- Escape all user text on output; validate type, length and range on input (server side again). Parameterised queries only, never string-built SQL. Cap list sizes and upload sizes.
- Files: check type and size, store outside the web root or in the drive service, serve through a checked route. Previews of untrusted HTML go in a sandboxed iframe.
- Passwords: hashed, never logged, never returned; reset by temporary password with forced change. Lock out repeated failures. Do not reveal whether an account exists.
- Privacy by default: each role sees the minimum (a student sees only their own records; lecturer notes stay private). Write the privacy rules in the README and test the denied case.
- Logs and errors: send the user a plain message, keep details in the server log, never include tokens or personal data.
- Dependencies: few, pinned, from known registries; run the audit before a release.

## 5. Testing habits
- Backend: one test file with a block per feature, an `ok(name, condition, detail)` helper, a real SQLite in memory, tokens for each role. Test the denied case (another user) as well as the allowed one.
- UI: a browser script at phone width with mocked API calls. It checks script errors, policy violations, missing style classes, sideways scroll, and optional axe. Add a check for each new screen.
- A test that fails after a change usually found a real side effect (a leftover overlay, a double handler). Fix the cause, do not loosen the test.
- Generated files (prompts, built CSS): regenerate with the script, then check the output is not empty before pushing.
