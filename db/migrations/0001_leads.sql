-- Leads: one person or business to call.
-- The importer (scripts/import-leads.ts) writes only the descriptive columns; the CRM owns the rest.
CREATE TABLE IF NOT EXISTS leads (
    id                 INTEGER PRIMARY KEY,
    lead_key           TEXT NOT NULL UNIQUE,      -- ref:<consumer_ref> | tel:<digits> | row:<hash>
    consumer_ref       TEXT,
    name               TEXT,
    phones             TEXT NOT NULL DEFAULT '[]', -- JSON array
    mailing_address    TEXT,
    site_location      TEXT,
    region             TEXT,
    size               REAL,
    first_listed       TEXT,
    last_listed        TEXT,
    source_url         TEXT,                      -- optional http(s) link shown on the lead
    score              REAL NOT NULL DEFAULT 0,
    -- CRM-owned
    status             TEXT NOT NULL DEFAULT 'new'
                       CHECK (status IN ('new','contacted','interested','booked','recurring','not_interested')),
    owner_id           TEXT,
    lease_until        TEXT,
    next_follow_up_at  TEXT,
    dnc                INTEGER NOT NULL DEFAULT 0,
    wrong_number       INTEGER NOT NULL DEFAULT 0,
    version            INTEGER NOT NULL DEFAULT 0,
    created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
    updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS ix_leads_queue ON leads(status, dnc, owner_id, score);
CREATE INDEX IF NOT EXISTS ix_leads_followup ON leads(owner_id, next_follow_up_at);
CREATE INDEX IF NOT EXISTS ix_leads_ref ON leads(consumer_ref);

CREATE TABLE IF NOT EXISTS calls (
    id            INTEGER PRIMARY KEY,
    lead_id       INTEGER NOT NULL REFERENCES leads(id),
    user_id       TEXT NOT NULL,
    outcome       TEXT NOT NULL,
    note          TEXT,
    follow_up_at  TEXT,
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE INDEX IF NOT EXISTS ix_calls_lead ON calls(lead_id, created_at);
CREATE INDEX IF NOT EXISTS ix_calls_user ON calls(user_id, created_at);
