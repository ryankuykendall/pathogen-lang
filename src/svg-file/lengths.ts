/**
 * Lengths and transforms as an SVG file writes them (docs/svg-import.md,
 * "Shapes").
 *
 * A length is a plain number in the file's own units, or a number with a unit.
 * A unit with a fixed size is converted as a browser converts it, to CSS's
 * pixels, which are the file's units: `1in` is 96, `1pt` is 96/72. A unit
 * that depends on something else (`%`, `em`, `ex`, and CSS's others) can't be
 * read without knowing that something, and is the caller's to refuse.
 */
import { IDENTITY, multiply, rotate, scale, skewX, skewY, translate } from './matrix';

import type { Matrix } from './matrix';

/** How many of the file's units one of each fixed unit is. */
const FIXED_UNITS: Record<string, number> = {
  '': 1,
  px: 1,
  pt: 96 / 72,
  pc: 16,
  mm: 96 / 25.4,
  cm: 96 / 2.54,
  in: 96,
};

/** The units a message lists as readable, in the docs' order. */
export const FIXED_UNITS_LIST = 'px, pt, pc, mm, cm or in';

const NUMBER = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?';
const LENGTH = new RegExp(`^[ \\t\\n\\r\\f]*(${NUMBER})([A-Za-z%]*)[ \\t\\n\\r\\f]*$`);
const NUMBER_ONLY = new RegExp(`^${NUMBER}$`);

export type Length =
  | { ok: true; value: number }
  /** `unit` is the unit written, lower case, when the text is a number with a unit that has no fixed size. */
  | { ok: false; unit: string | null };

/** Read a length. Not a length at all (`"wide"`, `""`, a number too large to hold) has `unit: null`. */
export function readLength(text: string): Length {
  const match = LENGTH.exec(text);
  if (!match) return { ok: false, unit: null };
  const number = Number(match[1]);
  if (!Number.isFinite(number)) return { ok: false, unit: null };
  const unit = match[2].toLowerCase();
  if (!Object.hasOwn(FIXED_UNITS, unit)) return { ok: false, unit };
  return { ok: true, value: number * FIXED_UNITS[unit] };
}

/** A plain number with no unit (`viewBox`'s four, an opacity), or `null`. */
export function readNumber(text: string): number | null {
  const trimmed = text.trim();
  if (!NUMBER_ONLY.test(trimmed)) return null;
  const number = Number(trimmed);
  return Number.isFinite(number) ? number : null;
}

const TRANSFORM_FUNCTION = /[ \t\n\r\f,]*([A-Za-z]+)[ \t\n\r\f]*\(([^()]*)\)/y;
const ONLY_SEPARATORS = /^[ \t\n\r\f,]*$/;
const SEPARATORS = /[ \t\n\r\f,]+/;

/**
 * A `transform="…"` attribute as one matrix: its functions applied left to
 * right, the first outermost, as SVG has it. `null` when it can't be read (a
 * name SVG doesn't have, the wrong count of numbers, something that isn't a
 * number). An empty attribute is no transform.
 */
export function readTransform(text: string): Matrix | null {
  let matrix: Matrix = IDENTITY;
  let at = 0;
  while (at < text.length) {
    TRANSFORM_FUNCTION.lastIndex = at;
    const match = TRANSFORM_FUNCTION.exec(text);
    if (!match) break;
    at = TRANSFORM_FUNCTION.lastIndex;
    const body = match[2].trim();
    const numbers: number[] = [];
    if (body !== '') {
      for (const part of body.split(SEPARATORS)) {
        const number = readNumber(part);
        if (number === null) return null;
        numbers.push(number);
      }
    }
    const n = numbers.length;
    let next: Matrix | null = null;
    switch (match[1]) {
      case 'matrix':
        if (n === 6) next = numbers as unknown as Matrix;
        break;
      case 'translate':
        if (n === 1 || n === 2) next = translate(numbers[0], numbers[1] ?? 0);
        break;
      case 'scale':
        if (n === 1 || n === 2) next = scale(numbers[0], numbers[1] ?? numbers[0]);
        break;
      case 'rotate':
        if (n === 1) next = rotate(numbers[0]);
        else if (n === 3) next = rotate(numbers[0], numbers[1], numbers[2]);
        break;
      case 'skewX':
        if (n === 1) next = skewX(numbers[0]);
        break;
      case 'skewY':
        if (n === 1) next = skewY(numbers[0]);
        break;
      default:
        break;
    }
    if (next === null) return null;
    matrix = multiply(matrix, next);
  }
  return ONLY_SEPARATORS.test(text.slice(at)) ? matrix : null;
}
