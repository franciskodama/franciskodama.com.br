import 'server-only';
import type { NextRequest } from 'next/server';

// Shared by the scheduled emails: fk brand styles, the page around the
// content, the cron secret check and sending through Resend.

export const SITE = 'https://www.franciskodama.com.br';

const FONT = 'Montserrat,Helvetica,Arial,sans-serif';
export const INK = '#1C1C1C';
export const RED = '#ED1C24';
export const MUTED = '#777777';
export const LINE = '#EAEAEA';
export const label = `font-size:10px;letter-spacing:.25em;text-transform:uppercase;color:${MUTED};`;

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const fmt = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' });

// eyebrow and intro are plain text; headline, body and footer are HTML.
export function emailPage(p: {
  subject: string;
  eyebrow: string;
  headline: string;
  intro: string;
  body: string;
  button: string;
  footer: string;
}) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(p.subject)}</title></head>
<body style="margin:0;padding:0;background:#EAEAEA;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EAEAEA;">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#FFFFFF;font-family:${FONT};color:${INK};">
      <tr><td style="background:${INK};padding:32px 40px 36px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
          <td><img src="${SITE}/email/fk-wordmark-on-dark.png" width="96" height="35" alt="fkodama" style="display:block;border:0;"></td>
          <td align="right" style="font-size:10px;letter-spacing:.25em;text-transform:uppercase;color:#8E8E8E;">Mission Control</td>
        </tr></table>
        <div style="height:40px;line-height:40px;">&nbsp;</div>
        <div style="font-size:11px;letter-spacing:.25em;text-transform:uppercase;color:#8E8E8E;">${esc(p.eyebrow)}</div>
        <div style="font-size:44px;line-height:.95;font-weight:900;letter-spacing:-.03em;text-transform:uppercase;color:#FFFFFF;margin-top:10px;">
          ${p.headline}
        </div>
        <div style="font-size:14px;line-height:1.5;color:#8E8E8E;margin-top:14px;">${esc(p.intro)}</div>
      </td></tr>
      ${p.body}
      <tr><td style="padding:32px 40px 40px;">
        <a href="${SITE}/dashboard" style="display:inline-block;background:${RED};color:#FFFFFF;text-decoration:none;font-size:12px;font-weight:800;letter-spacing:.15em;text-transform:uppercase;padding:14px 22px;">${p.button} &rarr;</a>
      </td></tr>
      <tr><td style="background:${INK};padding:20px 40px;font-size:11px;line-height:1.6;color:#8E8E8E;">
        ${p.footer}
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

// Vercel sends CRON_SECRET as a Bearer token on scheduled calls.
export function isCronCall(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && req.headers.get('authorization') === `Bearer ${secret}`;
}

// Sends to WEEKLY_REPORT_TO. A repeated idempotencyKey within 24h is not
// sent twice. Returns null on success, or the error and its HTTP status.
export async function sendToOwner(
  email: { subject: string; text: string; html: string },
  tag: string,
  idempotencyKey?: string
): Promise<{ error: string; status: number } | null> {
  const recipient = process.env.WEEKLY_REPORT_TO;
  const apiKey = process.env.RESEND_API_KEY;
  if (!recipient || !apiKey) return { error: 'WEEKLY_REPORT_TO or RESEND_API_KEY is not set', status: 500 };

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from: process.env.WEEKLY_REPORT_FROM || 'Mission Control <dashboard@franciskodama.com.br>',
      to: [recipient],
      subject: email.subject,
      text: email.text,
      html: email.html,
    }),
  });
  if (res.ok) return null;
  console.error(`[${tag}] Resend error`, res.status, await res.text());
  return { error: 'Email failed', status: 502 };
}
