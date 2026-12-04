// A new workspace from files that may pass what a create can send (phase 3a,
// step 8; LIMITS.saveBodyBytes, 24 MB): a project's import, or Open as new
// workspace, can bring 50 MB of data files and SVG files. Past the cap, the workspace is
// created with what fits, the largest of those files left out; each of them is
// stored on its own (PUT /workspace/:id/file, 5 MB at most), and one save
// names every file by its hash. This is the route the server's own refusal
// gives ("Create it with less, then send larger files one at a time…").
//
// A failure after the create deletes the workspace, so nothing half-made is
// left: the page says why, and nothing was added.
//
// Font files (note 108) never go in a create: each is stored on its own after
// it (PUT /workspace/:id/font), and the same one save names it by its hash.

import { utf8Length } from '../utils/format-bytes.js';

import { workspaceApi } from './api.js';
import { storeFontFiles } from './font-files.js';

import type { FontFileRead } from './uploads.js';

/** What a new workspace starts with: the body of POST /workspace, and its font files. */
export interface NewWorkspace {
  name: string;
  description: string;
  files: Record<string, { text: string }>;
  /** Font files by path, with their bytes: stored after the create, never in its body. */
  fonts?: Record<string, FontFileRead>;
  folders?: string[];
  entryPoints?: string[];
  isPublic: boolean;
  preferences: Record<string, unknown>;
}

/** What the server answers a create with: the files carry their hashes. */
export interface CreatedWorkspace {
  id: string;
  slug?: string;
  files?: Record<string, { sha256?: string }>;
}

/** The calls it makes (the API's, or a test's). */
export interface CreateCalls {
  create: (workspace: Record<string, unknown>) => Promise<unknown>;
  storeFile: (id: string, text: string) => Promise<{ sha256: string }>;
  storeFont: (id: string, bytes: Uint8Array) => Promise<{ sha256: string }>;
  update: (id: string, data: Record<string, unknown>) => Promise<unknown>;
  delete: (id: string) => Promise<unknown>;
}

interface LimitsLib {
  WORKSPACE_LIMITS?: { saveBodyBytes?: number };
  workspaceFileKind?: (path: string) => string | null;
  /** The engine's rule for which kinds travel as a data file does: data files and SVG files. */
  workspaceFileIsCarriedAsData?: (kind: string | null) => boolean;
}

/** Room under the cap for what a request adds that the body doesn't hold. */
const SLACK = 1024;

/**
 * Which files a create leaves for after, the largest data files first, so
 * that what's left fits `cap` bytes of JSON. Only data files go (a .pathogen
 * file is 1 MB at most, and 20 of them fit). Empty when it all fits.
 */
export function filesForAfter(workspace: NewWorkspace, cap: number, isData: (path: string) => boolean): string[] {
  const json = JSON.stringify(workspace);
  // UTF-8 takes at most 3 bytes a UTF-16 unit: a short body needs no count.
  if (json.length * 3 <= cap) return [];
  let size = utf8Length(json);
  if (size <= cap) return [];
  const largest = Object.entries(workspace.files)
    .filter(([path]) => isData(path))
    // The entry as the JSON holds it, `"path":{"text":"…"}`, and its comma.
    .map(([path, file]) => ({
      path,
      bytes: utf8Length(JSON.stringify(path)) + 1 + utf8Length(JSON.stringify(file)) + 1,
    }))
    .sort((a, b) => b.bytes - a.bytes || (a.path < b.path ? -1 : 1));
  const after: string[] = [];
  for (const { path, bytes } of largest) {
    if (size <= cap) break;
    after.push(path);
    size -= bytes;
  }
  return after;
}

/** Create the workspace, within the cap: the files that don't fit follow, stored one at a time, then saved by hash. */
export async function createWorkspace(
  workspace: NewWorkspace,
  calls: CreateCalls = workspaceApi,
): Promise<CreatedWorkspace> {
  const lib = (typeof window === 'undefined' ? undefined : window.PathogenLang) as LimitsLib | undefined;
  const limit = lib?.WORKSPACE_LIMITS?.saveBodyBytes;
  const kindOf = lib?.workspaceFileKind;
  // Data files and SVG files can each be 5 MB: either can be left for after.
  const carried = lib?.workspaceFileIsCarriedAsData ?? ((kind: string | null): boolean => kind === 'data');
  const { fonts = {}, ...body } = workspace;
  // A library too old to say: sent as it is, and the server's limit answers.
  const after =
    limit === undefined || typeof kindOf !== 'function'
      ? []
      : filesForAfter(body, limit - SLACK, (path) => carried(kindOf(path)));
  const fontPaths = Object.keys(fonts);
  if (after.length === 0 && fontPaths.length === 0) return (await calls.create({ ...body })) as CreatedWorkspace;

  const later = new Set(after);
  const first = Object.fromEntries(Object.entries(body.files).filter(([path]) => !later.has(path)));
  const created = (await calls.create({ ...body, files: first })) as CreatedWorkspace;
  try {
    const named: Record<string, { text: string } | { sha256: string }> = {};
    for (const [path, file] of Object.entries(first)) {
      const sha256 = created.files?.[path]?.sha256;
      named[path] = sha256 ? { sha256 } : file;
    }
    for (const path of after) {
      named[path] = { sha256: (await calls.storeFile(created.id, body.files[path].text)).sha256 };
    }
    await storeFontFiles(created.id, Object.values(fonts), calls.storeFont);
    for (const path of fontPaths) named[path] = { sha256: fonts[path].font.sha256 };
    await calls.update(created.id, {
      files: named,
      folders: body.folders ?? [],
      entryPoints: body.entryPoints ?? [],
    });
  } catch (err) {
    // Nothing half-made: the workspace goes, and the page says why.
    await calls.delete(created.id).catch(() => undefined);
    throw err;
  }
  return created;
}
