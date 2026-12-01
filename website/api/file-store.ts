// A workspace's file bytes in R2, at files/{workspaceId}/{sha256}
// (project-docs/modules/48-storage-design-v2.md §1). Keyed under the
// workspace, so reads follow its permissions, nobody can probe another
// user's files, and deleting the workspace deletes the prefix.
//
// Budget: one Worker request may make at most 1,000 calls to KV and R2
// together (Cloudflare's limits page, Nov 2026), and six at a time. Callers
// read only what they need, and saves never check blobs a stored manifest
// already names: saves never delete, so those exist.

import { entryForBytes, entryForText } from './workspace-files.js';

import type { Env, R2HttpMetadata } from './types.js';
import type { FileEntry } from './workspace-files.js';
import type { FontFileKind } from '../../src/host/font-file-check.js';

export const TEXT_TYPE = 'text/plain; charset=utf-8';

/** A font file's type, by what its bytes are (checkFontFile), not its name. */
const FONT_TYPES: Record<Exclude<FontFileKind, 'collection'>, string> = {
  ttf: 'font/ttf',
  otf: 'font/otf',
  woff: 'font/woff',
  woff2: 'font/woff2',
};

/** Whether a stored type is a font's: a blob added through the font route. */
export function isFontType(contentType: string | undefined): boolean {
  return contentType?.startsWith('font/') ?? false;
}
/** R2 deletes at most 1,000 keys per call. */
const DELETE_BATCH = 1000;

export function filesPrefix(workspaceId: string): string {
  return `files/${workspaceId}/`;
}

export function fileKey(workspaceId: string, sha256: string): string {
  return `${filesPrefix(workspaceId)}${sha256}`;
}

/** Store a text under the workspace by its hash, and return its entry. The same text twice is one object. */
export async function putText(env: Env, workspaceId: string, text: string): Promise<FileEntry> {
  const entry = await entryForText(text);
  await env.THUMBNAILS.put(fileKey(workspaceId, entry.sha256), text, { httpMetadata: { contentType: TEXT_TYPE } });
  return entry;
}

/**
 * Store a font file under the workspace by the hash of its bytes, as sent,
 * with its type (font/ttf, font/woff2…), and return its entry. The type is
 * how a save knows the blob came through the font route (decision 7).
 */
export async function putFont(
  env: Env,
  workspaceId: string,
  bytes: Uint8Array,
  kind: Exclude<FontFileKind, 'collection'>,
): Promise<FileEntry> {
  const entry = await entryForBytes(bytes);
  // The bytes' own buffer when they are all of it (the font route's are), so
  // a 20 MB font isn't held twice.
  const whole = bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength;
  const body = whole ? (bytes.buffer as ArrayBuffer) : bytes.slice().buffer;
  await env.THUMBNAILS.put(fileKey(workspaceId, entry.sha256), body, {
    httpMetadata: { contentType: FONT_TYPES[kind] },
  });
  return entry;
}

/**
 * A blob's stored size and type; null when it isn't there. One head call.
 * (A bucket without head, an old test double, reads the whole blob instead;
 * the real binding always has head.)
 */
export async function storedInfo(
  env: Env,
  workspaceId: string,
  sha256: string,
): Promise<{ size: number; contentType?: string } | null> {
  const key = fileKey(workspaceId, sha256);
  if (env.THUMBNAILS.head) {
    const head = await env.THUMBNAILS.head(key);
    return head ? { size: head.size, contentType: head.httpMetadata?.contentType } : null;
  }
  const object = await env.THUMBNAILS.get(key);
  if (!object) return null;
  const size = (await new Response(object.body).arrayBuffer()).byteLength;
  return { size, contentType: object.httpMetadata?.contentType };
}

/** At most this many texts are written at once by putTexts. */
const PUT_CONCURRENCY = 3;

/**
 * Store several texts, three at a time: a save's new texts can be 24 MB, and
 * each write encodes its text again, so writing them all at once would hold
 * every encoding together (phase 3a step 5, note 80).
 */
export async function putTexts(env: Env, workspaceId: string, texts: Iterable<string>): Promise<void> {
  const queue = [...texts];
  const workers = Array.from({ length: Math.min(PUT_CONCURRENCY, queue.length) }, async () => {
    for (let text = queue.shift(); text !== undefined; text = queue.shift()) await putText(env, workspaceId, text);
  });
  await Promise.all(workers);
}

/** The texts with these hashes, one read each (duplicates read once). A missing one is an error naming it. */
export async function readTexts(env: Env, workspaceId: string, hashes: Iterable<string>): Promise<Map<string, string>> {
  const unique = [...new Set(hashes)];
  const texts = await Promise.all(
    unique.map(async (sha256) => {
      const object = await env.THUMBNAILS.get(fileKey(workspaceId, sha256));
      if (!object) throw new Error(`File ${sha256} of workspace ${workspaceId} is missing from storage`);
      return [sha256, await new Response(object.body).text()] as const;
    }),
  );
  return new Map(texts);
}

