// The workspace's edits (phase 2d, step 2; project-docs/modules/52-phase-2d-plan.md):
// new files and folders, rename, Move to…, duplicate, delete, Set as main, and
// what a program gaining or losing `module;` does to the program list. The
// contract is docs/workspace-files.md.
//
// Pure: each plan reads a workspace passed in (the open editors' live text, in
// step 3) and returns a Change and the Change that undoes it, or why it can't be
// done. Nothing here touches the store or the editor.
//
// - A Change is a list of steps. Import edits are kept as "the nth import of
//   these names written X becomes Y" (`import { gear } from "X"`), found again
//   from the parse tree when applied, so an Undo still lands after you've typed
//   elsewhere in the file, even another import of the same file. One whose
//   import was retyped is refused (StaleChangeError), and nothing changes. Two
//   imports alike in every way can't be told apart, and either may be the one
//   edited: they read the same either way.
// - Every plan's result goes through the engine's checkWorkspaceManifest, the
//   server's own rules. So the folders and entry points kept here are the
//   server's normal form, byte for byte, and the autosave hash settles (the 2c
//   class of bug), and the rules on names, letter case, depth and limits are
//   the server's, not a second copy.

import { emptyBoilerplate } from '../utils/examples.js';
import { utf8Length } from '../utils/format-bytes.js';
import { PROJECT_FILE } from '../utils/workspace-names.js';
import { isFontFile, isImportedFile, isSvgFile, NOT_YET_IN_THE_PLAYGROUND } from './workspace-files.js';

import type { FontEntry } from './workspace-files.js';

type Lib = Window['PathogenLang'];

function lib(): Lib {
  const l = (window as { PathogenLang?: Lib }).PathogenLang;
  if (!l) throw new Error('The Pathogen library is not loaded, so the workspace cannot be changed.');
  return l;
}

/** The workspace's files as the edits see them. Workspace paths have no leading slash. */
export interface WorkspaceState {
  /** Every .pathogen and data file's text, by path. pathogen.json isn't one: it's written from entryPoints. */
  files: Record<string, string>;
  /**
   * The font files, by path, each by its hash and size (note 108). They count,
   * clash and make folders as every file does, and move, go and come back with
   * the edits; they're never text.
   */
  fonts: Record<string, FontEntry>;
  /** The folders with nothing in them, as the server keeps them; the others come from the file paths. */
  folders: string[];
  /** The programs, the main first (pathogen.json's entryPoints). */
  entryPoints: string[];
}

/**
 * One import path to replace: among the imports that import `clause` from
 * `written`, the nth (counting from 0) is to import from `text` instead.
 */
export interface ImportChange {
  written: string;
  text: string;
  /** What the import names, before its path, spaces collapsed: `import { gear } from`. */
  clause: string;
  nth: number;
  /**
   * How many imports alike (`written`, `clause`) the file had when planned. An
   * Undo can come after typing: one alike added or removed would make `nth`
   * name another import, so a different count refuses the change.
   */
  of?: number;
}

/**
 * One `@font` path or `font-family` name to replace (note 108, 3b): among the
 * places of `kind` that say `written` (the engine's fontRefsIn), the nth
 * (counting from 0) is to say `text` instead. Found again when applied, as an
 * import is, so an Undo still lands after typing elsewhere in the file.
 */
export interface FontRefChange {
  kind: 'font-path' | 'font-family';
  written: string;
  text: string;
  nth: number;
  /** How many alike (`kind`, `written`) the file had when planned: a different count refuses the change. */
  of: number;
}

/** What an added or removed file holds: its text, or, for a font file, its hash and size. */
export type FileContent = { text: string; font?: undefined } | { font: FontEntry; text?: undefined };

export type Step =
  | ({ kind: 'add'; path: string } & FileContent)
  /** `text` (or `font`) is the file's when the change was planned: what undoing puts back. */
  | ({ kind: 'remove'; path: string } & FileContent)
  | { kind: 'move'; from: string; to: string }
  | { kind: 'imports'; path: string; changes: ImportChange[] }
  | { kind: 'fontRefs'; path: string; changes: FontRefChange[] }
  | { kind: 'folders'; before: string[]; after: string[] }
  | { kind: 'entryPoints'; before: string[]; after: string[] };

export interface Change {
  steps: Step[];
  /** What the toast says, if anything. */
  message?: string;
  /** The program the preview should show: a workspace's first program. */
  show?: string;
  /** The file to open in a tab. */
  open?: string;
  /** The files whose imports changed, by their paths after the change. */
  importsUpdated: string[];
  /**
   * The files whose `@font` paths or `font-family` names changed, by their
   * paths after the change, and which of the two kinds changed anywhere.
   */
  fontRefsUpdated?: { files: string[]; paths: boolean; families: boolean };
}

export type Planned = { ok: true; change: Change; undo: Change } | { ok: false; message: string };

/**
 * Where `path` is once `change` is made: through its moves, in order, a
 * folder's move carrying what's in it. A path no move touches stays as it is
 * (deleted or not: the caller checks).
 */
export function pathAfterChange(path: string, change: Change): string {
  let at = path;
  for (const step of change.steps) {
    if (step.kind !== 'move') continue;
    if (at === step.from) at = step.to;
    else if (at.startsWith(`${step.from}/`)) at = step.to + at.slice(step.from.length);
  }
  return at;
}

/** A change made for another version of the workspace. Nothing is changed. */
export class StaleChangeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StaleChangeError';
  }
}

export { PROJECT_FILE };
const EXTENSION = '.pathogen';
/** What New module starts with (mockups v5, example/new-library.pathogen; "module", not "library", since 2026-11-13). */
const NEW_LIBRARY = 'module;\n\n// Export fns, consts and enums here, for other files to import.\n';

// ---------- paths ----------

const join = (folder: string, name: string): string => (folder ? `${folder}/${name}` : name);
const parentOf = (path: string): string => (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '');
const baseOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1);
const where = (folder: string): string => (folder ? `${folder}/` : 'The top of the workspace');
const isUnder = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);
const shown = (path: string, isFolder: boolean): string => (isFolder ? `${path}/` : path);

/** Every file's path: the texts' and the font files'. */
export const allPaths = (state: WorkspaceState): string[] => [...Object.keys(state.files), ...Object.keys(state.fonts)];

/** Whether the workspace holds a file (a text or a font file) at `path`. */
export const holdsFile = (state: WorkspaceState, path: string): boolean => path in state.files || path in state.fonts;

/** Every folder: the ones the files sit in and the empty ones. */
function allFolders(state: WorkspaceState): Set<string> {
  const out = new Set<string>();
  const addWithParents = (folder: string) => {
    const parts = folder.split('/');
    for (let i = 1; i <= parts.length; i++) out.add(parts.slice(0, i).join('/'));
  };
  // A folder holding only a font file holds a file: it isn't empty.
  for (const path of allPaths(state)) if (path.includes('/')) addWithParents(parentOf(path));
  for (const folder of state.folders) addWithParents(folder);
  return out;
}

