// A font file's details, read from the file (font files, note 110): what the
// playground's font view and pickers show. The loader's check comes first, so
// a file the CLI refuses gives its problem; the worker's requests answer the
// same, and decode a WOFF2 file without touching the caller's bytes.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';
import { decompress } from 'woff2-encoder';

import { withTableZeroed } from './host/font-bytes';
import { answerFontRequest, importScriptsDecoder } from '../src/font-request';
import { fontFileDetails } from '../src/host/font-details';
import { FONT_TABLES_UNREADABLE } from '../src/host/font-tables';

const ROOT = join(__dirname, '..');
const RALEWAY_BOLD = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Bold.ttf')));
const RALEWAY_WOFF2 = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Regular.woff')));
const INCONSOLATA = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Inconsolata', 'Inconsolata-Regular.ttf')));
const decode = async (bytes: Uint8Array): Promise<Uint8Array> => new Uint8Array(await decompress(bytes));

describe('fontFileDetails', () => {
  it('Raleway Bold: its own name, style and weight, 936 characters in their scripts, version, license', async () => {
    const answer = await fontFileDetails(RALEWAY_BOLD);
    expect(answer.ok).toBe(true);
    if (!answer.ok) return;
    const { details } = answer;
    expect([details.kind, details.family, details.style, details.weight, details.characterCount]).toEqual([
      'ttf',
      'Raleway',
      'Bold',
      700,
      936,
    ]);
    expect(details.scripts.map((s) => s.name).slice(0, 3)).toEqual(['Latin', 'Cyrillic', 'Greek']);
    expect(details.scripts.every((s) => s.name !== 'Common' && s.name !== 'Inherited')).toBe(true);
    expect(details.version).toMatch(/^\d+\.\d+$/);
    expect(details.licenseUrl).toMatch(/scripts\.sil\.org\/OFL|openfontlicense\.org/i);
  });

  it('a WOFF2 file: its own kind, the details of the font inside; without a decoder, it says it can’t', async () => {
    // This repository's Raleway-Regular.woff holds Raleway's Thin cut: the details say what the file is.
    const answer = await fontFileDetails(RALEWAY_WOFF2, decode);
    expect(answer.ok && [answer.details.kind, answer.details.family, answer.details.weight]).toEqual([
      'woff2',
      'Raleway Thin',
      100,
    ]);
    expect(await fontFileDetails(RALEWAY_WOFF2)).toEqual({
      ok: false,
      problem: "is a WOFF2 file, and this tool can't decode one to read it.",
    });
  });

  it('a file the CLI refuses gives the CLI’s problem, never details', async () => {
    expect(await fontFileDetails(new TextEncoder().encode('module;\n'))).toEqual({
      ok: false,
      problem: 'is not a font file: expected TrueType (.ttf), OpenType (.otf), WOFF or WOFF2 data.',
    });
    expect(await fontFileDetails(RALEWAY_BOLD.slice(0, 2000))).toEqual({
      ok: false,
      problem: 'is damaged or incomplete: its tables run past the end of the file.',
    });
  });

  it('a font whose tables the reader refuses gives the @font check’s words, not the reader’s (note 114)', async () => {
    for (const tag of ['maxp', 'GDEF']) {
      expect(await fontFileDetails(withTableZeroed(RALEWAY_BOLD, tag)), tag).toEqual({
        ok: false,
        problem: FONT_TABLES_UNREADABLE,
      });
    }
  });

  it('a monospace font: its own details', async () => {
    const answer = await fontFileDetails(INCONSOLATA);
    expect(answer.ok && [answer.details.family, answer.details.style, answer.details.weight]).toEqual([
      'Inconsolata',
      'Regular',
      400,
    ]);
  });
});

describe('the worker’s font requests', () => {
  it('fontDetails answers the details; decodeWoff2 the font inside, the bytes asked about left whole', async () => {
    const decoderFor = () => decode;
    const details = await answerFontRequest({ id: 1, type: 'fontDetails', bytes: RALEWAY_BOLD }, decoderFor);
    expect(details.success && details.type === 'fontDetails' && details.answer.ok).toBe(true);
    const copy = RALEWAY_WOFF2.slice();
    const decoded = await answerFontRequest({ id: 2, type: 'decodeWoff2', bytes: copy }, decoderFor);
    expect(decoded.success && decoded.type === 'decodeWoff2' && [...decoded.bytes.slice(0, 4)]).toEqual([0, 1, 0, 0]);
    expect(copy).toEqual(RALEWAY_WOFF2);
  });

  it('checkFontTables answers null for a font the reader reads, the CLI’s words for one it refuses (note 114)', async () => {
    const none = () => undefined;
    const answers = await Promise.all(
      [RALEWAY_BOLD, withTableZeroed(RALEWAY_BOLD, 'maxp')].map(async (bytes, id) =>
        answerFontRequest({ id, type: 'checkFontTables', bytes }, none),
      ),
    );
    expect(answers).toEqual([
      { id: 0, type: 'checkFontTables', success: true, problem: null },
      { id: 1, type: 'checkFontTables', success: true, problem: FONT_TABLES_UNREADABLE },
    ]);
  });

  it('a decode with no decoder fails with why; a WOFF2 file’s details without one say the tool can’t read it', async () => {
    const none = () => undefined;
    expect(await answerFontRequest({ id: 3, type: 'decodeWoff2', bytes: RALEWAY_WOFF2 }, none)).toEqual({
      id: 3,
      type: 'decodeWoff2',
      success: false,
      error: 'no WOFF2 decoder',
    });
  });

  it('the classic worker’s decoder is loaded once, by the address the page gives', () => {
    const loaded: string[] = [];
    const scope: Parameters<typeof importScriptsDecoder>[0] = {
      importScripts: (url) => {
        loaded.push(url);
        scope.PathogenWoff2 = { default: decode };
      },
    };
    const decoderFor = importScriptsDecoder(scope);
    expect(decoderFor(undefined)).toBeUndefined();
    expect(decoderFor('/vendor/woff2-decompress.iife.js')).toBe(decode);
    expect(decoderFor('/vendor/woff2-decompress.iife.js')).toBe(decode);
    expect(loaded).toEqual(['/vendor/woff2-decompress.iife.js']);
  });
});
