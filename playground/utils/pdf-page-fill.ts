// What the Export dialog says about the color that fills a PDF's page outside
// the artwork (docs/exporting.md, "Margins, bleed, and crop marks").
//
// The PDF's page is filled to the bleed edge with the workspace's Background
// before the drawing goes on top. A drawing that paints its own paper ends at
// the trim line, so the bleed is the Background, not the drawing's color: a
// poster on cream paper got a pale gray strip round it, and nothing in the
// dialog had said which color the bleed would be (part 8 of "A Kit and a
// Table", 2026-12-22).

import type { PdfLayout } from './pdf-page-layout.js';

/** The note, in the three pieces the dialog shows: words, the color with its swatch, words. */
export interface PageFillNote {
  before: string;
  /** The Background as the workspace holds it, or null when nothing is painted. */
  color: string | null;
  after: string;
}

/** Less than a thousandth of a point is rounding, not page. */
const EPSILON_PT = 0.001;

/** The note's second sentence, the same whatever is filled. */
const WHAT_TO_DO =
  'If your drawing has its own background color, set Background to match before you export: it’s in the inspector’s Canvas section.';

/**
 * The note for a page, or null when the artwork covers all of it (no bleed,
 * no margins, no letterboxing), so there is nothing the Background fills alone.
 *
 * @param painted false when the Background resolves to no paint at all (transparent, `none`).
 */
export function pageFillNote(layout: PdfLayout, background: string | undefined, painted: boolean): PageFillNote | null {
  const hasBleed = layout.bleed.w > layout.trim.w + EPSILON_PT;
  const pageShows =
    layout.content.w < layout.trim.w - EPSILON_PT || layout.content.h < layout.trim.h - EPSILON_PT;
  if (!hasBleed && !pageShows) return null;

  // "Bleed" is a print shop's word: the note says what it is. "The space
  // around your artwork" is the margins, and the bars beside artwork whose
  // shape isn't the page's.
  const filled = hasBleed && pageShows ? 'both' : hasBleed ? 'bleed' : 'space';
  if (!painted || !background) {
    const left = {
      both: 'the space around your artwork and the bleed, the strip a print shop trims off, are',
      bleed: 'the bleed, the strip a print shop trims off, is',
      space: 'the space around your artwork is',
    }[filled];
    return {
      before: `The workspace’s Background is transparent, so ${left} left as bare paper. ${WHAT_TO_DO}`,
      color: null,
      after: '',
    };
  }
  const subject = {
    both: 'The space around your artwork and the bleed, the strip a print shop trims off, are',
    bleed: 'The bleed, the strip a print shop trims off, is',
    space: 'The space around your artwork is',
  }[filled];
  return {
    before: `${subject} filled with the workspace’s Background, `,
    color: background,
    after: `. ${WHAT_TO_DO}`,
  };
}

/**
 * The sentence the size summary adds while the file's page is larger than
 * the trimmed page, or '' when they are the same.
 */
export function filePageSentence(layout: PdfLayout, ptPerUnit: number, unit: string): string {
  if (layout.pageW <= layout.trim.w + EPSILON_PT) return '';
  const round2 = (n: number): number => Math.round(n * 100) / 100;
  return ` With the bleed and crop marks, the file’s page is ${round2(layout.pageW / ptPerUnit)} × ${round2(layout.pageH / ptPerUnit)} ${unit}.`;
}
