// A session check the database fails (phase 3b step 8, note 99). The local
// D1 sometimes throws "internal error"; a signed-in person's request was then
// taken for signed out: "User ID required", "Sign in to save snapshots",
// "Publishing requires a signed-in account". Each route that checks a session
// answers 503 with USER_LOOKUP_FAILED instead, inside a handler's catch-all
// too, so the client tries again rather than acting signed out.

import { describe, expect, it } from 'vitest';

import { MemoryR2 } from './memory-r2';
import { handleApiRequest } from '../../website/api/router';
import { SNAPSHOT_UPLOAD_HEADER } from '../../website/api/snapshots';
import { SESSION_COOKIE_NAME, USER_LOOKUP_FAILED } from '../../website/auth/session';
import { MemoryD1, MemoryKV } from '../auth/helpers';

import type { Env } from '../../website/api/types';

/** A D1 whose every query throws, as the local D1 did ("internal error"). */
function failingDb(): Env['USERS_DB'] {
  const statement = {
    bind: () => statement,
    first: async () => {
      throw new Error('D1_ERROR: internal error; reference = test');
    },
    all: async () => {
      throw new Error('D1_ERROR: internal error; reference = test');
    },
    run: async () => {
      throw new Error('D1_ERROR: internal error; reference = test');
    },
  };
  return { prepare: () => statement, exec: async () => null };
}

function makeEnv(): Env {
  return {
    WORKSPACES: new MemoryKV(),
    THUMBNAILS: new MemoryR2(),
    USERS_DB: undefined as unknown as Env['USERS_DB'],
  };
}

