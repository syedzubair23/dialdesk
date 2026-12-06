-- Keep hot queries off full-table scans (Turso free tier counts rows read).
-- Next-lead pick: walk new, non-dnc leads in score order; stop at the first claimable row.
CREATE INDEX IF NOT EXISTS ix_leads_claim ON leads(status, dnc, score DESC, id);
-- Lead lists ordered by most recently touched.
CREATE INDEX IF NOT EXISTS ix_leads_recent ON leads(updated_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS ix_leads_owner_recent ON leads(owner_id, updated_at DESC, id DESC);
