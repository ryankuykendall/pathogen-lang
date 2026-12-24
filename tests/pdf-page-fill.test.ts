import { describe, it, expect } from 'vitest';

import { filePageSentence, pageFillNote } from '../playground/utils/pdf-page-fill.js';
import { computePdfLayout } from '../playground/utils/pdf-page-layout.js';

const PT_PER_CM = 72 / 2.54;
const WHAT_TO_DO =
  'If your drawing has its own background color, set Background to match before you export: it’s in the inspector’s Canvas section.';

/** An A3 poster, 297 × 420 units, as part 8 of "A Kit and a Table" exports it. */
function poster(over: { margin?: number; printPrep?: boolean; mode?: 'match' | 'preset'; presetId?: string } = {}) {
  return computePdfLayout({
    mode: over.mode ?? 'match',
    presetId: over.presetId,
    width: 29.7,
    height: 42,
    unit: 'cm',
    margin: over.margin ?? 0,
    printPrep: over.printPrep ?? true,
    svgWidth: 297,
    svgHeight: 420,
  });
}

describe('the Export dialog’s note on the page’s fill', () => {
  it('names the Background as the bleed’s color, says what a bleed is, and where to change it', () => {
    const note = pageFillNote(poster(), '#f5f5f5', true)!;
    expect(note.before).toBe('The bleed, the strip a print shop trims off, is filled with the workspace’s Background, ');
    expect(note.color).toBe('#f5f5f5');
    expect(note.after).toBe(`. ${WHAT_TO_DO}`);
  });

  it('says nothing when the artwork covers the whole page', () => {
    expect(pageFillNote(poster({ printPrep: false }), '#f5f5f5', true)).toBeNull();
  });

  it('names the space around the artwork when there are margins and no bleed', () => {
    const note = pageFillNote(poster({ printPrep: false, margin: 1 }), 'oklch(96% 0.01 90)', true)!;
    expect(note.before).toBe('The space around your artwork is filled with the workspace’s Background, ');
    expect(note.color).toBe('oklch(96% 0.01 90)');
    expect(note.after).toBe(`. ${WHAT_TO_DO}`);
  });

  it('names both when the page has a bleed and margins', () => {
    const note = pageFillNote(poster({ margin: 1 }), '#f5f5f5', true)!;
    expect(note.before).toBe(
      'The space around your artwork and the bleed, the strip a print shop trims off, are filled with the workspace’s Background, ',
    );
  });

  it('counts the bars beside artwork that doesn’t fill a preset page, with no margins', () => {
    // 297 × 420 units on US Letter: the page's shape isn't the artwork's.
    const note = pageFillNote(poster({ printPrep: false, mode: 'preset', presetId: 'letter' }), '#f5f5f5', true)!;
    expect(note.before).toBe('The space around your artwork is filled with the workspace’s Background, ');
  });

  it('says the paper is left bare when the Background paints nothing, and still what to do', () => {
    const note = pageFillNote(poster(), 'transparent', false)!;
    expect(note.before).toBe(
      `The workspace’s Background is transparent, so the bleed, the strip a print shop trims off, is left as bare paper. ${WHAT_TO_DO}`,
    );
    expect(note.color).toBeNull();
    expect(note.after).toBe('');
    expect(pageFillNote(poster({ margin: 1 }), undefined, false)!.before).toBe(
      `The workspace’s Background is transparent, so the space around your artwork and the bleed, the strip a print shop trims off, are left as bare paper. ${WHAT_TO_DO}`,
    );
    expect(pageFillNote(poster({ printPrep: false, margin: 1 }), 'none', false)!.before).toBe(
      `The workspace’s Background is transparent, so the space around your artwork is left as bare paper. ${WHAT_TO_DO}`,
    );
  });
});

describe('the size summary’s sentence on the file’s page', () => {
  it('gives the file’s page with the bleed and crop marks', () => {
    // The part 8 PDF measured 315.7 × 438.7 mm.
    expect(filePageSentence(poster(), PT_PER_CM, 'cm')).toBe(
      ' With the bleed and crop marks, the file’s page is 31.57 × 43.87 cm.',
    );
  });

  it('adds nothing when the file’s page is the trimmed page', () => {
    expect(filePageSentence(poster({ printPrep: false, margin: 1 }), PT_PER_CM, 'cm')).toBe('');
  });
});
