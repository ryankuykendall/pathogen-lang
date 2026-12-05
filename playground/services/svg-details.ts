// A workspace's SVG files' details on the page (SVG import, note 118,
// decisions 5 to 7; docs/workspace-files.md "SVG files"): what the SVG view
// shows (the file's size, its shapes, each id and class as a selector) and
// what the editors read (its ids, classes, viewBox and shape count, for hover,
// completion inside `querySelector("…")` and the import graph). Read in a
// worker, never on the page, and kept by the file's path and text: the same
// text is the same file.
//
// The editors' graph is built synchronously from what's kept (`svgDetailsNow`).
// A file not read yet is asked for then, and listeners hear when its answer
// comes, so the graph is built again with it (services/workspace-modules.ts).

import { dataChecker } from './compiler-worker.js';

import type { SvgDetailsAnswer } from './compiler-worker.js';

export type { SvgDetailsAnswer, SvgFileDetails } from './compiler-worker.js';

interface Kept {
  text: string;
  /** Set once the worker has answered. */
  answer?: SvgDetailsAnswer;
  asked: Promise<SvgDetailsAnswer>;
}

/** By workspace path. One text a path: an edit (a Replace) asks again. */
const kept = new Map<string, Kept>();
const listeners = new Set<() => void>();
let version = 0;

/** A number that changes each time an answer arrives: part of what the editors' graph depends on. */
export function svgDetailsVersion(): number {
  return version;
}

/** Hear each answer as it arrives. Returns the function that stops it. */
export function onSvgDetails(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * A file's details: kept for this text, or read in the worker with `look`. A
 * worker that fails is tried again the next time it's asked; a file that
 * can't be read keeps its answer (the answer says why).
 */
export async function svgDetailsFor(
  path: string,
  text: string,
  look: (text: string) => Promise<SvgDetailsAnswer> = async (t) => dataChecker.svgDetails(t),
): Promise<SvgDetailsAnswer> {
  const known = kept.get(path);
  if (known?.text === text) return known.asked;
  const entry: Kept = { text, asked: look(text) };
  kept.set(path, entry);
  entry.asked.then(
    (answer) => {
      // Only for the text still kept: a newer one has its own answer coming.
      if (kept.get(path) !== entry) return;
      entry.answer = answer;
      version += 1;
      for (const listener of listeners) listener();
    },
    () => {
      if (kept.get(path) === entry) kept.delete(path);
    },
  );
  return entry.asked;
}

/**
 * A file's details if they're read already for this text; undefined
 * otherwise, having asked for them. For what must answer at once (the
 * editors' graph): it's built again when the answer arrives.
 */
export function svgDetailsNow(path: string, text: string): SvgDetailsAnswer | undefined {
  const known = kept.get(path);
  if (known?.text === text) return known.answer;
  // Asked in the background: a failure there is tried again at the next ask.
  svgDetailsFor(path, text).catch(() => undefined);
  return undefined;
}

/** Keep details already read (an upload's check reads them in the worker), so the view opens at once. */
export function keepSvgDetails(path: string, text: string, answer: SvgDetailsAnswer): void {
  kept.set(path, { text, answer, asked: Promise.resolve(answer) });
  version += 1;
  for (const listener of listeners) listener();
}

/** Forget every kept answer (a workspace switch; tests). */
export function forgetSvgDetails(): void {
  kept.clear();
  version += 1;
}
