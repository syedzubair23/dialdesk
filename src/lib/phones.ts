import config from "@config";

const digits = (phone: string) => phone.replace(/\D/g, "");
const { countryCode, trunkPrefix, mobilePattern } = config.phone;

/** A number WhatsApp can reach and a worker can be saved with (dialdesk.config.ts `phone.mobilePattern`). */
export function isMobile(phone: string): boolean {
  const d = digits(phone);
  return mobilePattern ? mobilePattern.test(d) : d.length >= 7 && d.length <= 15;
}

/** Local number → international digits: "0300 1234567" → "923001234567"; "+44 20..." keeps its own code. */
function international(phone: string): string {
  const d = digits(phone);
  if (phone.trim().startsWith("+")) return d;
  if (trunkPrefix && d.startsWith(trunkPrefix)) return `${countryCode}${d.slice(trunkPrefix.length)}`;
  return !trunkPrefix && !d.startsWith(countryCode) ? `${countryCode}${d}` : d;
}

export function telHref(phone: string): string {
  return `tel:+${international(phone)}`;
}

export function whatsappHref(phone: string): string | null {
  return isMobile(phone) ? `https://wa.me/${international(phone)}` : null;
}

/** For screen sharing: keep the first four and last two digits so the row is still recognisable. */
export function maskPhone(phone: string): string {
  const total = digits(phone).length;
  let seen = 0;
  return phone.replace(/\d/g, (d) => (++seen <= 4 || seen > total - 2 ? d : "•"));
}
