// @vitest-environment jsdom
//
// Adding font files (font files, build step 3c; note 108; docs/workspace-files.md
// "Font files", "Uploading files", "A workspace from a project"). A font comes in
// as bytes, is checked as the CLI checks a font it loads, is stored on the server
// by itself once the change is planned, and is named by its hash. The door
// (note 104 decision 2) opened at step 5g (note 110): the playground holds fonts.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import { minimalSfnt, withTableZeroed } from './host/font-bytes.js';

import type { ImportPlan, ImportRefusal, ProjectPick } from '../playground/services/project-import.js';
import type { FontFileRead, PickedFile } from '../playground/services/uploads.js';
import type { Planned, WorkspaceState } from '../playground/services/workspace-edits.js';

(globalThis as unknown as { __PATHOGEN_API_BASE__: string }).__PATHOGEN_API_BASE__ = 'http://api.test';

const loadEngine = async () => import('../src');
const loadNode = async () => import('../src/node');
const loadUploads = async () => import('../playground/services/uploads.js');
const loadFontFiles = async () => import('../playground/services/font-files.js');
const loadFontDetails = async () => import('../playground/services/font-details.js');
const loadEdits = async () => import('../playground/services/workspace-edits.js');
const loadImport = async () => import('../playground/services/project-import.js');
const loadCreate = async () => import('../playground/services/workspace-create.js');
let engine: Awaited<ReturnType<typeof loadEngine>>;
let uploads: Awaited<ReturnType<typeof loadUploads>>;
let fontFiles: Awaited<ReturnType<typeof loadFontFiles>>;
let edits: Awaited<ReturnType<typeof loadEdits>>;
let projectImport: Awaited<ReturnType<typeof loadImport>>;
let create: Awaited<ReturnType<typeof loadCreate>>;
/** The CLI's own WOFF2 decoder, standing in for the playground's bundle. */
let decode: (bytes: Uint8Array) => Promise<Uint8Array>;
/** The font worker's reading (fontWorker.fontDetails), here the engine's on the CLI's decoder. */
let look: (bytes: Uint8Array) => ReturnType<typeof engine.fontFileDetails>;

beforeAll(async () => {
  engine = await loadEngine();
  (window as unknown as { PathogenLang: unknown }).PathogenLang = engine;
  uploads = await loadUploads();
  fontFiles = await loadFontFiles();
  edits = await loadEdits();
  projectImport = await loadImport();
  create = await loadCreate();
  decode = (await loadNode()).createNodeFontHost({ root: '.', offlineReason: 'tests' }).decodeWoff2!;
  look = async (bytes) => engine.fontFileDetails(bytes, decode);
});

const MB = 1024 * 1024;
const RALEWAY_TTF = new Uint8Array(readFileSync(join(__dirname, '..', 'fonts', 'Raleway', 'Raleway-Bold.ttf')));
/** WOFF2 data, though its name ends in .woff (tests/host/font-bytes.ts). */
const RALEWAY_WOFF2 = new Uint8Array(readFileSync(join(__dirname, '..', 'fonts', 'Raleway', 'Raleway-Bold.woff')));
const picked = (path: string, bytes: Uint8Array, size = bytes.byteLength): PickedFile => ({
  path,
  size,
  read: async () => bytes.slice().buffer,
});
const text = (s: string): Uint8Array => new TextEncoder().encode(s);
const sha = async (bytes: Uint8Array): Promise<string> => (await engine.workspaceFileEntryForBytes(bytes)).sha256;

describe('the door is open (step 5g)', () => {
  it('a font file of each kind is held, and an upload takes it', () => {
    expect(
      ['Raleway-Bold.ttf', 'A.otf', 'A.woff', 'A.WOFF2', 'Menlo.ttc'].map((name) => uploads.canHold(name)),
    ).toEqual([true, true, true, true, false]);
    const sorted = uploads.sortUpload({ files: {}, fonts: {}, folders: [], entryPoints: [] }, 'fonts', [
      picked('Raleway-Bold.ttf', RALEWAY_TTF),
    ]);
    expect([sorted.candidates.map((c) => c.path), sorted.leftOut]).toEqual([['fonts/Raleway-Bold.ttf'], []]);
  });
});

