-- Run once against the D1 database (Cloudflare dashboard > D1 > Console, or `wrangler d1 execute`).
-- Safe to re-run: every statement uses IF NOT EXISTS.

-- Faster dashboard / ledger / SOA lookups
CREATE INDEX IF NOT EXISTS idx_project_ledger_project ON project_ledger(project_id);
CREATE INDEX IF NOT EXISTS idx_project_ledger_type    ON project_ledger(type);
CREATE INDEX IF NOT EXISTS idx_projects_main_agent    ON projects(main_agent_id);
CREATE INDEX IF NOT EXISTS idx_projects_co_agent      ON projects(co_agent_id);
CREATE INDEX IF NOT EXISTS idx_projects_status        ON projects(status);
CREATE INDEX IF NOT EXISTS idx_quotation_items_quote  ON quotation_items(quotation_id);
CREATE INDEX IF NOT EXISTS idx_quotations_prepared_by ON quotations(prepared_by_id);

-- Prevent duplicate quotation numbers (the app retries automatically if this ever trips).
-- BEFORE running, confirm there are no existing duplicates; this must return no rows:
--   SELECT quotation_number, COUNT(*) FROM quotations GROUP BY quotation_number HAVING COUNT(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS ux_quotations_number ON quotations(quotation_number);
