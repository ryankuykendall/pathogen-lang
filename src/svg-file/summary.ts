/**
 * What an editor needs to know of an SVG file (docs/svg-import.md "In the
 * editor"): its ids and classes with what each one is, for completion inside
 * `querySelector("…")` and the "has no element with the id" underline, and
 * its `viewBox` and shape count for hover on the import's name. And what a
 * workspace's SVG view shows of it (docs/workspace-files.md "SVG files").
 *
 * A summary is plain data: numbers and lists of text. So it can be handed to
 * an editor that never has the file's tree (a page whose worker read the
 * file), and worked out here from a document where there is one. Either way
 * the editors read one thing (`svgSummaryOf`).
 */
import { SHAPE_NAMES } from './document';
import { readSvgFile, svgReadProblem } from './value';
import { getAttribute } from './xml';

import type { Box, SvgDocument } from './document';
import type { SvgDocumentValue } from './value';
import type { SvgElement } from './xml';

/**
 * Lists of text and numbers, side by side, and no objects: a file with an id
 * on every shape has tens of thousands, and a worker posts this to a page.
 */
export interface SvgFileSummary {
  /** The file's `viewBox`, or the one its `width` and `height` give; `null` with neither. */
  viewBox: Box | null;
  /** How many shape elements the file holds: `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`. */
  shapes: number;
  /** Every id, in the file's order. Two elements with one id count once. */
  ids: string[];
  /** Each id's element, in the order of `ids`: `rect`, `g`, `text`. */
  idTags: string[];
  /** For each id, how many shape elements are inside it when it's a `<g>`; -1 for any other element. */
  idShapes: number[];
  /** Every class an element has, each once, in the order the file first uses it. */
  classes: string[];
  /** For each class, how many elements have it. */
  classCounts: number[];
  /** For each class, its elements' name when they all share one (`circle`); '' when they're a mix. */
  classTags: string[];
}

/** An id or a class of the file, with what it is: what to query. */
export type SvgNamedElement =
  | {
      kind: 'id';
      name: string;
      /** The selector that finds it in a double-quoted `querySelector("…")`, or null when it has no plain one. */
      selector: string | null;
      /** The element's name: `rect`, `g`, `text`. */
      tag: string;
      /** For a `<g>`: how many shape elements are inside it. */
      shapes?: number;
    }
  | {
      kind: 'class';
      name: string;
      selector: string | null;
      /** How many elements have the class. */
      count: number;
      /** Their name when they all share one (`circle`); null when they're a mix. */
      tag: string | null;
    };

/**
 * What a workspace's SVG view shows of a file, beside its picture and its
 * text: the editors' summary, its size as written, its shapes by kind, and its
 * ids and classes with what each one is. Plain data, as the summary is.
 */
export interface SvgFileDetails extends SvgFileSummary {
  /** The file's `width` and `height` as written (`210mm`), or null. */
  width: string | null;
  height: string | null;
  /** How many of each shape element, in the order the file first uses each: `[['rect', 1], ['circle', 5]]`. */
  shapesByTag: [tag: string, count: number][];
  /** The ids, then the classes, each in the file's order: at most `SVG_VIEW_NAMES` of them. */
  named: SvgNamedElement[];
  /** How many more ids and classes the file has than `named` holds. */
  namedLeftOut: number;
}

/**
 * How many ids and classes a file's details list as things to click. A
 * drawing has tens; an export with an id on every shape has tens of
 * thousands, which a view can't show as buttons.
 */
export const SVG_VIEW_NAMES = 200;

/** A name `#name` or `.name` can write with nothing escaped. */
const PLAIN_NAME = /^-?[A-Za-z_][-\w]*$/;

/**
 * The selector for an id inside a `querySelector("…")` whose string is in
 * `quote`: `#name`, or for one that can't follow `#` (Figma's `Frame 1`) the
 * attribute form in the other quote. Null for a name with a quote, a
 * backslash or a line break in it: there's no plain way to write it in a
 * one-line string.
 */
