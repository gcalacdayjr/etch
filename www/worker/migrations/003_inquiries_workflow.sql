-- Lets staff work on website inquiries (assign, notes, link to a quotation). Needs 001_inquiries.sql first.
-- RUN ONCE: SQLite cannot add a column twice. If the console says "duplicate column name", this file already ran.
ALTER TABLE inquiries ADD COLUMN assigned_agent_id TEXT;
ALTER TABLE inquiries ADD COLUMN referred_agent_id TEXT;
ALTER TABLE inquiries ADD COLUMN internal_notes TEXT;
ALTER TABLE inquiries ADD COLUMN quotation_number TEXT;
ALTER TABLE inquiries ADD COLUMN updated_at TEXT;
CREATE INDEX IF NOT EXISTS idx_inquiries_assigned ON inquiries(assigned_agent_id, status, created_at);
