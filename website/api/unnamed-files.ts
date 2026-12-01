// The bytes a workspace stores that nothing names (font files, note 104,
// question 3: your answer (b), "add a count of the unused bytes now, and keep
// the sweep on the backlog until the count says it's needed"). A file's blob
// stays when a save stops naming it: replacing a 20 MB font leaves the old
// one. Nothing deletes such blobs yet (the sweep is on the backlog); this only
// counts them, so we can tell when a sweep is worth its care.
//
// Read-only. For one workspace: its blobs (files/{id}/, with their sizes, one
// list call per 1,000), and the names in everything that can name them: the
// workspace, its approval, its review-queue entries and its snapshots (one
// read each). A blob any of them names is in use.
//
// The calls, against the 1,000 a request may make: about four, plus one list
// per 1,000 of the workspace's snapshot objects (an image, a card and a
// manifest each) and one read per snapshot. A workspace with a few hundred
// snapshots would come near it; its count then fails (a 500), and the script
// lists it as not counted. The two review queues are read whole for each
// workspace: fine for a count run now and then.

import { filesPrefix } from './file-store.js';
import { queueEntriesOf, readApproval } from './moderation.js';

import type { Env } from './types.js';
import type { StoredFileFields } from './workspace-files.js';

export interface UnnamedFiles {
  workspaceId: string;
  /** Every blob stored under the workspace. */
  stored: number;
  storedBytes: number;
  /** The blobs nothing names, largest first. */
  unnamed: { sha256: string; size: number }[];
  unnamedBytes: number;
}

/** The hashes a record's files name. */
function namesOf(record: StoredFileFields | null | undefined, into: Set<string>): void {
  for (const entry of Object.values(record?.files ?? {})) {
    if (entry && typeof entry.sha256 === 'string') into.add(entry.sha256);
  }
}

/** Every key under a prefix, with its size: one list call per 1,000. */
async function listWithSizes(env: Env, prefix: string): Promise<{ key: string; size: number }[]> {
  // Without list, a count would be silently wrong (none stored, or none named).
  if (!env.THUMBNAILS.list) throw new Error('This storage binding has no list, so its files can’t be counted.');
  const out: { key: string; size: number }[] = [];
  let cursor: string | undefined;
  do {
    const page = await env.THUMBNAILS.list({ prefix, cursor, limit: 1000 });
    out.push(...page.objects.map((o) => ({ key: o.key, size: o.size ?? 0 })));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return out;
}

export async function unnamedFilesOf(env: Env, workspaceId: string): Promise<UnnamedFiles> {
  const names = new Set<string>();
  const record = await env.WORKSPACES.get(`workspace:${workspaceId}`);
  if (record) namesOf(JSON.parse(record) as StoredFileFields, names);
  namesOf(await readApproval(env, workspaceId), names);
  for (const entry of await queueEntriesOf(env, workspaceId)) namesOf(entry as StoredFileFields, names);
  // Each snapshot's manifest: snapshots/{id}/{sid}/manifest.json (snapshots.ts r2Key).
  for (const { key } of await listWithSizes(env, `snapshots/${workspaceId}/`)) {
    if (!key.endsWith('/manifest.json')) continue;
    const object = await env.THUMBNAILS.get(key);
    if (!object) continue;
    try {
      namesOf(JSON.parse(await new Response(object.body).text()) as StoredFileFields, names);
    } catch {
      // A damaged manifest names nothing it can be read for; its snapshot says so when opened.
    }
  }
  const prefix = filesPrefix(workspaceId);
  const blobs = await listWithSizes(env, prefix);
  const unnamed = blobs
    .map(({ key, size }) => ({ sha256: key.slice(prefix.length), size }))
    .filter(({ sha256 }) => !names.has(sha256))
    .sort((a, b) => b.size - a.size);
  return {
    workspaceId,
    stored: blobs.length,
    storedBytes: blobs.reduce((sum, b) => sum + b.size, 0),
    unnamed,
    unnamedBytes: unnamed.reduce((sum, b) => sum + b.size, 0),
  };
}

/** A page of workspace ids, for a count over every workspace: one list call. */
export async function workspaceIdsPage(
  env: Env,
  cursor: string | undefined,
): Promise<{ ids: string[]; cursor: string | null }> {
  const page = await env.WORKSPACES.list({ prefix: 'workspace:', cursor, limit: 1000 });
  return {
    ids: page.keys.map((k) => k.name.slice('workspace:'.length)),
    cursor: page.list_complete ? null : (page.cursor ?? null),
  };
}
