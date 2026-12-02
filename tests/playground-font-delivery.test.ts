// @vitest-environment jsdom
//
// Each font goes to the compile worker once (font files, build step 4c; note
// 109, decision 5 and trap 6). The client sends a font's bytes to a worker
// the first time (a copy, transferred) and its id after that; a new worker
// starts the list again; a worker that let a font go answers missingFontIds
// and the request goes again with every font's bytes. The preview keeps one
// `@font-face` per font, adding and removing only what changed, each in its
// own format.
//
// The worker here is the real one's code (answerCompileRequest) behind
// postMessage's structured clone, transfers included (a transferred buffer is
// detached on the page, as in a browser).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { releaseHeldFonts } from '../src/compile-request';
import { answerFontRequest, isFontRequest } from '../src/font-request';

import type { WorkspaceCompileInput } from '../playground/services/compiler-worker.js';
import type { FontBinaryEntry } from '../playground/services/font-loader.js';

const INTER = new Uint8Array(readFileSync(join(__dirname, 'fixtures', 'fonts', 'Inter-Regular.ttf')));
const loadEngine = async () => import('../src');
let engine: Awaited<ReturnType<typeof loadEngine>>;
let interSha = '';

beforeAll(async () => {
  engine = await loadEngine();
  (window as unknown as { PathogenLang: unknown }).PathogenLang = engine;
  interSha = (await engine.workspaceFileEntryForBytes(INTER)).sha256;
});

interface PostedFont {
  id?: string;
  family: string;
  buffer?: ArrayBuffer;
}
interface Posted {
  fontBuffers?: PostedFont[];
  transfer: ArrayBuffer[];
}

/** The worker's code, answering each request as it comes; a new one holds no font. */
class EngineWorker {
  static instances: EngineWorker[] = [];

  /** While set, a request is taken but never answered (a compile still running). */
  static holdAnswers = false;

  /** Set, the next postMessage throws, as a failed copy or clone would. */
  static throwNext: Error | null = null;

  /** Called when a request names a font by id alone. */
  static onIdOnly: (() => void) | null = null;

  onmessage: ((event: { data: unknown }) => void) | null = null;

  onerror: ((event: unknown) => void) | null = null;

  posted: Posted[] = [];

  terminated = false;

  constructor() {
    EngineWorker.instances.push(this);
    releaseHeldFonts();
  }

  postMessage(message: { type?: unknown; fontBuffers?: PostedFont[] }, transfer: ArrayBuffer[] = []): void {
    // The page's font worker, which checks each font's tables before a compile
    // (note 114), isn't one of the compile workers these tests count: it
    // answers, and leaves the list.
    if (isFontRequest(message)) {
      EngineWorker.instances = EngineWorker.instances.filter((w) => w !== this);
      const request = structuredClone(message, { transfer });
      answerFontRequest(request, () => undefined)
        .then((response) => this.onmessage?.({ data: structuredClone(response) }))
        .catch((err: unknown) => this.onerror?.(err));
      return;
    }
    if (EngineWorker.throwNext) {
      const err = EngineWorker.throwNext;
      EngineWorker.throwNext = null;
      throw err;
    }
    const request = structuredClone(message, { transfer });
    this.posted.push({ fontBuffers: request.fontBuffers, transfer });
    if (request.fontBuffers?.some((f) => f.buffer === undefined)) EngineWorker.onIdOnly?.();
    if (EngineWorker.holdAnswers) return;
    engine
      .answerCompileRequest(request as unknown as Parameters<typeof engine.answerCompileRequest>[0])
      .then((response) => {
        if (!this.terminated) this.onmessage?.({ data: structuredClone(response) });
      })
      .catch((err: unknown) => this.onerror?.(err));
  }

  terminate(): void {
    this.terminated = true;
  }
}

const SOURCE =
  '@font "./fonts/Inter-Regular.ttf";\nlet g = PathBlock.fromGlyph("A", #{ font-family: Inter-Regular; font-size: 48; });\nlog(g.length);\n';

