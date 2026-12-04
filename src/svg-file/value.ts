/**
 * An imported SVG file as the values a program holds (docs/svg-import.md "The
 * document", "An element"): the document `import plate from "./art/plate.svg"`
 * binds, and the elements its selectors find.
 *
 * Both are thin: the reading is `SvgDocument`'s, done once per text of the
 * file, and these say which document and which element. The evaluator gives
 * them their members (src/evaluator/svg-values.ts).
 */
import { SvgDocument } from './document';
import { SvgFileError } from './xml';
import { fileLabel } from '../module-messages';

import type { SvgElement } from './xml';

export interface SvgDocumentValue {
  type: 'SvgDocumentValue';
  document: SvgDocument;
  /** Project path: `/art/plate.svg`. */
  path: string;
  /** The file as messages name it: `art/plate.svg`. */
  label: string;
  /** One value per element, however often a selector finds it: so two finds of one element are equal. */
  elements: WeakMap<SvgElement, SvgElementValue>;
}

export interface SvgElementValue {
  type: 'SvgElementValue';
  owner: SvgDocumentValue;
  element: SvgElement;
}

export type SvgValue = SvgDocumentValue | SvgElementValue;

export function isSvgDocumentValue(value: unknown): value is SvgDocumentValue {
  return typeof value === 'object' && value !== null && (value as { type?: unknown }).type === 'SvgDocumentValue';
}

export function isSvgElementValue(value: unknown): value is SvgElementValue {
  return typeof value === 'object' && value !== null && (value as { type?: unknown }).type === 'SvgElementValue';
}

/** The value for an element of this document: the same one each time it's asked for. */
export function elementValue(owner: SvgDocumentValue, element: SvgElement): SvgElementValue {
  const known = owner.elements.get(element);
  if (known) return known;
  const value: SvgElementValue = { type: 'SvgElementValue', owner, element };
  owner.elements.set(element, value);
  return value;
}

/** A file's text read as an SVG document, or why it can't be. */
export type SvgReadResult =
  | { ok: true; value: SvgDocumentValue }
  /** `line` and `column` are absent when the mistake is the whole file's (`isn't an SVG file`). */
  | { ok: false; message: string; line?: number; column?: number };

/**
 * Why a workspace leaves an SVG file out as it comes in (an upload, a project
 * or a `.zip`), or null when it reads (docs/workspace-files.md "SVG files"):
 * what an import of the file would say, without the file's name, so the
 * sentence starts with it: `notes.svg` + ` ` + `isn't an SVG file: its first
 * element is <html>, not <svg>.`, or `plate.svg` + ` ` + `line 4, col 3: </g>
 * closes a <path> that's still open.`
 *
 * It is the import's own reading, so a file that comes in is one an import
 * reads. A mistake inside a shape (path data, a length) isn't one: the file
 * comes in, and the import says so when that shape is read.
 */
export function svgFileProblem(text: string): string | null {
  let read: SvgReadResult;
  try {
    read = readSvgFile(text, '/file.svg');
  } catch {
    // The reader gives its own error for every file it's been tried on (tests run damaged
    // copies of real files through it). Whatever else it might throw, an upload hears a reason.
    return "can't be read as an SVG file.";
  }
  return read.ok ? null : svgReadProblem(read);
}

/** A read that failed, as the words that follow the file's name: `line 4, col 3: …`, or `isn't an SVG file: …`. */
export function svgReadProblem(read: Extract<SvgReadResult, { ok: false }>): string {
  if (read.line === undefined) return read.message;
  return `line ${read.line}${read.column === undefined ? '' : `, col ${read.column}`}: ${read.message}`;
}

/** Read an SVG file's text. `path` is its project path, which its messages and its values carry. */
export function readSvgFile(text: string, path: string): SvgReadResult {
  try {
    const document = new SvgDocument(text);
    return {
      ok: true,
      value: { type: 'SvgDocumentValue', document, path, label: fileLabel(path), elements: new WeakMap() },
    };
  } catch (err) {
    if (!(err instanceof SvgFileError)) throw err;
    return { ok: false, message: err.text, line: err.line, column: err.column };
  }
}
