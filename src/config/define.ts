/** The shape of dialdesk.config.ts. Kept apart from the values so tests can swap the values (vitest aliases @config). */
export type DialdeskConfig = {
  appName: string;
  tagline: string;
  timeZone: string;
  locale: string;
  currency: { prefix: string };
  phone: { countryCode: string; trunkPrefix: string; mobilePattern: RegExp | null; mobileHint: string; placeholder: string };
  region: { label: string; plural: string; options: readonly [string, ...string[]]; defaultLeadFilter: string | null };
  size: { label: string; unit: string; stops: readonly number[]; presets: readonly (readonly [string, string])[] };
  service: { noun: string; plural: string };
  worker: { idLabel: string; idFormat: "free" | "cnic" };
  payments: { methods: readonly [PaymentMethod, ...PaymentMethod[]] };
};

/** `value` is stored on each payment (keep it short and never rename it once used); `label` is what people see. */
export type PaymentMethod = { value: string; label: string };

/** Checks the values once at startup so a typo fails loudly instead of showing wrong times. */
export function defineConfig(config: DialdeskConfig): DialdeskConfig {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: config.timeZone });
  } catch {
    throw new Error(`dialdesk.config.ts: "${config.timeZone}" is not an IANA time zone`);
  }
  const { defaultLeadFilter, options } = config.region;
  if (defaultLeadFilter !== null && !options.includes(defaultLeadFilter)) {
    throw new Error("dialdesk.config.ts: region.defaultLeadFilter must be one of region.options");
  }
  for (const m of config.payments.methods) {
    if (!/^[a-z0-9_]{1,24}$/.test(m.value)) throw new Error(`dialdesk.config.ts: payment method "${m.value}" must be lowercase letters, digits or _`);
  }
  if (!/^\d{1,3}$/.test(config.phone.countryCode)) throw new Error("dialdesk.config.ts: phone.countryCode is 1 to 3 digits");
  return config;
}

/** "visit" → "Visit". */
export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
