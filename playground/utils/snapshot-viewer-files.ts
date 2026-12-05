// The snapshots page's code panel (2e, step 3c; note 59, mockups v13 and v14):
// a snapshot's files as <mini-workspace> shows them, and the file the panel
// opens on, the program that drew the image, which Export's legend lists too.
// Pure: the engine's two calls come in as an argument, so tests need no page.
//
// - Each file's kind is the engine's call (`module;`), not a regex.
// - pathogen.json comes last, as the workspace's tree shows it, when there are
//   several files. One file shows the code alone, as snapshots made before 2e do.
// - The file opened is the snapshot's program, else the main; after that the
//   viewer's own rule (shownPathOf), so the panel and the legend always agree.

import { shownPathOf } from '../components/shared/source-files.js';
import { MAIN_FILE, PROJECT_FILE } from './workspace-names.js';

import type { MiniWorkspaceFiles } from '../components/blog/mini-workspace.js';
import type { SourceFile } from '../components/shared/source-files.js';
import type { SnapshotFiles } from '../services/api.js';

/** What the engine (window.PathogenLang, or the public page's highlight bundle) tells about files. */
export interface SnapshotFilesEngine {
  isModuleSource: (text: string) => boolean;
  workspaceProjectFileText: (entryPoints: readonly string[]) => string;
  /** A file's kind by its extension: `data` for a data file (phase 3a). An older bundle may lack it. */
  workspaceFileKind?: (path: string) => string | null;
}

export interface SnapshotViewerFiles {
  /** mini-workspace's `sourceFiles`. */
  viewer: MiniWorkspaceFiles;
  /** The file the panel opens on: its path and text (Export's legend). */
  drawing: { path: string | null; text: string };
}

/** More characters than a .pathogen file's 1 MB can hold (a character is at least one byte). */
const PATHOGEN_FILE_CHARS = 1024 * 1024;

/** Whether a file is a data file, by the engine's rule. */
export function isDataPath(path: string, engine: SnapshotFilesEngine | null): boolean {
  try {
    return engine?.workspaceFileKind?.(path) === 'data';
  } catch {
    return false;
  }
}

/** Whether a file is an SVG file, by the engine's rule (SVG import, note 118). */
export function isSvgPath(path: string, engine: SnapshotFilesEngine | null): boolean {
  try {
    return engine?.workspaceFileKind?.(path) === 'svg';
  } catch {
    return false;
  }
}

/** Whether a file is a font file, by the engine's rule (note 108). */
export function isFontPath(path: string, engine: SnapshotFilesEngine | null): boolean {
  try {
    return engine?.workspaceFileKind?.(path) === 'font';
  } catch {
    return false;
  }
}

/**
 * What a font file's place says on a public page's View source (note 103's
 * approved wording, mockup v1 3a): its contents stay with the owner.
 */
export const FONT_KEPT_NOTE =
  'Font files stay with the workspace’s owner: many fonts’ licenses allow using them, but not handing them out. Open as new workspace leaves this file out, and its programs stop at their @font line until you add your own copy at the same path.';

/** What it says where it isn't kept back (your snapshots page, the review screen): there's no text to show. */
export const FONT_NOTE = 'A font file: it has no text to show here.';

/**
 * A file's kind as the viewer draws it: a data file or an SVG file by its
 * extension, never parsed as Pathogen (either can be 5 MB); else a module or a
 * program, the engine's call.
 */
export function sourceFileKind(path: string, text: string, engine: SnapshotFilesEngine | null): SourceFile['kind'] {
  if (isDataPath(path, engine)) return 'data';
  if (isSvgPath(path, engine)) return 'svg';
  // A .pathogen file is 1 MB at most: a longer text (a data file, with a highlight bundle
  // cached from before it knew data files) isn't parsed on the main thread.
  if (text.length > PATHOGEN_FILE_CHARS) return 'program';
  try {
    return engine?.isModuleSource(text) ? 'library' : 'program';
  } catch {
    return 'program';
  }
}

/** pathogen.json as the tree writes it; null if the engine can't, so the page shows the rest. */
function projectFile(entryPoints: readonly string[], engine: SnapshotFilesEngine | null): SourceFile | null {
  if (!engine) return null;
  try {
    return { path: PROJECT_FILE, text: engine.workspaceProjectFileText(entryPoints), kind: 'project' };
  } catch {
    return null;
  }
}

export function snapshotViewerFiles(files: SnapshotFiles, engine: SnapshotFilesEngine | null): SnapshotViewerFiles {
  // A file the server couldn't read (2e step 5d; note 59, requirement 9) keeps its
  // place and says so in the viewer; the others show as saved. Its kind can't be
  // known, so it's drawn with the viewer's warning, not a kind's icon. A font file
  // has no text (note 108): its name and size show, never "couldn't be read". A
  // public page's comes `withheld`, kept back with its owner.
  const pathogen: SourceFile[] = Object.entries(files.files).map(([path, file]): SourceFile => {
    if (typeof file.text === 'string') return { path, text: file.text, kind: sourceFileKind(path, file.text, engine) };
    if (file.withheld === true) return { path, text: '', kind: 'font', size: file.size, note: FONT_KEPT_NOTE };
    if (file.unreadable !== true && isFontPath(path, engine)) {
      return { path, text: '', kind: 'font', size: file.size, note: FONT_NOTE };
    }
    return { path, text: '', kind: 'program', unreadable: true };
  });
  // A snapshot from before phase 2 may answer with its one text alone.
  if (pathogen.length === 0 && files.code !== undefined) {
    pathogen.push({ path: MAIN_FILE, text: files.code, kind: 'program' });
  }
  // An older answer may leave the lists out: none, then.
  const entryPoints = files.entryPoints ?? [];
  const project = pathogen.length > 1 ? projectFile(entryPoints, engine) : null;
  const list = project ? [...pathogen, project] : pathogen;
  const main = entryPoints[0] ?? null;
  const open = shownPathOf(list, files.program ?? main);
  return {
    viewer: { files: list, folders: [...(files.folders ?? [])], main, open },
    drawing: { path: open, text: list.find((f) => f.path === open)?.text ?? '' },
  };
}
