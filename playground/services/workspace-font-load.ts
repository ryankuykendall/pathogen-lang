// A workspace's font files, loaded for a compile (font files, build step 4b;
// note 109, decision 3 of note 104). The `@font` lines that name a file
// (`./`, `../`, `/`) load through the CLI's own loader (the engine's
// resolveFontsInFiles, files only), with its checks, clashes and messages,
// from a host over the workspace: a font file's bytes by its hash, a text as
// its text (so a path to a program is "not a font file", as in the CLI).
// Family names stay with the page's Google loader (font-loader.ts).
//
// A load is kept while nothing it depends on changes (each file's path, its
// font-file lines, the workspace's fonts): typing elsewhere never reads,
// decodes or hashes a font again. Only a load with no message is kept: a
// message names a line, which typing above it would make stale.

import { planFontDirectivesViaLibrary } from './font-loader.js';

import type { FontBinaryEntry } from './font-loader.js';
import type { FontEntry } from './workspace-files.js';

type Lib = Window['PathogenLang'];
type ResolvedFont = Awaited<ReturnType<Lib['resolveFontsInFiles']>>['fonts'][number];
type HostReadResult = Awaited<ReturnType<Parameters<Lib['resolveFontsInFiles']>[1]['host']['readFile']>>;

/** What a compile knows of the workspace's font files, and how it reads one. */
export interface WorkspaceFonts {
  /** Workspace path → the font file's hash and size. */
  fonts: ReadonlyMap<string, FontEntry>;
  /** A font file's bytes by its hash: the owner's reader, an admin's, a script's. */
  readFont: (sha256: string) => Promise<Uint8Array>;
  /**
   * What a "not found" adds: where to get the file (the owner's editor:
   * WORKSPACE_FONT_FILE_HINT). None for a reviewer, who adds nothing.
   */
  missingFontHint?: string;
}

/** A file of the compile whose font-file lines load: the program, then each file it imports. */
export interface CompileFontFile {
  source: string;
  /** Its workspace path; null for the program compiled. */
  label: string | null;
}

/** The fonts the compile's font files gave, or the CLI's error. */
export interface FontFileLoad {
  binaries: FontBinaryEntry[];
  /** The loader's errors, placed as the playground places a font error: the compile stops. */
  error?: string;
  /** Its warnings, for the banner. */
  notices: string[];
}

const EMPTY: FontFileLoad = { binaries: [], notices: [] };

/** Loads kept by what they depend on; most recently used last. */
const kept = new Map<string, FontBinaryEntry[]>();
const KEPT_LOADS = 12;
/**
 * And at most this many bytes of fonts among them, each counted once: a kept
 * load holds its fonts, so fontFileBytes's 100 MB cap (font-files.ts) would
 * free nothing while one did.
 */
const KEPT_BYTES = 100 * 1024 * 1024;

function keptBytes(): number {
  const buffers = new Set<ArrayBuffer>();
  for (const binaries of kept.values()) for (const b of binaries) buffers.add(b.buffer);
  let total = 0;
  for (const buffer of buffers) total += buffer.byteLength;
  return total;
}

/** Keep a load, letting the longest unused go past the caps (never the one just kept). */
function keep(key: string, binaries: FontBinaryEntry[]): void {
  kept.set(key, binaries);
  for (const old of kept.keys()) {
    if (old === key || (kept.size <= KEPT_LOADS && keptBytes() <= KEPT_BYTES)) break;
    kept.delete(old);
  }
}

/** The WOFF2 decoder's answers, kept by the bytes they decoded (the same array a hash reads each time). */
const decoded = new WeakMap<Uint8Array, Uint8Array>();

function keptDecoder(decode: (bytes: Uint8Array) => Promise<Uint8Array>): (bytes: Uint8Array) => Promise<Uint8Array> {
  return async (bytes) => {
    const have = decoded.get(bytes);
    if (have) return have;
    const out = await decode(bytes);
    decoded.set(bytes, out);
    return out;
  };
}

