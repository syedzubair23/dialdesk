/**
 * Dialdesk configuration: the one file to edit when you adapt the CRM to your business.
 *
 * Everything here is read on the server and in the browser, so never put secrets in it.
 * Secrets (database, auth, email) go in `.env`; see `.env.example`.
 */
import { defineConfig } from "./src/config/define";

export default defineConfig({
  /** Shown in the sidebar, page titles and emails. */
  appName: "Dialdesk",
  /** One line used in the page description and the invite email. */
  tagline: "a calling CRM for small sales and field-service teams",

  /**
   * IANA time zone the team works in, for example "America/New_York", "Europe/London", "Asia/Karachi".
   * "Today", follow-up times, the schedule and the daily numbers all use it, whatever the browser's zone.
   * NEXT_PUBLIC_TIME_ZONE in .env overrides it without a code change.
   */
  timeZone: process.env.NEXT_PUBLIC_TIME_ZONE || "UTC",

  /** Number and date formatting locale. */
  locale: "en-US",

  /** Money is whole units only (no cents), shown with this prefix: "$ 2,500". */
  currency: { prefix: "$" },

  phone: {
    /** Country calling code added to local numbers for tel: and WhatsApp links ("1" for US/Canada, "44" UK, "92" Pakistan). */
    countryCode: "1",
    /**
     * Digit(s) local numbers start with that are dropped before the country code ("0" in the UK and Pakistan).
     * Leave empty when local numbers have no trunk prefix (US/Canada).
     */
    trunkPrefix: "",
    /**
     * Which numbers can get WhatsApp and be saved as a worker's phone, as a regex over the digits only.
     * null accepts any number with 7 to 15 digits.
     */
    mobilePattern: null,
    /** Error shown when a worker's phone doesn't match. */
    mobileHint: "Enter a mobile number",
    /** Example shown in empty phone fields. */
    placeholder: "201 555 0123",
  },

  /**
   * Regions split leads, the call queue, workers and the schedule into areas (a sales territory, a city, a utility).
   * `options` is the fixed list; the importer keeps any value as given, but filters only offer these.
   */
  region: {
    label: "Region",
    plural: "Regions",
    options: ["North", "South", "East", "West"],
    /** The region the All leads list opens on, or null to show every region. */
    defaultLeadFilter: null,
  },

  /**
   * One number per lead the team cares about (system size, fleet size, seats, monthly spend...).
   * Bigger values rank higher in the call queue when the import gives no score.
   */
  size: {
    label: "Size",
    /** Unit after the number, e.g. "kW", "seats". Empty for none. */
    unit: "",
    /** Slider stops and quick presets for the leads filter. */
    stops: [0, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000],
    presets: [["Under 10", "-10"], ["10 to 50", "10-50"], ["50 to 200", "50-200"], ["200+", "200-"]],
  },

  /** What a booked job is called: "visit", "wash", "install", "demo"... */
  service: { noun: "visit", plural: "visits" },

  /**
   * The optional ID field on a worker (a national ID, a contractor number). "cnic" formats it as Pakistan's 12345-1234567-1;
   * "free" takes any text up to 40 characters.
   */
  worker: { idLabel: "ID number", idFormat: "free" },

  /** How customers pay. `value` is stored with each payment: add new ones freely, but never rename a value once used. */
  payments: {
    methods: [
      { value: "cash", label: "Cash" },
      { value: "card", label: "Card" },
      { value: "bank", label: "Bank transfer" },
      { value: "other", label: "Other" },
    ],
  },
});