/** The page's own copy of the font, as fontFileBytes keeps it. */
let kept: Uint8Array;
const workspace = (): WorkspaceCompileInput => ({
  files: new Map([['main.pathogen', SOURCE]]),
  entry: 'main.pathogen',
  label: 'Poster',
  fonts: new Map([['fonts/Inter-Regular.ttf', { sha256: interSha, size: INTER.byteLength }]]),
  readFont: async () => kept,
});

const loadClient = async () => import('../playground/services/compiler-worker.js');
let client: Awaited<ReturnType<typeof loadClient>>;

beforeEach(async () => {
  EngineWorker.instances = [];
  EngineWorker.holdAnswers = false;
  EngineWorker.throwNext = null;
  EngineWorker.onIdOnly = null;
  vi.stubGlobal('Worker', EngineWorker);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('no network in this test');
    }),
  );
  kept = INTER.slice();
  client = await loadClient();
  (await import('../playground/services/workspace-font-load.js')).forgetKeptFontLoads();
});
afterEach(() => vi.unstubAllGlobals());

const glyphLength = (result: unknown): string =>
  String((result as { logs: { parts: { value: unknown }[] }[] }).logs[0].parts[0].value);

describe('each font to the worker once', () => {
  it('the first compile sends its bytes (a copy); the next names it by id and transfers nothing', async () => {
    const compiler = new client.CompilerWorkerClient({ label: 'test' });
    const first = await compiler.compile(SOURCE, 1, undefined, { workspace: workspace() });
    const second = await compiler.compile(SOURCE, 2, undefined, { workspace: workspace() });
    const [a, b] = EngineWorker.instances[0].posted;
    const id = a.fontBuffers![0].id!;
    expect(id).toMatch(/^file:f/);
    expect([a.fontBuffers![0].buffer?.byteLength, a.transfer.length]).toEqual([INTER.byteLength, 1]);
    expect(b.fontBuffers).toEqual([{ family: 'Inter-Regular', weight: 400, style: 'normal', id }]);
    expect(b.transfer).toEqual([]);
    // The same drawing both times: the worker used the font it kept.
    expect(glyphLength(second)).toBe(glyphLength(first));
    // The page's bytes are whole: a copy was transferred (and detached), not them.
    expect([kept.byteLength, a.transfer[0].byteLength]).toEqual([INTER.byteLength, 0]);
  });

  it('a new worker (after a terminate) is sent the bytes again', async () => {
    const compiler = new client.CompilerWorkerClient({ label: 'test' });
    await compiler.compile(SOURCE, 1, undefined, { workspace: workspace() });
    compiler.terminate();
    await compiler.compile(SOURCE, 2, undefined, { workspace: workspace() });
    expect(EngineWorker.instances).toHaveLength(2);
    expect(EngineWorker.instances[1].posted[0].fontBuffers![0].buffer?.byteLength).toBe(INTER.byteLength);
  });

  it('a compile cancelled before its answer: the next worker is sent the bytes again', async () => {
    const compiler = new client.CompilerWorkerClient({ label: 'test' });
    EngineWorker.holdAnswers = true;
    const cancelled = compiler.compile(SOURCE, 1, undefined, { workspace: workspace() }).catch((e: Error) => e.name);
    await vi.waitFor(() => expect(EngineWorker.instances[0]?.posted.length).toBe(1));
    expect(compiler.cancelInFlight('superseded')).toBe(true);
    expect(await cancelled).toBe('CompileCancelled');
    EngineWorker.holdAnswers = false;
    await compiler.compile(SOURCE, 2, undefined, { workspace: workspace() });
    expect(EngineWorker.instances[1].posted[0].fontBuffers![0].buffer?.byteLength).toBe(INTER.byteLength);
  });

  it('a worker that let the font go asks for it; the request goes again with its bytes', async () => {
    const compiler = new client.CompilerWorkerClient({ label: 'test' });
    const first = await compiler.compile(SOURCE, 1, undefined, { workspace: workspace() });
    // Its 160 MB was full: the font was let go.
    releaseHeldFonts();
    const second = await compiler.compile(SOURCE, 2, undefined, { workspace: workspace() });
    const posted = EngineWorker.instances[0].posted;
    expect(posted.map((p) => p.fontBuffers![0].buffer !== undefined)).toEqual([true, false, true]);
    expect(glyphLength(second)).toBe(glyphLength(first));
  });

  it('a compile superseded while its font is asked for again: no bytes sent for it (code review)', async () => {
    const compiler = new client.CompilerWorkerClient({ label: 'test' });
    await compiler.compile(SOURCE, 1, undefined, { workspace: workspace() });
    releaseHeldFonts();
    // A newer compile starts as this one's font is found let go.
    let superseded = false;
    EngineWorker.onIdOnly = () => {
      superseded = true;
    };
    const stale = await compiler
      .compile(SOURCE, 2, () => superseded, { workspace: workspace() })
      .catch((e: Error) => e.message);
    expect(stale).toBe('Stale result');
    expect(EngineWorker.instances[0].posted.map((p) => p.fontBuffers![0].buffer !== undefined)).toEqual([true, false]);
  });

  it('a request that couldn’t be posted leaves nothing out and nothing delivered (code review)', async () => {
    const compiler = new client.CompilerWorkerClient({ label: 'test' });
    EngineWorker.throwNext = new Error('DataCloneError: out of memory');
    const failed = await compiler
      .compile(SOURCE, 1, undefined, { workspace: workspace() })
      .catch((e: Error) => e.message);
    expect(failed).toBe('DataCloneError: out of memory');
    // Nothing is out: a cancel has nothing to stop, and the worker lives.
    expect([
      compiler.pendingCount,
      compiler.cancelInFlight('superseded'),
      EngineWorker.instances[0].terminated,
    ]).toEqual([0, false, false]);
    // Nothing was delivered: the next request sends the bytes.
    await compiler.compile(SOURCE, 2, undefined, { workspace: workspace() });
    expect(EngineWorker.instances[0].posted[0].fontBuffers![0].buffer?.byteLength).toBe(INTER.byteLength);
  });

  it('a worker that crashed (onerror): the next one is sent the bytes again', async () => {
    const compiler = new client.CompilerWorkerClient({ label: 'test' });
    await compiler.compile(SOURCE, 1, undefined, { workspace: workspace() });
    EngineWorker.instances[0].onerror?.({ message: 'boom' });
    await compiler.compile(SOURCE, 2, undefined, { workspace: workspace() });
    expect(EngineWorker.instances).toHaveLength(2);
    expect(EngineWorker.instances[1].posted[0].fontBuffers![0].buffer?.byteLength).toBe(INTER.byteLength);
  });
});

