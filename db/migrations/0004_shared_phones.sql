-- Phone numbers printed on many leads: usually an installer's or vendor's number, not the owner's.
-- Do-not-call must not spread through them (one opt-out would block hundreds of other people),
-- and the CRM labels them so callers know who they are reaching.
-- The importer rebuilds this table after every import; only the importer changes phones.
-- Keep the threshold (5) and the normalisation in step with SHARED_PHONE_MIN in src/features/import/sql.ts.
CREATE TABLE IF NOT EXISTS shared_phones (
    digits      TEXT PRIMARY KEY,   -- the number with '-' and spaces removed
    lead_count  INTEGER NOT NULL
);

INSERT OR REPLACE INTO shared_phones (digits, lead_count)
SELECT replace(replace(j.value, '-', ''), ' ', ''), COUNT(DISTINCT l.id)
  FROM leads l, json_each(l.phones) j
 GROUP BY 1
HAVING COUNT(DISTINCT l.id) >= 5;
