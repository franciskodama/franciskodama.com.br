import 'server-only';
import { createSign } from 'node:crypto';

// The dashboard's Google service account (JSON, base64 encoded, in
// GA_SERVICE_ACCOUNT_B64). Used read-only for Analytics and Calendar; it only
// sees what has been shared with its email. Never reaches the browser.

export type ServiceAccount = { client_email: string; private_key: string };

export function readServiceAccount(): ServiceAccount | null {
  const b64 = process.env.GA_SERVICE_ACCOUNT_B64;
  if (!b64) return null;
  try {
    const json = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
    if (!json.client_email || !json.private_key) return null;
    return { client_email: json.client_email, private_key: json.private_key };
  } catch {
    return null;
  }
}

const b64url = (input: string | Buffer) => Buffer.from(input).toString('base64url');

// Signed JWT exchanged for a one-hour access token with the given scope.
export async function getAccessToken(sa: ServiceAccount, scope: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(
    JSON.stringify({ iss: sa.client_email, scope, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })
  );
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  const assertion = `${header}.${claims}.${b64url(signer.sign(sa.private_key))}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  if (!res.ok) throw new Error(`Google token request failed: ${res.status}`);
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}