/** A font's id: its loader's, which names its bytes, family and weight. */
const entryOf = (font: ResolvedFont): FontBinaryEntry => ({
  family: font.family,
  weight: font.weight,
  style: 'normal',
  buffer:
    font.bytes.byteOffset === 0 && font.bytes.byteLength === font.bytes.buffer.byteLength
      ? (font.bytes.buffer as ArrayBuffer)
      : font.bytes.slice().buffer,
  fromFile: true,
  id: `file:${font.id}`,
  kind: font.kind === 'otf' ? 'otf' : 'ttf',
});

/** `Line 3, col 1: …`, or `parts/kit.pathogen line 3, col 1: …` for an imported file (as plan errors read). */
function placed(message: { message: string; line?: number; column?: number; file?: string }): string {
  const at = message.file === undefined ? 'Line' : `${message.file} line`;
  if (message.line === undefined)
    return message.file === undefined ? message.message : `${message.file}: ${message.message}`;
  return `${at} ${message.line}${message.column !== undefined ? `, col ${message.column}` : ''}: ${message.message}`;
}

/** Whether the font reader reads a font's tables: null, or the end of its `@font` error (note 114). */
export type CheckFontTables = (bytes: Uint8Array) => Promise<string | null>;

/**
 * Load the font files the compile's files name. `texts` and `folders` are the
 * workspace's, for a path that names a text or a folder; `label` names the
 * workspace in a message. Returns nothing to load when no file names a font
 * file, and nothing at all without the library's loader (an older bundle).
 * `checkFontTables` reads each font's tables (in the font worker), so a font
 * the reader refuses is an error at its `@font` line, as in the CLI.
 */
export async function loadWorkspaceFontFiles(
  files: readonly CompileFontFile[],
  workspace: WorkspaceFonts & {
    texts: ReadonlyMap<string, string>;
    folders?: readonly string[];
    entry: string;
    label: string;
  },
  decodeWoff2?: (bytes: Uint8Array) => Promise<Uint8Array>,
  checkFontTables?: CheckFontTables,
): Promise<FontFileLoad> {
  const lib = (window as { PathogenLang?: Partial<Lib> }).PathogenLang;
  if (!lib?.resolveFontsInFiles) return EMPTY;
  const projectFiles = files.map((f) => ({
    path: `/${f.label ?? workspace.entry}`,
    source: f.source,
    label: f.label ?? workspace.entry,
    imported: f.label !== null,
  }));
  const lines = projectFiles.map((f) => [
    f.path,
    (planFontDirectivesViaLibrary(f.source)?.directives ?? [])
      .filter((d) => d.kind === 'file')
      .map((d) => [d.source, d.weight ?? 400]),
  ]);
  // No font file named: nothing to read (the usual compile). A file that doesn't parse
  // yet (mid-typing) names none either; the compile reports its syntax error.
  if (lines.every(([, directives]) => (directives as unknown[]).length === 0)) return EMPTY;
  const key = JSON.stringify([
    lines,
    [...workspace.fonts].map(([path, font]) => `${path}\n${font.sha256}`).sort((a, b) => a.localeCompare(b)),
    workspace.missingFontHint ?? '',
  ]);
  const have = kept.get(key);
  if (have) {
    kept.delete(key);
    kept.set(key, have);
    return { binaries: have, notices: [] };
  }

  const fontPaths = new Map([...workspace.fonts].map(([path, font]) => [path, font]));
  const lower = new Map([...fontPaths.keys(), ...workspace.texts.keys()].map((p) => [p.toLowerCase(), p]));
  const isFolder = (path: string): boolean =>
    (workspace.folders ?? []).includes(path) ||
    [...fontPaths.keys(), ...workspace.texts.keys()].some((p) => p.startsWith(`${path}/`));
  // A check that fails (the font worker stopped) loads the font unchecked; that
  // load isn't kept, so the next compile asks again (the loader keeps no
  // answer for it either).
  let checkFailed = false;
  const check: CheckFontTables | undefined = checkFontTables
    ? async (bytes) => {
        try {
          return await checkFontTables(bytes);
        } catch (err) {
          checkFailed = true;
          throw err;
        }
      }
    : undefined;
  const host = {
    projectLabel: workspace.label,
    ...(workspace.missingFontHint ? { missingFileHint: workspace.missingFontHint } : {}),
    ...(decodeWoff2 ? { decodeWoff2: keptDecoder(decodeWoff2) } : {}),
    ...(check ? { checkFontTables: check } : {}),
    async readFile(projectPath: string): Promise<HostReadResult> {
      const path = projectPath.replace(/^\/+/, '');
      const font = fontPaths.get(path);
      if (font) {
        try {
          return { ok: true, bytes: await workspace.readFont(font.sha256) };
        } catch (err) {
          return { ok: false, code: 'unreadable', detail: err instanceof Error ? err.message : String(err) };
        }
      }
      const text = workspace.texts.get(path);
      if (text !== undefined) return { ok: true, bytes: new TextEncoder().encode(text), text };
      const other = lower.get(path.toLowerCase());
      if (other !== undefined) return { ok: false, code: 'case-mismatch', actual: `/${other}` };
      if (path === '' || isFolder(path)) return { ok: false, code: 'folder' };
      return { ok: false, code: 'not-found', osPath: path };
    },
  };
  const result = await lib.resolveFontsInFiles(projectFiles, { host, families: false });
  const binaries = result.fonts.map(entryOf);
  const errors = result.messages.filter((m) => m.severity === 'error');
  const notices = result.messages.filter((m) => m.severity !== 'error').map(placed);
  if (errors.length > 0) return { binaries, error: errors.map(placed).join('\n'), notices };
  if (notices.length === 0 && !checkFailed) keep(key, binaries);
  return { binaries, notices };
}

