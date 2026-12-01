// @vitest-environment jsdom
//
// A workspace's font files in the playground's compile (font files, build step
// 4b; note 109). An `@font` line naming a file loads it through the CLI's own
// loader, from the workspace's fonts by hash, with the CLI's messages (and the
// owner's hint for a missing file); family names stay with the page's Google
// loader, which never asks about a font file's family. A scratch program has
// no workspace: its file paths are skipped with today's notice. No worker in
// jsdom, so the compile runs on this thread as the worker would.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { WorkspaceCompileInput } from '../playground/services/compiler-worker.js';

const INTER = new Uint8Array(readFileSync(join(__dirname, 'fixtures', 'fonts', 'Inter-Regular.ttf')));
const HINT = 'Add the font file with Upload files…, or drag it onto the tree.';
const loadEngine = async () => import('../src');
let engine: Awaited<ReturnType<typeof loadEngine>>;
let interSha = '';

beforeAll(async () => {
  engine = await loadEngine();
  (window as unknown as { PathogenLang: unknown }).PathogenLang = engine;
  interSha = (await engine.workspaceFileEntryForBytes(INTER)).sha256;
});

let fetchSpy: ReturnType<typeof vi.fn>;
beforeEach(async () => {
  fetchSpy = vi.fn(async () => {
    throw new Error('no network in this test');
  });
  vi.stubGlobal('fetch', fetchSpy);
  (await import('../playground/services/workspace-font-load.js')).forgetKeptFontLoads();
});
afterEach(() => vi.unstubAllGlobals());

const GLYPH = 'let g = PathBlock.fromGlyph("A", #{ font-family: Inter-Regular; font-size: 48; });\nlog(g.length);\n';
const MAIN = `@font "./fonts/Inter-Regular.ttf";\n${GLYPH}`;

function workspace(
  files: Record<string, string>,
  over: Partial<WorkspaceCompileInput> = {},
): { input: WorkspaceCompileInput; reads: string[] } {
  const reads: string[] = [];
  return {
    reads,
    input: {
      files: new Map(Object.entries(files)),
      entry: 'main.pathogen',
      label: 'Poster',
      fonts: new Map([['fonts/Inter-Regular.ttf', { sha256: interSha, size: INTER.byteLength }]]),
      readFont: async (sha256) => {
        reads.push(sha256);
        if (sha256 !== interSha) throw new Error('File not found');
        return INTER;
      },
      missingFontHint: HINT,
      ...over,
    },
  };
}

async function compileIn(input: WorkspaceCompileInput, entry = input.entry): Promise<unknown> {
  const { compile } = await import('../playground/services/compiler-worker.js');
  return compile(input.files.get(entry) ?? '', 1, undefined, { workspace: { ...input, entry } });
}
const failure = async (input: WorkspaceCompileInput): Promise<string> =>
  ((await compileIn(input).catch((e: unknown) => e)) as Error).message;

