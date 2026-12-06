/** Pure helpers that keep wrong characters out of inputs as they are typed. */

/** Phone: digits, space and hyphen, plus one leading "+" for an international number. */
export const phoneChars = (v: string) => (v.trimStart().startsWith("+") ? "+" : "") + v.replace(/[^\d\s-]/g, "");

/** CNIC: digits only, shown as 12345-1234567-1 (a dash appears only once more digits follow). */
export function formatCnic(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 13);
  const parts = [d.slice(0, 5), d.slice(5, 12), d.slice(12)].filter(Boolean);
  return parts.join("-");
}

/** Where the caret goes in `formatted` so that `digits` digits sit before it. */
export function caretAfterDigits(formatted: string, digits: number): number {
  if (digits <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) if (/\d/.test(formatted[i]) && ++seen === digits) return i + 1;
  return formatted.length;
}

/** Money: digits only, no leading zeros, never above max. */
export function moneyDigits(v: string, max: number): string {
  const d = v.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, String(max).length);
  return d !== "" && Number(d) > max ? String(max) : d;
}