async function call(
  env: Env,
  path: string,
  init: { method?: string; cookie?: string; userId?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<{ status: number; data: { error?: string; id?: string } }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...init.headers };
  if (init.cookie) headers.Cookie = `${SESSION_COOKIE_NAME}=${init.cookie}`;
  if (init.userId) headers['X-User-Id'] = init.userId;
  const request = new Request(`https://api.pathogen.studio${path}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const res = await handleApiRequest(request, env, path);
  return { status: res.status, data: (await res.json().catch(() => ({}))) as { error?: string } };
}

/** A workspace made while D1 works (here: isn't bound), owned by `anon`. */
async function workspaceOf(env: Env, anon: string): Promise<string> {
  const made = await call(env, '/workspace', { method: 'POST', userId: anon, body: { name: 'Cities', code: 'M 0 0' } });
  expect(made.status).toBe(201);
  return made.data.id!;
}

const TRY_AGAIN = { status: 503, data: { error: USER_LOOKUP_FAILED } };

describe('a session check the database fails answers 503 "try again", never as signed out', () => {
  it('POST /workspace (getEffectiveUserId at the handler’s top)', async () => {
    const env = { ...makeEnv(), USERS_DB: failingDb() };
    expect(await call(env, '/workspace', { method: 'POST', cookie: 'tok', body: { name: 'A', code: '' } })).toEqual(
      TRY_AGAIN,
    );
  });

  it('GET /workspace/:id and its file by hash (inside the handlers’ catch-alls, which would make it a 500)', async () => {
    const env = makeEnv();
    const id = await workspaceOf(env, 'anon-x');
    env.USERS_DB = failingDb();
    expect(await call(env, `/workspace/${id}`, { cookie: 'tok' })).toEqual(TRY_AGAIN);
    expect(await call(env, `/workspace/${id}/file/${'a'.repeat(64)}`, { cookie: 'tok' })).toEqual(TRY_AGAIN);
  });

  it('POST /workspace/:id/snapshots (the snapshots’ own session check, which said "Sign in to save snapshots")', async () => {
    const env = makeEnv();
    const id = await workspaceOf(env, 'anon-x');
    env.USERS_DB = failingDb();
    expect(
      await call(env, `/workspace/${id}/snapshots`, {
        method: 'POST',
        cookie: 'tok',
        headers: { [SNAPSHOT_UPLOAD_HEADER]: '1' },
        body: {},
      }),
    ).toEqual(TRY_AGAIN);
  });

  it('POST /workspace/:id/submit-for-review', async () => {
    const env = makeEnv();
    const id = await workspaceOf(env, 'anon-x');
    env.USERS_DB = failingDb();
    expect(await call(env, `/workspace/${id}/submit-for-review`, { method: 'POST', cookie: 'tok' })).toEqual(TRY_AGAIN);
  });

  it('the publishing gate’s own check (it said "Publishing requires a signed-in account")', async () => {
    // The first session check (who sent it) works; the gate's, the second, fails.
    const db = new MemoryD1();
    db.users.push({
      id: 'u1',
      email: 'u@x.test',
      email_lower: 'u@x.test',
      handle: 'u',
      display_name: 'U',
      created_at: 0,
      verified_at: 0,
    });
    db.sessions.push({ token: 'tok', user_id: 'u1', created_at: 0, expires_at: Date.now() + 3_600_000 });
    const real = db.prepare.bind(db);
    let sessionChecks = 0;
    db.prepare = (query: string) => {
      if (/from sessions/i.test(query) && ++sessionChecks > 1)
        return (failingDb() as unknown as MemoryD1).prepare(query);
      return real(query);
    };
    const env = { ...makeEnv(), USERS_DB: db as unknown as Env['USERS_DB'] };
    const made = await call(env, '/workspace', {
      method: 'POST',
      cookie: 'tok',
      body: { name: 'A', code: '', isPublic: true },
    });
    expect(sessionChecks).toBe(2);
    expect(made).toEqual(TRY_AGAIN);
  });

  it('an X-User-Id the database fails to check, with no cookie: 503, never trusted (it could name a real user)', async () => {
    const env = { ...makeEnv(), USERS_DB: failingDb() };
    expect(await call(env, '/workspace', { method: 'POST', userId: 'anon-x', body: { name: 'A', code: '' } })).toEqual(
      TRY_AGAIN,
    );
  });

  it('the publishing gate’s account read, after the session check worked: 503 too', async () => {
    const db = new MemoryD1();
    db.users.push({
      id: 'u1',
      email: 'u@x.test',
      email_lower: 'u@x.test',
      handle: 'u',
      display_name: 'U',
      created_at: 0,
      verified_at: 0,
    });
    db.sessions.push({ token: 'tok', user_id: 'u1', created_at: 0, expires_at: Date.now() + 3_600_000 });
    const real = db.prepare.bind(db);
    let userReads = 0;
    // The session checks work; the account's read (the gate's, the only one here) fails.
    db.prepare = (query: string) => {
      if (/from users where id/i.test(query)) {
        userReads += 1;
        return (failingDb() as unknown as MemoryD1).prepare(query);
      }
      return real(query);
    };
    const env = { ...makeEnv(), USERS_DB: db as unknown as Env['USERS_DB'] };
    expect(
      await call(env, '/workspace', { method: 'POST', cookie: 'tok', body: { name: 'A', code: '', isPublic: true } }),
    ).toEqual(TRY_AGAIN);
    expect(userReads).toBe(1);
  });

  it('claiming anonymous workspaces (requireSessionUserId): 503 too', async () => {
    const env = { ...makeEnv(), USERS_DB: failingDb() };
    expect(
      await call(env, '/auth/claim', { method: 'POST', cookie: 'tok', body: { anonymousUserId: 'anon-x' } }),
    ).toEqual(TRY_AGAIN);
  });

  it('a stale cookie with no sessions table (local dev, no migrations) still goes on as anonymous', async () => {
    const env = makeEnv();
    const statement = {
      bind: () => statement,
      first: async () => {
        throw new Error('D1_ERROR: no such table: sessions');
      },
    };
    env.USERS_DB = { prepare: () => statement } as unknown as Env['USERS_DB'];
    const made = await call(env, '/workspace', {
      method: 'POST',
      cookie: 'stale',
      userId: 'anon-x',
      body: { name: 'A', code: '' },
    });
    expect(made.status).toBe(201);
  });
});
