// The import graph the editor's language services use for the open file
// (project-docs/modules/51-phase-2c-plan.md, pieces 5 and 6): completion,
// hover, signature help and diagnostics get `{ modules, projectFiles }` from
// here, as VS Code's language server gives them per document
// (packages/pathogen-language-server/src/modules.ts).
//
// The language services are synchronous; reading imports is not. So the
// graph is kept here and refreshed in the background, and a request uses the
// latest one. It's rebuilt only when what it depends on changes: another
// file's text, the open file, or the open file's import lines. A keystroke
// that touches none of those keeps the same graph object, so the engine's
// per-file analysis cache (analyzeFile, keyed by ModuleFile) holds (note 38:
// rebuilding per keystroke would re-analyze every file).

import { store } from '../state/store.js';
import { onSvgDetails, svgDetailsNow, svgDetailsVersion } from './svg-details.js';
import { isImportedFile, isWorkspaceFile, workspaceNow } from './workspace-files.js';

import type { WorkspaceTexts } from './workspace-files.js';

type Lib = Window['PathogenLang'];
type Resolved = Awaited<ReturnType<Lib['resolveModules']>>;
type ModuleGraph = Resolved['graph'];
type ModuleLoadError = Resolved['errors'][number];
type ResolvedWithoutData = Awaited<ReturnType<Lib['resolveModulesWithoutReadingData']>>;

/** What the language services take for the open file. */
export interface OpenFileModules {
  modules: ModuleGraph;
  loadErrors: ModuleLoadError[];
  /**
   * The project paths it tried to read and couldn't (a missing file, a JSON
   * mistake): editing one may fix the program, so it counts as an input.
   */
  unread: string[];
  /** Every module and data file in the workspace, by project path: what an import path can complete to. */
  projectFiles: string[];
  /** Each font file's size, by project path: the engine writes its completion detail, `font file · 139 KB`. */
  projectFileSizes: Record<string, number>;
}

/**
 * The library, once it has loaded (a page before then has no graph). Checked
 * at run time: a page can be served with a bundle older than these functions.
 */
function lib(): Lib | null {
  const l = (window as { PathogenLang?: Lib }).PathogenLang;
  const ready =
    typeof l?.createMemoryProjectHost === 'function' &&
    typeof l.resolveModules === 'function' &&
    typeof l.planImports === 'function' &&
    typeof l.isModuleSource === 'function';
  return ready ? l : null;
}

let current: { key: string; value: OpenFileModules } | null = null;
let building: { key: string; done: Promise<OpenFileModules | null> } | null = null;

/**
 * Each file's text as last keyed, with a number that changes when its text
 * does. The key names other files by these numbers, not their texts: a
 * workspace can hold 50 MB of data files, and writing them into a key after
 * every keystroke took 83 ms (phase 3a step 6, note 81).
 */
const textVersions = new Map<string, { text: string; version: number }>();
let lastVersion = 0;

function versionOf(path: string, text: string): number {
  const known = textVersions.get(path);
  // Typing replaces only the open file's text, so the others are the same
  // strings as last time, and compare at once.
  if (known?.text === text) return known.version;
  lastVersion += 1;
  textVersions.set(path, { text, version: lastVersion });
  return lastVersion;
}

/**
 * What the graph depends on: the open file, its imports, and every other
 * file's text. Each import whole, as planImports reads it: its path, where its
 * statement starts (which reading of a data file it is, ModuleGraph.dataKeys)
 * and its hints, mistakes included. Imports come first in a file, so typing
 * in the program below them keeps the graph.
 */
export function graphKey(workspace: WorkspaceTexts, planImports: (source: string) => unknown[]): string {
  const open = workspace.openFile !== null ? (workspace.texts.get(workspace.openFile) ?? '') : '';
  for (const path of textVersions.keys()) if (!workspace.texts.has(path)) textVersions.delete(path);
  const others = [...workspace.texts]
    .filter(([path]) => path !== workspace.openFile)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([path, text]) => [path, versionOf(path, text)]);
  // The font files too: completion inside `@font "…"` lists them with their sizes (note 110).
  const fonts = [...workspace.fonts].map(([path, font]) => [path, font.size]).sort(([a], [b]) => (a < b ? -1 : 1));
  // And which SVG files' details the worker has answered (services/svg-details.ts): the
  // graph holds each file's summary, so it's built again when one arrives.
  return JSON.stringify([workspace.openFile, planImports(open), others, workspace.folders, fonts, svgDetailsVersion()]);
}

