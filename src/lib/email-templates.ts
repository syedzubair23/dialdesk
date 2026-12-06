import { googleEnabled } from "./google";
import { APP_NAME, TAGLINE } from "@/lib/labels";
// Branded emails that look like the app: warm off-white page, white card, Inter, black primary button.
// Email clients ignore stylesheets and many strip SVG, so this is table layout, inline styles and a
// PNG logo served publicly by the app (src/app/apple-icon.tsx). Colours are the app's tokens.
const C = { page: "#FBFAF9", card: "#FFFFFF", text: "#111111", muted: "#494746", subtle: "#787673", line: "#ECEBE9" };
const FONT = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const origin = (authUrl: string) => new URL(authUrl).origin;
/** The app's sign-in page, on the same host as the auth link (BETTER_AUTH_URL). */
const signInUrl = (authUrl: string) => `${origin(authUrl)}/sign-in`;

const p = (html: string, color = C.muted) => `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:${color}">${html}</p>`;

const button = (href: string, label: string) => `
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr>
  <td style="border-radius:8px;background:${C.text}">
    <a href="${esc(href)}" style="display:inline-block;padding:12px 20px;font-family:${FONT};font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:8px">${label}</a>
  </td>
</tr></table>`;

type Layout = { authUrl: string; preheader: string; title: string; body: string; footer: string };

/** Page shell: hidden preview text, logo + wordmark, card with title and body, quiet footer. */
function layout({ authUrl, preheader, title, body, footer }: Layout): string {
  const home = origin(authUrl);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${C.page};font-family:${FONT};-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page}"><tr><td align="center" style="padding:40px 16px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
    <tr><td style="padding:0 4px 20px">
      <a href="${esc(home)}" style="text-decoration:none;color:${C.text}">
        <img src="${esc(home)}/apple-icon" width="28" height="28" alt="" style="vertical-align:middle;border-radius:7px;border:0">
        <span style="vertical-align:middle;margin-left:8px;font-size:16px;font-weight:600;letter-spacing:-0.01em;color:${C.text}">${esc(APP_NAME)}</span>
      </a>
    </td></tr>
    <tr><td style="background:${C.card};border:1px solid ${C.line};border-radius:12px;padding:32px">
      <h1 style="margin:0 0 16px;font-size:22px;line-height:28px;font-weight:600;letter-spacing:-0.02em;color:${C.text}">${esc(title)}</h1>
      ${body}
    </td></tr>
    <tr><td style="padding:20px 4px 0;font-size:12px;line-height:18px;color:${C.subtle}">${footer}</td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

const fallback = (url: string) =>
  p(`Button not working? Paste this link into your browser:<br><a href="${esc(url)}" style="color:${C.subtle};word-break:break-all">${esc(url)}</a>`, C.subtle)
    .replace("font-size:15px;line-height:24px", "font-size:12px;line-height:18px");

// Every email also has a plain-text part, so the links survive text-only clients and previews.

export function resetEmail(name: string, url: string) {
  return {
    subject: `Reset your ${APP_NAME} password`,
    html: layout({
      authUrl: url,
      preheader: "Set a new password. The link expires in one hour.",
      title: "Reset your password",
      body: p(`Hi ${esc(name)}, someone asked to reset the password for your ${esc(APP_NAME)} account.`)
        + button(url, "Set a new password")
        + p("The link expires in one hour. If you didn't ask for this, you can ignore this email; your password stays the same.")
        + fallback(url),
      footer: `You got this email because a password reset was requested for your ${esc(APP_NAME)} account.`,
    }),
    text: `Hi ${name},\n\nSet a new password: ${url}\n\nThe link expires in one hour. If you didn't ask for this, ignore this email.`,
  };
}

export function inviteEmail(name: string, url: string) {
  const signIn = signInUrl(url);
  const google = googleEnabled();
  return {
    subject: `You have been invited to ${APP_NAME}`,
    html: layout({
      authUrl: url,
      preheader: google ? "Set your password to start calling, or sign in with Google." : "Set your password to start calling.",
      title: `You're invited to ${APP_NAME}`,
      body: p(`Hi ${esc(name)}, you now have access to ${esc(APP_NAME)}, ${esc(TAGLINE)}.`)
        + button(url, "Set your password")
        + (google ? p(`Or <a href="${esc(signIn)}" style="color:${C.text};font-weight:600">sign in with Google</a> using this email address.`) : "")
        + p(`The password link expires in one hour. After that, use <strong style="color:${C.text}">Forgot password?</strong> on the sign-in page.`, C.subtle)
        + fallback(url),
      footer: `You got this email because an admin invited you to ${esc(APP_NAME)}. <a href="${esc(signIn)}" style="color:${C.subtle}">Sign in</a>`,
    }),
    text: `Hi ${name},\n\nYou now have access to ${APP_NAME}.\n\nSet your password: ${url}\n${google ? `Or sign in with Google using this email: ${signIn}\n` : ""}\nThe password link expires in one hour. After that, use "Forgot password?" on the sign-in page.`,
  };
}

/** Someone with no password yet gets the invite wording; everyone else the reset wording. */
export const accessEmail = (name: string, url: string, invited: boolean) =>
  invited ? inviteEmail(name, url) : resetEmail(name, url);
