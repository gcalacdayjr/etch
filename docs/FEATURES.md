# Features (one `## Section` per feature; append new sections at the END)

Look up by heading: `grep -n "^## " docs/FEATURES.md`, then read only that section.

## Dashboard and project cards
- **What:** `Agent/js/dashboard.js`. Tabs All / In Progress / Delivered / Completed / Group B (Group B is Superuser-only), customer and date filters, grid/list view, swipe between tabs.
- **Rules:** Superuser sees every project plus metrics (gross revenue, expenses, fixed costs, net income). An Agent sees only projects where they are main or co agent, and their own share. Fixed costs are omitted in the In Progress and Delivered tabs. Tax is 8% of sales when `is_taxable`.
- **Share math:** net = sales - (expenses + tax); each agent gets 50% of net, or 1/3 each when there is a co-agent. The same formula exists in `dashboard.js`, `ledger.js` and `URL_API.js` (`handleProfessionalFinanceDashboard`): change all three together.
- **Tests:** fixed-costs denied case in `tools/tests/unit.test.mjs`.

## Projects and ledger
- **What:** `project.js` (create, thumbnail), `ledger.js` (ledger sheet, record form, sub-ledgers, status, tax toggle), Worker actions `createProject`, `getProjectLedger`, `addLedgerEntries`, `addExpense`, `updateProjectStatus`, `toggleProjectTax`.
- **Rules:** record types are Sales, Payment, Expense, Deduction, Abono. Marking Delivered requires invoice number, invoice date and due date. The record form sends all entries in one `addLedgerEntries` request, saved in one `db.batch()`.
- **Tests:** atomic batch, invalid type/amount/empty/one-bad-row cases.

## Quotations
- **What:** `quotation-form.js` (new/edit), `quotation-history.js` (list, status, soft delete), `quotation_pdf.js` (preview and PDF). Worker `processForm`, `editQuotation`, `getUserQuotations`, `deleteQuotation`, `restoreQuotation`, `updateQuotationStatus`, `getQuotationDetail`.
- **Rules:** number is `Q<YYYYMMDD><4-digit seq>`. An Approved quotation can be edited only by a Superuser. Delete is soft and needs the user's password; only a Superuser sees or restores deleted ones. Create and edit are single batches; a number collision retries (the unique index is in the migration).
- **Tests:** collision retry and batch size in `unit.test.mjs`.

## Customers
- **What:** `customer.js`, Worker `getCustomers`, `saveCustomer`, `deleteDbCustomer`. Autocomplete merges D1 with a `localStorage` copy (`etch_customers`).
- **Rules:** name and address required; matching is case-insensitive by name; delete needs the password.

## Statement of Account (SOA)
- **What:** `loadSOA` in `ledger.js` (list), `soa_pdf.js` (preview/PDF), `generateSOAForProject` in `dashboard.js`, Worker `getStatementOfAccount`.
- **Rules:** only Delivered projects with an outstanding balance appear. The Preview button is in the list and on Delivered project cards. Logos come from `sessionLogo1/2`; signature from `sessionSignatureUrl`.

## Login and session (known gaps)
- **What:** `ui.js`, Worker `login`, `updateCredentials`, `updateAccountPassword`.
- **State today:** passwords are compared in plaintext and kept in `localStorage`; the Worker takes `role`/`agentId` from the request body. See "Etch status" in `docs/STANDARDS.md`. The planned fix is a signed expiring session token plus hashed passwords upgraded at next login.

## Hardening pass, November 2026
- **What:** user text escaped in render paths (`escapeHtml`, `jsAttr`); UTC date parsing (`parseDbDate`, `localDateStr`); network-first service worker `etch-system-v2`; SOA script wired in; atomic multi-row writes; fixed costs sent to Superusers only; D1 migration `Agent/worker/migrations/001_indexes_and_constraints.sql`.
- **Tests:** `bash tools/tests/run-tests.sh` (syntax, file references, 15 unit/mocked-Worker checks).
- **Deploy (in order):** 1) run migration 001 in D1 (check for duplicate quotation numbers first), 2) deploy the Worker, 3) upload `Agent/` to Pages, 4) hard-refresh twice.
