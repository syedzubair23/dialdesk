// The SQL the importer runs. Keep SHARED_PHONE_MIN and the digit normalisation in step with
// db/migrations/0004_shared_phones.sql and 0005_lead_phones.sql.

/** A number on this many leads is a shared one (an office, an agent), so do-not-call never spreads through it. */
export const SHARED_PHONE_MIN = 5;

/** The app's one phone normalisation (lead_phones.digits): drop dashes and spaces. parse.ts leaves nothing else to drop. */
const DIGITS = (v: string) => `replace(replace(${v}, '-', ''), ' ', '')`;

/**
 * True when one of the new phone list's numbers (bound as JSON) belongs to a do-not-call lead, unless that number is shared.
 * Evaluated in the same statement that writes the phones, so an opt-out is never missed between two statements.
 */
export const SHARES_DNC = `EXISTS (SELECT 1 FROM leads blocked, json_each(blocked.phones) a, json_each(?) b
  WHERE blocked.dnc = 1 AND ${DIGITS("a.value")} = ${DIGITS("b.value")}
    AND ${DIGITS("b.value")} NOT IN (SELECT digits FROM shared_phones))`;

export const DESCRIPTIVE = ["consumer_ref", "name", "phones", "mailing_address", "site_location", "region", "size",
  "first_listed", "last_listed", "source_url", "score"] as const;

export const INSERT_LEAD = `INSERT INTO leads (${DESCRIPTIVE.join(", ")}, lead_key, dnc)
  VALUES (${DESCRIPTIVE.map(() => "?").join(", ")}, ?, ${SHARES_DNC})`;

/** Descriptive columns only: status, owner, follow-ups and call history belong to the CRM and are never touched. */
export const UPDATE_LEAD = `UPDATE leads SET ${DESCRIPTIVE.map((c) => `${c} = ?`).join(", ")},
  dnc = MAX(dnc, ${SHARES_DNC}), version = version + (dnc = 0 AND ${SHARES_DNC}),
  updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE lead_key = ?`;

export const DROP_PHONES = "DELETE FROM lead_phones WHERE lead_id = (SELECT id FROM leads WHERE lead_key = ?)";
export const ADD_PHONES = `INSERT OR IGNORE INTO lead_phones (digits, lead_id)
  SELECT ${DIGITS("j.value")}, l.id FROM leads l, json_each(l.phones) j WHERE l.lead_key = ?`;

export const REFRESH_SHARED = [
  "DELETE FROM shared_phones",
  `INSERT INTO shared_phones (digits, lead_count) SELECT digits, COUNT(*) FROM lead_phones GROUP BY digits HAVING COUNT(*) >= ${SHARED_PHONE_MIN}`,
];
