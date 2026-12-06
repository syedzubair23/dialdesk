const SECRET_NAME = /(?:_KEY|_TOKEN|_SECRET|_PASSWORD)$/;

/** Replace the value of every secret-looking env var found in `text`. Use on anything logged. */
export function redact(text: string): string {
  let out = text;
  for (const [name, value] of Object.entries(process.env)) {
    if (value && value.length >= 8 && SECRET_NAME.test(name)) {
      out = out.split(value).join(`[redacted:${name}]`);
    }
  }
  return out;
}

/** Log an error without leaking secrets; returns nothing callers could send to a client. */
export function logError(where: string, err: unknown): void {
  const text = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  console.error(`[${where}] ${redact(text)}`);
}