/** Whether `path` is one of the workspace's folders (an empty one, or one holding files). */
export function isFolder(state: WorkspaceState, path: string): boolean {
  return allFolders(state).has(path);
}

/** The file or folder in `folder` whose name matches `name` without regard to letter case. */
function takenIn(state: WorkspaceState, folder: string, name: string, except?: string): string | null {
  const key = join(folder, name).toLowerCase();
  for (const path of allPaths(state)) if (path !== except && path.toLowerCase() === key) return baseOf(path);
  for (const f of allFolders(state)) if (f !== except && f.toLowerCase() === key) return `${baseOf(f)}/`;
  return null;
}

/**
 * A file a program imports by a name, by its extension: a data file (a JSON
 * format, `.csv` or `.tsv`) or an SVG file. Never Pathogen: not a program, not
 * a module, with no imports of its own, and it keeps its own extension.
 */
const isData = (path: string): boolean => isImportedFile(path);

/**
 * The extension a file keeps through Rename…: a data file's, an SVG file's or
 * a font file's own (`.json`, `.svg`, `.ttf`), else `.pathogen`
 * (docs/workspace-files.md "Rename…").
 */
export const extensionFor = (path: string): string =>
  isData(path) || isFontFile(path) ? path.slice(path.lastIndexOf('.')) : EXTENSION;

/** A typed file name without the extension the field adds (`.pathogen` unless another is given). */
const stripExtension = (typed: string, extension = EXTENSION): string =>
  typed.toLowerCase().endsWith(extension.toLowerCase()) ? typed.slice(0, -extension.length) : typed;

/** Why the typed name (one or more names joined by "/") can't be used, or null. */
function typedNameProblem(typed: string): string | null {
  for (const segment of typed.split('/')) {
    const problem = lib().workspaceNameProblem(segment);
    if (problem) return problem;
  }
  return null;
}

/**
 * A program: a `.pathogen` file without `module;`. A data file or an SVG file
 * never is, whatever its text (phase 3a: typing in `gears.json` once added it
 * to the program list, and every save after was refused; an SVG file's text
 * is never read as Pathogen to tell).
 */
const isProgram = (path: string, text: string): boolean =>
  !isData(path) && !isFontFile(path) && !lib().isModuleSource(text);

const nameList = (paths: string[]): string =>
  paths.length > 1 ? `${paths.slice(0, -1).join(', ')} and ${paths[paths.length - 1]}` : (paths[0] ?? '');

/**
 * A free name beside `name` in `folder`, numbered as Keep both does:
 * `gears.pathogen` → `gears-2.pathogen`, then `-3`, skipping any name taken in
 * any letter case. The number goes after the whole name, so a copy of
 * `labels-2.pathogen` is `labels-2-2.pathogen`, and a year in a name is never
 * read as a count.
 */
export function keepBothName(state: WorkspaceState, folder: string, name: string): string {
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  for (let n = 2; ; n++) {
    const candidate = `${stem}-${n}${ext}`;
    if (!takenIn(state, folder, candidate)) return candidate;
  }
}

// ---------- imports, by place among the imports alike in names and path ----------

interface ImportAt {
  written: string;
  /** Offsets of the path string, quotes included. */
  from: number;
  to: number;
  /** What it imports, before the path: `import { gear } from`, spaces collapsed. */
  clause: string;
}

/** The file's imports whose path string is closed (`from "./pa` while typing is not an import yet). */
function closedImports(text: string): ImportAt[] {
  return lib()
    .planImports(text)
    .filter((imp) => imp.to - imp.from >= 2 && text[imp.to - 1] === text[imp.from])
    .map((imp) => ({
      written: imp.written,
      from: imp.from,
      to: imp.to,
      clause: text.slice(imp.statementFrom, imp.from).replace(/\s+/g, ' ').trim(),
    }));
}

/** The imports before `index` that import the same names from `written`. */
const alikeBefore = (imports: ImportAt[], index: number, written: string, clause: string): number =>
  imports.slice(0, index).filter((i) => i.written === written && i.clause === clause).length;

/**
 * Where each change lands in `text`: the offsets of the path between its quotes,
 * for an editor to dispatch (step 3). Throws StaleChangeError when an import a
 * change names isn't there any more.
 */
export function importChangeOffsets(
  text: string,
  path: string,
  changes: readonly ImportChange[],
): { from: number; to: number; insert: string }[] {
  const imports = closedImports(text);
  const out = changes.map((change) => {
    const alike = imports.filter((i) => i.written === change.written && i.clause === change.clause);
    const imp = alike[change.nth];
    if (!imp || (change.of !== undefined && alike.length !== change.of)) {
      throw new StaleChangeError(
        `${path} no longer imports "${change.written}" where it did, so its imports were left as they are.`,
      );
    }
    return { from: imp.from + 1, to: imp.to - 1, insert: change.text };
  });
  const starts = new Set(out.map((o) => o.from));
  if (starts.size !== out.length) throw new StaleChangeError(`${path}: two changes name the same import.`);
  return out;
}

function applyImportChanges(text: string, path: string, changes: readonly ImportChange[]): string {
  return applyOffsets(text, importChangeOffsets(text, path, changes));
}

/** `text` with non-overlapping edits made, in one pass (a rename can make thousands in one file). */
function applyOffsets(text: string, edits: { from: number; to: number; insert: string }[]): string {
  const pieces: string[] = [];
  let kept = 0;
  for (const edit of [...edits].sort((a, b) => a.from - b.from)) {
    pieces.push(text.slice(kept, edit.from), edit.insert);
    kept = edit.to;
  }
  pieces.push(text.slice(kept));
  return pieces.join('');
}

// ---------- @font paths and font-family names, by place among the alike ----------

type FontRef = ReturnType<Lib['fontRefsIn']>[number];

/** A file's font references, and where each one is: in the file's list, and among those alike. */
interface FontRefIndex {
  refs: FontRef[];
  /** By kind and text (`font-family:Raleway-Bold`): the alike, in source order. */
  alike: Map<string, FontRef[]>;
  /** Each ref's place among its alike. */
  nth: Map<FontRef, number>;
  /** Each ref's place in `refs`. */
  at: Map<FontRef, number>;
}

const alikeKey = (kind: string, written: string): string => `${kind}:${written}`;

/**
 * A file's font references (the engine's fontRefsIn), indexed, kept by text:
 * one plan reads a file's several times (planned, checked, undone, applied),
 * and Rename… plans on each keystroke. Room for every program of a full
 * workspace (20 files) before and after a change, so a font's rename, which
 * reads them all, finds each again within one plan.
 */