describe('font ids', () => {
  const google = (buffer: ArrayBuffer, partial = false): FontBinaryEntry => ({
    family: 'Roboto',
    weight: 400,
    style: 'normal',
    buffer,
    ...(partial ? { partial: true } : {}),
  });

  it('a Google font’s id is kept with its bytes; partial is part of the worker’s id, not the face’s', async () => {
    const { fontIdOf, faceIdOf } = await import('../playground/services/font-loader.js');
    const bytes = new ArrayBuffer(8);
    const other = new ArrayBuffer(8);
    expect(fontIdOf(google(bytes))).toBe(fontIdOf(google(bytes)));
    expect(fontIdOf(google(other))).not.toBe(fontIdOf(google(bytes)));
    expect(fontIdOf(google(bytes, true))).toBe(`${fontIdOf(google(bytes))}p`);
    expect(faceIdOf(google(bytes, true))).toBe(faceIdOf(google(bytes)));
    // A workspace font's is its loader's.
    expect(fontIdOf({ ...google(bytes), id: 'file:fabc', fromFile: true })).toBe('file:fabc');
  });
});

describe('the preview’s faces', () => {
  type Pane = HTMLElement & { _iframeDoc: Document; _updateIframeFonts: (b: FontBinaryEntry[]) => void };
  const entry = (family: string, extra: Partial<FontBinaryEntry> = {}): FontBinaryEntry => ({
    family,
    weight: 400,
    style: 'normal',
    buffer: new Uint8Array([0, 1, 0, 0, family.length]).buffer,
    ...extra,
  });

  /** The browser's FontFace, as far as the pane uses it: made from bytes, loaded, or not. */
  class FakeFontFace {
    static made: FakeFontFace[] = [];

    constructor(
      readonly family: string,
      readonly source: ArrayBuffer | string,
      readonly descriptors: Record<string, string>,
    ) {
      FakeFontFace.made.push(this);
    }

    async load(): Promise<this> {
      if (this.family === 'Broken') throw new Error('bad font data');
      return this;
    }
  }

  /** A preview pane whose iframe document has fonts (jsdom has none). */
  async function pane(): Promise<{ pane: Pane; faces: () => FakeFontFace[] }> {
    await import('../playground/components/svg-preview-pane.ts');
    const el = document.createElement('svg-preview-pane') as Pane;
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    Object.assign(frame.contentWindow!, { FontFace: FakeFontFace });
    const set = new Set<FakeFontFace>();
    Object.defineProperty(doc, 'fonts', { value: set });
    el._iframeDoc = doc;
    FakeFontFace.made = [];
    return { pane: el, faces: () => [...set] };
  }

  it('one face per font, made from its bytes (no data URI), added once: the same fonts leave them as they are', async () => {
    const { pane: p, faces } = await pane();
    const display = entry('Display', { kind: 'otf', id: 'file:fone', fromFile: true });
    const fonts = [entry('Roboto'), display];
    p._updateIframeFonts(fonts);
    const before = faces();
    expect(before.map((f) => [f.family, f.source])).toEqual([
      ['Roboto', fonts[0].buffer],
      ['Display', display.buffer],
    ]);
    p._updateIframeFonts(fonts);
    expect(faces()).toEqual(before);
    expect(FakeFontFace.made).toHaveLength(2);
  });

  it('a font no longer loaded goes; a new one is added; a slice keeps its range', async () => {
    const { pane: p, faces } = await pane();
    const roboto = entry('Roboto');
    p._updateIframeFonts([roboto, entry('Display', { id: 'file:fone', fromFile: true })]);
    const robotoFace = faces()[0];
    const kana = entry('Noto Sans JP', { unicodeRanges: [[0x3040, 0x309f]], subsetUrl: 'kana' });
    p._updateIframeFonts([roboto, kana]);
    expect(faces().map((f) => f.family)).toEqual(['Roboto', 'Noto Sans JP']);
    expect(faces()[0]).toBe(robotoFace);
    expect(faces()[1].descriptors).toEqual({ weight: '400', style: 'normal', unicodeRange: 'U+3040-309F' });
    p._updateIframeFonts([]);
    expect(faces()).toEqual([]);
  });

  it('a face the browser can’t read is dropped, and not made again while it stays loaded (code review)', async () => {
    const { pane: p, faces } = await pane();
    const broken = entry('Broken');
    p._updateIframeFonts([broken, entry('Roboto')]);
    await vi.waitFor(() => expect(faces().map((f) => f.family)).toEqual(['Roboto']));
    p._updateIframeFonts([broken, entry('Roboto')]);
    expect(FakeFontFace.made.filter((f) => f.family === 'Broken')).toHaveLength(1);
    // Gone from the program, then back: tried once more.
    p._updateIframeFonts([]);
    p._updateIframeFonts([broken]);
    expect(FakeFontFace.made.filter((f) => f.family === 'Broken')).toHaveLength(2);
  });
});
