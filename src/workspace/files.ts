// The rules a workspace's files follow (project-docs/modules/48-storage-design-v2.md,
// 50-storage-decisions-and-plan.md): names, limits, and the manifest's
// canonical hash. Pure: no bindings, no Node APIs (Web Crypto and
// TextEncoder only), so the API Worker (website/api/workspace-files.ts
// re-exports this file) and the playground (through the browser bundle)
// share one copy and can't drift apart (note 51, piece 1). Its imports
// import nothing in turn, so the Worker's bundle stays small.

import { DATA_EXTENSIONS, SVG_EXTENSION } from '../data/data-extensions';
import { megabytes } from '../module-messages';

export const MAIN_FILE = 'main.pathogen';
/** Reserved in every folder: in the CLI, a pathogen.json makes its folder a project of its own. */
export const PROJECT_FILE = 'pathogen.json';

/**
 * What a workspace's file is, by its extension. An SVG file (docs/workspace-files.md
 * "SVG files") is a kind of its own, not a data file: it's read-only, has its
 * own view and icon, isn't offered by "New data file…", and its messages say
 * "an SVG file" (note 118, decision 2). It is stored and carried as a data
 * file is: see `isCarriedAsData`.
 */
export type FileKind = 'pathogen' | 'data' | 'svg' | 'font';

/**
 * Data files are the ones a program can import (src/data/data-extensions.ts:
 * JSON, GeoJSON, TopoJSON, FOLD; CSV and TSV join in phase 3b). Fonts are
 * known so the limits can name them, but no workspace holds one yet.
 */
/** A font file's extensions (docs/workspace-files.md "Font files"): the playground's upload picker offers them. */
export const FONT_EXTENSIONS: readonly string[] = ['.ttf', '.otf', '.woff', '.woff2'];

const KIND_BY_EXTENSION: Record<string, FileKind> = {
  '.pathogen': 'pathogen',
  ...Object.fromEntries(DATA_EXTENSIONS.map((extension) => [extension, 'data'])),
  [SVG_EXTENSION]: 'svg',
  ...Object.fromEntries(FONT_EXTENSIONS.map((extension) => [extension, 'font'])),
};

/**
 * The kinds a workspace may hold (docs/workspace-files.md "Data files", "SVG
 * files", "Font files"). The playground adds an SVG file only from SVG
 * import's step 6: until then its own rule (canHold,
 * playground/services/uploads.ts) refuses one, as it did fonts.
 */
export const ALLOWED_KINDS: readonly FileKind[] = ['pathogen', 'data', 'svg', 'font'];

/**
 * Whether a file of this kind travels as a data file does: text that can be
 * large, so a load sends it only while the data budget lasts and defers the
 * rest by hash, and a create sends it ahead of its body. A `.pathogen` file's
 * text is always sent; a font is never text.
 */
export function isCarriedAsData(kind: FileKind | null): boolean {
  return kind === 'data' || kind === 'svg';
}

/** Why a file of another kind can't be in a workspace (an upload says the same: playground/services/uploads.ts). */
export const KINDS_HELD = `a workspace holds .pathogen files, data files (${DATA_EXTENSIONS.slice(0, -1).join(', ')} and ${DATA_EXTENSIONS[DATA_EXTENSIONS.length - 1]}), SVG files (${SVG_EXTENSION}) and font files (.ttf, .otf, .woff and .woff2).`;

export const LIMITS = {
  /**
   * 20 to start (the user's call, 2026-11-08: "let's cap a workspace to 20
   * files and see if we have users who bump up against this limit"). Note 50
   * has the call budget for raising it: a load costs one R2 read a file and a
   * copy two, inside 1,000 calls a request.
   */
  files: 20,
  /** Folders inside folders. */
  folderDepth: 8,
  nameLength: 100,
  pathLength: 255,
  workspaceBytes: 50 * 1024 * 1024,
  // `satisfies`, not `as`: a kind with no limit here must not compile, since a
  // missing one reads as "no limit" (`size > undefined` is never true).
  fileBytes: {
    pathogen: 1024 * 1024,
    data: 5 * 1024 * 1024,
    svg: 5 * 1024 * 1024,
    font: 20 * 1024 * 1024,
  } satisfies Record<FileKind, number> as Record<FileKind, number>,
  /**
   * The most a create's or a save's JSON body can be (phase 3a, note 80): 20
   * .pathogen files of 1 MB with room for JSON's escapes. A client sends
   * larger texts first, one at a time, with PUT /workspace/:id/file, and the
   * save names them by hash.
   */
  saveBodyBytes: 24 * 1024 * 1024,
} as const;

/** One file of a workspace: its bytes are in R2 under the workspace, at this hash. */
export interface FileEntry {
  /** The full SHA-256 of the file's bytes, in lowercase hex. */
  sha256: string;
  /** Bytes. */
  size: number;
}