describe('the messages the docs give', () => {
  it('a font collection gets the CLI’s message, by its name', () => {
    const state: WorkspaceState = { files: {}, fonts: {}, folders: [], entryPoints: [] };
    const sorted = uploads.sortUpload(state, '', [picked('Menlo.ttc', text('ttcf'))]);
    expect(uploads.leftOutLines(sorted.leftOut)).toEqual([
      "Menlo.ttc is a font collection (.ttc), which isn't supported. Use a single .ttf or .otf file.",
    ]);
  });

  it('a font file over 20 MB: note 103’s words', () => {
    const sorted = uploads.sortUpload({ files: {}, fonts: {}, folders: [], entryPoints: [] }, '', [
      picked('NotoSansSC-Regular.otf', text('OTTO'), 23.4 * MB),
    ]);
    expect(uploads.leftOutLines(sorted.leftOut)).toEqual([
      'NotoSansSC-Regular.otf: 23.4 MB, more than the 20 MB a font file can be in a workspace.',
    ]);
  });

  it('a damaged font is left out in one sentence (docs "Font files")', async () => {
    const cut = RALEWAY_TTF.slice(0, 4000);
    const read = await uploads.readFontFile(cut, look);
    expect(read).toEqual({ problem: 'is damaged or incomplete: its tables run past the end of the file.' });
    const line = uploads.leftOutLine({
      name: 'Raleway-Bold.ttf',
      reason: (read as { problem: string }).problem,
      sentence: true,
    });
    expect(line).toBe('Raleway-Bold.ttf is damaged or incomplete: its tables run past the end of the file.');
  });

  it('a font whose tables the reader refuses: the @font check’s words, never the reader’s (note 114)', async () => {
    for (const tag of ['maxp', 'GDEF']) {
      const read = await uploads.readFontFile(withTableZeroed(RALEWAY_TTF, tag), look);
      const line = uploads.leftOutLine({
        name: 'Bad.ttf',
        reason: (read as { problem: string }).problem,
        sentence: true,
      });
      expect(line, tag).toBe(
        "Bad.ttf can't be used: one of its font tables can't be read. The file may be damaged, or use a table version Pathogen doesn't read.",
      );
    }
  });
});

describe('a font file read from its bytes', () => {
  it('a TrueType file: its hash and size, by the server’s rule, and its details', async () => {
    const read = (await uploads.readFontFile(RALEWAY_TTF, look)) as FontFileRead;
    expect(read.font).toEqual({ sha256: await sha(RALEWAY_TTF), size: RALEWAY_TTF.byteLength });
    expect(read.bytes).toBe(RALEWAY_TTF);
    expect([read.details?.details.family, read.details?.details.weight]).toEqual(['Raleway', 700]);
  });

  it('a WOFF2 file is decoded and the font inside checked; stored and hashed as given', async () => {
    const read = (await uploads.readFontFile(RALEWAY_WOFF2, look)) as FontFileRead;
    expect(read.font).toEqual({ sha256: await sha(RALEWAY_WOFF2), size: RALEWAY_WOFF2.byteLength });
    const broken = await uploads.readFontFile(RALEWAY_WOFF2, async (bytes) =>
      engine.fontFileDetails(bytes, async () => {
        throw new Error('bad stream');
      }),
    );
    expect(broken).toEqual({ problem: 'is a damaged WOFF2 file: bad stream' });
  });

  it('without a reader, the page’s check: a WOFF2 file by its header, no details', async () => {
    const read = (await uploads.readFontFile(RALEWAY_WOFF2)) as FontFileRead;
    expect([read.font.sha256, read.details]).toEqual([await sha(RALEWAY_WOFF2), undefined]);
  });

  it('a file that isn’t a font', async () => {
    expect(await uploads.readFontFile(text('not a font at all'), look)).toEqual({
      problem: 'is not a font file: expected TrueType (.ttf), OpenType (.otf), WOFF or WOFF2 data.',
    });
  });
});

