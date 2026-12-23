# Roles and permissions

Moved out of CLAUDE.md: read with `node tools/q.mjs doc roles`. Every denied case below is tested (`tools/tests/auth.test.mjs`, `inquiries.test.mjs`, `website-admin.test.mjs`).

## Who can see or do what
Roles in the code: `Superuser`, `Agent`. Enforced in the Worker (`routeAction` + per-handler checks; the role comes from the signed token). Every row has a denied-case test in `tools/tests/auth.test.mjs`.
| Data / action | Agent | Superuser |
|---|---|---|
| Own projects and share | read/write | read/write |
| Other agents' projects | none | all |
| Global fixed costs | none (refused / withheld) | read/write |
| Group B tab | none | yes |
| Quotations | own only; cannot edit Approved | all; can edit Approved; sees deleted, restores |
| Website inquiries | assigned to me + unassigned (can claim); work only on mine | all; can reassign |
| Website content (products, photos, contact) | none | read and write (Profile, Website) |
| Customers | read, save | read, save, delete (needs password) |
| Logos, assign customer to project | none | yes |
Rule: the UI hides what a role cannot do, the backend refuses it. Every row here has a test that expects a refusal. Add a rule and its test together.
