import Papa from "papaparse";
import { z } from "zod";

/** One lead as the importer understands it, after header aliases and cleaning. */
export type ImportRow = {
  reference: string | null; name: string | null; phones: string[]; address: string | null; location: string | null;
  region: string | null; size: number | null; firstSeen: string | null; lastSeen: string | null; score: number | null;
  link: string | null;
};

export type ParseResult = { rows: ImportRow[]; errors: { line: number; message: string }[]; unknownColumns: string[] };

/** Accepted header names (case, spaces, dashes and underscores ignored) for each field. */
export const COLUMN_ALIASES: Record<keyof ImportRow, string[]> = {
  reference: ["reference", "ref", "id", "external_id", "consumer_ref", "customer_id", "account_number"],
  name: ["name", "full_name", "contact", "contact_name", "company", "business"],
  phones: ["phones", "phone", "phone_number", "mobile", "tel", "telephone", "phone_1", "phone_2", "phone_3"],
  address: ["address", "mailing_address", "street"],
  location: ["location", "site_location", "site", "city", "area"],
  region: ["region", "territory", "zone", "disco", "state"],
  size: ["size", "kw", "value", "amount", "seats"],
  firstSeen: ["first_seen", "first_listed", "since", "created_date"],
  lastSeen: ["last_seen", "last_listed", "updated_date"],
  score: ["score", "priority"],
  link: ["link", "url", "source_url", "website", "profile"],
};

const norm = (h: string) => h.toLowerCase().replace(/[\s_\-.]/g, "");
const FIELD_BY_HEADER = new Map(Object.entries(COLUMN_ALIASES).flatMap(([field, names]) => names.map((n) => [norm(n), field as keyof ImportRow])));

const text = (v: unknown) => {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : typeof v === "number" ? String(v) : "";
  return s ? s.slice(0, 500) : null;
};
const number = (v: unknown): number | null | "bad" => {
  const s = text(v)?.replace(/,/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : "bad";
};
const DATE = z.iso.date();
const date = (v: unknown): string | null | "bad" => {
  const s = text(v);
  if (!s) return null;
  const day = s.slice(0, 10);
  return DATE.safeParse(day).success ? day : "bad";
};
/** "(212) 555-0101" → "212 555-0101": digits, spaces and dashes, plus a leading "+", so every match on digits agrees. */
export const cleanPhone = (p: string) => {
  const body = p.replace(/[().]/g, " ").replace(/[^\d\s-]/g, "").replace(/\s+/g, " ").trim().replace(/^-+|-+$/g, "");
  return p.trim().startsWith("+") ? `+${body}` : body;
};

/** "0300-1234567; 042 3512345" → two numbers. Separators: ; | / or a comma before the next number. */
export const splitPhones = (v: unknown): string[] =>
  (text(v) ?? "").split(/[;|/]|,(?=\s*\+?\d)/).map(cleanPhone).filter((p) => p.replace(/\D/g, "").length >= 6);

/** Turn plain objects (from CSV or JSON) into import rows. `firstLine` numbers the rows in error messages. */
export function toRows(records: Record<string, unknown>[], firstLine = 2): ParseResult {
  const rows: ImportRow[] = [];
  const errors: ParseResult["errors"] = [];
  const unknown = new Set<string>();
  records.forEach((record, i) => {
    const line = firstLine + i;
    if (Object.values(record).every((v) => text(v) == null)) return; // a blank line, or a row of empty cells
    const raw: Partial<Record<keyof ImportRow, unknown[]>> = {};
    for (const [header, value] of Object.entries(record)) {
      const field = FIELD_BY_HEADER.get(norm(header));
      if (!field) { if (header.trim()) unknown.add(header); continue; }
      (raw[field] ??= []).push(value);
    }
    const first = (f: keyof ImportRow) => raw[f]?.find((v) => text(v) != null);
    const phones = [...new Set((raw.phones ?? []).flatMap((v) => Array.isArray(v) ? v.flatMap(splitPhones) : splitPhones(v)))];
    const [size, score, firstSeen, lastSeen] = [number(first("size")), number(first("score")), date(first("firstSeen")), date(first("lastSeen"))];
    const bad = [size === "bad" && "size is not a number", score === "bad" && "score is not a number",
      firstSeen === "bad" && "first seen is not a YYYY-MM-DD date", lastSeen === "bad" && "last seen is not a YYYY-MM-DD date"].filter(Boolean);
    if (bad.length) { errors.push({ line, message: bad.join(", ") }); return; }
    const row: ImportRow = {
      reference: text(first("reference")), name: text(first("name")), phones, address: text(first("address")),
      location: text(first("location")), region: text(first("region")), size: size as number | null, score: score as number | null,
      firstSeen: firstSeen as string | null, lastSeen: lastSeen as string | null, link: text(first("link")),
    };
    if (!row.reference && !row.name && !phones.length) { errors.push({ line, message: "needs at least a name, a phone or a reference" }); return; }
    if (row.link && !/^https?:\/\//i.test(row.link)) { errors.push({ line, message: "link must start with http:// or https://" }); return; }
    rows.push(row);
  });
  return { rows, errors, unknownColumns: [...unknown] };
}

/** CSV text (first row is the header) → import rows. */
export function parseCsv(csv: string): ParseResult {
  const parsed = Papa.parse<Record<string, string>>(csv.replace(/^\uFEFF/, ""), { header: true, skipEmptyLines: false });
  const result = toRows(parsed.data);
  // A short or long row is still read by header; only real parse problems (bad quotes) are reported.
  for (const e of parsed.errors) if (e.type !== "FieldMismatch") result.errors.push({ line: (e.row ?? 0) + 2, message: e.message });
  return result;
}

/** A JSON array of objects → import rows. */
export function parseJson(json: string): ParseResult {
  const data: unknown = JSON.parse(json);
  if (!Array.isArray(data)) return { rows: [], errors: [{ line: 1, message: "JSON must be an array of objects" }], unknownColumns: [] };
  return toRows(data.filter((d): d is Record<string, unknown> => !!d && typeof d === "object"), 1);
}
