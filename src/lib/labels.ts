import config from "@config";
import { capitalize } from "@/config/define";

/** Words from dialdesk.config.ts, ready for UI text. */
export const APP_NAME = config.appName;
export const TAGLINE = config.tagline;

/** "visit" / "visits", and "Visit" / "Visits" for the start of a label. */
export const SERVICE = config.service.noun;
export const SERVICES = config.service.plural;
export const Service = capitalize(SERVICE);
export const Services = capitalize(SERVICES);

/** An acronym ("DISCO") stays as it is mid-sentence; a word ("Region") is lowercased: "All regions", "All DISCOs". */
export const inline = (word: string) => (word === word.toUpperCase() ? word : word.toLowerCase());
