-- One row per (number, lead): finds every lead that carries a phone number without scanning
-- all leads. Next lead uses it to skip numbers someone has already called, and the lead card
-- uses it to warn "this number is also on another lead".
-- The importer keeps it in step with leads.phones; only the importer changes phones.
CREATE TABLE IF NOT EXISTS lead_phones (
    digits   TEXT NOT NULL,      -- the number with '-' and spaces removed
    lead_id  INTEGER NOT NULL REFERENCES leads(id),
    PRIMARY KEY (digits, lead_id)
);
CREATE INDEX IF NOT EXISTS ix_lead_phones_lead ON lead_phones(lead_id);

INSERT OR IGNORE INTO lead_phones (digits, lead_id)
SELECT replace(replace(j.value, '-', ''), ' ', ''), l.id
  FROM leads l, json_each(l.phones) j;
