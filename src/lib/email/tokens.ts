import { createHmac, timingSafeEqual } from 'node:crypto';

export type TokenPurpose = 'confirm' | 'leave' | 'trip-emails-off';
export const CONFIRM_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// A Clerk user id, as in db/migrations/002_trips_clerk_user_id.sql.
const CLERK_ID_RE = /^user_[A-Za-z0-9]+$/;
const MAX_TOKEN_LENGTH = 512;

const sign = (secret: string, body: string) => createHmac('sha256', secret).update(body).digest('base64url');

/** A signed, URL-safe token for a subscriber id (a Clerk user id for 'trip-emails-off', which never expires). Null when the secret is missing. */
export function signToken(id: string, purpose: TokenPurpose, now = Date.now()): string | null {
  const secret = process.env.UPDATES_TOKEN_SECRET;
  if (!secret) return null;
  const payload: { id: string; p: TokenPurpose; exp?: number } = { id, p: purpose };
  if (purpose === 'confirm') payload.exp = now + CONFIRM_TOKEN_TTL_MS;
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(secret, body)}`;
}

/** The id if the token is genuine, for this purpose and not expired. Otherwise null. */
export function verifyToken(token: unknown, purpose: TokenPurpose, now = Date.now()): string | null {
  if (typeof token !== 'string' || token.length > MAX_TOKEN_LENGTH) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const secret = process.env.UPDATES_TOKEN_SECRET;
  if (!secret) return null;
  const [body, sig] = parts;
  const given = Buffer.from(sig);
  const expected = Buffer.from(sign(secret, body));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  let payload: { id?: unknown; p?: unknown; exp?: unknown };
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!payload || typeof payload !== 'object' || payload.p !== purpose) return null;
  const idRe = purpose === 'trip-emails-off' ? CLERK_ID_RE : UUID_RE;
  if (typeof payload.id !== 'string' || !idRe.test(payload.id)) return null;
  if (purpose === 'confirm' && (typeof payload.exp !== 'number' || now >= payload.exp)) return null;
  return payload.id;
}
