-- Website content managed from the portal (Superuser "Website" area). Run once in the SAME D1 database. Safe to re-run.
-- Order for a fresh setup: 001_inquiries.sql, 002_site_content.sql, 003_inquiries_workflow.sql, 004_seed_site_content.sql
CREATE TABLE IF NOT EXISTS site_products (
    id          TEXT PRIMARY KEY,
    slug        TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    type        TEXT NOT NULL,
    materials   TEXT NOT NULL DEFAULT '[]',   -- JSON list, e.g. ["Brass"]
    summary     TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    sizes       TEXT NOT NULL DEFAULT '',
    details     TEXT NOT NULL DEFAULT '[]',   -- JSON list of short bullet lines
    keywords    TEXT NOT NULL DEFAULT '[]',   -- JSON list of search words
    featured    INTEGER NOT NULL DEFAULT 0,
    published   INTEGER NOT NULL DEFAULT 1,
    image_url   TEXT,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
    updated_by  TEXT
);
CREATE INDEX IF NOT EXISTS idx_site_products_order ON site_products(published, sort_order);

CREATE TABLE IF NOT EXISTS site_settings (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_by TEXT
);
