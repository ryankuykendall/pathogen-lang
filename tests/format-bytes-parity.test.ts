/**
 * One way to write a byte count (font files, step 6c, note 111). The
 * engine's formatBytes (src/format-bytes.ts) writes the editors' completion
 * detail, `font file · 139 KB`, in VS Code and the playground alike. The
 * playground's own copy (playground/utils/format-bytes.ts), which writes
 * sizes elsewhere on its pages (the font view's `TrueType font · 139 KB`),
 * can't import the engine's file, so this holds the two to the same answers.
 */
import { describe, expect, it } from 'vitest';

import { formatBytes as pageFormatBytes, utf8Length as pageUtf8Length } from '../playground/utils/format-bytes';
import { formatBytes, utf8Length } from '../src/format-bytes';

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

describe('utf8Length, the engine’s and the playground’s (YAML import, step 3)', () => {
  it('count what TextEncoder writes, for each width of character and a lone surrogate', () => {
    const lone = String.fromCharCode(0xd83d);
    const texts = [
      '',
      'radius: 4',
      'é',
      'é'.repeat(3),
      '€ 4',
      String.fromCodePoint(0x1f527),
      `a${lone}`,
      `${lone}b`,
      `${lone}é`,
      `${lone}${lone}`,
      `${lone}bbb`,
    ];
    // And one past the playground's long-text cache, which keeps a long text's count.
    texts.push('ü'.repeat(70_000));
    const encoded = texts.map((t) => new TextEncoder().encode(t).length);
    expect(texts.map(utf8Length)).toEqual(encoded);
    expect(texts.map(pageUtf8Length)).toEqual(encoded);
  });
});