describe('a workspace font file in the compile', () => {
  it('loads through the CLI’s loader, draws its glyph, and is never asked of Google', async () => {
    const { input, reads } = workspace({ 'main.pathogen': MAIN });
    const result = (await compileIn(input)) as {
      fontBinaries: { family: string; fromFile?: boolean; kind?: string }[];
    };
    expect(result.fontBinaries.map((b) => [b.family, b.fromFile, b.kind])).toEqual([['Inter-Regular', true, 'ttf']]);
    expect(reads).toEqual([interSha]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('is kept while typing elsewhere: no read again', async () => {
    const { input, reads } = workspace({ 'main.pathogen': MAIN });
    await compileIn(input);
    const typed = workspace({ 'main.pathogen': `${MAIN}// typing\n` });
    typed.input.readFont = input.readFont;
    await compileIn(typed.input);
    expect(reads).toEqual([interSha]);
  });

  it('a font replaced at the same path is read again and used; one renamed away is not found (code review)', async () => {
    const { input } = workspace({ 'main.pathogen': MAIN });
    await compileIn(input);
    // The file at fonts/Inter-Regular.ttf now holds Raleway Bold's bytes.
    const raleway = new Uint8Array(readFileSync(join(__dirname, '..', 'fonts', 'Raleway', 'Raleway-Bold.ttf')));
    const ralewaySha = (await engine.workspaceFileEntryForBytes(raleway)).sha256;
    const reads: string[] = [];
    const replaced = (await compileIn({
      ...input,
      fonts: new Map([['fonts/Inter-Regular.ttf', { sha256: ralewaySha, size: raleway.byteLength }]]),
      readFont: async (sha256) => {
        reads.push(sha256);
        return raleway;
      },
    })) as { fontBinaries: { buffer: ArrayBuffer }[] };
    expect(reads).toEqual([ralewaySha]);
    expect(replaced.fontBinaries.map((b) => b.buffer.byteLength)).toEqual([raleway.byteLength]);
    // Renamed to fonts/Inter.ttf: the line's path names nothing now.
    const renamed = { ...input, fonts: new Map([['fonts/Inter.ttf', { sha256: interSha, size: INTER.byteLength }]]) };
    expect(await failure(renamed)).toBe(
      `Line 1, col 1: @font file "./fonts/Inter-Regular.ttf" was not found (looked for fonts/Inter-Regular.ttf). ${HINT}`,
    );
  });

  // A file named as a Google family is: Roboto.ttf gives the family Roboto.
  const asRoboto = (source: string): WorkspaceCompileInput => {
    const { input } = workspace({ 'main.pathogen': source });
    return { ...input, fonts: new Map([['fonts/Roboto.ttf', { sha256: interSha, size: INTER.byteLength }]]) };
  };
  const ROBOTO_GLYPH = (chars: string) =>
    `let g = PathBlock.fromGlyph("${chars}", #{ font-family: Roboto; font-size: 48; });\nlog(g.length);\n`;

  it('a family line naming the file’s family at its weight isn’t asked of Google (as the CLI skips it)', async () => {
    await compileIn(asRoboto(`@font "Roboto";\n@font "./fonts/Roboto.ttf";\n${ROBOTO_GLYPH('A')}`));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('a glyph the file lacks stays missing: Google’s slices of a family of that name aren’t asked for', async () => {
    // The session loaded Google's family of that name before (its slices are known).
    const family = 'FileOwnsThisFamily';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.startsWith('https://fonts.googleapis.com/css2')
          ? new Response(`@font-face {
  font-family: '${family}';
  font-weight: 400;
  src: url(https://fonts.gstatic.com/s/fake/k0.woff2) format('woff2');
  unicode-range: U+AC00-AC1F;
}
/* latin */
@font-face {
  font-family: '${family}';
  font-weight: 400;
  src: url(https://fonts.gstatic.com/s/fake/latin.woff2) format('woff2');
  unicode-range: U+0000-00FF;
}`)
          : new Response(new Uint8Array([1, 2, 3, 4]).buffer),
      ),
    );
    const { fetchFontBinary } = await import('../playground/services/font-loader.js');
    expect((await fetchFontBinary(family, 400)).ok).toBe(true);
    const { resolveMissingGlyphSubsets } = await import('../playground/services/compiler-worker.js');
    const report = { missingGlyphs: [{ family, weight: 400, chars: ['가'] }] };
    const entry = (fromFile: boolean) => ({
      family,
      weight: 400,
      style: 'normal' as const,
      buffer: new ArrayBuffer(4),
      ...(fromFile ? { fromFile: true as const } : {}),
    });

    const recompile = vi.fn(async () => ({}));
    const file = await resolveMissingGlyphSubsets(report, recompile, [entry(true)]);
    expect([file.result, file.binaries.length, recompile.mock.calls.length]).toEqual([report, 1, 0]);
    // The control: Google's own font of that family gets its slice.
    const google = await resolveMissingGlyphSubsets(report, recompile, [entry(false)]);
    expect([google.binaries.length, recompile.mock.calls.length]).toEqual([2, 1]);
  });

  it('a missing font file stops the compile with the CLI’s message and the owner’s hint', async () => {
    const { input } = workspace({ 'main.pathogen': `@font "./fonts/Missing.ttf";\n${GLYPH}` });
    expect(await failure(input)).toBe(
      `Line 1, col 1: @font file "./fonts/Missing.ttf" was not found (looked for fonts/Missing.ttf). ${HINT}`,
    );
  });

  it('a reviewer’s compile says not found without the hint', async () => {
    const { input } = workspace(
      { 'main.pathogen': `@font "./fonts/Missing.ttf";\n${GLYPH}` },
      { missingFontHint: undefined },
    );
    expect(await failure(input)).toBe(
      'Line 1, col 1: @font file "./fonts/Missing.ttf" was not found (looked for fonts/Missing.ttf).',
    );
  });

  it('a text at the path is not a font file; another letter case is the CLI’s case message', async () => {
    const text = workspace({ 'main.pathogen': `@font "./parts/kit.pathogen";\n`, 'parts/kit.pathogen': 'module;\n' });
    expect(await failure(text.input)).toBe(
      'Line 1, col 1: @font file "./parts/kit.pathogen" is not a font file: expected TrueType (.ttf), OpenType (.otf), WOFF or WOFF2 data.',
    );
    const cased = workspace({ 'main.pathogen': `@font "./fonts/inter-regular.ttf";\n` });
    expect(await failure(cased.input)).toBe(
      'Line 1, col 1: @font file "./fonts/inter-regular.ttf" differs from the file on disk only in letter case: "./fonts/Inter-Regular.ttf". Paths are case-sensitive on every system.',
    );
  });

  it('a font that can’t be read says why, not "not found"', async () => {
    const { input } = workspace({ 'main.pathogen': MAIN });
    input.readFont = async () => {
      throw new Error('HTTP 500');
    };
    expect(await failure(input)).toBe(
      'Line 1, col 1: @font file "./fonts/Inter-Regular.ttf" could not be read: HTTP 500',
    );
  });

  it('a module’s font file line is named by its file, so no line in the program is marked', async () => {
    const files = {
      'main.pathogen': 'import { k } from "./parts/kit.pathogen";\nM 0 0\n',
      'parts/kit.pathogen': 'module;\n@font "./Gone.ttf";\nexport const k = 1;\n',
    };
    const { input } = workspace(files);
    expect(await failure(input)).toBe(
      `parts/kit.pathogen line 2, col 1: @font file "./Gone.ttf" was not found (looked for parts/Gone.ttf). ${HINT}`,
    );
  });

  it('the font-name warning fires as the engine gives it, now the file loads', async () => {
    // Inter-Regular.ttf's own name is Inter: a style that says Inter doesn't use the file.
    const source = `@font "./fonts/Inter-Regular.ttf";\ndefine TextLayer('t') #{ font-family: Inter; }\nlayer('t').apply { text(10, 20)\`Hi\` }\n`;
    const { input } = workspace({ 'main.pathogen': source });
    // The page also loads a style's Google family for the preview (today's rule): a Google that serves Inter.
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        String(url).includes('fonts.gstatic.com')
          ? new Response(INTER.slice())
          : new Response(
              "@font-face { font-family: 'Inter'; font-weight: 400; src: url(https://fonts.gstatic.com/s/inter/v1/a.ttf) format('truetype'); }",
            ),
      ),
    );
    const { compileWithContext } = await import('../playground/services/compiler-worker.js');
    const result = (await compileWithContext(source, 1, undefined, { workspace: input })) as {
      warnings?: { code?: string; message: string }[];
    };
    const { registry } = engine.buildFontRegistry([
      { id: 'x', family: 'Inter-Regular', weight: 400, style: 'normal', bytes: INTER, kind: 'ttf', origin: 'file' },
    ]);
    const cli = engine.compileWithContext(source, { fonts: registry }) as {
      warnings?: { code?: string; message: string }[];
    };
    const fontName = (w?: { code?: string; message: string }[]) => (w ?? []).filter((x) => x.code === 'font-name');
    expect(fontName(cli.warnings)).toHaveLength(1);
    expect(fontName(result.warnings).map((w) => w.message)).toEqual(fontName(cli.warnings).map((w) => w.message));
  });

  it('a plan mistake is said once, beside a font file line', async () => {
    const { input } = workspace({ 'main.pathogen': `@font "serif";\n${MAIN}` });
    const message = await failure(input);
    expect(message.split('serif is a CSS generic family').length - 1).toBe(1);
  });
});

describe('a snapshot’s own font files (its Export on the snapshots page)', () => {
  const stored = (texts: Record<string, string>, fonts: Record<string, string>, program: string | null) => ({
    texts: new Map(Object.entries(texts)),
    fonts: new Map(Object.entries(fonts).map(([path, sha256]) => [path, { sha256, size: 1 }])),
    program,
    label: 'Poster',
  });

  it('loads what its programs name, a module’s path from its own folder; nothing for a font no line names', async () => {
    const { loadStoredFontFiles } = await import('../playground/services/workspace-font-load.js');
    const reads: string[] = [];
    const fonts = await loadStoredFontFiles(
      stored(
        {
          'main.pathogen': '@font "./fonts/Inter-Regular.ttf";\nM 0 0\n',
          'parts/kit.pathogen': 'module;\n@font "./Kit.ttf" 700;\nexport const k = 1;\n',
        },
        { 'fonts/Inter-Regular.ttf': interSha, 'parts/Kit.ttf': interSha, 'fonts/Unused.ttf': interSha },
        'main.pathogen',
      ),
      async (sha256) => {
        reads.push(sha256);
        return INTER;
      },
    );
    expect(fonts.map((f) => [f.family, f.weight, f.fromFile])).toEqual([
      ['Inter-Regular', 400, true],
      ['Kit', 700, true],
    ]);
    expect(reads).toHaveLength(2);
  });

  it('a font that can’t be read is left out, and the others stay; no fonts, nothing read', async () => {
    const { loadStoredFontFiles } = await import('../playground/services/workspace-font-load.js');
    const source = '@font "./a/Inter-Regular.ttf";\n@font "./b/Gone.ttf";\nM 0 0\n';
    const fonts = await loadStoredFontFiles(
      stored({ 'main.pathogen': source }, { 'a/Inter-Regular.ttf': interSha, 'b/Gone.ttf': 'f'.repeat(64) }, null),
      async (sha256) => {
        if (sha256 !== interSha) throw new Error('HTTP 404');
        return INTER;
      },
    );
    expect(fonts.map((f) => f.family)).toEqual(['Inter-Regular']);
    const read = vi.fn();
    expect(await loadStoredFontFiles(stored({ 'main.pathogen': source }, {}, 'main.pathogen'), read)).toEqual([]);
    expect(read).not.toHaveBeenCalled();
  });
});

describe('a scratch program (no workspace held)', () => {
  it('skips its font file lines with the no-workspace notice (note 110), reading nothing', async () => {
    const { compile } = await import('../playground/services/compiler-worker.js');
    const err = (await compile(MAIN, 1, undefined, {
      workspace: { files: new Map([['main.pathogen', MAIN]]), entry: 'main.pathogen', label: 'scratch' },
    }).catch((e: unknown) => e)) as Error & { fontNotices?: string[] };
    expect(err.fontNotices?.[0]).toMatch(
      /: a program outside a workspace can't load font files, so this font was skipped\. /,
    );
  });
});
