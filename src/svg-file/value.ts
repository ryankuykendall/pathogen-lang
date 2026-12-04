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