/** The graph from `entry`, a file of the workspace (the open file, or a program shown). */
async function build(workspace: WorkspaceTexts, entry: string, l: Lib, label: string): Promise<OpenFileModules> {
  const host = l.createMemoryProjectHost(workspace.texts, { label, folders: workspace.folders });
  const source = workspace.texts.get(entry) ?? '';
  const { graph, errors, unread } = await l.resolveModules(source, {
    host,
    entry: `/${entry}`,
    // The page never reads an SVG file (SVG import, note 118): its worker does, and the
    // editors read the summary it answers. One not answered yet is asked for here, and
    // the graph is built again when it comes (graphKey, watchOpenFileModules).
    svgSummaryOf: (path, text) => {
      const answer = svgDetailsNow(path.replace(/^\/+/, ''), text);
      return answer?.ok ? answer.details : undefined;
    },
    // A large YAML file isn't read here: reading it would hold up typing (docs/data-import.md
    // "In the editor"). Hover gives its size and its keys aren't offered; the compile reads it in
    // the worker, whose warnings after it (getImportedFileWarnings) underline a key it doesn't have.
    readYamlUpTo: l.PAGE_YAML_READ_LIMIT,
  });
  // Modules, data files and SVG files: the engine offers data files and SVG
  // files to a name alone (`import gears from "…"`) and modules to braces and
  // `* as`; and font files inside `@font "…"` (note 110). A data file's or an
  // SVG file's text is never read as Pathogen to tell.
  const projectFiles = [
    ...[...workspace.texts]
      .filter(([path, text]) => path !== entry && (isImportedFile(path) || l.isModuleSource(text)))
      .map(([path]) => `/${path}`),
    ...[...workspace.fonts.keys()].map((path) => `/${path}`),
  ].sort();
  const projectFileSizes = Object.fromEntries([...workspace.fonts].map(([path, font]) => [`/${path}`, font.size]));
  return { modules: graph, loadErrors: errors, unread: unread ?? [], projectFiles, projectFileSizes };
}

/**
 * A program's imports, walked without reading a data file (programImports):
 * each data file is its text and how it would be read, never a value.
 */
export interface ProgramImports {
  modules: ResolvedWithoutData['graph'];
  /** Every import that can't load but a mistake inside a data file, which is the compile's to find. */
  loadErrors: ModuleLoadError[];
  unread: string[];
}

/**
 * Every workspace file a program's drawing depends on, beside the program:
 * the modules it imports, the data files it reads, and the files it tried to
 * read and couldn't (fixing one may fix it). Paths without the leading slash.
 */
export function filesUsed(graph: OpenFileModules | ProgramImports): string[] {
  // A data file's key isn't its path when hints make it a reading of its own (phase 3b).
  const dataPaths = [...(graph.modules.data?.values() ?? [])].map((file) => file.path);
  const paths = new Set([...graph.modules.files.keys(), ...dataPaths, ...graph.unread]);
  return [...paths].map((path) => path.replace(/^\/+/, ''));
}

/**
 * The graph for the workspace as it stands, built if it changed. Resolves to
 * null without the library. Concurrent calls for the same state share one build.
 */
export async function refreshOpenFileModules(
  workspace: WorkspaceTexts = workspaceNow(),
): Promise<OpenFileModules | null> {
  const l = lib();
  if (!l) return null;
  // pathogen.json, a data file, an SVG file or a font file in the editor have
  // no imports, and with no file open there's no file to ask about: keep the
  // last graph rather than build one (none is ever read as Pathogen).
  const open = workspace.openFile;
  if (!isWorkspaceFile(open) || isImportedFile(open) || workspace.fonts.has(open)) return current?.value ?? null;
  const key = graphKey(workspace, l.planImports);
  if (current?.key === key) return current.value;
  if (building?.key === key) return building.done;
  const label = (store.get('workspaceName') as string | null) ?? 'this workspace';
  const done = build(workspace, open, l, label).then((value) => {
    // A newer state may have started building meanwhile; only the latest is kept.
    if (building?.key === key) {
      current = { key, value };
      building = null;
    }
    return value;
  });
  building = { key, done };
  return done;
}

