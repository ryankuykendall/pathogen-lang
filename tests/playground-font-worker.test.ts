// @vitest-environment jsdom
//
// Font files' details and WOFF2 decodes in the font worker (font files, step
// 5a; note 110). The page sends a copy of a font's bytes (transferred), never
// the array it keeps; the worker answers the details or the decoded font. With
// no worker, the page answers itself. The details are kept by hash. A
// workspace's WOFF2 font is decoded there for the compile, not on the page.
//
// The worker here is the engine's own answerFontRequest behind postMessage's
// structured clone, transfers included (a transferred buffer is detached).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { withTableZeroed } from './host/font-bytes';
import { answerFontRequest, isFontRequest } from '../src/font-request';
import { FONT_TABLES_UNREADABLE } from '../src/host/font-tables';

import type { FontRequest } from '../src/font-request';

const ROOT = join(__dirname, '..');
const RALEWAY_BOLD = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Bold.ttf')));
/** Raleway Bold whose maxp the font reader refuses: its table directory is sound (step 6a). */
const RALEWAY_UNREADABLE = withTableZeroed(RALEWAY_BOLD, 'maxp');
const RALEWAY_WOFF2 = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Regular.woff')));
// The decoder itself is Node's to test (tests/font-details.test.ts) and the browser's (5a's
// dev-stack check): under jsdom, Emscripten's decoder takes another path and refuses the bytes.
// Here the worker's decode is a stand-in that checks what it was given: this file tests where
// the bytes go, not the decoding.
const decode = async (bytes: Uint8Array): Promise<Uint8Array> => {
  if (bytes.length !== RALEWAY_WOFF2.length || bytes.some((b, i) => b !== RALEWAY_WOFF2[i])) {
    throw new Error('the decoder was given other bytes');
  }
  return RALEWAY_BOLD.slice();
};

const loadEngine = async () => import('../src');
let engine: Awaited<ReturnType<typeof loadEngine>>;
beforeAll(async () => {
  engine = await loadEngine();
  (window as unknown as { PathogenLang: unknown }).PathogenLang = engine;
});

/** The worker: font requests answered by the engine, with a decoder; everything else compiled. */
class FontWorker {
  static instances: FontWorker[] = [];

  onmessage: ((event: { data: unknown }) => void) | null = null;

  onerror: ((event: unknown) => void) | null = null;

  /** Set, the next request is answered with this failure. */
  static failNext: string | null = null;

  posted: { type: string; transfer: ArrayBuffer[]; decoderUrl?: string }[] = [];

  /**
   * Every worker's requests since the test began: the page's fontWorker is one
   * worker for the whole file, made by the first test that uses it.
   */
  static allPosted: string[] = [];

  terminated = false;

  constructor() {
    FontWorker.instances.push(this);
  }

  postMessage(message: FontRequest & { type: string }, transfer: ArrayBuffer[] = []): void {
    const request = structuredClone(message, { transfer });
    this.posted.push({ type: request.type, transfer, decoderUrl: request.decoderUrl });
    FontWorker.allPosted.push(request.type);
    const failure = FontWorker.failNext;
    FontWorker.failNext = null;
    let answer: unknown;
    if (failure) answer = { id: request.id, type: request.type, success: false, error: failure };
    else if (isFontRequest(request)) {
      answer = answerFontRequest(request, () => decode);
    } else answer = engine.answerCompileRequest(request);
    Promise.resolve(answer)
      .then((response) => this.onmessage?.({ data: structuredClone(response) }))
      .catch((err: unknown) => this.onerror?.(err));
  }

  terminate(): void {
    this.terminated = true;
  }
}

const loadClient = async () => import('../playground/services/compiler-worker.js');
let client: Awaited<ReturnType<typeof loadClient>>;
beforeEach(async () => {
  FontWorker.instances = [];
  FontWorker.allPosted = [];
  FontWorker.failNext = null;
  vi.stubGlobal('Worker', FontWorker);
  client = await loadClient();
  (await import('../playground/services/font-details.js')).forgetFontDetails();
  (await import('../playground/services/workspace-font-load.js')).forgetKeptFontLoads();
});
afterEach(() => vi.unstubAllGlobals());

