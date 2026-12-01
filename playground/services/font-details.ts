// A workspace's font files' details on the page (font files, note 110): what
// the font view and the font pickers show (the font's own name, style,
// weight, characters, license), read in the font worker, never on the page,
// and kept by the file's hash for the session: a hash's bytes never change,
// so neither do its details.

import { fontWorker } from './compiler-worker.js';

import type { FontDetailsAnswer } from './compiler-worker.js';

export type { FontDetailsAnswer } from './compiler-worker.js';
export type FontFileDetails = Extract<FontDetailsAnswer, { ok: true }>['details'];

const kept = new Map<string, Promise<FontDetailsAnswer>>();

/**
 * A font file's details by its hash: kept, or its bytes read with `read` and
 * looked at in the worker. A read or a worker that fails is tried again the
 * next time it's asked; a file the loader refuses keeps its answer.
 */
export async function fontDetailsFor(
  sha256: string,
  read: () => Promise<Uint8Array>,
  look: (bytes: Uint8Array) => Promise<FontDetailsAnswer> = async (bytes) => fontWorker.fontDetails(bytes),
): Promise<FontDetailsAnswer> {
  let answer = kept.get(sha256);
  if (!answer) {
    answer = read().then(look);
    kept.set(sha256, answer);
    answer.catch(() => {
      if (kept.get(sha256) === answer) kept.delete(sha256);
    });
  }
  return answer;
}

/** Keep details already read (an upload's check reads them in the worker), so the view opens at once. */
export function keepFontDetails(sha256: string, answer: FontDetailsAnswer): void {
  kept.set(sha256, Promise.resolve(answer));
}

/** The details if they're kept and read already; null otherwise. For a list that shows what it has. */
export function keptFontDetails(sha256: string): Promise<FontDetailsAnswer> | null {
  return kept.get(sha256) ?? null;
}

/** Forget every kept answer (tests). */
export function forgetFontDetails(): void {
  kept.clear();
}