describe('an upload with font files', () => {
  const BOLD = { sha256: 'b'.repeat(64), size: 140_000 };
  const state = (): WorkspaceState => ({
    files: { 'main.pathogen': '@font "./fonts/Raleway-Bold.ttf" 700;\n' },
    fonts: { 'fonts/Raleway-Bold.ttf': BOLD },
    folders: [],
    entryPoints: ['main.pathogen'],
  });
  const made = (before: WorkspaceState, planned: Planned): WorkspaceState => {
    if (!planned.ok) throw new Error(planned.message);
    const after = edits.applyChange(before, planned.change);
    expect(edits.applyChange(after, planned.undo)).toEqual(before);
    return after;
  };

  it('sorts a font in: a name taken in any letter case clashes, into the folder spelled as the workspace spells it', () => {
    const sorted = uploads.sortUpload(state(), '', [picked('FONTS/raleway-bold.TTF', RALEWAY_TTF)]);
    expect(sorted.candidates.map((c) => [c.path, c.clashesWith])).toEqual([
      ['fonts/raleway-bold.TTF', 'fonts/Raleway-Bold.ttf'],
    ]);
  });

  it('adds a font by its hash; Keep both numbers it; Replace swaps it, and the Undo puts the old one back', async () => {
    const font = { sha256: await sha(RALEWAY_TTF), size: RALEWAY_TTF.byteLength };
    const added = made(
      state(),
      edits.planUpload(state(), [{ path: 'fonts/Raleway-Heavy.ttf', font, whenTaken: 'keep-both' }], 'fonts'),
    );
    expect(added.fonts['fonts/Raleway-Heavy.ttf']).toEqual(font);
    expect(added.entryPoints).toEqual(['main.pathogen']);
    const both = made(
      state(),
      edits.planUpload(state(), [{ path: 'fonts/Raleway-Bold.ttf', font, whenTaken: 'keep-both' }], 'fonts'),
    );
    expect(both.fonts).toEqual({ 'fonts/Raleway-Bold.ttf': BOLD, 'fonts/Raleway-Bold-2.ttf': font });
    const replaced = made(
      state(),
      edits.planUpload(state(), [{ path: 'fonts/Raleway-Bold.ttf', font, whenTaken: 'replace' }], 'fonts'),
    );
    expect(replaced.fonts).toEqual({ 'fonts/Raleway-Bold.ttf': font });
  });

  it('stores each font before the save names it, checks the server’s hash, and keeps the bytes and the details', async () => {
    const read = (await uploads.readFontFile(RALEWAY_TTF, look)) as FontFileRead;
    const store = vi.fn(async () => ({ sha256: read.font.sha256, size: read.font.size }));
    await fontFiles.storeFontFiles('ws-1', [read], store);
    expect(store.mock.calls).toEqual([['ws-1', RALEWAY_TTF]]);
    // Kept: read back without a request; its view and the pickers open with its details (note 110, 5f).
    expect(await fontFiles.fontFileBytes('ws-1', read.font.sha256)).toBe(RALEWAY_TTF);
    expect(await (await loadFontDetails()).keptFontDetails(read.font.sha256)).toBe(read.details);
    const wrong = vi.fn(async () => ({ sha256: '0'.repeat(64), size: 1 }));
    await expect(fontFiles.storeFontFiles('ws-1', [read], wrong)).rejects.toThrow(
      'The server stored a font file with another hash than its bytes have, so nothing was added.',
    );
  });

  it('a font is sent as a Blob: fetch copies an array body on the page (a 0.17 s long task for 20 MB, step 5g)', async () => {
    const { workspaceApi } = await import('../playground/services/api.js');
    const fetchSpy = vi.fn(async () => new Response(JSON.stringify({ sha256: 'x', size: 3 }), { status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);
    try {
      await workspaceApi.storeFont('ws-1', new Uint8Array([1, 2, 3]));
      const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
      expect([url, init.method, init.body instanceof Blob, (init.body as Blob).size]).toEqual([
        'http://api.test/workspace/ws-1/font',
        'PUT',
        true,
        3,
      ]);
      expect(new Uint8Array(await (init.body as Blob).arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('bytes read by hash that don’t have that hash are refused, and never kept', async () => {
    const sha256 = 'c'.repeat(64);
    const damaged = vi.fn(async () => minimalSfnt('not these'));
    await expect(fontFiles.fontFileBytes('ws-2', sha256, damaged)).rejects.toThrow('it came back damaged; try again');
    const right = minimalSfnt('right');
    const rightSha = await sha(right);
    const read = vi.fn(async () => right);
    expect(await fontFiles.fontFileBytes('ws-2', rightSha, read)).toBe(right);
    // Kept now: the second read makes no request.
    expect(await fontFiles.fontFileBytes('ws-2', rightSha, read)).toBe(right);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('without the library loaded, the check still holds: the browser’s hash (code review, step 4)', async () => {
    const global = window as unknown as { PathogenLang?: unknown };
    const lib = global.PathogenLang;
    delete global.PathogenLang;
    try {
      const damaged = vi.fn(async () => minimalSfnt('also not these'));
      await expect(fontFiles.fontFileBytes('ws-3', 'd'.repeat(64), damaged)).rejects.toThrow(
        'it came back damaged; try again',
      );
      const right = minimalSfnt('right without the library');
      expect(await fontFiles.fontFileBytes('ws-3', await sha(right), async () => right)).toBe(right);
    } finally {
      global.PathogenLang = lib;
    }
  });
});

describe('a new workspace with font files', () => {
  const calls = () => ({
    create: vi.fn(async (body: Record<string, unknown>) => ({
      id: 'ws-new',
      files: Object.fromEntries(Object.keys(body.files as object).map((p) => [p, { sha256: `sha-of-${p}` }])),
    })),
    storeFile: vi.fn(async () => ({ sha256: 'stored' })),
    storeFont: vi.fn(async (_id: string, bytes: Uint8Array) => ({ sha256: bytes === RALEWAY_TTF ? 'raleway' : '?' })),
    update: vi.fn(async () => ({})),
    delete: vi.fn(async () => ({})),
  });
  const fonts = {
    'fonts/Raleway-Bold.ttf': { font: { sha256: 'raleway', size: RALEWAY_TTF.byteLength }, bytes: RALEWAY_TTF },
  };

  it('creates with the texts, stores the fonts, then names every file by hash in one save', async () => {
    const api = calls();
    await create.createWorkspace(
      {
        name: 'Poster',
        description: '',
        files: { 'main.pathogen': { text: 'M 0 0' } },
        fonts,
        entryPoints: ['main.pathogen'],
        isPublic: false,
        preferences: {},
      },
      api,
    );
    expect(api.create.mock.calls[0][0]).not.toHaveProperty('fonts');
    expect(api.create.mock.calls[0][0].files).toEqual({ 'main.pathogen': { text: 'M 0 0' } });
    expect(api.storeFont.mock.calls).toEqual([['ws-new', RALEWAY_TTF]]);
    expect(api.update.mock.calls).toEqual([
      [
        'ws-new',
        {
          files: {
            'main.pathogen': { sha256: 'sha-of-main.pathogen' },
            'fonts/Raleway-Bold.ttf': { sha256: 'raleway' },
          },
          folders: [],
          entryPoints: ['main.pathogen'],
        },
      ],
    ]);
  });

  it('a font the server won’t store deletes the workspace: nothing half-made', async () => {
    const api = { ...calls(), storeFont: vi.fn(async () => Promise.reject(new Error('The file is not a font file.'))) };
    await expect(
      create.createWorkspace(
        {
          name: 'Poster',
          description: '',
          files: { 'main.pathogen': { text: 'M 0 0' } },
          fonts,
          isPublic: false,
          preferences: {},
        },
        api,
      ),
    ).rejects.toThrow('The file is not a font file.');
    expect(api.delete.mock.calls).toEqual([['ws-new']]);
  });
});

describe('a project with font files', () => {
  const pick = (files: PickedFile[]): ProjectPick => ({
    kind: 'folder',
    picked: 'poster',
    files,
    emptyFolders: [],
    truncated: false,
  });
  const planned = (result: ImportPlan | ImportRefusal): ImportPlan => {
    if (!result.ok) throw new Error(`refused: ${result.message}`);
    return result;
  };
  const MAIN =
    '@font "./fonts/Raleway Bold.ttf" 700;\n' +
    "define TextLayer('title') #{ font-family: 'Raleway Bold'; font-weight: 700; }\n";

  it('reads and checks each font, lists the fonts after the data files, and a name made to fit takes its @font line and names along', async () => {
    const plan = planned(
      await projectImport.planImport(
        pick([
          picked('main.pathogen', text(MAIN)),
          picked('data/dots.json', text('[1]')),
          picked('fonts/Raleway Bold.ttf', RALEWAY_TTF),
          picked('fonts/Cut.ttf', RALEWAY_TTF.slice(0, 4000)),
        ]),
        { look },
      ),
    );
    expect(plan.fontFiles).toEqual(['fonts/Raleway-Bold.ttf']);
    expect(plan.fonts['fonts/Raleway-Bold.ttf'].font).toEqual({
      sha256: await sha(RALEWAY_TTF),
      size: RALEWAY_TTF.byteLength,
    });
    expect(plan.renamed).toEqual([{ from: 'fonts/Raleway Bold.ttf', to: 'fonts/Raleway-Bold.ttf' }]);
    expect(plan.files['main.pathogen'].text).toBe(
      '@font "./fonts/Raleway-Bold.ttf" 700;\n' +
        "define TextLayer('title') #{ font-family: 'Raleway-Bold'; font-weight: 700; }\n",
    );
    expect(plan.files).not.toHaveProperty('fonts/Raleway-Bold.ttf');
    expect(plan.what).toBe('3 files in 2 folders');
    expect(uploads.leftOutLines(plan.leftOut)).toEqual([
      'fonts/Cut.ttf is damaged or incomplete: its tables run past the end of the file.',
    ]);
  });

  it('a project of only font files is one', async () => {
    const plan = planned(await projectImport.planImport(pick([picked('A.ttf', RALEWAY_TTF)]), { look }));
    expect([plan.fontFiles, plan.entryPoints, Object.keys(plan.files)]).toEqual([['A.ttf'], [], []]);
  });
});
