// The editor's check of an open data file (phase 3b step 6b, note 97;
// docs/workspace-files.md "Data files"): "A CSV file is checked with the hints
// of the imports that read it. A CSV file that no program or module imports
// is checked without hints, so it's read with commas between cells (tabs in a
// .tsv file). When two imports read it with different hints, it's checked
// with each, and an underline names the import whose hints it's for."
//
// How the imports read the file is worked out here, on the page, without
// reading it (window.PathogenLang.dataFileReadings), and kept until a Pathogen
// file, a path or a folder changes: typing in the data file doesn't change it.
// The reads themselves happen in the data checker's worker, so the page never
// reads a data file, however large.

import { dataChecker } from './compiler-worker.js';
import { store } from '../state/store.js';
import { workspaceNow } from './workspace-files.js';

import type { DataCheckResult } from './compiler-worker.js';
import type { WorkspaceTexts } from './workspace-files.js';
import type { ErrorPosition } from '../utils/cm-error-highlight.js';

type Lib = Window['PathogenLang'];
type Readings = Awaited<ReturnType<Lib['dataFileReadings']>>;
type DataMistake = DataCheckResult['mistakes'][number];

/** A check's answer, with how many ways the file was read (an underline names its imports only with two or more). */
export interface DataCheckOutcome extends DataCheckResult {
  ways: number;
  /**
   * A CSV or TSV file's first reading's hints, which its highlighting splits
   * cells with (phase 3b step 7); null when nothing reads it with hints of its
   * own: no import, or a JSON file.
   */
  hints: Readings['readings'][number]['hints'] | null;
}

/**
 * Each Pathogen file's text as last keyed, with a number that changes when it
 * does, so the key names texts by number (as workspace-modules' graphKey does).
 */
const versions = new Map<string, { text: string; version: number }>();
let lastVersion = 0;

function versionOf(path: string, text: string): number {
  const known = versions.get(path);
  if (known?.text === text) return known.version;
  lastVersion += 1;
  versions.set(path, { text, version: lastVersion });
  return lastVersion;
}

let kept: { key: string; readings: Promise<Readings> } | null = null;

/** How the workspace's imports read `path`: worked out again only when what it depends on changes. */
async function readingsOf(path: string, workspace: WorkspaceTexts, lib: Lib): Promise<Readings> {
  const sources = new Map<string, string>(
    [...workspace.texts].filter(([p]) => p.endsWith('.pathogen')).map(([p, text]) => [`/${p}`, text]),
  );
  for (const p of versions.keys()) if (!sources.has(p)) versions.delete(p);
  const key = JSON.stringify([
    path,
    [...sources].map(([p, text]) => [p, versionOf(p, text)]),
    [...workspace.texts.keys()].sort(),
    workspace.folders,
  ]);
  if (kept?.key !== key) {
    const label = (store.get('workspaceName') as string | null) ?? 'this workspace';
    const host = lib.createMemoryProjectHost(workspace.texts, { label, folders: workspace.folders });
    const readings = lib.dataFileReadings(host, sources, `/${path}`);
    kept = { key, readings };
    // A failure isn't kept: the next check works them out again.
    readings.catch(() => {
      if (kept?.readings === readings) kept = null;
    });
  }
  return kept.readings;
}

/**
 * Check the data file at `path` (a workspace path) as its text is now, in the
 * data checker's worker. Null without the library (a page before it loads).
 */
export async function checkDataFile(
  path: string,
  text: string,
  workspace: WorkspaceTexts = workspaceNow(),
): Promise<DataCheckOutcome | null> {
  const lib = (window as { PathogenLang?: Partial<Lib> }).PathogenLang;
  if (typeof lib?.dataFileReadings !== 'function' || typeof lib.createMemoryProjectHost !== 'function') return null;
  const { imported, readings } = await readingsOf(path, workspace, lib as Lib);
  const result = await dataChecker.checkData({ path: `/${path}`, text, imported, readings });
  return { ...result, ways: imported ? readings.length : 1, hints: (imported ? readings[0]?.hints : null) ?? null };
}

/**
 * How long to wait after a data edit before checking or redrawing again
 * (note 91): about twice the last check or redraw, so a large file doesn't
 * queue reads it would throw away; at least 150 ms, the pace of a small file;
 * at most a second.
 */
export function dataCheckWait(lastMs: number): number {
  return Math.round(Math.min(1000, Math.max(150, 2 * lastMs)));
}

/** A project path as the workspace names it. */
const workspacePath = (path: string): string => path.replace(/^\/+/, '');

/** A mistake's words: with two ways of reading the file or more, the imports whose hints find it, as the error panel lists them. */
function wordsOf(mistake: DataMistake, named: boolean): string {
  if (!named || mistake.imports.length === 0) return mistake.message;
  const sites = mistake.imports.map((site) => `imported from ${workspacePath(site.file)} line ${site.line}`);
  return [mistake.message, ...sites].join('\n');
}

/**
 * The editor's marks for a check's mistakes, and the same words for a screen
 * reader: one mark for each place, holding every mistake found there.
 */
export function dataMistakeMarks(
  mistakes: readonly DataMistake[],
  ways: number,
): { positions: ErrorPosition[]; status: string } {
  const named = ways > 1;
  const positions: ErrorPosition[] = [];
  const spoken: string[] = [];
  for (const mistake of mistakes) {
    const words = wordsOf(mistake, named);
    const same = positions.find((p) => p.line === mistake.line && p.column === mistake.column);
    if (same) same.message = `${same.message}\n${words}`;
    else positions.push({ line: mistake.line, column: mistake.column, message: words });
    const sites = named ? mistake.imports.map((site) => `${workspacePath(site.file)} line ${site.line}`) : [];
    spoken.push(
      `Line ${mistake.line}: ${mistake.message}${sites.length > 0 ? ` (imported from ${sites.join(', ')})` : ''}`,
    );
  }
  // Several, each a sentence of its own, so a screen reader pauses between them.
  if (spoken.length > 1) return { positions, status: spoken.map((s) => (/[.!?]$/.test(s) ? s : `${s}.`)).join(' ') };
  return { positions, status: spoken[0] ?? '' };
}
