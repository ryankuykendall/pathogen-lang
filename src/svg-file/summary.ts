/**
 * What an editor needs to know of an SVG file (docs/svg-import.md "In the
 * editor"): its ids and classes, for completion inside `querySelector("…")`
 * and the "has no element with the id" underline, and its `viewBox` and shape
 * count for hover on the import's name.
 *
 * A summary is plain data: numbers and lists of text. So it can be handed to
 * an editor that never has the file's tree (a page whose worker read the
 * file), and worked out here from a document where there is one. Either way
 * the editors read one thing (`svgSummaryOf`).
 */
import { SHAPE_NAMES } from './document';
import { getAttribute } from './xml';

import type { Box, SvgDocument } from './document';
import type { SvgDocumentValue } from './value';
import type { SvgElement } from './xml';

export interface SvgFileSummary {
  /** The file's `viewBox`, or the one its `width` and `height` give; `null` with neither. */
  viewBox: Box | null;
  /** How many shape elements the file holds: `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`. */
  shapes: number;
  /** Every id, in the file's order. Two elements with one id count once. */
  ids: string[];
  /** Every class an element has, each once, in the order the file first uses it. */
  classes: string[];
}

/** A file's summary, worked out by one walk of its tree. */
export function summarizeSvg(document: SvgDocument): SvgFileSummary {
  const classes = new Set<string>();
  let shapes = 0;
  // A stack, not recursion: a file nests up to its limit, and this must never be what overflows.
  const waiting: SvgElement[] = [document.root];
  while (waiting.length > 0) {
    const element = waiting.pop()!;
    if (SHAPE_NAMES.has(element.name)) shapes++;
    const written = getAttribute(element, 'class');
    if (written !== undefined) {
      for (const name of written.split(/[ \t\n\r\f]+/)) if (name !== '') classes.add(name);
    }
    // Pushed last first, so elements come off in the file's order.
    for (let i = element.children.length - 1; i >= 0; i--) waiting.push(element.children[i]);
  }
  return { viewBox: document.viewBox(), shapes, ids: [...document.tree.ids.keys()], classes: [...classes] };
}

/** Summaries by document: a document never changes, and an editor asks on every keystroke. */
const summaries = new WeakMap<SvgDocument, SvgFileSummary>();

/** The summary of a document a program imported, worked out once. */
export function svgSummaryOf(value: SvgDocumentValue): SvgFileSummary {
  let summary = summaries.get(value.document);
  if (!summary) {
    summary = summarizeSvg(value.document);
    summaries.set(value.document, summary);
  }
  return summary;
}
