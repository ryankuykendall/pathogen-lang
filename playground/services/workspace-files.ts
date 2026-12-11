// The workspace's files as the playground holds them (phase 2;
// project-docs/modules/51-phase-2c-plan.md, piece 3). The store keeps every
// .pathogen file's text by workspace path (`workspaceFiles`), and the editor
// keeps the open file's live text (`code`). Everything that compiles, saves or
// asks the language services reads the two together through here, so the
// open file's entry in `workspaceFiles` lagging behind `code` never matters.

import { store } from '../state/store.js';
import { isDeferred, readDeferredFiles } from '../utils/deferred-files.js';
import { MAIN_FILE, PROJECT_FILE } from '../utils/workspace-names.js';

export { MAIN_FILE };

/**
 * A font file the workspace holds (font files, note 108): never text. Saves
 * name it by its hash, and its bytes are read by that hash when a program
 * uses it or a copy needs them.
 */
export interface FontEntry {
  sha256: string;
  size: number;
}

/** The workspace at one moment: every file's text, the open file's from the editor. */
export interface WorkspaceTexts {
  /** Workspace path (no leading slash) → text: .pathogen and data files. */
  texts: Map<string, string>;
  /**
   * Font files, by path: held by hash, never as text. Every save, snapshot
   * and count takes them with the texts; a body built from the texts alone
   * would delete them.
   */
  fonts: Map<string, FontEntry>;
  folders: string[];
  /** The programs, the main first (pathogen.json's entryPoints). */
  entryPoints: string[];
  /** The file in the editor; null with no file open (step 4d). */
  openFile: string | null;
}

/** The file in the editor, or null with every tab closed (2d, step 4d). */
export function openFileNow(): string | null {
  return (store.get('openFile') as string | null) ?? null;
}

/**
 * Whether the page holds a saved workspace, with its files in
 * `workspaceFiles`: not a scratch link or a new workspace not saved yet (one
 * file, its text only in `code`). A workspace whose every file was deleted is
 * still one: its tree, its Files toggle and its zero-state stay.
 */
export function holdsWorkspace(): boolean {
  return (store.get('workspaceId') as string | null) !== null;
}

/** The workspace's main: the first program in its list that it still holds. Null with no program. */
export function mainOf(files: Record<string, string>, entryPoints: readonly string[]): string | null {
  return entryPoints.find((p) => Object.hasOwn(files, p)) ?? null;
}

/** What a load answers (website/api: `files` with each text, or `code` from a server before phase 2). */
export interface WorkspaceAnswer {
  files?: Record<string, AnsweredFile>;
  folders?: string[];
  entryPoints?: string[];
  code?: string;
}

/**
 * Data extensions the API holds that the playground doesn't add yet: YAML,
 * until YAML import's step 5 (note 135) builds its colours, New data file…'s
 * entry and its view, and this set goes. Every way a file comes in reads it:
 * an upload or a project's import (canHold), New data file… (dataExtensions)
 * and the picker's list (pickAccept).
 */
export const NOT_YET_IN_THE_PLAYGROUND: ReadonlySet<string> = new Set(['.yaml', '.yml']);

/** Whether `name` ends in an extension the playground doesn't add yet (NOT_YET_IN_THE_PLAYGROUND). */
export function notYetInThePlayground(name: string): boolean {
  const dot = name.lastIndexOf('.');
  return dot >= 0 && NOT_YET_IN_THE_PLAYGROUND.has(name.slice(dot).toLowerCase());
}

/**
 * Whether a workspace path is a data file (the engine's `DATA_EXTENSIONS`:
 * the JSON formats, `.csv` and `.tsv`), by its extension: never a program or
 * a module, whatever its text.
 */
export function isDataFile(path: string): boolean {
  if (typeof window === 'undefined') return false;
  return window.PathogenLang?.workspaceFileKind?.(path) === 'data';
}

/**
 * Whether a workspace path is an SVG file (`.svg`), by its extension
 * (docs/workspace-files.md "SVG files"): text, as a data file is, but a kind
 * of its own. It's read-only here, opens in its own view, and is never a
 * program, a module or a data file, whatever its text.
 */
export function isSvgFile(path: string): boolean {
  if (typeof window === 'undefined') return false;
  return window.PathogenLang?.workspaceFileKind?.(path) === 'svg';
}

/**
 * Whether a workspace path is a file a program imports by a name: a data file
 * or an SVG file. Neither is ever Pathogen: not a program, not a module, never
 * compiled, formatted or read for its imports. What only a data file does (its
 * editor, its check, "New data file…") asks `isDataFile`.
 */
