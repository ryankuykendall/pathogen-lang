// A workspace's font files on the page (font files, note 108): never text.
// A font comes in as bytes (an upload, a project's import), is checked as
// the CLI checks a font it loads (uploads.ts readFontFile), stored on the
// server by itself, and named by its hash in every save. Its bytes are kept
// here by that hash for the session, so a program using a font just added,
// or a download, doesn't read it back; anything else reads it once (GET
// /workspace/:id/file/:sha256, which the browser also keeps).

import { workspaceApi } from './api.js';
import { keepFontDetails } from './font-details.js';

import type { FontFileRead } from './uploads.js';
import type { FontEntry } from './workspace-files.js';

/** At most this many bytes of fonts are kept: past it, the longest unused go. */
const KEPT_BYTES = 100 * 1024 * 1024;
const kept = new Map<string, Uint8Array>();
let keptBytes = 0;

/** Keep a font's bytes by their hash, for this session. */
export function keepFontBytes(sha256: string, bytes: Uint8Array): void {
  const before = kept.get(sha256);
  if (before !== undefined) {
    // Most recently used last.
    kept.delete(sha256);
    kept.set(sha256, before);
    return;
  }
  kept.set(sha256, bytes);
  keptBytes += bytes.byteLength;
  for (const [hash, old] of kept) {
    if (keptBytes <= KEPT_BYTES || hash === sha256) break;
    kept.delete(hash);
    keptBytes -= old.byteLength;
  }
}

/**
 * A font file's bytes: kept ones, or read from the workspace by hash (and
 * kept). Bytes that don't have that hash (damaged on the way) are refused,
 * never kept.
 */
export async function fontFileBytes(
  workspaceId: string,
  sha256: string,
  read: (id: string, sha256: string) => Promise<Uint8Array> = workspaceApi.fileBytes,
): Promise<Uint8Array> {
  const have = kept.get(sha256);
  if (have !== undefined) {
    keepFontBytes(sha256, have);
    return have;
  }
  const bytes = await read(workspaceId, sha256);
  if ((await sha256Of(bytes)) !== sha256) throw new Error('it came back damaged; try again');
  keepFontBytes(sha256, bytes);
  return bytes;
}

/** The engine's hash of a file's bytes; the browser's when the engine isn't loaded, so the check never lapses. */
async function sha256Of(bytes: Uint8Array): Promise<string> {
  const lib = (window as { PathogenLang?: Partial<Window['PathogenLang']> }).PathogenLang;
  if (lib?.workspaceFileEntryForBytes) return (await lib.workspaceFileEntryForBytes(bytes)).sha256;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * What a compile of a saved workspace's program needs for its font files
 * (note 109): the fonts, a reader for this workspace, and the owner's hint
 * for a font that isn't there. Nothing for a program with no saved workspace
 * (a scratch link, a new workspace not saved yet): its font file lines are
 * skipped with their notice, as before.
 */
export function workspaceFontInput(
  workspaceId: string | null,
  fonts: ReadonlyMap<string, FontEntry>,
): {
  fonts?: ReadonlyMap<string, FontEntry>;
  readFont?: (sha256: string) => Promise<Uint8Array>;
  missingFontHint?: string;
} {
  if (!workspaceId) return {};
  const hint = (window as { PathogenLang?: { WORKSPACE_FONT_FILE_HINT?: string } }).PathogenLang
    ?.WORKSPACE_FONT_FILE_HINT;
  return {
    fonts,
    readFont: async (sha256) => fontFileBytes(workspaceId, sha256),
    ...(hint ? { missingFontHint: hint } : {}),
  };
}

/**
 * Store font files on the server ahead of the save that names them (PUT
 * /workspace/:id/font), and keep their bytes, and their details when the
 * check read them (note 110, 5f: the font view and the pickers open with
 * them). Each hash the server answers must be the one the page worked out,
 * which the change was planned with.
 */
export async function storeFontFiles(
  workspaceId: string,
  fonts: readonly FontFileRead[],
  store: (id: string, bytes: Uint8Array) => Promise<{ sha256: string }> = workspaceApi.storeFont,
): Promise<void> {
  for (const { font, bytes, details } of fonts) {
    const stored = await store(workspaceId, bytes);
    if (stored.sha256 !== font.sha256) {
      throw new Error('The server stored a font file with another hash than its bytes have, so nothing was added.');
    }
    keepFontBytes(font.sha256, bytes);
    if (details) keepFontDetails(font.sha256, details);
  }
}
