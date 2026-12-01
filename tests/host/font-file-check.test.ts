/**
 * The loader's checks on a font file's bytes, in one function every tool
 * shares (src/host/font-file-check.ts): the CLI and VS Code when an `@font`
 * line names a file, and a workspace when a font file is added (note 104,
 * decision 7; docs/workspace-files.md "Font files"). Its answer is the end of
 * the sentence each tool starts: `@font file "./fonts/a.ttf" ` in the loader,
 * `a.ttf ` for a file being added. Also the hash of bytes a font file is
 * stored under (src/workspace/files.ts).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ttfToWoff } from './font-bytes';
import { checkFontFile } from '../../src/host/font-file-check';
import { entryForBytes, entryForText, sha256Hex } from '../../src/workspace/files';

const root = join(__dirname, '../..');
const ttf = new Uint8Array(readFileSync(join(__dirname, '../fixtures/fonts/Inter-Regular.ttf')));
// fonts/Raleway/*.woff hold WOFF2 data (tests/host/font-bytes.ts).
const woff2 = new Uint8Array(readFileSync(join(root, 'fonts/Raleway/Raleway-Bold.woff')));
const ralewayTtf = new Uint8Array(readFileSync(join(root, 'fonts/Raleway/Raleway-Bold.ttf')));
const INCOMPLETE = 'is damaged or incomplete: its tables run past the end of the file.';

describe('checkFontFile', () => {
  it('passes a whole TrueType or WOFF file, to be read as it is', async () => {
    const woff = ttfToWoff(ttf);
    expect(await checkFontFile(ttf)).toEqual({ ok: true, kind: 'ttf', decodedBytes: ttf, decodedKind: 'ttf' });
    expect(await checkFontFile(woff)).toEqual({ ok: true, kind: 'woff', decodedBytes: woff, decodedKind: 'woff' });
  });

  it('refuses what the loader refuses, with the end of its message', async () => {
    const woff = ttfToWoff(ttf);
    const answers = await Promise.all(
      [
        new TextEncoder().encode('hello'),
        new TextEncoder().encode('ttcf....'),
        ttf.subarray(0, Math.floor(ttf.length / 2)),
        woff.subarray(0, woff.length - 100),
      ].map(async (bytes) => checkFontFile(bytes)),
    );
    expect(answers).toEqual([
      { ok: false, problem: 'is not a font file: expected TrueType (.ttf), OpenType (.otf), WOFF or WOFF2 data.' },
      { ok: false, problem: "is a font collection (.ttc), which isn't supported. Use a single .ttf or .otf file." },
      { ok: false, problem: INCOMPLETE },
      { ok: false, problem: INCOMPLETE },
    ]);
    // As an upload says it (docs/workspace-files.md "Font files").
    const cut = answers[2];
    expect(cut.ok ? '' : `Raleway-Bold.ttf ${cut.problem}`).toBe(
      'Raleway-Bold.ttf is damaged or incomplete: its tables run past the end of the file.',
    );
  });

  it('decodes a WOFF2 file when given a decoder, and checks the font inside', async () => {
    const ok = await checkFontFile(woff2, async () => ralewayTtf);
    expect(ok).toEqual({ ok: true, kind: 'woff2', decodedBytes: ralewayTtf, decodedKind: 'ttf' });
    const throws = await checkFontFile(woff2, async () => {
      throw new Error('Invalid WOFF2 header');
    });
    const notAFont = await checkFontFile(woff2, async () => new TextEncoder().encode('not a font'));
    const cutInside = await checkFontFile(woff2, async () => ralewayTtf.subarray(0, 4000));
    expect([throws, notAFont, cutInside]).toEqual([
      { ok: false, problem: 'is a damaged WOFF2 file: Invalid WOFF2 header' },
      { ok: false, problem: "is a damaged WOFF2 file: it didn't decode to a TrueType or OpenType font." },
      { ok: false, problem: INCOMPLETE },
    ]);
  });

  it('without a decoder (a server that only stores the file), checks a WOFF2 file by its header', async () => {
    expect(await checkFontFile(woff2)).toEqual({ ok: true, kind: 'woff2', decodedBytes: woff2, decodedKind: 'woff2' });
    expect(await checkFontFile(woff2.subarray(0, woff2.length - 1))).toEqual({ ok: false, problem: INCOMPLETE });
    expect(await checkFontFile(woff2.subarray(0, 20))).toEqual({ ok: false, problem: INCOMPLETE });
  });
});

describe('sha256Hex and entryForBytes', () => {
  // FIPS 180-2's example: SHA-256("abc").
  const ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

  it('hashes bytes as they are, and a text by its UTF-8 bytes', async () => {
    expect(await sha256Hex(new TextEncoder().encode('abc'))).toBe(ABC);
    expect(await sha256Hex('abc')).toBe(ABC);
  });

  it('a font file as a file entry: its hash and size as added', async () => {
    const entry = await entryForBytes(woff2);
    expect(entry.size).toBe(woff2.byteLength);
    expect(entry.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(entry.sha256).toBe(await sha256Hex(woff2));
    // A text's entry is unchanged.
    expect(await entryForText('abc')).toEqual({ sha256: ABC, size: 3 });
  });

  it('hashes a view of part of a buffer by its own bytes', async () => {
    const buffer = new TextEncoder().encode('xxabcxx');
    expect(await sha256Hex(buffer.subarray(2, 5))).toBe(ABC);
  });
});