export function isImportedFile(path: string): boolean {
  return isDataFile(path) || isSvgFile(path);
}

/** Whether a workspace path is a font file (`.ttf`, `.otf`, `.woff`, `.woff2`), by its extension. */
export function isFontFile(path: string): boolean {
  if (typeof window === 'undefined') return false;
  return window.PathogenLang?.workspaceFileKind?.(path) === 'font';
}

/**
 * A file as a load answers it: its text, or, for a data file past the load's
 * budget (phase 3a step 5, note 80) and for every font file, `deferred`, to
 * read by its hash.
 */
export interface AnsweredFile {
  text?: string;
  sha256?: string;
  size?: number;
  deferred?: boolean;
}

/** A font file as a load answers it: by hash and size (the API never sends a font as text). */
function answeredFont(path: string, file: AnsweredFile): FontEntry | null {
  if (!isFontFile(path) || typeof file.sha256 !== 'string' || typeof file.size !== 'number') return null;
  return { sha256: file.sha256, size: file.size };
}

/**
 * The load's answer with each deferred file's text, read by its hash with
 * `read` (GET /workspace/:id/file/:sha256), a few at a time
 * (utils/deferred-files.ts). The same text at two paths is read once. A file
 * that can't be read fails the load, naming it: a workspace opened without it
 * would drop it at the next save. A font file is never read here: it isn't
 * text, and the workspace holds it by its hash (workspaceFromAnswer).
 */
export async function withDeferredTexts(
  answer: WorkspaceAnswer,
  read: (sha256: string) => Promise<string>,
): Promise<WorkspaceAnswer> {
  if (!answer.files || !Object.entries(answer.files).some(([path, file]) => isDeferred(file) && !isFontFile(path))) {
    return answer;
  }
  const { files, failed } = await readDeferredFiles(answer.files, read, isFontFile);
  const [lost] = [...failed].sort(([a], [b]) => (a < b ? -1 : 1));
  // A new error, without the request's status: a 404 here is a lost file, not a missing workspace.
  if (lost) throw new Error(`Couldn't read ${lost[0]} (${lost[1]}). Reload the page to try again.`);
  return { ...answer, files };
}

/** The store's workspace fields for a loaded workspace, and the file the editor opens (none for an empty one). */
export function workspaceFromAnswer(answer: WorkspaceAnswer): {
  workspaceFiles: Record<string, string>;
  workspaceFonts: Record<string, FontEntry>;
  workspaceFolders: string[];
  workspaceEntryPoints: string[];
  openFile: string | null;
} {
  const workspaceFiles: Record<string, string> = {};
  const workspaceFonts: Record<string, FontEntry> = {};
  if (answer.files) {
    for (const [path, file] of Object.entries(answer.files)) {
      const font = answeredFont(path, file);
      if (font !== null) workspaceFonts[path] = font;
      else if (typeof file.text === 'string') workspaceFiles[path] = file.text;
    }
  } else {
    workspaceFiles[MAIN_FILE] = answer.code ?? '';
  }
  const workspaceEntryPoints = answer.files ? (answer.entryPoints ?? []) : [MAIN_FILE];
  return {
    workspaceFiles,
    workspaceFonts,
    workspaceFolders: answer.folders ?? [],
    workspaceEntryPoints,
    openFile: fileToOpen(workspaceFiles, workspaceEntryPoints),
  };
}

/**
 * Files a load answered that this playground can't hold, after
 * withDeferredTexts: neither a text nor a font file by its hash (a kind a
 * newer server knows). A save sends every file the workspace keeps, so it
 * mustn't save a workspace holding any.
 */
export function filesWithoutText(answer: WorkspaceAnswer): string[] {
  return Object.entries(answer.files ?? {})
    .filter(([path, file]) => typeof file.text !== 'string' && answeredFont(path, file) === null)
    .map(([path]) => path)
    .sort();
}

/**
 * Whether a workspace is just main.pathogen, as every workspace was before
 * phase 2: such a workspace saves as `code`. A font file, a folder or another
 * program makes it more (a save as `code` would drop them, and the server
 * answers 409 on every one).
 */
export function isJustMainWorkspace(workspace: {
  texts: ReadonlyMap<string, string>;
  fonts: ReadonlyMap<string, FontEntry>;
  folders: readonly string[];
  entryPoints: readonly string[];
}): boolean {
  return (
    workspace.texts.size === 1 &&
    workspace.texts.has(MAIN_FILE) &&
    workspace.fonts.size === 0 &&
    workspace.folders.length === 0 &&
    workspace.entryPoints.length === 1 &&
    workspace.entryPoints[0] === MAIN_FILE
  );
}

