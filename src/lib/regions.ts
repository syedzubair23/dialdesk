import config from "@config";

/** The region list from dialdesk.config.ts (a non-empty tuple, so it works with z.enum). */
export const REGIONS = config.region.options;

/** The region All leads opens on, or null for every region. */
export const DEFAULT_REGION = config.region.defaultLeadFilter;

export const REGION_LABEL = config.region.label;
export const REGIONS_LABEL = config.region.plural;
