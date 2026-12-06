/**
 * "Hide phone numbers" for screen sharing. The choice lives in a cookie so the server renders
 * <html data-phones="hidden"> and real numbers never flash on load; CSS swaps which span shows.
 */
export const HIDE_PHONES_COOKIE = "dialdesk_hide_phones";

export const phonesHidden = (cookie: { value: string } | undefined) => cookie?.value === "1";