describe('the font worker', () => {
  it('a font’s details, read in the worker from a copy: the page’s bytes stay whole', async () => {
    const worker = new client.CompilerWorkerClient({ label: 'test' });
    const kept = RALEWAY_BOLD.slice();
    const answer = await worker.fontDetails(kept);
    expect(answer.ok && [answer.details.family, answer.details.weight, answer.details.characterCount]).toEqual([
      'Raleway',
      700,
      936,
    ]);
    const [posted] = FontWorker.instances[0].posted;
    // The copy went (and was detached); the page's array is as it was.
    expect([posted.transfer[0].byteLength, kept.byteLength]).toEqual([0, RALEWAY_BOLD.byteLength]);
    expect(posted.decoderUrl).toMatch(/\/vendor\/woff2-decompress\.iife\.js$/);
  });

  it('a WOFF2 file decoded in the worker; the page’s bytes stay whole', async () => {
    const worker = new client.CompilerWorkerClient({ label: 'test' });
    const kept = RALEWAY_WOFF2.slice();
    const decoded = await worker.decodeWoff2(kept);
    expect([...decoded.slice(0, 4)]).toEqual([0, 1, 0, 0]);
    expect(kept).toEqual(RALEWAY_WOFF2);
  });

  it('a request the worker can’t answer fails with why', async () => {
    const worker = new client.CompilerWorkerClient({ label: 'test' });
    FontWorker.failNext = 'no WOFF2 decoder';
    await expect(worker.decodeWoff2(RALEWAY_WOFF2)).rejects.toThrow('no WOFF2 decoder');
  });

  it('with no worker, the page answers itself', async () => {
    vi.stubGlobal('Worker', undefined);
    const worker = new client.CompilerWorkerClient({ label: 'test' });
    const answer = await worker.fontDetails(RALEWAY_BOLD);
    expect(answer.ok && answer.details.family).toBe('Raleway');
  });
});

describe('the details kept by hash', () => {
  it('read once for a hash; a read that fails is tried again', async () => {
    const { fontDetailsFor, keptFontDetails } = await import('../playground/services/font-details.js');
    const look = vi.fn(async (bytes: Uint8Array) => engine.fontFileDetails(bytes));
    const read = vi.fn(async () => RALEWAY_BOLD);
    const first = await fontDetailsFor('a'.repeat(64), read, look);
    const second = await fontDetailsFor('a'.repeat(64), read, look);
    expect([read.mock.calls.length, look.mock.calls.length, first]).toEqual([1, 1, second]);
    expect(keptFontDetails('a'.repeat(64))).not.toBeNull();
    const failing = vi.fn(async () => {
      throw new Error('HTTP 500');
    });
    await expect(fontDetailsFor('b'.repeat(64), failing, look)).rejects.toThrow('HTTP 500');
    await vi.waitFor(() => expect(keptFontDetails('b'.repeat(64))).toBeNull());
    expect(await fontDetailsFor('b'.repeat(64), read, look)).toEqual(first);
  });
});