const FONT_REFS_KEPT = 48;
const fontRefsKept = new Map<string, FontRefIndex>();
function fontRefs(text: string): FontRefIndex {
  let index = fontRefsKept.get(text);
  if (index === undefined) {
    const refs = lib().fontRefsIn(text);
    index = { refs, alike: new Map(), nth: new Map(), at: new Map() };
    for (const [i, ref] of refs.entries()) {
      const key = alikeKey(ref.kind, ref.written);
      const list = index.alike.get(key) ?? [];
      index.nth.set(ref, list.length);
      index.at.set(ref, i);
      list.push(ref);
      index.alike.set(key, list);
    }
    if (fontRefsKept.size >= FONT_REFS_KEPT) fontRefsKept.delete(fontRefsKept.keys().next().value!);
    fontRefsKept.set(text, index);
  }
  return index;
}

/** The refs of `kind` saying `written`, in source order. */
const alikeIn = (index: FontRefIndex, kind: string, written: string): FontRef[] =>
  index.alike.get(alikeKey(kind, written)) ?? [];

/** Why a font change can't be made in `path`: what it would replace isn't where it was. */
function fontRefStale(path: string, change: FontRefChange): string {
  return change.kind === 'font-path'
    ? `${path} no longer loads "${change.written}" where it did, so its @font lines were left as they are.`
    : `${path} no longer names the font ${change.written.replace(/^(['"])(.*)\1$/, '$2')} where it did, so its font-family names were left as they are.`;
}

/**
 * Where each font change lands in `text`, for an editor to dispatch. Throws
 * StaleChangeError when a place a change names isn't there any more, or the
 * file now says the same thing a different number of times (the nth would
 * be another place).
 */
export function fontRefChangeOffsets(
  text: string,
  path: string,
  changes: readonly FontRefChange[],
): { from: number; to: number; insert: string }[] {
  const index = fontRefs(text);
  const out = changes.map((change) => {
    const alike = alikeIn(index, change.kind, change.written);
    const ref = alike[change.nth];
    if (!ref || alike.length !== change.of) throw new StaleChangeError(fontRefStale(path, change));
    return { from: ref.from, to: ref.to, insert: change.text };
  });
  if (new Set(out.map((o) => o.from)).size !== out.length) {
    throw new StaleChangeError(`${path}: two changes name the same @font line or font-family name.`);
  }
  return out;
}

// ---------- applying a change ----------

const sameList = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * The workspace with `change` made. Throws StaleChangeError, and changes
 * nothing, when the workspace isn't the one the change was planned for: a file
 * it adds is already there, one it moves or edits is gone, or the folders or the
 * program list changed since (the UI drops a pending Undo when they do).
 */
export function applyChange(state: WorkspaceState, change: Change): WorkspaceState {
  const files: Record<string, string> = { ...state.files };
  const fonts: Record<string, FontEntry> = { ...state.fonts };
  const holds = (path: string): boolean => path in files || path in fonts;
  let folders = state.folders;
  let entryPoints = state.entryPoints;
  for (const step of change.steps) {
    switch (step.kind) {
      case 'add':
        if (holds(step.path)) throw new StaleChangeError(`${step.path} is already in the workspace.`);
        if (step.font !== undefined) fonts[step.path] = step.font;
        else files[step.path] = step.text;
        break;
      case 'remove':
        if (!(step.path in (step.font !== undefined ? fonts : files))) {
          throw new StaleChangeError(`${step.path} isn't in the workspace any more.`);
        }
        delete files[step.path];
        delete fonts[step.path];
        break;
      case 'move': {
        if (!holds(step.from)) throw new StaleChangeError(`${step.from} isn't in the workspace any more.`);
        if (holds(step.to)) throw new StaleChangeError(`${step.to} is already in the workspace.`);
        if (step.from in fonts) {
          fonts[step.to] = fonts[step.from];
          delete fonts[step.from];
        } else {
          files[step.to] = files[step.from];
          delete files[step.from];
        }
        break;
      }
      case 'imports':
        if (!(step.path in files)) throw new StaleChangeError(`${step.path} isn't in the workspace any more.`);
        files[step.path] = applyImportChanges(files[step.path], step.path, step.changes);
        break;
      case 'fontRefs':
        if (!(step.path in files)) throw new StaleChangeError(`${step.path} isn't in the workspace any more.`);
        files[step.path] = applyOffsets(
          files[step.path],
          fontRefChangeOffsets(files[step.path], step.path, step.changes),
        );
        break;
      case 'folders':
        if (!sameList(folders, step.before)) throw new StaleChangeError("The workspace's folders changed since.");
        folders = step.after;
        break;
      case 'entryPoints':
        if (!sameList(entryPoints, step.before)) throw new StaleChangeError('The program list changed since.');
        entryPoints = step.after;
        break;
    }
  }
  return { files, fonts, folders, entryPoints };
}

// ---------- planning ----------

/**
 * The folders and entry points of a workspace after a change, in the server's
 * normal form, or the server's reason for refusing it (a name that differs from
 * another only in letter case, a file that is also a folder, too deep, too many
 * files, too large).
 */
function normalForm(
  files: Record<string, string>,
  fonts: Record<string, FontEntry>,
  folders: string[],
  entryPoints: string[],
): { ok: true; folders: string[]; entryPoints: string[] } | { ok: false; message: string } {
  const encoder = new TextEncoder();
  const manifest = {
    files: {
      ...Object.fromEntries(
        Object.entries(files).map(([path, text]) => [
          path,
          { sha256: '0'.repeat(64), size: encoder.encode(text).length },
        ]),
      ),
      // Font files as the server holds them: their sizes count toward the limits too.
      ...Object.fromEntries(Object.entries(fonts).map(([path, font]) => [path, { ...font }])),
    },
    folders,
    entryPoints,
  };
  const checked = lib().checkWorkspaceManifest(manifest);
  if (!checked.ok) return { ok: false, message: checked.message };
  return { ok: true, folders: checked.value.folders, entryPoints: checked.value.entryPoints };
}