/** What a workspace holds, beside its metadata. */
export interface WorkspaceManifest {
  /** Every file by its path: "main.pathogen", "parts/gears.pathogen". */
  files: Record<string, FileEntry>;
  /** Only the folders with nothing under them; the others come from the file paths. */
  folders: string[];
  /** The programs in order, the main first (pathogen.json's entryPoints). */
  entryPoints: string[];
}

export type Checked<T> = { ok: true; value: T } | { ok: false; message: string };

const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
const SHA256 = /^[0-9a-f]{64}$/;

/** The kind of file a path names, by its extension; null for one a workspace never holds. */
export function fileKind(path: string): FileKind | null {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? (KIND_BY_EXTENSION[name.slice(dot).toLowerCase()] ?? null) : null;
}

/** Why a single file or folder name isn't allowed, or null. */
export function nameProblem(name: string): string | null {
  if (name === '') return "A name can't be empty.";
  if (name.length > LIMITS.nameLength) return `"${name}" is longer than ${LIMITS.nameLength} characters.`;
  if (name.toLowerCase() === PROJECT_FILE) {
    return `"${name}" is reserved: the playground writes the workspace's pathogen.json itself.`;
  }
  if (!NAME.test(name)) {
    return `"${name}" can use only letters a–z and A–Z, digits, -, _ and ., and must start with a letter or a digit.`;
  }
  if (WINDOWS_RESERVED.test(name)) return `"${name}" is a name Windows reserves for itself.`;
  return null;
}

/** Why a file's or a folder's path isn't allowed, or null. */
export function pathProblem(path: string, kind: 'file' | 'folder'): string | null {
  if (path.length > LIMITS.pathLength) return `"${path}" is longer than ${LIMITS.pathLength} characters.`;
  const segments = path.split('/');
  for (const segment of segments) {
    const problem = nameProblem(segment);
    if (problem) return problem;
  }
  const folders = kind === 'file' ? segments.length - 1 : segments.length;
  if (folders > LIMITS.folderDepth) return `"${path}" is more than ${LIMITS.folderDepth} folders deep.`;
  if (kind === 'file') {
    const fileType = fileKind(path);
    if (fileType === null || !ALLOWED_KINDS.includes(fileType)) return `"${path}": ${KINDS_HELD}`;
  }
  return null;
}

/**
 * A workspace's pathogen.json, written from its entry points: the one way the
 * file is written, so the playground shows and export (2g) writes the same
 * bytes every time (docs/workspace-files.md "pathogen.json"). No programs is `{}`.
 */
export function projectFileText(entryPoints: readonly string[]): string {
  return `${JSON.stringify(entryPoints.length > 0 ? { entryPoints } : {}, null, 2)}\n`;
}