describe('a font’s tables, checked in the font worker (note 114)', () => {
  it('answers null for a font the reader reads, and the CLI’s words for one it refuses', async () => {
    const worker = new client.CompilerWorkerClient({ label: 'test' });
    expect(await worker.checkFontTables(RALEWAY_BOLD)).toBeNull();
    expect(await worker.checkFontTables(RALEWAY_UNREADABLE)).toBe(FONT_TABLES_UNREADABLE);
    // Each went to the worker as a copy; the page's bytes stay whole.
    expect(FontWorker.instances[0].posted.map((p) => [p.type, p.transfer[0].byteLength])).toEqual([
      ['checkFontTables', 0],
      ['checkFontTables', 0],
    ]);
  });

  /** Compile a workspace holding `bytes` at fonts/<name>.ttf, loaded by its first line. */
  const compileWith = async (name: string, bytes: Uint8Array, weight = 700) => {
    const sha256 = (await engine.workspaceFileEntryForBytes(bytes)).sha256;
    const source = `@font "./fonts/${name}.ttf" ${weight};\nlet g = PathBlock.fromGlyph("A", #{ font-family: ${name}; font-weight: ${weight}; font-size: 48; });\nlog(g.length);\n`;
    return client.compile(source, 1, undefined, {
      workspace: {
        files: new Map([['main.pathogen', source]]),
        entry: 'main.pathogen',
        label: 'Poster',
        fonts: new Map([[`fonts/${name}.ttf`, { sha256, size: bytes.byteLength }]]),
        readFont: async () => bytes,
      },
    });
  };
  const checks = (): number => FontWorker.allPosted.filter((type) => type === 'checkFontTables').length;

  it('a font the reader refuses stops the compile at its @font line, in the CLI’s words, asked once', async () => {
    const error = `Line 1, col 1: @font file "./fonts/Damaged.ttf" ${FONT_TABLES_UNREADABLE}`;
    await expect(compileWith('Damaged', RALEWAY_UNREADABLE)).rejects.toThrow(error);
    // The answer is kept: a second compile doesn't parse the font again.
    await expect(compileWith('Damaged', RALEWAY_UNREADABLE)).rejects.toThrow(error);
    expect(checks()).toBe(1);
  });

  it('a sound font draws, checked in the worker', async () => {
    const result = (await compileWith('Sound', RALEWAY_BOLD)) as { fontBinaries: { family: string }[] };
    expect(result.fontBinaries.map((b) => b.family)).toEqual(['Sound']);
    expect(checks()).toBe(1);
  });

  it('a check that fails (a worker that stopped) lets the font load, and the next compile asks again', async () => {
    // The first request the font worker sees fails: the check's.
    FontWorker.failNext = 'Worker error';
    const result = (await compileWith('Unasked', RALEWAY_BOLD, 600)) as { fontBinaries: { family: string }[] };
    expect(result.fontBinaries.map((b) => b.family)).toEqual(['Unasked']);
    // An unchecked load isn't kept (the code review's W1): the same compile again asks.
    await compileWith('Unasked', RALEWAY_BOLD, 600);
    expect(checks()).toBe(2);
    // Now checked, the load is kept: a third compile asks nothing.
    await compileWith('Unasked', RALEWAY_BOLD, 600);
    expect(checks()).toBe(2);
  });

  it('a check that fails, then finds the font damaged: the second compile stops at its @font line', async () => {
    FontWorker.failNext = 'Worker error';
    await compileWith('Flaky', RALEWAY_UNREADABLE, 300).catch(() => null);
    await expect(compileWith('Flaky', RALEWAY_UNREADABLE, 300)).rejects.toThrow(
      `Line 1, col 1: @font file "./fonts/Flaky.ttf" ${FONT_TABLES_UNREADABLE}`,
    );
  });
});

describe('a workspace’s WOFF2 font in the compile', () => {
  it('is decoded in the font worker, not on the page', async () => {
    const sha256 = (await engine.workspaceFileEntryForBytes(RALEWAY_WOFF2)).sha256;
    const source =
      '@font "./fonts/Raleway-Thin.woff2" 100;\nlet g = PathBlock.fromGlyph("A", #{ font-family: Raleway-Thin; font-weight: 100; font-size: 48; });\nlog(g.length);\n';
    const result = (await client.compile(source, 1, undefined, {
      workspace: {
        files: new Map([['main.pathogen', source]]),
        entry: 'main.pathogen',
        label: 'Poster',
        fonts: new Map([['fonts/Raleway-Thin.woff2', { sha256, size: RALEWAY_WOFF2.byteLength }]]),
        readFont: async () => RALEWAY_WOFF2,
      },
    })) as { fontBinaries: { family: string; kind?: string }[] };
    expect(result.fontBinaries.map((b) => [b.family, b.kind])).toEqual([['Raleway-Thin', 'ttf']]);
    // Decoded in the worker, then its tables checked there (note 114).
    expect(FontWorker.allPosted.filter((type) => type !== 'compile')).toEqual(['decodeWoff2', 'checkFontTables']);
  });
});