/** The steps that undo `steps` (made on `before`), last first. */
function invertSteps(steps: readonly Step[], before: WorkspaceState): Step[] {
  const out: Step[] = [];
  let state = before;
  const inverses: Step[] = [];
  for (const step of steps) {
    let inverse: Step;
    switch (step.kind) {
      case 'add':
        inverse =
          step.font !== undefined
            ? { kind: 'remove', path: step.path, font: step.font }
            : { kind: 'remove', path: step.path, text: step.text };
        break;
      case 'remove':
        inverse =
          step.path in state.fonts
            ? { kind: 'add', path: step.path, font: state.fonts[step.path] }
            : { kind: 'add', path: step.path, text: state.files[step.path] };
        break;
      case 'move':
        inverse = { kind: 'move', from: step.to, to: step.from };
        break;
      case 'imports': {
        // The same imports, by their place among the ones writing the new path.
        const pre = closedImports(state.files[step.path]);
        const nextState = applyChange(state, { steps: [step], importsUpdated: [] });
        const post = closedImports(nextState.files[step.path]);
        const changes = step.changes.map((change) => {
          const alike = pre.filter((i) => i.written === change.written && i.clause === change.clause);
          const index = pre.indexOf(alike[change.nth]);
          // Only the path changed, so the import keeps its place and its clause.
          const nth = alikeBefore(post, index, change.text, change.clause);
          const of = post.filter((i) => i.written === change.text && i.clause === change.clause).length;
          return { written: change.text, text: change.written, clause: change.clause, nth, of };
        });
        inverse = { kind: 'imports', path: step.path, changes };
        break;
      }
      case 'fontRefs': {
        // The same places, by their place among the ones saying the new text:
        // only their text changed, so each keeps its place in the file's list.
        // (A new text is a path or a file's name, which the name rules hold to
        // letters, digits, -, _, . and /, a name in quotes when it needs them:
        // it can't split a font-family list or leave a string open, so the
        // list keeps its shape. If it ever didn't, the Undo would name other
        // places: refused here instead.)
        const pre = fontRefs(state.files[step.path]);
        const post = fontRefs(applyChange(state, { steps: [step], importsUpdated: [] }).files[step.path]);
        if (post.refs.length !== pre.refs.length) {
          throw new StaleChangeError(
            `${step.path}: its @font lines and font-family names changed shape, so this can't be undone.`,
          );
        }
        const changes = step.changes.map((change) => {
          const at = pre.at.get(alikeIn(pre, change.kind, change.written)[change.nth])!;
          const placed = post.refs[at];
          return {
            kind: change.kind,
            written: change.text,
            text: change.written,
            nth: post.nth.get(placed)!,
            of: alikeIn(post, change.kind, change.text).length,
          };
        });
        inverse = { kind: 'fontRefs', path: step.path, changes };
        break;
      }
      case 'folders':
        inverse = { kind: 'folders', before: step.after, after: step.before };
        break;
      case 'entryPoints':
        inverse = { kind: 'entryPoints', before: step.after, after: step.before };
        break;
    }
    inverses.push(inverse);
    state = applyChange(state, { steps: [step], importsUpdated: [] });
  }
  for (let i = inverses.length - 1; i >= 0; i--) out.push(inverses[i]);
  return out;
}

/**
 * Finish a plan: check the workspace it leaves against the server's rules,
 * put its folders and program list in the server's normal form, and work out
 * the Undo. A workspace that had no programs and gets one shows it (the one
 * place that rule lives: New program, an upload, a library losing `module;`).
 */
function finish(
  state: WorkspaceState,
  fileSteps: Step[],
  rawFolders: string[],
  rawEntryPoints: string[],
  extra: Omit<Change, 'steps' | 'importsUpdated'> & { importsUpdated?: string[] },
): Planned {
  const { files, fonts } = applyChange(state, { steps: fileSteps, importsUpdated: [] });
  const normal = normalForm(files, fonts, rawFolders, rawEntryPoints);
  if (!normal.ok) return { ok: false, message: normal.message };
  const steps = [...fileSteps];
  if (!sameList(normal.folders, state.folders)) {
    steps.push({ kind: 'folders', before: state.folders, after: normal.folders });
  }
  if (!sameList(normal.entryPoints, state.entryPoints)) {
    steps.push({ kind: 'entryPoints', before: state.entryPoints, after: normal.entryPoints });
  }
  const show =
    extra.show ?? (state.entryPoints.length === 0 && normal.entryPoints.length > 0 ? normal.entryPoints[0] : undefined);
  const change: Change = { ...extra, show, steps, importsUpdated: extra.importsUpdated ?? [] };
  if (change.show === undefined) delete change.show;
  let undo: Change;
  try {
    undo = { steps: invertSteps(steps, state), importsUpdated: [] };
  } catch (err) {
    // A change whose Undo can't be built isn't made.
    if (err instanceof StaleChangeError) return { ok: false, message: err.message };
    throw err;
  }
  return { ok: true, change, undo };
}

const refuse = (message: string): Planned => ({ ok: false, message });
const nothing = (): Planned => ({
  ok: true,
  change: { steps: [], importsUpdated: [] },
  undo: { steps: [], importsUpdated: [] },
});

/**
 * The file limit, said before the change is tried. The server's own check (in
 * finish) refuses the same workspace, but counts the files it would have:
 * "this one has 21". This says what you see now.
 */
function checkFileCount(state: WorkspaceState, adding: number): string | null {
  const limit = lib().WORKSPACE_LIMITS.files;
  const count = allPaths(state).length;
  return count + adding > limit ? `A workspace can hold at most ${limit} files, and this one has ${count}.` : null;
}

/**
 * New program or New module (docs/workspace-files.md "Adding files and
 * folders"). `typed` is the name field's text: `.pathogen` is added, and a
 * slash makes folders (`shapes/star` in `parts/` is `parts/shapes/star.pathogen`).
 */
export function planNewFile(
  state: WorkspaceState,
  folder: string,
  typed: string,
  kind: 'program' | 'library',
): Planned {
  const name = stripExtension(typed.trim());
  const where = newFilePath(state, folder, name, EXTENSION);
  if (!where.ok) return refuse(where.message);
  const path = where.path;
  const text = kind === 'library' ? NEW_LIBRARY : emptyBoilerplate;
  const entryPoints = kind === 'program' ? [...state.entryPoints, path] : state.entryPoints;
  return finish(state, [{ kind: 'add', path, text }], state.folders, entryPoints, { open: path });
}

/**
 * Where a new file named `name` (folders and all, without its extension) goes
 * in `folder`, or why it can't: the name rules, the first name already taken
 * on the way down (a folder or the file), the workspace's 20 files.
 */
function newFilePath(
  state: WorkspaceState,
  folder: string,
  name: string,
  extension: string,
): { ok: true; path: string } | { ok: false; message: string } {
  // Each name as typed first ("can't be empty"), then the file's whole, extension and all (its length).
  const problem = typedNameProblem(name) ?? lib().workspaceNameProblem(`${baseOf(name)}${extension}`);
  if (problem) return { ok: false, message: problem };
  const path = join(folder, `${name}${extension}`);
  const parts = path.split('/');
  for (let i = 1; i <= parts.length; i++) {
    const inFolder = parts.slice(0, i - 1).join('/');
    const taken = takenIn(state, inFolder, parts[i - 1]);
    const isLast = i === parts.length;
    if (taken && (isLast || !isFolder(state, join(inFolder, parts[i - 1])))) {
      return { ok: false, message: `${where(inFolder)} already has ${taken}.` };
    }
  }
  const full = checkFileCount(state, 1);
  if (full) return { ok: false, message: full };
  return { ok: true, path };
}

/**
 * The data extensions, as the engine lists them (`.json`, `.geojson`, `.topojson`, `.fold`, `.csv`, `.tsv`),
 * less those the playground doesn't add yet (YAML until its step 5: NOT_YET_IN_THE_PLAYGROUND).
 */
