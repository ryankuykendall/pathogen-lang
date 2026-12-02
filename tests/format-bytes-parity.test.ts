/**
 * One way to write a byte count (font files, step 6c, note 111). The
 * engine's formatBytes (src/format-bytes.ts) writes the editors' completion
 * detail, `font file · 139 KB`, in VS Code and the playground alike. The
 * playground's own copy (playground/utils/format-bytes.ts), which writes
 * sizes elsewhere on its pages (the font view's `TrueType font · 139 KB`),
 * can't import the engine's file, so this holds the two to the same answers.
 */
import { describe, expect, it } from 'vitest';

import { formatBytes as pageFormatBytes } from '../playground/utils/format-bytes';
import { formatBytes } from '../src/format-bytes';

describe('formatBytes, the engine’s and the playground’s', () => {
  it('give the same text for every count, edges included', () => {
    const counts = [
      -1,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      0,
      1,
      842,
      999,
      1000,
      9_949,
      9_950,
      97_864,
      138_748,
      999_499,
      999_500,
      1_000_000,
      9_949_999,
      9_950_000,
      20_971_520,
      52_428_800,
    ];
    // And a spread between them.
    for (let n = 1; n < 60_000_000; n = Math.ceil(n * 1.37) + 7) counts.push(n);
    expect(counts.map(formatBytes)).toEqual(counts.map(pageFormatBytes));
    expect([97_864, 138_748, 20_971_520].map(formatBytes)).toEqual(['98 KB', '139 KB', '21 MB']);
  });
});