/**
 * The file the editor opens on: the main, or main.pathogen, or the first
 * file. None for a workspace with no files (every one was deleted, and the
 * save went through): the editor opens on its zero-state (2d, step 4d), never
 * on a main.pathogen the workspace doesn't hold.
 */
export function fileToOpen(files: Record<string, string>, entryPoints: readonly string[]): string | null {
  const main = entryPoints.find((p) => p in files);
  if (main !== undefined) return main;
  if (MAIN_FILE in files) return MAIN_FILE;
  // A .pathogen file first; a data file or an SVG file only when the workspace holds nothing else.
  const paths = Object.keys(files).sort();
  return paths.find((p) => !isImportedFile(p)) ?? paths[0] ?? null;
}

/**
 * Whether a path in the editor is one of the workspace's files. pathogen.json
 * isn't: it opens read-only, written from the entry points, and nothing that
 * saves, compiles or reads imports may ever see it.
 */
export function isWorkspaceFile(path: string | null): path is string {
  return path !== null && path !== PROJECT_FILE;
}

/**
 * `workspace` with `text` as its open file's: the one way to lay the editor's
 * text over a workspace, so pathogen.json in the editor never becomes a file,
 * and neither does an open font file's (it has no text).
 */
export function withOpenFileText(workspace: WorkspaceTexts, text: string): WorkspaceTexts {
  if (isWorkspaceFile(workspace.openFile) && !workspace.fonts.has(workspace.openFile)) {
    workspace.texts.set(workspace.openFile, text);
  }
  return workspace;
}

/** The workspace from the store's fields: the open file's text is the editor's. */
export function workspaceTexts(state: {
  workspaceFiles: Record<string, string>;
  workspaceFonts: Record<string, FontEntry>;
  workspaceFolders: string[];
  workspaceEntryPoints: string[];
  openFile: string | null;
  code: string;
}): WorkspaceTexts {
  // No workspace loaded (a scratch link, a new workspace): just its code, as
  // its one program. (Such a workspace always has its file open: its last
  // tab can't close.) A saved workspace with no files left reads as not
  // loaded too, which comes to the same: no file open, so no program. One
  // holding only font files is loaded: its open file is never a program.
  const fonts = new Map(Object.entries(state.workspaceFonts));
  const loaded = Object.keys(state.workspaceFiles).length > 0 || fonts.size > 0;
  return withOpenFileText(
    {
      texts: new Map(Object.entries(state.workspaceFiles)),
      fonts,
      folders: state.workspaceFolders,
      entryPoints: loaded ? state.workspaceEntryPoints : isWorkspaceFile(state.openFile) ? [state.openFile] : [],
      openFile: state.openFile,
    },
    state.code,
  );
}

/**
 * The program the preview shows: the one chosen (the chip, in 2d), else the
 * main, else the open file, else the first file, never a data file. A chosen
 * program that no longer exists falls back to the main (docs/workspace-files.md:
 * "If the program shown is deleted, the preview goes back to the main"). One
 * of the workspace's files when it has any but data: never pathogen.json.
 * Otherwise main.pathogen, which has no text: the preview draws nothing.
 */
export function programToShow(workspace: WorkspaceTexts, chosen: string | null): string {
  if (chosen !== null && workspace.texts.has(chosen)) return chosen;
  const main = workspace.entryPoints.find((p) => workspace.texts.has(p));
  if (main !== undefined) return main;
  // Never a data file or an SVG file: neither is a program, and compiling one as Pathogen only gives an error.
  const open = workspace.openFile;
  if (open !== null && workspace.texts.has(open) && !isImportedFile(open)) return open;
  return [...workspace.texts.keys()].filter((p) => !isImportedFile(p)).sort()[0] ?? MAIN_FILE;
}

/**
 * The text of the program the preview shows, as it stands now. Not always
 * the store's `code`, which is the file in the editor: a library, or another
 * program, can be open in a tab.
 */
export function shownProgramText(): string {
  const workspace = workspaceNow();
  return workspace.texts.get(programToShow(workspace, store.get('shownProgram') as string | null)) ?? '';
}

/** The workspace now, from the store. */
export function workspaceNow(): WorkspaceTexts {
  return workspaceTexts({
    workspaceFiles: store.get('workspaceFiles') as Record<string, string>,
    workspaceFonts: store.get('workspaceFonts') as Record<string, FontEntry>,
    workspaceFolders: store.get('workspaceFolders') as string[],
    workspaceEntryPoints: store.get('workspaceEntryPoints') as string[],
    openFile: openFileNow(),
    code: store.get('code') as string,
  });
}