export const dataExtensions = (): readonly string[] =>
  lib().DATA_EXTENSIONS.filter((extension) => !NOT_YET_IN_THE_PLAYGROUND.has(extension));

/**
 * New data file…'s field as typed (docs/workspace-files.md "Data files"): the
 * name, and the extension it gets. A data extension typed at the end
 * (`trips.geojson`) is the one it gets; any other (`trips.txt`) is `unknown`,
 * which the dialog refuses; otherwise `chosen`, the dialog's own.
 */
export function readDataFileName(
  typed: string,
  chosen: string,
): { name: string; extension: string; unknown: string | null } {
  const trimmed = typed.trim();
  const end = /\.([a-z][a-z0-9]*)$/i.exec(trimmed);
  if (end === null) return { name: trimmed, extension: chosen, unknown: null };
  const extension = end[0].toLowerCase();
  if (dataExtensions().includes(extension)) {
    return { name: trimmed.slice(0, -end[0].length), extension, unknown: null };
  }
  return { name: trimmed, extension: chosen, unknown: end[0] };
}

/** New data file…'s reading of its field: the name, and the data extension typed at its end, if any. */
export function dataFileNameParts(typed: string): { name: string; extension: string | null } {
  const read = readDataFileName(typed, '');
  return { name: read.name, extension: read.extension === '' ? null : read.extension };
}

/**
 * Why a typed extension can't make a data file, and how to keep it as part
 * of the name: `report.final` may be a dotted name, not a wrong extension.
 */
export const unknownDataExtension = (extension: string, typed: string): string => {
  const known = dataExtensions();
  const name = typed.trim().split('/').pop() ?? typed;
  return (
    `A data file ends in ${known.slice(0, -1).join(', ')} or ${known[known.length - 1]}, not ${extension}. ` +
    `To keep ${extension} in its name, add one: ${name}${known[0]}.`
  );
};

/**
 * New data file… (docs/workspace-files.md "Data files"): `typed` in `folder`,
 * with `extension` unless the name ends in a data extension of its own. A
 * slash makes folders, as for a program. A JSON file starts as `{}`, a CSV or
 * TSV file empty (note 90: an empty table is an empty array). It isn't a
 * program, and it opens.
 */
export function planNewDataFile(state: WorkspaceState, folder: string, typed: string, extension: string): Planned {
  const read = readDataFileName(typed, extension);
  if (read.unknown !== null) return refuse(unknownDataExtension(read.unknown, typed));
  const where = newFilePath(state, folder, read.name, read.extension);
  if (!where.ok) return refuse(where.message);
  const table = /\.(csv|tsv)$/i.test(where.path);
  return finish(state, [{ kind: 'add', path: where.path, text: table ? '' : '{}' }], state.folders, state.entryPoints, {
    open: where.path,
  });
}

/** New folder: kept, empty, until files go in or it's deleted. A slash makes folders inside folders. */
export function planNewFolder(state: WorkspaceState, folder: string, typed: string): Planned {
  const name = typed.trim();
  const problem = typedNameProblem(name);
  if (problem) return refuse(problem);
  const path = join(folder, name);
  if (isFolder(state, path)) return refuse(`${where(parentOf(path))} already has ${baseOf(path)}/.`);
  const parts = path.split('/');
  for (let i = 1; i <= parts.length; i++) {
    const inFolder = parts.slice(0, i - 1).join('/');
    const taken = takenIn(state, inFolder, parts[i - 1]);
    if (taken && (i === parts.length || !isFolder(state, join(inFolder, parts[i - 1])))) {
      return refuse(`${where(inFolder)} already has ${taken}.`);
    }
  }
  return finish(state, [], [...state.folders, path], state.entryPoints, {});
}

/**
 * Moves of files and folders together: the files' new paths, the imports that
 * keep reaching them (step 1's engine, src/host/move-imports.ts), the folders
 * they leave and take, and the program list.
 */
function planMoves(
  state: WorkspaceState,
  moves: { from: string; to: string }[],
  message: (updated: Rewritten) => string,
): Planned {
  const projectMoves = moves.map((m) => ({ from: `/${m.from}`, to: `/${m.to}` }));
  const after = (path: string): string => lib().pathAfterMoves(`/${path}`, projectMoves).slice(1);
  const projectFiles = Object.fromEntries(Object.entries(state.files).map(([p, t]) => [`/${p}`, t]));
  const edits = lib().importEditsForMoves(projectFiles, projectMoves);

  const steps: Step[] = [];
  const importsUpdated: string[] = [];
  for (const file of edits) {
    const path = file.file.slice(1);
    const text = state.files[path];
    const imports = closedImports(text);
    const changes = file.edits.map((edit) => {
      const index = imports.findIndex((i) => i.from + 1 === edit.from);
      const { clause } = imports[index];
      const nth = alikeBefore(imports, index, edit.written, clause);
      const of = imports.filter((i) => i.written === edit.written && i.clause === clause).length;
      return { written: edit.written, text: edit.text, clause, nth, of };
    });
    steps.push({ kind: 'imports', path, changes });
    importsUpdated.push(after(path));
  }
  const fontRefsUpdated = fontRefSteps(state, projectMoves, after, steps);
  // Font files move as every file does.
  for (const path of allPaths(state)) {
    const to = after(path);
    if (to !== path) steps.push({ kind: 'move', from: path, to });
  }
  // A folder goes with a folder move; a file's own folder stays where it was, empty if it's the last.
  const folders = [...allFolders(state)].map((f) => after(f));
  const entryPoints = state.entryPoints.map((p) => after(p));
  const extra = { importsUpdated, ...(fontRefsUpdated.files.length > 0 ? { fontRefsUpdated } : {}) };
  return finish(state, steps, folders, entryPoints, {
    message: message(rewritten({ steps: [], ...extra })),
    ...extra,
  });
}

/**
 * The `@font` paths and `font-family` names the moves change (docs/workspace-
 * files.md "Renaming, moving and deleting"; the engine's fontEditsForMoves),
 * each kept as its place among the alike (FontRefChange), added to `steps`
 * one file at a time. Only the files that can change are read (Rename…
 * plans on each keystroke, and a 900 KB program takes about 0.1 s to read):
 * - a font file renamed or moved: every program, since any may name it;
 * - otherwise, the files that write `@font` and either move themselves
 *   (their own `./` paths) or name what moves: a path that reaches a moved
 *   file or into a moved folder, from a file that stays, names it.
 */
