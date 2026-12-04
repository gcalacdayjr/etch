-- Run once in the SAME D1 database the Agent portal uses (Cloudflare dashboard > D1 > Console). Safe to re-run.
-- Stores quote requests from the public website. No personal data is returned by any public route.
CREATE TABLE IF NOT EXISTS inquiries (
    id            TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL,
    contact       TEXT NOT NULL,
    referred_by   TEXT,
    company       TEXT,
    position      TEXT,
    address       TEXT,
    product       TEXT NOT NULL,
    material      TEXT NOT NULL,
    quantity      INTEGER NOT NULL,
    delivery_date TEXT,
    notes         TEXT,
    image_url     TEXT,
    status        TEXT NOT NULL DEFAULT 'New',
    ip_hash       TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_inquiries_ip_time ON inquiries(ip_hash, created_at);
CREATE INDEX IF NOT EXISTS idx_inquiries_status_time ON inquiries(status, created_at);
