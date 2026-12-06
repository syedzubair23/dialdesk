// Demo people for a local or test database (seed-dev, seed-demo, seed-samples).
// Every name, number and address here is made up. Phone numbers use the fictional 555-01xx range.
import config from "../dialdesk.config";
import type { ImportRow } from "../src/features/import/parse";

/** Display names for the two demo accounts (emails are in seed-dev.ts). */
export const DEV_NAMES = { admin: "Maya Chen", caller: "Sam Rivera" };

const FIRST = ["Olivia", "Liam", "Amara", "Noah", "Priya", "Mateo", "Hana", "Ethan", "Zara", "Lucas", "Ines", "Omar", "Chloe", "Kenji",
  "Leila", "Jonas", "Nia", "Diego", "Freya", "Arjun"];
const LAST = ["Bennett", "Okafor", "Lindqvist", "Moreau", "Tanaka", "Haddad", "Novak", "Castillo", "Fischer", "Mensah", "Rossi",
  "Kowalski", "Duarte", "Nakamura", "Ahmed", "Larsen", "Silva", "Petrov", "Quinn", "Varga"];
const BUSINESSES = ["Harbor View Bakery", "Northgate Dental", "Riverside Storage", "Maple Street Gym", "Blue Fern Cafe", "Summit Auto Care"];
const STREETS = ["Oak Avenue", "Birch Lane", "Harbor Road", "Elm Street", "Mill Road", "Cedar Court", "Station Road", "Park View"];
const TOWNS = ["Fairview", "Lakeside", "Brookfield", "Westbury", "Millbrook", "Ashford", "Kingsport", "Greenhill"];
const SIZES = [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 40, 60, 120];
const AREA_CODES = ["201", "312", "415", "512", "617", "702", "808", "919"];

/** Same values every run. */
function rng(seed: number) {
  let s = seed * 2654435761 >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
const pick = <T,>(r: () => number, xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
const pad = (n: number, w = 2) => String(n).padStart(w, "0");

/** The demo reference for lead i; seed-demo and seed-samples find their leads by it. */
export const demoRef = (i: number) => `DEMO-${pad(i, 3)}`;

/** Lead i (1–40), in the shape the importer takes. Regions cycle through the configured ones. */
export function demoLead(i: number): ImportRow {
  const r = rng(i);
  const regions = config.region.options;
  const town = TOWNS[i % TOWNS.length];
  const street = `${10 + Math.floor(r() * 890)} ${pick(r, STREETS)}`;
  const mobile = `${AREA_CODES[i % AREA_CODES.length]} 555-01${pad(i)}`;
  // A few have no number, a few have an office line as well.
  const phones = i % 13 === 0 ? [] : i % 5 === 0 ? [mobile, `${AREA_CODES[(i + 3) % AREA_CODES.length]} 555-01${pad(99 - i)}`] : [mobile];
  const year = 2021 + (i % 5);
  const month = pad(1 + Math.floor(r() * 12));
  return {
    reference: demoRef(i),
    name: i === 18 ? null : i % 7 === 3 ? BUSINESSES[i % BUSINESSES.length] : `${FIRST[i % FIRST.length]} ${LAST[(i * 7 + Math.floor(i / FIRST.length) * 3) % LAST.length]}`,
    phones,
    address: `${street}, ${town}`,
    location: i % 4 === 0 ? `Unit ${1 + Math.floor(r() * 40)}, ${pick(r, STREETS)}, ${town}` : `${street}, ${town}`,
    region: regions[i % regions.length],
    size: i % 11 === 0 ? null : pick(r, SIZES),
    firstSeen: `${year}-${month}-${pad(3 + Math.floor(r() * 25))}`,
    lastSeen: `${Math.min(year + 1 + (i % 2), 2026)}-${month}-15`,
    score: 100 - i,
    link: i % 6 === 0 ? `https://example.com/listing/${demoRef(i).toLowerCase()}` : null,
  };
}

/** Lead 4's second site: same phone, so "already used on another lead" has data. */
export function demoSecondSite(): ImportRow {
  const main = demoLead(4);
  return { ...main, reference: demoRef(41), name: `${main.name} (second site)`, phones: main.phones.slice(0, 1),
    location: "Warehouse 3, Dock Road, Kingsport", size: 25, score: 99 };
}

/** Field workers for seed-demo; regions follow the config so the "same region" grouping has data. */
export function demoWorkers() {
  const [a, b = a] = config.region.options;
  return [
    { name: "Daniel Brooks", phone: "312 555-0170", idNumber: "W-1042", area: "Fairview", region: a, rate: 150, days: [1, 2, 3, 4, 5, 6] },
    { name: "Grace Okoye", phone: "415 555-0171", idNumber: "W-1043", area: "Lakeside", region: a, rate: 120, days: [1, 2, 3, 4, 5, 6] },
    { name: "Tomás Ruiz", phone: "512 555-0172", idNumber: "W-1044", area: "Brookfield", region: b, rate: 140, days: [1, 3, 5] },
    { name: "Aisha Karim", phone: "617 555-0173", idNumber: "W-1045", area: "Westbury", region: b, rate: 130, days: [2, 4, 6] },
    { name: "Peter Walsh", phone: "702 555-0174", idNumber: null, area: "Millbrook", region: null, rate: 120, days: [1, 2, 3, 4, 5], inactive: true },
  ];
}
