// The worker keeps fonts by id (font files, build step 4a; note 109, decision 5):
// a font sent once with its bytes is kept, parsed once, and a later request names
// it by its id alone. One it doesn't hold (never sent, or let go) comes back as
// `missingFontIds`, with nothing compiled, so the page sends its bytes again.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { answerCompileRequest, heldFontIds, releaseHeldFonts } from '../src/compile-request';
import { ensureOpentype } from '../src/evaluator/font-provider';

import type { FontBuffer } from '../src/compile-request';

const INTER = readFileSync(join(__dirname, 'fixtures', 'fonts', 'Inter-Regular.ttf'));
const bytes = (): ArrayBuffer => INTER.buffer.slice(INTER.byteOffset, INTER.byteOffset + INTER.byteLength);
const GLYPH = [
  'let g = PathBlock.fromGlyph("A", #{ font-family: Inter-Regular; font-size: 48; });',
  'log(g.length);',
].join('\n');
const inter = (withBytes: boolean): FontBuffer => ({
  id: 'inter-400',
  family: 'Inter-Regular',
  weight: 400,
  style: 'normal',
  ...(withBytes ? { buffer: bytes() } : {}),
});

beforeAll(async () => {
  await ensureOpentype();
});
afterEach(() => releaseHeldFonts());

describe('fonts held by id', () => {
  it('a font sent with its bytes is kept; the next request names it alone and draws the same', async () => {
    const first = await answerCompileRequest({ id: 1, type: 'compile', source: GLYPH, fontBuffers: [inter(true)] });
    expect(first.success).toBe(true);
    expect(heldFontIds()).toEqual(['inter-400']);
    const second = await answerCompileRequest({ id: 2, type: 'compile', source: GLYPH, fontBuffers: [inter(false)] });
    expect(second.success).toBe(true);
    expect(JSON.stringify(second.result)).toBe(JSON.stringify(first.result));
  });

  it('an id the worker doesn’t hold: nothing is compiled, and the answer names it', async () => {
    const answer = await answerCompileRequest({ id: 3, type: 'compile', source: GLYPH, fontBuffers: [inter(false)] });
    expect([answer.success, answer.missingFontIds, answer.result]).toEqual([false, ['inter-400'], undefined]);
    expect(heldFontIds()).toEqual([]);
  });

  it('a font without an id is used for that request only, as before', async () => {
    const answer = await answerCompileRequest({
      id: 4,
      type: 'compile',
      source: GLYPH,
      fontBuffers: [{ family: 'Inter-Regular', weight: 400, style: 'normal', buffer: bytes() }],
    });
    expect(answer.success).toBe(true);
    expect(heldFontIds()).toEqual([]);
  });

  it('the font is what the glyph is drawn from: without it, the program says so', async () => {
    const answer = await answerCompileRequest({ id: 5, type: 'compile', source: GLYPH });
    expect([answer.success, answer.error?.includes('requires font data')]).toEqual([false, true]);
  });
});
