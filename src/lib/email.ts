type Email = { to: string; subject: string; html: string; text?: string };

/**
 * Send through Resend. The key travels only in the Authorization header.
 * With EMAIL_SINK=console (the local dev default, set in dev-env.ts) the email is printed to the server log
 * instead, so testing invites and resets on localhost never mails real inboxes.
 */
export async function sendEmail({ to, subject, html, text }: Email): Promise<void> {
  if (process.env.EMAIL_SINK === "console") {
    console.info(`[email not sent: EMAIL_SINK=console]\nTo: ${to}\nSubject: ${subject}\n\n${text ?? html}`);
    return;
  }
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) throw new Error("Email is not configured");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    redirect: "error",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, text }),
  });
  if (!res.ok) throw new Error(`Email not sent (${res.status})`);
}
