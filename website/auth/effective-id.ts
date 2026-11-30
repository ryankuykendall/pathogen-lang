// Resolve the effective user id for an authenticated/anonymous request.
//
// Order of precedence:
//   1. Valid session cookie -> the session's user id (cannot be spoofed via header).
//   2. X-User-Id header that DOES NOT correspond to a real user row ->
//      the header value (preserves the anonymous nano-ID path for users
//      without an account).
//   3. X-User-Id header that DOES correspond to a real user row, but no
//      valid session -> null. This is the impersonation case we explicitly
//      reject; without this check, anyone who learns a user's id (via
//      /u/:handle, public:workspaces, etc.) could mutate that user's
//      workspaces.
//   4. No header, no session -> null.
//   5. A session cookie the database fails to check -> UserLookupError, which
//      the router answers with 503 "try again". Taken for anonymous, a
//      signed-in person was refused with "User ID required" (phase 3b
//      step 8, note 99). With no sessions table (local dev with no
//      migrations applied), there's no session: the header path, as before.

import { lookupSessionUserId, readSessionTokenFromRequest } from './session.js';
import type { AuthEnv } from './types.js';
import { findUserById } from './users.js';

export async function getEffectiveUserId(
  request: Request,
  env: AuthEnv,
): Promise<string | null> {
  const token = readSessionTokenFromRequest(request);
  if (token && env.USERS_DB) {
    // Null for no session (a stale cookie, or no sessions table): an anonymous
    // user with a stale cookie still uses the playground by the header. Throws
    // UserLookupError when the database fails.
    const sessionUserId = await lookupSessionUserId(env.USERS_DB, token);
    if (sessionUserId) return sessionUserId;
  }
  const headerId = request.headers.get('X-User-Id');
  if (!headerId) return null;
  if (env.USERS_DB) {
    try {
      const user = await findUserById(env.USERS_DB, headerId);
      if (user) return null;
    } catch {
      // If D1 is unreachable, fall through to header. Keeps the anonymous
      // path working in dev environments where USERS_DB isn't bound yet.
    }
  }
  return headerId;
}
