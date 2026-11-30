// Regression tests for the X-User-Id impersonation guard.
//
// The vulnerability we're guarding against: with public profiles + the
// public:workspaces index, real user ids become enumerable. Without this
// guard, anyone could put a discovered user id in X-User-Id and mutate
// that user's workspaces.

import { describe, expect, it } from 'vitest';

import { MemoryD1, MemoryKV } from './helpers';
import { getEffectiveUserId } from '../../website/auth/effective-id';
import { createSession, SESSION_COOKIE_NAME, USER_LOOKUP_FAILED, UserLookupError } from '../../website/auth/session';

import type { AuthEnv } from '../../website/auth/types';

/** A D1 whose every query throws `message`. */
function failingDb(message: string): MemoryD1 {
  const statement = {
    bind: () => statement,
    first: async () => {
      throw new Error(message);
    },
    all: async () => {
      throw new Error(message);
    },
    run: async () => {
      throw new Error(message);
    },
  };
  return { prepare: () => statement, exec: async () => null } as unknown as MemoryD1;
}

function makeEnv(): AuthEnv {
  return {
    WORKSPACES: new MemoryKV(),
    USERS_DB: new MemoryD1(),
  };
}

function withCookie(token: string): Request {
  return new Request('http://localhost/api/whatever', {
    headers: { Cookie: `${SESSION_COOKIE_NAME}=${token}` },
  });
}

function withHeaderId(id: string): Request {
  return new Request('http://localhost/api/whatever', {
    headers: { 'X-User-Id': id },
  });
}

function withCookieAndHeader(token: string, headerId: string): Request {
  return new Request('http://localhost/api/whatever', {
    headers: {
      Cookie: `${SESSION_COOKIE_NAME}=${token}`,
      'X-User-Id': headerId,
    },
  });
}

describe('getEffectiveUserId', () => {
  it('returns null when there is no session and no header', async () => {
    const env = makeEnv();
    const id = await getEffectiveUserId(new Request('http://localhost/'), env);
    expect(id).toBeNull();
  });

  it('returns the header id when no real user row matches', async () => {
    const env = makeEnv();
    const anonId = 'abc123def456ghijklmno';
    const id = await getEffectiveUserId(withHeaderId(anonId), env);
    expect(id).toBe(anonId);
  });

  it('REJECTS a header id that matches a real user row when there is no session', async () => {
    const env = makeEnv();
    (env.USERS_DB as MemoryD1).users.push({
      id: 'real-user-id',
      email: 'r@x.test',
      email_lower: 'r@x.test',
      handle: 'real',
      display_name: 'Real',
      created_at: 0,
      verified_at: 0,
    });
    const id = await getEffectiveUserId(withHeaderId('real-user-id'), env);
    expect(id).toBeNull();
  });

  it('returns the session user id when the cookie is valid (session wins over header)', async () => {
    const env = makeEnv();
    (env.USERS_DB as MemoryD1).users.push({
      id: 'real-user-id',
      email: 'r@x.test',
      email_lower: 'r@x.test',
      handle: 'real',
      display_name: 'Real',
      created_at: 0,
      verified_at: 0,
    });
    const token = await createSession(env.USERS_DB, 'real-user-id');

    // Even when the header claims a different id, the session is authoritative.
    const id = await getEffectiveUserId(withCookieAndHeader(token, 'spoofed-id'), env);
    expect(id).toBe('real-user-id');
  });

  it('falls back to the header when the session cookie is invalid', async () => {
    const env = makeEnv();
    const id = await getEffectiveUserId(
      withCookieAndHeader('not-a-real-token', 'anon-z'),
      env,
    );
    expect(id).toBe('anon-z');
  });

  // Phase 3b step 8 (note 99): a session cookie the database fails to check was
  // taken for anonymous, so a signed-in person got "User ID required".
  it('a session cookie the database fails to check throws UserLookupError (the router answers 503)', async () => {
    const env = { ...makeEnv(), USERS_DB: failingDb('D1_ERROR: internal error') };
    await expect(getEffectiveUserId(withCookieAndHeader('tok', 'anon-z'), env)).rejects.toThrow(UserLookupError);
    await expect(getEffectiveUserId(withCookie('tok'), env)).rejects.toThrow(USER_LOOKUP_FAILED);
  });

  it('no sessions table (local dev with no migrations applied) is no session: the header path, as before', async () => {
    const env = { ...makeEnv(), USERS_DB: failingDb('no such table: sessions') };
    expect(await getEffectiveUserId(withCookieAndHeader('tok', 'anon-z'), env)).toBe('anon-z');
  });

  it('an expired session whose revoke fails is still no session', async () => {
    const env = makeEnv();
    const db = env.USERS_DB as MemoryD1;
    db.sessions.push({ token: 'old', user_id: 'u1', created_at: 0, expires_at: 1 });
    const real = db.prepare.bind(db);
    db.prepare = (query: string) =>
      /^delete/i.test(query.trim()) ? failingDb('D1_ERROR: busy').prepare(query) : real(query);
    expect(await getEffectiveUserId(withCookieAndHeader('old', 'anon-z'), env)).toBe('anon-z');
  });

  // Note 99: a header the database failed to check was trusted, so a real
  // user's (public) id in it was taken while the check couldn't be made.
  it('a header id the database fails to check throws UserLookupError: never trusted then', async () => {
    const env = { ...makeEnv(), USERS_DB: failingDb('D1_ERROR: internal error') };
    await expect(getEffectiveUserId(withHeaderId('real-user-id'), env)).rejects.toThrow(UserLookupError);
  });

  it('no users table (local dev with no migrations applied): the header is the anonymous id, as before', async () => {
    const env = { ...makeEnv(), USERS_DB: failingDb('no such table: users') };
    expect(await getEffectiveUserId(withHeaderId('anon-z'), env)).toBe('anon-z');
  });

  it('in production, a missing users table is a fault: the header is never trusted then', async () => {
    const env = { ...makeEnv(), USERS_DB: failingDb('no such table: users'), PRODUCTION: '1' };
    await expect(getEffectiveUserId(withHeaderId('real-user-id'), env)).rejects.toThrow(UserLookupError);
  });

  it('returns null when an attacker pairs a stale token with a real user header', async () => {
    const env = makeEnv();
    (env.USERS_DB as MemoryD1).users.push({
      id: 'real-user-id',
      email: 'r@x.test',
      email_lower: 'r@x.test',
      handle: 'real',
      display_name: 'Real',
      created_at: 0,
      verified_at: 0,
    });
    const id = await getEffectiveUserId(
      withCookieAndHeader('not-a-real-token', 'real-user-id'),
      env,
    );
    expect(id).toBeNull();
  });
});