export function idSelector(id: string, quote: '"' | "'" = '"'): string | null {
  if (PLAIN_NAME.test(id)) return `#${id}`;
  if (/['"\\\n\r]/.test(id)) return null;
  const inner = quote === '"' ? "'" : '"';
  return `[id=${inner}${id}${inner}]`;
}

/** The selector for a class: `.name`, or null for one that can't follow a dot. */
export function classSelector(name: string): string | null {
  return PLAIN_NAME.test(name) ? `.${name}` : null;
}

const count = (n: number): string => n.toLocaleString('en-US');

/** An element's kind in words: `g` is a group; any other is its own name. */
function tagWord(tag: string, n: number): string {
  const one = tag === 'g' ? 'group' : tag;
  if (n === 1) return one;
  return /(s|x|ch)$/.test(one) ? `${one}es` : `${one}s`;
}

/**
 * What an id or a class is, in a few words, beside its selector: `group · 5
 * shapes`, `rect`, `4 circles`. A class on elements of several kinds counts
 * them as elements. The SVG view's chips and the editors' completion list
 * say the same (mockups v1, screens 1a and 2a).
 */
export function svgNamedNote(item: SvgNamedElement): string {
  if (item.kind === 'class') {
    return `${count(item.count)} ${tagWord(item.tag === null ? 'element' : item.tag, item.count)}`;
  }
  if (item.shapes === undefined) return tagWord(item.tag, 1);
  return `group · ${count(item.shapes)} ${item.shapes === 1 ? 'shape' : 'shapes'}`;
}

/** The id at `index` of a summary, as a thing to query. `quote` is the string's own, for an id that needs the attribute form. */
export function namedId(summary: SvgFileSummary, index: number, quote: '"' | "'" = '"'): SvgNamedElement {
  const tag = summary.idTags[index];
  const shapes = summary.idShapes[index];
  return {
    kind: 'id',
    name: summary.ids[index],
    selector: idSelector(summary.ids[index], quote),
    tag,
    ...(shapes >= 0 ? { shapes } : {}),
  };
}

/** The class at `index` of a summary, as a thing to query. */
export function namedClass(summary: SvgFileSummary, index: number): SvgNamedElement {
  const name = summary.classes[index];
  return {
    kind: 'class',
    name,
    selector: classSelector(name),
    count: summary.classCounts[index],
    tag: summary.classTags[index] === '' ? null : summary.classTags[index],
  };
}

/** Everything one walk of the tree finds: the summary, and the shapes by kind for the details. */
function walk(document: SvgDocument): { summary: SvgFileSummary; shapesByTag: [string, number][] } {
  // Every element in the file's order, each before what's inside it. A stack, not
  // recursion: a file nests up to its limit, and this must never be what overflows.
  const inOrder: SvgElement[] = [];
  const waiting: SvgElement[] = [document.root];
  while (waiting.length > 0) {
    const element = waiting.pop()!;
    inOrder.push(element);
    for (let i = element.children.length - 1; i >= 0; i--) waiting.push(element.children[i]);
  }
  // Shapes inside each element: counted from the last element back, so each has its children's counts.
  const inside = new Map<SvgElement, number>();
  for (let i = inOrder.length - 1; i >= 0; i--) {
    const element = inOrder[i];
    const own = (inside.get(element) ?? 0) + (SHAPE_NAMES.has(element.name) ? 1 : 0);
    if (element.parent) inside.set(element.parent, (inside.get(element.parent) ?? 0) + own);
  }
  let shapes = 0;
  const byTag = new Map<string, number>();
  const byClass = new Map<string, { count: number; tag: string }>();
  for (const element of inOrder) {
    if (SHAPE_NAMES.has(element.name)) {
      shapes++;
      byTag.set(element.name, (byTag.get(element.name) ?? 0) + 1);
    }
    const written = getAttribute(element, 'class');
    if (written !== undefined) {
      // A class written twice on one element counts once.
      for (const name of new Set(written.split(/[ \t\n\r\f]+/))) {
        if (name !== '') {
          const known = byClass.get(name);
          if (!known) byClass.set(name, { count: 1, tag: element.name });
          else byClass.set(name, { count: known.count + 1, tag: known.tag === element.name ? known.tag : '' });
        }
      }
    }
  }
  const ids: string[] = [];
  const idTags: string[] = [];
  const idShapes: number[] = [];
  for (const [id, element] of document.tree.ids) {
    ids.push(id);
    idTags.push(element.name);
    idShapes.push(element.name === 'g' ? (inside.get(element) ?? 0) : -1);
  }
  const classes = [...byClass.keys()];
  return {
    summary: {
      viewBox: document.viewBox(),
      shapes,
      ids,
      idTags,
      idShapes,
      classes,
      classCounts: classes.map((name) => byClass.get(name)!.count),
      classTags: classes.map((name) => byClass.get(name)!.tag),
    },
    shapesByTag: [...byTag],
  };
}

/** A file's summary, worked out by one walk of its tree. */
export function summarizeSvg(document: SvgDocument): SvgFileSummary {
  return walk(document).summary;
}

/** A file's details, worked out by one walk of its tree. */
export function svgDetailsOf(document: SvgDocument): SvgFileDetails {
  const { summary, shapesByTag } = walk(document);
  const named: SvgNamedElement[] = [];
  for (let i = 0; i < summary.ids.length && named.length < SVG_VIEW_NAMES; i++) named.push(namedId(summary, i));
  for (let i = 0; i < summary.classes.length && named.length < SVG_VIEW_NAMES; i++) named.push(namedClass(summary, i));
  return {
    ...summary,
    width: document.size('width'),
    height: document.size('height'),
    shapesByTag,
    named,
    namedLeftOut: summary.ids.length + summary.classes.length - named.length,
  };
}

/** A file's details, or why it can't be read (`svgFileProblem`'s words, to follow the file's name). */
export type SvgDetailsAnswer = { ok: true; details: SvgFileDetails } | { ok: false; problem: string };

/** The last few texts read for their details: a worker is asked again for a file it has just read. */
const DETAILS_KEPT = 8;
const detailsByText = new Map<string, SvgDetailsAnswer>();

/**
 * An SVG file's details from its text: what a worker answers a page that
 * shows the file, or builds its editors' graph, without reading it there
 * (note 118, decisions 6 and 7). Never throws: a file that can't be read
 * answers why.
 */
export function readSvgDetails(text: string): SvgDetailsAnswer {
  const known = detailsByText.get(text);
  if (known) return known;
  let answer: SvgDetailsAnswer;
  try {
    const read = readSvgFile(text, '/file.svg');
    answer = read.ok
      ? { ok: true, details: svgDetailsOf(read.value.document) }
      : { ok: false, problem: svgReadProblem(read) };
  } catch {
    answer = { ok: false, problem: "can't be read as an SVG file." };
  }
  if (detailsByText.size >= DETAILS_KEPT) detailsByText.delete(detailsByText.keys().next().value!);
  detailsByText.set(text, answer);
  return answer;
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