function fontRefSteps(
  state: WorkspaceState,
  projectMoves: { from: string; to: string }[],
  after: (path: string) => string,
  steps: Step[],
): { files: string[]; paths: boolean; families: boolean } {
  const fontMoved = projectMoves.some((m) => m.from.slice(1) in state.fonts);
  const movedNames = projectMoves.map((m) => baseOf(m.from));
  const mayChange = (path: string, text: string): boolean =>
    fontMoved || (text.includes('@font') && (after(path) !== path || movedNames.some((n) => text.includes(n))));
  const read = Object.entries(state.files).filter(([path, text]) => path.endsWith(EXTENSION) && mayChange(path, text));
  const out = { files: [] as string[], paths: false, families: false };
  if (read.length === 0) return out;
  const fontPaths = Object.keys(state.fonts).map((p) => `/${p}`);
  const projectFiles = Object.fromEntries(read.map(([p, t]) => [`/${p}`, t]));
  for (const file of lib().fontEditsForMoves(projectFiles, projectMoves, fontPaths)) {
    const path = file.file.slice(1);
    const index = fontRefs(state.files[path]);
    const byStart = new Map(index.refs.map((r) => [r.from, r]));
    const changes = file.edits.map((edit): FontRefChange => {
      const ref = byStart.get(edit.from);
      if (ref?.to !== edit.to || ref.kind !== edit.kind) {
        throw new Error(`${path} line ${edit.line}: a font edit the engine made isn't among its font references.`);
      }
      const alike = alikeIn(index, edit.kind, edit.written);
      const nth = index.nth.get(ref)!;
      out.paths ||= edit.kind === 'font-path';
      out.families ||= edit.kind === 'font-family';
      return { kind: edit.kind, written: edit.written, text: edit.text, nth, of: alike.length };
    });
    steps.push({ kind: 'fontRefs', path, changes });
    out.files.push(after(path));
  }
  return out;
}

/**
 * What a change's rewrites touch, for its hints and its message, in one
 * place so they never disagree: the files (paths after the change), and what
 * changed in them, "the imports" for imports alone (the words before fonts).
 */
interface Rewritten {
  files: string[];
  what: string;
}

function rewritten(change: Change): Rewritten {
  const fonts = change.fontRefsUpdated;
  const files = [...change.importsUpdated];
  for (const file of fonts?.files ?? []) if (!files.includes(file)) files.push(file);
  const kinds = [
    ...(change.importsUpdated.length > 0 ? ['imports'] : []),
    ...(fonts?.paths ? ['@font lines'] : []),
    ...(fonts?.families ? ['font-family names'] : []),
  ];
  const what =
    kinds.length <= 1
      ? `the ${kinds[0] ?? 'imports'}`
      : `the ${kinds.slice(0, -1).join(', ')} and ${kinds[kinds.length - 1]}`;
  return { files, what };
}

/** What a move that changes nothing says it changes none of: a font file's @font lines, else imports. */
const noneOf = (path: string): string => (isFontFile(path) ? '@font lines' : 'imports');

const updatedTail = (updated: Rewritten): string =>
  updated.files.length > 0 ? `, and updated ${updated.what} in ${nameList(updated.files)}.` : '.';

const fileWord = (n: number): string => (n === 1 ? '1 file' : `${n} files`);

/**
 * Rename…'s line under its field (mockup v7 screen F, states 2 and 5), for a
 * planned rename: the files a folder's rename moves, and the files whose
 * imports (or a font file's @font lines and font-family names) change.
 * Undefined when nothing changes and no file moves.
 */
export function renameHint(change: Change, isFolder: boolean): string | undefined {
  const moved = change.steps.filter((s) => s.kind === 'move').length;
  const updated = rewritten(change);
  const imports = updated.files.length > 0 ? `${updated.what} in ${fileWord(updated.files.length)}` : '';
  if (isFolder && moved > 0) {
    const files = `Moves its ${moved === 1 ? 'file' : `${moved} files`}`;
    return imports ? `${files}, and updates ${imports}` : files;
  }
  return imports ? `Updates ${imports}` : undefined;
}

/**
 * Move to…'s last line (mockup v7 screen F, state 6), for a planned move of
 * `path` into `toFolder`: the files whose imports (or @font lines) change, a
 * moved file's own last.
 */
export function moveHint(change: Change, path: string, toFolder: string, isFolder: boolean): string {
  const dest = toFolder ? `${toFolder}/` : 'the top';
  const { files: updated, what } = rewritten(change);
  if (updated.length === 0) return `Moving it to ${dest} changes no ${noneOf(path)}.`;
  if (isFolder) return `Moving it to ${dest} updates ${what} in ${nameList(updated)}.`;
  const name = baseOf(path);
  const to = join(toFolder, name);
  const others = updated.filter((p) => p !== to);
  if (others.length === 0) return `Moving it to ${dest} updates ${name}’s own ${what.slice('the '.length)}.`;
  const own = updated.includes(to) ? `, and ${name}’s own` : '';
  return `Moving it to ${dest} updates ${what} in ${nameList(others)}${own}.`;
}

/**
 * The label by the pointer while a file or folder is dragged onto `toFolder`
 * (step 6b; mockup v7 screen F, state 7): the files whose imports (or @font
 * lines) change, counted, a moved file's own included. Move to… names them
 * (moveHint).
 */
export function moveLabel(change: Change, toFolder: string, path = ''): string {
  const dest = toFolder ? `${toFolder}/` : 'the top';
  const { files, what } = rewritten(change);
  const count = files.length;
  if (count === 0) return `Move to ${dest} · no ${noneOf(path)} change`;
  return `Move to ${dest} · updates ${what} in ${count} ${count === 1 ? 'file' : 'files'}`;
}

/**
 * Where Rename… puts a file or folder given the name `typed`: a file keeps its
 * extension (`.pathogen`, or a data file's own), typed or not.
 */
export function renamedPath(path: string, typed: string, folder: boolean): string {
  const trimmed = typed.trim();
  if (folder) return join(parentOf(path), trimmed);
  const extension = extensionFor(path);
  return join(parentOf(path), `${stripExtension(trimmed, extension)}${extension}`);
}

/**
 * Rename… on a file or a folder: the name only. Not the folder it's in (that's
 * Move to…), and not a file's extension, which the field doesn't hold.
 */
export function planRename(state: WorkspaceState, path: string, typed: string): Planned {
  if (path === PROJECT_FILE) return refuse("pathogen.json can't be renamed: the playground writes it.");
  const folder = isFolder(state, path);
  if (!folder && !holdsFile(state, path)) return refuse(`${path} isn't in the workspace.`);
  const trimmed = typed.trim();
  if (trimmed.includes('/')) {
    return refuse("A name can't hold a slash. To move it to another folder, use Move to….");
  }
  const extension = folder ? '' : extensionFor(path);
  const stem = folder ? trimmed : stripExtension(trimmed, extension);
  const name = `${stem}${extension}`;
  // The name as typed first ("can't be empty"), then whole, extension and all (its length).
  const problem = lib().workspaceNameProblem(stem) ?? lib().workspaceNameProblem(name);
  if (problem) return refuse(problem);
  const to = renamedPath(path, typed, folder);
  if (to === path) return nothing();
  const taken = takenIn(state, parentOf(path), name, path);
  if (taken) return refuse(`${where(parentOf(path))} already has ${taken}.`);
  const from = shown(path, folder);
  return planMoves(
    state,
    [{ from: path, to }],
    (updated) => `Renamed ${from} to ${shown(name, folder)}${updatedTail(updated)}`,
  );
}

