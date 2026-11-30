// Opaque session tokens persisted in D1 with a session cookie.
//
// Cookie config: HttpOnly + SameSite=Lax + Path=/ + Secure conditional on
// env.PRODUCTION (so localhost over HTTP still works in dev). We deliberately
// don't use the __Host- prefix because that requires Secure unconditionally.

import type { D1Database, AuthEnv, SessionRow } from './types.js';

export const SESSION_COOKIE_NAME = 'pathogen_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function generateSessionToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function createSession(db: D1Database, userId: string): Promise<string> {
  const token = generateSessionToken();
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_SECONDS * 1000;
  await db
    .prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(token, userId, now, expiresAt)
    .run();
  return token;
}

export async function getSessionUserId(db: D1Database, token: string): Promise<string | null> {
  if (!token) return null;
  const row = await db
    .prepare('SELECT user_id, expires_at FROM sessions WHERE token = ?')
    .bind(token)
    .first<{ user_id: string; expires_at: number }>();
  if (!row) return null;
  if (row.expires_at <= Date.now()) {
    await revokeSession(db, token);
    return null;
  }
  return row.user_id;
}

/**
 * What a request answers when its session can't be checked because the
 * database failed (not because there's no session): try again, never "sign
 * in" (phase 3b step 8, note 99).
 */
export const USER_LOOKUP_FAILED = "Couldn't check who you are just now. Try again in a moment.";

/**
 * A session check that couldn't be made: the database failed. Who sent the
 * request can't be known, so it mustn't be taken for signed out. The API
 * answers it with 503 and USER_LOOKUP_FAILED (router.ts handleApiRequest).
 */
export class UserLookupError extends Error {
  constructor() {
    super(USER_LOOKUP_FAILED);
    this.name = 'UserLookupError';
  }
}

/** A D1 error saying a table isn't there: local dev with no migrations applied, where no session or user exists. */
export function isMissingTable(err: unknown): boolean {
  return /no such table/i.test(err instanceof Error ? err.message : String(err));
}

/**
 * The session's user id, or null when there's no session: none for this
 * token, expired, or no sessions table (local dev with no migrations
 * applied). Throws UserLookupError when the database fails, so a signed-in
 * person is never taken for signed out. An expired session is revoked if it
 * can be; a revoke that fails still answers null: the session is over.
 */
export async function lookupSessionUserId(db: D1Database, token: string): Promise<string | null> {
  if (!token) return null;
  let row: { user_id: string; expires_at: number } | null;
  try {
    row = await db
      .prepare('SELECT user_id, expires_at FROM sessions WHERE token = ?')
      .bind(token)
      .first<{ user_id: string; expires_at: number }>();
  } catch (err) {
    if (isMissingTable(err)) return null;
    throw new UserLookupError();
  }
  if (!row) return null;
  if (row.expires_at <= Date.now()) {
    await revokeSession(db, token).catch(() => undefined);
    return null;
  }
  return row.user_id;
}

export async function revokeSession(db: D1Database, token: string): Promise<void> {
  if (!token) return;
  await db.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
}

export async function revokeAllSessions(db: D1Database, userId: string): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run();
}

export function readSessionTokenFromRequest(request: Request): string | null {
  const header = request.headers.get('Cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    const name = part.slice(0, eq).trim();
    if (name === SESSION_COOKIE_NAME) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return null;
}

function cookieDomainAttr(env: AuthEnv): string {
  // Set in production so the cookie spans pathogen.studio (Pages) and
  // api.pathogen.studio (Workers); unset in dev so localhost ports share
  // cookies without a Domain attribute.
  return env.COOKIE_DOMAIN ? `; Domain=${env.COOKIE_DOMAIN}` : '';
}

export function buildSetSessionCookie(token: string, env: AuthEnv): string {
  const secure = env.PRODUCTION ? '; Secure' : '';
  return [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ].join('; ') + cookieDomainAttr(env) + secure;
}

export function buildClearSessionCookie(env: AuthEnv): string {
  const secure = env.PRODUCTION ? '; Secure' : '';
  return [
    `${SESSION_COOKIE_NAME}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
  ].join('; ') + cookieDomainAttr(env) + secure;
}

export type { SessionRow };