/** The folders a file path sits in: "a/b/c.pathogen" → ["a", "a/b"]. */
export function foldersOf(path: string): string[] {
  const segments = path.split('/');
  return segments.slice(0, -1).map((_, i) => segments.slice(0, i + 1).join('/'));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Check a manifest against every rule (names, limits, letter case, the entry
 * points) and return it normalized: files and folders sorted, and `folders`
 * kept to the ones with nothing under them, so equal workspaces have equal
 * records.
 */
export function checkManifest(input: unknown): Checked<WorkspaceManifest> {
  const fail = (message: string): Checked<WorkspaceManifest> => ({ ok: false, message });
  if (!isRecord(input) || !isRecord(input.files)) return fail('A workspace needs a "files" object.');
  const folderList = input.folders ?? [];
  const entryList = input.entryPoints ?? [];
  if (!Array.isArray(folderList) || !folderList.every((f) => typeof f === 'string')) {
    return fail('"folders" must be a list of folder paths.');
  }
  if (!Array.isArray(entryList) || !entryList.every((e) => typeof e === 'string')) {
    return fail('"entryPoints" must be a list of file paths.');
  }
  const folderNames: string[] = folderList;
  const entryNames: string[] = entryList;

  const paths = Object.keys(input.files).sort();
  if (paths.length > LIMITS.files)
    return fail(`A workspace can hold at most ${LIMITS.files} files; this one has ${paths.length}.`);

  const files: Record<string, FileEntry> = {};
  let total = 0;
  for (const path of paths) {
    const problem = pathProblem(path, 'file');
    if (problem) return fail(problem);
    const entry = input.files[path];
    if (!isRecord(entry) || typeof entry.sha256 !== 'string' || !SHA256.test(entry.sha256)) {
      return fail(`"${path}" needs a sha256: 64 lowercase hex digits.`);
    }
    if (typeof entry.size !== 'number' || !Number.isInteger(entry.size) || entry.size < 0) {
      return fail(`"${path}" needs a size in bytes.`);
    }
    const limit = LIMITS.fileBytes[fileKind(path)!];
    if (entry.size > limit)
      return fail(`"${path}" is larger than ${megabytes(limit)}, the most a file of its kind can be.`);
    total += entry.size;
    files[path] = { sha256: entry.sha256, size: entry.size };
  }
  if (total > LIMITS.workspaceBytes) {
    return fail(
      `A workspace can hold at most ${megabytes(LIMITS.workspaceBytes)}; this one holds ${megabytes(total)}.`,
    );
  }

  for (const folder of folderNames) {
    const problem = pathProblem(folder, 'folder');
    if (problem) return fail(problem);
  }

  // Letter case: two names a case-insensitive file system would take for one.
  const spelled = new Map<string, string>();
  const claim = (path: string, what: string): string | null => {
    const key = path.toLowerCase();
    const earlier = spelled.get(key);
    if (earlier !== undefined && earlier !== path) {
      return `"${earlier}" and "${path}" differ only in letter case, so they would be one ${what} on macOS and Windows.`;
    }
    spelled.set(key, path);
    return null;
  };
  const folderSet = new Set<string>();
  for (const path of paths) for (const folder of foldersOf(path)) folderSet.add(folder);
  for (const folder of folderNames) {
    folderSet.add(folder);
    for (const parent of foldersOf(`${folder}/x`).slice(0, -1)) folderSet.add(parent);
  }
  for (const folder of [...folderSet].sort()) {
    const clash = claim(folder, 'folder');
    if (clash) return fail(clash);
  }
  const folderKeys = new Set([...folderSet].map((f) => f.toLowerCase()));
  for (const path of paths) {
    if (folderKeys.has(path.toLowerCase())) return fail(`"${path}" is both a file and a folder.`);
    const clash = claim(path, 'file');
    if (clash) return fail(clash);
  }

  // Only the folders with nothing under them are kept.
  const occupied = new Set<string>();
  for (const path of paths) for (const folder of foldersOf(path)) occupied.add(folder);
  for (const folder of folderNames) for (const parent of foldersOf(`${folder}/x`).slice(0, -1)) occupied.add(parent);
  const folders = [...new Set(folderNames)].filter((f) => !occupied.has(f)).sort();

  const entryPoints: string[] = [];
  for (const entry of entryNames) {
    if (!(entry in files)) return fail(`"entryPoints" lists "${entry}", which isn't a file in this workspace.`);
    if (fileKind(entry) !== 'pathogen') return fail(`"entryPoints" lists "${entry}", which isn't a .pathogen file.`);
    if (entryPoints.includes(entry)) return fail(`"entryPoints" lists "${entry}" twice.`);
    entryPoints.push(entry);
  }

  return { ok: true, value: { files, folders, entryPoints } };
}

/** A workspace that is just main.pathogen, as every workspace was before phase 2. */
export function isJustMain(manifest: WorkspaceManifest): boolean {
  const paths = Object.keys(manifest.files);
  return (
    paths.length === 1 &&
    paths[0] === MAIN_FILE &&
    manifest.folders.length === 0 &&
    manifest.entryPoints.length === 1 &&
    manifest.entryPoints[0] === MAIN_FILE
  );
}

/**
 * The short content hash: SHA-256 of the text's UTF-8 bytes, its first 8 bytes
 * in lowercase hex. What a record from before phase 2 kept as `contentHash`
 * (website/api/utils.ts hashContent is this), and what `contentHashOf` applies
 * to a manifest's canonical form.
 */
export async function shortContentHash(content: string): Promise<string> {
  // eslint-disable-next-line n/no-unsupported-features/node-builtins -- Web Crypto: a global, unflagged since Node 19; native in browsers and Workers
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(content));
  return [...new Uint8Array(digest)]
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * The workspace's content hash: one rule for every workspace (note 48 §7).
 * Files by path with their hashes, then the entry points in their order, then
 * the empty folders — so renaming, reordering the entry points or adding an
 * empty folder changes it, and nothing else does.
 */
export async function contentHashOf(manifest: WorkspaceManifest): Promise<string> {
  const files = Object.keys(manifest.files)
    .sort()
    .map((path) => [path, manifest.files[path].sha256]);
  return shortContentHash(JSON.stringify([files, manifest.entryPoints, [...manifest.folders].sort()]));
}

/**
 * The full SHA-256 in lowercase hex: of a text's UTF-8 bytes, or of bytes as
 * they are (a font file, hashed as it was added).
 */
export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  // eslint-disable-next-line n/no-unsupported-features/node-builtins -- as in shortContentHash
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function utf8Size(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** A text as a file entry. */
export async function entryForText(text: string): Promise<FileEntry> {
  return { sha256: await sha256Hex(text), size: utf8Size(text) };
}

/** A file held as bytes (a font file) as a file entry: its hash and size as added. */
export async function entryForBytes(bytes: Uint8Array): Promise<FileEntry> {
  return { sha256: await sha256Hex(bytes), size: bytes.byteLength };
}