/** Move to… (and dragging onto a folder in the tree): a file or folder into `toFolder` ('' is the top). */
export function planMove(state: WorkspaceState, path: string, toFolder: string): Planned {
  if (path === PROJECT_FILE) return refuse("pathogen.json can't be moved: the playground writes it.");
  const folder = isFolder(state, path);
  if (!folder && !holdsFile(state, path)) return refuse(`${path} isn't in the workspace.`);
  if (toFolder !== '' && !isFolder(state, toFolder)) return refuse(`${toFolder}/ isn't a folder in the workspace.`);
  if (folder && isUnder(toFolder, path)) return refuse(`${path}/ can't move into itself.`);
  const to = join(toFolder, baseOf(path));
  if (to === path) return nothing();
  const taken = takenIn(state, toFolder, baseOf(path));
  if (taken) return refuse(`${where(toFolder)} already has ${taken}.`);
  const subject = shown(path, folder);
  return planMoves(
    state,
    [{ from: path, to }],
    (updated) => `Moved ${subject} to ${toFolder ? `${toFolder}/` : 'the top of the workspace'}${updatedTail(updated)}`,
  );
}

/** Duplicate: a copy beside the file, numbered as Keep both does. A copy of a program goes at the end of the list. */
export function planDuplicate(state: WorkspaceState, path: string): Planned {
  if (!holdsFile(state, path)) return refuse(`${path} isn't a file in the workspace.`);
  const full = checkFileCount(state, 1);
  if (full) return refuse(full);
  const copy = join(parentOf(path), keepBothName(state, parentOf(path), baseOf(path)));
  // A font file's copy is the same bytes under its own name (and family): the server keeps them once.
  const font = state.fonts[path];
  if (font !== undefined) {
    return finish(state, [{ kind: 'add', path: copy, font }], state.folders, state.entryPoints, {});
  }
  const text = state.files[path];
  const entryPoints = isProgram(copy, text) ? [...state.entryPoints, copy] : state.entryPoints;
  return finish(state, [{ kind: 'add', path: copy, text }], state.folders, entryPoints, {});
}

/** One file of an upload, its clash (if any) answered (step 6a): its text, or a font file's hash and size (note 108). */
export type UploadEntry = {
  /** Where it goes: a workspace path. */
  path: string;
  /** For a name already taken (in any letter case): replace that file, or add this one beside it, numbered (Keep both). */
  whenTaken: 'replace' | 'keep-both';
} & FileContent;

/** The names of files, joined for a message: "a.pathogen", "a.pathogen and b.pathogen", or the count past four. */
function namesFor(paths: string[]): string {
  return paths.length > 4 ? `${paths.length} files` : nameList(paths);
}

/** What an upload's toast says: what was added, and where, and what was replaced. */
function uploadMessage(folder: string, added: string[], replaced: string[], emptyFolders: string[] = []): string {
  const inFolder = (p: string): string => (folder && p.startsWith(`${folder}/`) ? p.slice(folder.length + 1) : p);
  const where = folder ? ` to ${folder}/` : '';
  const parts: string[] = [];
  if (added.length > 0) {
    const names = added.map(inFolder);
    parts.push(
      added.length > 1 && added.length <= 4
        ? `Added ${added.length} files${where}: ${nameList(names)}`
        : `Added ${namesFor(names)}${where}`,
    );
  }
  if (emptyFolders.length > 0) {
    const names = emptyFolders.map((f) => `${inFolder(f)}/`);
    const what = emptyFolders.length === 1 ? `the empty folder ${names[0]}` : `${emptyFolders.length} empty folders`;
    parts.push(parts.length > 0 ? what : `Added ${what}${where}`);
  }
  if (replaced.length > 0) {
    parts.push(`${parts.length > 0 ? 'replaced' : 'Replaced'} ${namesFor(replaced.map(inFolder))}`);
  }
  return `${parts.join(', and ')}.`;
}

/**
 * Upload files… , Upload folder… or a drop (docs/workspace-files.md
 * "Uploading files"), planned on the workspace as it stands once the clashes
 * are answered: a name taken since is a clash, one freed since an add. A
 * Replace is a remove and an add of the same path, so the Undo puts the old
 * text back. New programs go at the end of the list in the order they came; a
 * replaced file that becomes a module or a program leaves or joins it, as
 * typing `module;` does. One file opens in a tab. More files than the limit
 * refuses the whole upload, before anything is added (docs "Limits").
 * `folder` is where they were put, for the message.
 */
export function planUpload(
  state: WorkspaceState,
  entries: readonly UploadEntry[],
  folder: string,
  emptyFolders: readonly string[] = [],
): Planned {
  // A dropped folder's empty folders go in as they are; one there already, or holding a file by now, adds nothing.
  const newFolders = emptyFolders.filter((f) => !isFolder(state, f));
  if (entries.length === 0 && newFolders.length === 0) return nothing();
  let working: WorkspaceState = state;
  const steps: Step[] = [];
  const added: string[] = [];
  const replaced: string[] = [];
  let entryPoints = state.entryPoints;
  /** The working workspace with `content` at `path` (a font file's entry, or a text). */
  const withFile = (state: WorkspaceState, path: string, content: FileContent): WorkspaceState => {
    const files = { ...state.files };
    const fonts = { ...state.fonts };
    delete files[path];
    delete fonts[path];
    if (content.font !== undefined) fonts[path] = content.font;
    else files[path] = content.text;
    return { ...state, files, fonts };
  };
  const contentOf = (entry: UploadEntry): FileContent =>
    entry.font !== undefined ? { font: entry.font } : { text: entry.text };
  for (const entry of entries) {
    const at = parentOf(entry.path);
    const existing = allPaths(working).find((p) => p.toLowerCase() === entry.path.toLowerCase());
    if (existing !== undefined && entry.whenTaken === 'replace' && holdsFile(state, existing)) {
      steps.push(
        existing in working.fonts
          ? { kind: 'remove', path: existing, font: working.fonts[existing] }
          : { kind: 'remove', path: existing, text: working.files[existing] },
      );
      steps.push({ kind: 'add', path: existing, ...contentOf(entry) });
      replaced.push(existing);
      if (entry.text !== undefined && entryPoints[0] !== existing) {
        const next = entryPointsAfterEdit({ ...working, entryPoints }, existing, entry.text);
        if (next) entryPoints = next.entryPoints;
      }
      working = withFile(working, existing, contentOf(entry));
      continue;
    }
    const path = existing === undefined ? entry.path : join(at, keepBothName(working, at, baseOf(entry.path)));
    steps.push({ kind: 'add', path, ...contentOf(entry) });
    added.push(path);
    if (entry.text !== undefined && isProgram(path, entry.text)) entryPoints = [...entryPoints, path];
    working = withFile(working, path, contentOf(entry));
  }
  const limit = lib().WORKSPACE_LIMITS.files;
  const count = allPaths(state).length;
  if (count + added.length > limit) {
    return refuse(
      `A workspace can hold at most ${limit} files: this one has ${count}, and the upload would make ${count + added.length}.`,
    );
  }
  // 50 MB in all, replaced files counted as replaced (docs/workspace-files.md "Uploading files").
  const after = workspaceBytesPast(working);
  if (after !== null) {
    const mb = lib().megabytes;
    const before = Object.values(state.files).reduce((n, text) => n + utf8Length(text), fontBytes(state));
    return refuse(
      `A workspace can hold at most ${mb(lib().WORKSPACE_LIMITS.workspaceBytes)}: its files are ${mb(before)}, and the upload would make them ${mb(after)}.`,
    );
  }
  const all = [...added, ...replaced];
  return finish(state, steps, [...state.folders, ...newFolders], entryPoints, {
    message: uploadMessage(folder, added, replaced, newFolders),
    ...(all.length === 1 ? { open: all[0] } : {}),
  });
}