/** A stored copy of a workspace (a snapshot): its texts, its font files, the program that drew its image. */
export interface StoredFiles {
  texts: ReadonlyMap<string, string>;
  fonts: ReadonlyMap<string, FontEntry>;
  /** The program that drew it; null when not known (its first program is taken). */
  program: string | null;
  /** How messages name it. */
  label: string;
}

/**
 * The font files a stored drawing's programs load, for a drawing with no
 * compile behind it (a snapshot exported from the snapshots page; note 109).
 * Every program's font file lines are loaded, the one that drew it as the
 * entry: a font a program doesn't use is simply not named by the drawing's
 * text. A font that can't be loaded is left out, so its text draws in
 * another font, as the stored SVG shows it: a font whose tables the reader
 * refuses too, when `checkFontTables` is given.
 */
export async function loadStoredFontFiles(
  stored: StoredFiles,
  readFont: (sha256: string) => Promise<Uint8Array>,
  decodeWoff2?: (bytes: Uint8Array) => Promise<Uint8Array>,
  checkFontTables?: CheckFontTables,
): Promise<FontBinaryEntry[]> {
  if (stored.fonts.size === 0) return [];
  const programs = [...stored.texts.keys()].filter((path) => path.toLowerCase().endsWith('.pathogen'));
  const entry = stored.program !== null && stored.texts.has(stored.program) ? stored.program : programs[0];
  if (entry === undefined) return [];
  const files: CompileFontFile[] = [
    { source: stored.texts.get(entry)!, label: null },
    ...programs.filter((path) => path !== entry).map((path) => ({ source: stored.texts.get(path)!, label: path })),
  ];
  const load = await loadWorkspaceFontFiles(
    files,
    { fonts: stored.fonts, readFont, texts: stored.texts, entry, label: stored.label },
    decodeWoff2,
    checkFontTables,
  );
  return load.binaries;
}

/** Forget every kept load (tests). */
export function forgetKeptFontLoads(): void {
  kept.clear();
}
