// The words an SVG file's view shows (SVG import, mockups v1 screen 1a;
// docs/workspace-files.md "SVG files"): its size, its shapes by kind, and what
// each id and class is. Pure, so the wording is tested without a DOM
// (tests/playground-svg-file-view.test.ts); components/svg-file-view.ts draws it.

import type { SvgFileDetails } from '../services/compiler-worker.js';

type Named = SvgFileDetails['named'][number];

const count = (n: number): string => n.toLocaleString('en-US');

/** An element's kind in words: `g` is a group; any other is its own name. */
function tagWord(tag: string, n: number): string {
  const one = tag === 'g' ? 'group' : tag;
  if (n === 1) return one;
  return /(s|x|ch)$/.test(one) ? `${one}es` : `${one}s`;
}

/** `7: 1 rect, 5 circles, 1 path`; one kind alone is `3 circles`; none is `none`. */
export function shapesLine(total: number, byTag: SvgFileDetails['shapesByTag']): string {
  if (total === 0) return 'none';
  const kinds = byTag.map(([tag, n]) => `${count(n)} ${tagWord(tag, n)}`);
  return kinds.length === 1 ? kinds[0] : `${count(total)}: ${kinds.join(', ')}`;
}

/** `210mm × 120mm`, as the file writes them; one alone says which it is; neither is null. */
export function sizeLine(width: string | null, height: string | null): string | null {
  if (width !== null && height !== null) return `${width} × ${height}`;
  if (width !== null) return `${width} wide`;
  if (height !== null) return `${height} high`;
  return null;
}

/** `0 0 210 120`, to two decimals; null for a file with none. */
export function viewBoxLine(viewBox: SvgFileDetails['viewBox']): string | null {
  if (!viewBox) return null;
  return [viewBox.x, viewBox.y, viewBox.width, viewBox.height].map((n) => String(Number(n.toFixed(2)))).join(' ');
}

/**
 * What an id or a class is, beside its selector: `group · 5 shapes`, `rect`,
 * `4 circles`. The engine's words (svgNamedNote), so the view's chips and the
 * editor's completion list say the same.
 */
export function namedNote(item: Named): string {
  return window.PathogenLang.svgNamedNote(item);
}

/** The line that imports the file from a program at the top of the workspace: `import plate from "./art/plate.svg";`. */
export function importLine(path: string, suggestedName: (written: string) => string): string {
  return `import ${suggestedName(path)} from "./${path}";`;
}