/** The font files' bytes. */
const fontBytes = (state: WorkspaceState): number => Object.values(state.fonts).reduce((n, font) => n + font.size, 0);

/**
 * The files' bytes, font files counted, when they're past the 50 MB a
 * workspace holds, else null. UTF-8 takes 1 to 3 bytes a UTF-16 unit, so texts
 * whose lengths times 3 fit aren't counted (as save-limits counts).
 */
function workspaceBytesPast(state: WorkspaceState): number | null {
  const limit = lib().WORKSPACE_LIMITS.workspaceBytes;
  const texts = Object.values(state.files);
  const fonts = fontBytes(state);
  if (texts.reduce((n, text) => n + text.length * 3, fonts) <= limit) return null;
  const bytes = texts.reduce((n, text) => n + utf8Length(text), fonts);
  return bytes > limit ? bytes : null;
}

/** The files an upload's change added or replaced, in the order of its entries (one add step each). */
export function uploadedPaths(change: Change): string[] {
  return change.steps.flatMap((step) => (step.kind === 'add' ? [step.path] : []));
}

/** What Delete… asks about: the files that go, and the files left that import them. */
export function deleteSummary(state: WorkspaceState, path: string): { files: string[]; importers: string[] } {
  const folder = isFolder(state, path);
  const gone = allPaths(state).filter((p) => (folder ? isUnder(p, path) : p === path));
  const goneSet = new Set(gone.map((p) => `/${p}`));
  // Only .pathogen files import: a data file (up to 5 MB) is never parsed as Pathogen here.
  const importers = Object.keys(state.files).filter(
    (p) =>
      !goneSet.has(`/${p}`) &&
      !isData(p) &&
      closedImports(state.files[p]).some((imp) => {
        const resolved = lib().resolveProjectPath(imp.written, `/${p}`);
        return resolved.ok && goneSet.has(resolved.path);
      }),
  );
  return { files: gone, importers };
}

/** Delete… on a file or a folder, after the dialog. The folder it was in stays, empty if it's the last. */
export function planDelete(state: WorkspaceState, path: string): Planned {
  if (path === PROJECT_FILE) return refuse("pathogen.json can't be deleted: the playground writes it.");
  const folder = isFolder(state, path);
  if (!folder && !holdsFile(state, path)) return refuse(`${path} isn't in the workspace.`);
  const { files: gone } = deleteSummary(state, path);
  const steps: Step[] = gone.map((p) =>
    p in state.fonts
      ? { kind: 'remove', path: p, font: state.fonts[p] }
      : { kind: 'remove', path: p, text: state.files[p] },
  );
  // Every folder but a deleted one and the ones in it. So the folder the deleted
  // file or folder was in stays, empty if it was the last (the normal form keeps
  // only the empty ones).
  const folders = [...allFolders(state)].filter((f) => !(folder && isUnder(f, path)));
  const entryPoints = state.entryPoints.filter((p) => !gone.includes(p));
  const inIt = gone.length === 0 ? '' : ` and the ${gone.length === 1 ? 'file' : `${gone.length} files`} in it`;
  const subject = folder ? `${path}/${inIt}` : path;
  let message = `Deleted ${subject}.`;
  const mainGone = state.entryPoints.length > 0 && gone.includes(state.entryPoints[0]);
  if (state.entryPoints.length > 0 && entryPoints.length === 0) {
    message = `Deleted ${subject}. ${folder ? 'It held' : 'It was'} the last program, so the preview is empty until you add one.`;
  } else if (mainGone) {
    message = `Deleted ${subject}. ${entryPoints[0]} is the main now: it was next in entryPoints.`;
  }
  return finish(state, steps, folders, entryPoints, { message });
}

/** Set as main: the program goes to the front of the list; the others keep their order. */
export function planSetMain(state: WorkspaceState, path: string): Planned {
  if (path in state.fonts) return refuse("A font file can't be the main.");
  if (!(path in state.files)) return refuse(`${path} isn't a file in the workspace.`);
  if (isSvgFile(path)) return refuse("An SVG file can't be the main.");
  if (isData(path)) return refuse("A data file can't be the main.");
  if (!isProgram(path, state.files[path])) return refuse("A module can't be the main.");
  if (state.entryPoints[0] === path) return nothing();
  return finish(state, [], state.folders, [path, ...state.entryPoints.filter((p) => p !== path)], {});
}

/**
 * The program list after `path`'s text becomes `text` (docs/workspace-files.md
 * "pathogen.json" and "When the main is gone or can't draw", screen E of the
 * mockups). A program that gains `module;` leaves the
 * list, and goes back at the end when it loses it. The main stays first either
 * way, and the playground shows an error on it until `module;` comes out or
 * another program is set as main. Null when the list doesn't change. Call it
 * after each edit to a file of the workspace (the editor's); a data file's
 * edits never change the list.
 */
export function entryPointsAfterEdit(
  state: WorkspaceState,
  path: string,
  text: string,
): { entryPoints: string[]; show?: string } | null {
  if (state.entryPoints[0] === path) return null;
  if (isData(path) || isFontFile(path)) return null;
  const listed = state.entryPoints.includes(path);
  const library = !isProgram(path, text);
  if (library && listed) return { entryPoints: state.entryPoints.filter((p) => p !== path) };
  if (!library && !listed) {
    const entryPoints = [...state.entryPoints, path];
    return state.entryPoints.length === 0 ? { entryPoints, show: path } : { entryPoints };
  }
  return null;
}

/** pathogen.json's text, as the tree's read-only file shows it and export writes it. */
export function projectFileText(entryPoints: readonly string[]): string {
  return lib().workspaceProjectFileText(entryPoints);
}