/**
 * The texts with these hashes that can be read, and the hashes that can't: a
 * viewer shows the rest, and says which file is missing in its place
 * (project-docs/modules/59-phase-2e-several-files-requirements.md, requirement 9).
 * One read each, as readTexts. Only for reads that show files: anything that
 * saves or copies them uses readTexts, which fails rather than lose a file.
 */
export async function readTextsLeniently(
  env: Env,
  workspaceId: string,
  hashes: Iterable<string>,
): Promise<{ texts: Map<string, string>; missing: Set<string> }> {
  const unique = [...new Set(hashes)];
  const read = await Promise.all(
    unique.map(async (sha256) => {
      const object = await env.THUMBNAILS.get(fileKey(workspaceId, sha256));
      return [sha256, object ? await new Response(object.body).text() : null] as const;
    }),
  );
  const texts = new Map<string, string>();
  const missing = new Set<string>();
  for (const [sha256, text] of read) {
    if (text === null) missing.add(sha256);
    else texts.set(sha256, text);
  }
  return { texts, missing };
}

/** The stored size of a blob under the workspace, in bytes; null when it isn't there. */
export async function storedSize(env: Env, workspaceId: string, sha256: string): Promise<number | null> {
  return (await storedInfo(env, workspaceId, sha256))?.size ?? null;
}

/** Whether a blob is stored under the workspace. */
export async function hasFile(env: Env, workspaceId: string, sha256: string): Promise<boolean> {
  return (await storedSize(env, workspaceId, sha256)) !== null;
}

/** At most this many small blobs are held in memory at once while copying. */
const COPY_CONCURRENCY = 6;

/**
 * A blob larger than this (a font file, up to 20 MB) is copied by itself, so
 * a copy never holds several at once: six 20 MB fonts would be most of a
 * Worker's 128 MB. Data files are at most 5 MB.
 */
const COPY_ALONE_BYTES = 5 * 1024 * 1024;

/**
 * Copy blobs from one workspace's prefix to another's: a fork, a duplicate,
 * a restored snapshot. Two calls per blob, so the caller keeps the count
 * inside the request's budget. Blobs over COPY_ALONE_BYTES (by the sizes the
 * manifest gives) one at a time, the rest six at a time (a Worker's
 * connection limit), so a large workspace isn't all in memory at once. Each
 * copy keeps the type its blob was stored with: a font stays a font.
 */
export async function copyFiles(
  env: Env,
  fromId: string,
  toId: string,
  hashes: Iterable<string>,
  sizes: ReadonlyMap<string, number> = new Map(),
): Promise<void> {
  const unique = [...new Set(hashes)];
  const copyOne = async (sha256: string): Promise<void> => {
    const object = await env.THUMBNAILS.get(fileKey(fromId, sha256));
    if (!object) throw new Error(`File ${sha256} of workspace ${fromId} is missing from storage`);
    const httpMetadata: R2HttpMetadata = { contentType: object.httpMetadata?.contentType ?? TEXT_TYPE };
    await env.THUMBNAILS.put(fileKey(toId, sha256), await new Response(object.body).arrayBuffer(), { httpMetadata });
  };
  for (const sha256 of unique.filter((s) => (sizes.get(s) ?? 0) > COPY_ALONE_BYTES)) await copyOne(sha256);
  const queue = unique.filter((s) => (sizes.get(s) ?? 0) <= COPY_ALONE_BYTES);
  const workers = Array.from({ length: Math.min(COPY_CONCURRENCY, queue.length) }, async () => {
    for (let sha256 = queue.shift(); sha256 !== undefined; sha256 = queue.shift()) await copyOne(sha256);
  });
  await Promise.all(workers);
}

/** Delete every blob under the workspace. */
export function deleteWorkspaceFiles(env: Env, workspaceId: string): Promise<number> {
  return deletePrefix(env, filesPrefix(workspaceId));
}

/**
 * Delete every R2 object under a prefix: one list call per 1,000 keys, then
 * one delete per 1,000. The keys are all listed before any is deleted, so a
 * page cursor never points past keys that moved up. A bucket without `list`
 * (an older test double) deletes nothing.
 */
export async function deletePrefix(env: Env, prefix: string): Promise<number> {
  if (!env.THUMBNAILS.list) return 0;
  const keys: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await env.THUMBNAILS.list({ prefix, cursor, limit: DELETE_BATCH });
    keys.push(...page.objects.map((o) => o.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  for (let i = 0; i < keys.length; i += DELETE_BATCH) {
    await env.THUMBNAILS.delete(keys.slice(i, i + DELETE_BATCH));
  }
  return keys.length;
}