/** The latest graph, synchronously: what a completion or hover request uses. Empty before the first build. */
export function openFileModules(): OpenFileModules | null {
  return current?.value ?? null;
}

/**
 * The graph only if it matches the workspace as it stands: for placing a
 * compile's errors, where a stale graph could point at the wrong import.
 */
export function currentOpenFileModules(workspace: WorkspaceTexts = workspaceNow()): OpenFileModules | null {
  const l = lib();
  if (!l || !current) return null;
  return current.key === graphKey(workspace, l.planImports) ? current.value : null;
}

/**
 * `{ modules, projectFiles }` for completion, hover, signature help and
 * definition. The latest graph built, which may lag an edit to an import line
 * or another file by the debounce and a build (about 50 ms and up): fine for
 * suggestions. Placing errors uses currentOpenFileModules, which checks.
 */
export function languageServiceOptions(): {
  modules?: ModuleGraph;
  projectFiles?: string[];
  projectFileSizes?: Record<string, number>;
} {
  const value = openFileModules();
  return value
    ? { modules: value.modules, projectFiles: value.projectFiles, projectFileSizes: value.projectFileSizes }
    : {};
}

/**
 * The import graph of a program of the workspace, for placing its compile's
 * errors: the open file's (kept, as above) when it's the open file, else
 * built for it now. The preview can show a program while you edit another
 * file (a library, or another program), and its errors belong to its graph
 * (project-docs/modules/51-phase-2c-plan.md, "Noted for 2d").
 */
export async function programModules(
  path: string,
  workspace: WorkspaceTexts = workspaceNow(),
): Promise<OpenFileModules | null> {
  if (path === workspace.openFile) return refreshOpenFileModules(workspace);
  const l = lib();
  if (!l) return null;
  const label = (store.get('workspaceName') as string | null) ?? 'this workspace';
  return build({ ...workspace, openFile: path }, path, l, label);
}

/**
 * A program's imports, walked without reading a data file (phase 3b step 6,
 * note 97): what its drawing depends on, for the program list's drawings and
 * Copy Debug Info. They're read on the main thread, which never reads a data
 * file, so typing in a large CSV never stalls it here. A mistake inside a data
 * file isn't among the load errors: the compile finds it, in the worker, and
 * the file is among the files used either way.
 */
export async function programImports(
  path: string,
  workspace: WorkspaceTexts = workspaceNow(),
): Promise<ProgramImports | null> {
  const l = lib();
  if (!l) return null;
  const label = (store.get('workspaceName') as string | null) ?? 'this workspace';
  const host = l.createMemoryProjectHost(workspace.texts, { label, folders: workspace.folders });
  const source = workspace.texts.get(path) ?? '';
  const { graph, errors, unread } = await l.resolveModulesWithoutReadingData(source, { host, entry: `/${path}` });
  return { modules: graph, loadErrors: errors, unread };
}

/** Forget the graph (a workspace switch). */
export function resetOpenFileModules(): void {
  current = null;
  building = null;
}

let refreshTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Keep the graph current as the workspace changes: a short debounce after
 * each change. Returns the unsubscribe function.
 */
export function watchOpenFileModules(): () => void {
  // A failed read leaves the last graph in place; the console says why.
  const refresh = (): void => {
    refreshOpenFileModules().catch((err: unknown) => console.warn('[workspace-modules] import graph not built:', err));
  };
  const soon = (): void => {
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      refreshTimer = null;
      refresh();
    }, 50);
  };
  const unsubscribe = store.subscribe(['code', 'workspaceFiles', 'openFile', 'workspaceFolders'], soon);
  // An SVG file's details arrive from the worker after the graph that asked for them.
  const unsubscribeSvg = onSvgDetails(soon);
  refresh();
  return () => {
    unsubscribe();
    unsubscribeSvg();
    if (refreshTimer) clearTimeout(refreshTimer);
    refreshTimer = null;
  };
}
