// @vitest-environment jsdom
//
// Font files in the playground's store (font files, build step 3a; note 108).
// A font file is never text: the store holds it by hash and size beside the
// texts, and every save, snapshot, count and edit takes it along. The server
// takes a manifest that leaves a font out as a delete, so the failure this
// guards against is silent: a body or a manifest built from the texts alone.
// The real engine sits on window.PathogenLang, as the bundle does in the browser.

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { autosave } from '../playground/services/autosave.js';
import { saveRefusal } from '../playground/services/save-limits.js';
import { applyToWorkspace } from '../playground/services/workspace-apply.js';
import {
  applyChange,
  planDelete,
  planDuplicate,
  planMove,
  planNewFile,
  planNewFolder,
  planRename,
  planSetMain,
  planUpload,
} from '../playground/services/workspace-edits.js';
import {
  filesWithoutText,
  withDeferredTexts,
  withOpenFileText,
  workspaceFromAnswer,
  workspaceNow,
  workspaceTexts,
} from '../playground/services/workspace-files.js';
import { store } from '../playground/state/store.js';
import { readDeferredFiles } from '../playground/utils/deferred-files.js';

import type { Planned, WorkspaceState } from '../playground/services/workspace-edits.js';
import type { FontEntry, WorkspaceTexts } from '../playground/services/workspace-files.js';

const { updateSpy } = vi.hoisted(() => ({ updateSpy: vi.fn() }));
vi.mock('../playground/services/api.js', () => ({ workspaceApi: { update: updateSpy } }));

const loadEngine = async () => import('../src');
let engine: Awaited<ReturnType<typeof loadEngine>>;
beforeAll(async () => {
  engine = await loadEngine();
  (window as unknown as { PathogenLang: unknown }).PathogenLang = engine;
});

const MB = 1024 * 1024;
const BOLD: FontEntry = { sha256: 'b'.repeat(64), size: 140_000 };
const REGULAR: FontEntry = { sha256: 'a'.repeat(64), size: 130_000 };
const MAIN = '@font "./fonts/Raleway-Bold.ttf" 700;\nM 0 0 h 10\n';
const GEARS = 'module;\nexport fn gear(r) {\n  circle(0, 0, r);\n}\n';

const shaOf = async (text: string): Promise<string> => (await engine.workspaceFileEntry(text)).sha256;

/** The server's content hash for a workspace, font files by their entries (src/workspace/files.ts). */
async function serverHash(
  texts: Record<string, string>,
  fonts: Record<string, FontEntry>,
  folders: string[],
  entryPoints: string[],
): Promise<string> {
  const files: Record<string, { sha256: string; size: number }> = { ...fonts };
  for (const [path, text] of Object.entries(texts)) files[path] = await engine.workspaceFileEntry(text);
  return engine.workspaceContentHash({ files, folders, entryPoints });
}

describe('a load holds font files by hash, never as text', () => {
  const answer = {
    files: {
      'main.pathogen': { text: MAIN, sha256: 'm'.repeat(64), size: MAIN.length },
      'fonts/Raleway-Bold.ttf': { sha256: BOLD.sha256, size: BOLD.size, deferred: true },
      'data/trips.json': { sha256: 'd'.repeat(64), size: 3 * MB, deferred: true },
    },
    folders: [],
    entryPoints: ['main.pathogen'],
  };

  it("reads a deferred data file's text, never a font's", async () => {
    const read = vi.fn(async (sha256: string) => (sha256 === 'd'.repeat(64) ? '[]' : 'garbled'));
    const loaded = await withDeferredTexts(answer, read);
    expect(read.mock.calls).toEqual([['d'.repeat(64)]]);
    expect(loaded.files!['fonts/Raleway-Bold.ttf']).toEqual(answer.files['fonts/Raleway-Bold.ttf']);
    expect(loaded.files!['data/trips.json']).toEqual({ sha256: 'd'.repeat(64), size: 3 * MB, text: '[]' });
  });

  it('a workspace whose only deferred file is a font reads nothing', async () => {
    const read = vi.fn(async () => 'garbled');
    const files = { ...answer.files } as Partial<typeof answer.files>;
    delete files['data/trips.json'];
    expect(await withDeferredTexts({ ...answer, files }, read)).toEqual({ ...answer, files });
    expect(read).not.toHaveBeenCalled();
  });

  it('readDeferredFiles leaves what `leave` names as it came', async () => {
    const read = vi.fn(async () => '{}');
    const out = await readDeferredFiles(answer.files, read, (path) => path.endsWith('.ttf'));
    expect(out.failed.size).toBe(0);
    expect(out.files['fonts/Raleway-Bold.ttf']).toEqual(answer.files['fonts/Raleway-Bold.ttf']);
  });

  it('the store gets the font by hash and size, apart from the texts', async () => {
    const loaded = await withDeferredTexts(answer, async () => '[]');
    const fields = workspaceFromAnswer(loaded);
    expect(fields.workspaceFonts).toEqual({ 'fonts/Raleway-Bold.ttf': BOLD });
    expect(Object.keys(fields.workspaceFiles).sort()).toEqual(['data/trips.json', 'main.pathogen']);
    // A font held by hash isn't a file the playground can't hold: autosave arms.
    expect(filesWithoutText(loaded)).toEqual([]);
  });

  it('a font without its hash (withheld, as a visitor gets it) is one the playground can’t hold', () => {
    const withheld = {
      ...answer,
      files: { ...answer.files, 'fonts/Raleway-Bold.ttf': { size: BOLD.size, withheld: true } },
    };
    expect(filesWithoutText(withheld as never)).toEqual(['data/trips.json', 'fonts/Raleway-Bold.ttf']);
  });
});

describe('the workspace view of the store', () => {
  const state = (over: Partial<Parameters<typeof workspaceTexts>[0]> = {}) => ({
    workspaceFiles: { 'main.pathogen': MAIN },
    workspaceFonts: { 'fonts/Raleway-Bold.ttf': BOLD },
    workspaceFolders: [],
    workspaceEntryPoints: ['main.pathogen'],
    openFile: 'main.pathogen' as string | null,
    code: MAIN,
    ...over,
  });

  it('carries the fonts, and the editor’s text never lands on a font’s path', () => {
    const workspace = workspaceTexts(state({ openFile: 'fonts/Raleway-Bold.ttf', code: 'typed' }));
    expect([...workspace.fonts]).toEqual([['fonts/Raleway-Bold.ttf', BOLD]]);
    expect(workspace.texts.has('fonts/Raleway-Bold.ttf')).toBe(false);
    expect(withOpenFileText(workspace, 'more').texts.has('fonts/Raleway-Bold.ttf')).toBe(false);
  });

  it('a workspace holding only font files is a loaded one: its program list is its own', () => {
    const workspace = workspaceTexts(
      state({ workspaceFiles: {}, workspaceEntryPoints: [], openFile: 'fonts/Raleway-Bold.ttf', code: '' }),
    );
    expect(workspace.entryPoints).toEqual([]);
    expect(workspace.texts.size).toBe(0);
  });
});

describe('autosave names font files by hash in every save', () => {
  const TEXTS = { 'main.pathogen': MAIN, 'parts/gears.pathogen': GEARS };
  const FONTS = { 'fonts/Raleway-Bold.ttf': BOLD };

  /** A workspace with a font, loaded and armed as workspace-view does for its owner. */
  async function load(id: string, texts: Record<string, string> = TEXTS, fonts: Record<string, FontEntry> = FONTS) {
    store.update({
      workspaceFiles: texts,
      workspaceFonts: fonts,
      workspaceFolders: [],
      workspaceEntryPoints: ['main.pathogen'],
      openFile: 'main.pathogen',
      code: texts['main.pathogen'],
    });
    const shas: Record<string, string> = {};
    for (const [path, text] of Object.entries(texts)) shas[path] = await shaOf(text);
    const hash = await serverHash(texts, fonts, [], ['main.pathogen']);
    autosave.init(id, hash, 1, { shas, texts, justMain: false });
  }

  beforeEach(() => updateSpy.mockReset());
  afterEach(() => {
    autosave.stop();
    store.update({ workspaceFiles: {}, workspaceFonts: {}, workspaceFolders: [], workspaceEntryPoints: [] });
  });

  it('an edit to a text: the save names the font by hash beside it', async () => {
    await load('ws-font-1');
    store.set('code', `${MAIN}h 5\n`);
    autosave.onChange();
    updateSpy.mockResolvedValueOnce({ rev: 2, updatedAt: 'now' });
    await autosave.saveNow();
    expect(updateSpy.mock.calls[0][1]).toEqual({
      files: {
        'main.pathogen': { text: `${MAIN}h 5\n` },
        'parts/gears.pathogen': { sha256: await shaOf(GEARS) },
        'fonts/Raleway-Bold.ttf': { sha256: BOLD.sha256 },
      },
      folders: [],
      entryPoints: ['main.pathogen'],
      baseRev: 1,
    });
  });

  it('the page-teardown save names it too', async () => {
    await load('ws-font-2');
    store.set('code', `${MAIN}h 6\n`);
    autosave.onChange();
    updateSpy.mockResolvedValueOnce({ rev: 2 });
    // Not awaited: a teardown save is out before saveNow returns.
    const sent = autosave.saveNow({ keepalive: true });
    expect((updateSpy.mock.calls[0][1] as { files: Record<string, unknown> }).files['fonts/Raleway-Bold.ttf']).toEqual({
      sha256: BOLD.sha256,
    });
    expect(await sent).toBe(true);
  });

  it("the playground's hash of a workspace with a font is the server's: nothing changed sends nothing", async () => {
    await load('ws-font-3');
    autosave.onChange(workspaceNow());
    expect(await autosave.saveNow()).toBe(true);
    expect(updateSpy).not.toHaveBeenCalled();
  });

  it('main.pathogen and a font file is not just main: it saves as files, never as code', async () => {
    const texts = { 'main.pathogen': MAIN };
    store.update({
      workspaceFiles: texts,
      workspaceFonts: FONTS,
      workspaceFolders: [],
      workspaceEntryPoints: ['main.pathogen'],
      openFile: 'main.pathogen',
      code: MAIN,
    });
    // As the server first held it: just main.pathogen (the font comes with this save).
    autosave.init('ws-font-4', await serverHash(texts, {}, [], ['main.pathogen']), 1, {
      shas: { 'main.pathogen': await shaOf(MAIN) },
      texts,
      justMain: true,
    });
    autosave.onChange(workspaceNow());
    updateSpy.mockResolvedValueOnce({ rev: 2 });
    await autosave.saveNow();
    expect(updateSpy.mock.calls[0][1]).toEqual({
      files: { 'main.pathogen': { sha256: await shaOf(MAIN) }, 'fonts/Raleway-Bold.ttf': { sha256: BOLD.sha256 } },
      folders: [],
      entryPoints: ['main.pathogen'],
      baseRev: 1,
    });
  });

  it('a snapshot of a workspace autosave doesn’t hold still names the font by hash', () => {
    const body = autosave.filesBody(
      {
        texts: new Map([['main.pathogen', MAIN]]),
        fonts: new Map(Object.entries(FONTS)),
        folders: [],
        entryPoints: ['main.pathogen'],
      },
      'ws-not-held',
    );
    expect(body.files).toEqual({
      'main.pathogen': { text: MAIN },
      'fonts/Raleway-Bold.ttf': { sha256: BOLD.sha256 },
    });
  });
});

describe('the save limits count font files', () => {
  const workspace = (texts: Record<string, string>, fonts: Record<string, FontEntry>): WorkspaceTexts => ({
    texts: new Map(Object.entries(texts)),
    fonts: new Map(Object.entries(fonts)),
    folders: [],
    entryPoints: ['main.pathogen'],
    openFile: 'main.pathogen',
  });

  it('toward the 50 MB a workspace holds', () => {
    const fonts = {
      'fonts/A.ttf': { sha256: '1'.repeat(64), size: 18 * MB },
      'fonts/B.ttf': { sha256: '2'.repeat(64), size: 18 * MB },
      'fonts/C.ttf': { sha256: '3'.repeat(64), size: 14 * MB },
    };
    expect(saveRefusal(workspace({ 'main.pathogen': 'M 0 0' }, fonts))).toEqual({
      file: 'main.pathogen',
      message: `Not saved: the workspace's files would be ${engine.megabytes(50 * MB + 5)}, more than the 50 MB a workspace can hold. Your edits stay in the editor.`,
    });
    expect(saveRefusal(workspace({ 'main.pathogen': 'M 0 0' }, { 'fonts/A.ttf': fonts['fonts/A.ttf'] }))).toBeNull();
  });

  it('a font file past its own 20 MB says so, by its kind', () => {
    const big = { 'fonts/Big.ttf': { sha256: '4'.repeat(64), size: 21 * MB } };
    expect(saveRefusal(workspace({ 'main.pathogen': 'M 0 0' }, big))).toEqual({
      file: 'fonts/Big.ttf',
      message:
        'Not saved: 21 MB, more than the 20 MB a font file can be in a workspace. Your edits stay in the editor.',
    });
  });
});

// The edits: a row per plan that builds a workspace. Each succeeding plan is
// checked as tests/playground-workspace-edits does: its Undo puts the
// workspace back exactly.
describe('the edits carry font files', () => {
  const fontsWorkspace = (): WorkspaceState => ({
    files: { 'main.pathogen': MAIN, 'parts/gears.pathogen': GEARS },
    fonts: { 'fonts/Raleway-Bold.ttf': BOLD, 'fonts/Raleway-Regular.ttf': REGULAR },
    folders: [],
    entryPoints: ['main.pathogen'],
  });

  /** A plan that succeeds: the workspace it leaves, after checking its Undo. */
  function made(state: WorkspaceState, planned: Planned): WorkspaceState {
    if (!planned.ok) throw new Error(`refused: ${planned.message}`);
    const after = applyChange(state, planned.change);
    expect(applyChange(after, planned.undo)).toEqual(state);
    return after;
  }
  const refused = (planned: Planned): string => (planned.ok ? 'not refused' : planned.message);

  it('Rename… keeps a font file’s extension and moves its entry', () => {
    const after = made(fontsWorkspace(), planRename(fontsWorkspace(), 'fonts/Raleway-Bold.ttf', 'Raleway-Heavy'));
    expect(after.fonts).toEqual({ 'fonts/Raleway-Heavy.ttf': BOLD, 'fonts/Raleway-Regular.ttf': REGULAR });
    expect(after.files).toEqual(fontsWorkspace().files);
  });

  it('Rename… of the folder moves the font files in it', () => {
    const after = made(fontsWorkspace(), planRename(fontsWorkspace(), 'fonts', 'type'));
    expect(after.fonts).toEqual({ 'type/Raleway-Bold.ttf': BOLD, 'type/Raleway-Regular.ttf': REGULAR });
  });

  it('Move to… moves a font file, and a folder with its fonts', () => {
    const one = made(fontsWorkspace(), planMove(fontsWorkspace(), 'fonts/Raleway-Bold.ttf', 'parts'));
    expect(one.fonts).toEqual({ 'parts/Raleway-Bold.ttf': BOLD, 'fonts/Raleway-Regular.ttf': REGULAR });
    const folder = made(fontsWorkspace(), planMove(fontsWorkspace(), 'fonts', 'parts'));
    expect(folder.fonts).toEqual({ 'parts/fonts/Raleway-Bold.ttf': BOLD, 'parts/fonts/Raleway-Regular.ttf': REGULAR });
  });

  it('Delete… of a font file, and of a folder of them; the Undo puts each back by its hash', () => {
    const one = made(fontsWorkspace(), planDelete(fontsWorkspace(), 'fonts/Raleway-Bold.ttf'));
    expect(one.fonts).toEqual({ 'fonts/Raleway-Regular.ttf': REGULAR });
    const folder = made(fontsWorkspace(), planDelete(fontsWorkspace(), 'fonts'));
    expect(folder.fonts).toEqual({});
    expect(folder.files).toEqual(fontsWorkspace().files);
  });

  it('Duplicate of a font file: the same bytes under a numbered name', () => {
    const after = made(fontsWorkspace(), planDuplicate(fontsWorkspace(), 'fonts/Raleway-Bold.ttf'));
    expect(after.fonts['fonts/Raleway-Bold-2.ttf']).toEqual(BOLD);
    expect(after.entryPoints).toEqual(['main.pathogen']);
  });

  it('a folder holding only font files holds files: a new folder can’t take its name', () => {
    expect(refused(planNewFolder(fontsWorkspace(), '', 'fonts'))).toBe('The top of the workspace already has fonts/.');
    expect(refused(planNewFolder(fontsWorkspace(), 'fonts', 'Raleway-Bold.ttf'))).toBe(
      'fonts/ already has Raleway-Bold.ttf.',
    );
  });

  it('font files count toward the 20 files', () => {
    const state = fontsWorkspace();
    for (let i = 0; i < 16; i++) state.files[`part-${i}.pathogen`] = 'M 0 0';
    expect(refused(planNewFile(state, '', 'one-more', 'program'))).toBe(
      'A workspace can hold at most 20 files, and this one has 20.',
    );
    expect(refused(planUpload(state, [{ path: 'extra.pathogen', text: 'M 0 0', whenTaken: 'keep-both' }], ''))).toBe(
      'A workspace can hold at most 20 files: this one has 20, and the upload would make 21.',
    );
  });

  it('font files count toward the 50 MB an upload may take the workspace to', () => {
    const state: WorkspaceState = {
      files: { 'main.pathogen': 'M 0 0' },
      fonts: {
        'fonts/A.ttf': { sha256: '1'.repeat(64), size: 19 * MB },
        'fonts/B.ttf': { sha256: '2'.repeat(64), size: 19 * MB },
        'fonts/C.ttf': { sha256: '3'.repeat(64), size: 10 * MB },
      },
      folders: [],
      entryPoints: ['main.pathogen'],
    };
    const data = `[${'1,'.repeat(MB)}1]`;
    const before = 48 * MB + 'M 0 0'.length;
    const message = refused(planUpload(state, [{ path: 'big.json', text: data, whenTaken: 'keep-both' }], ''));
    expect(message).toBe(
      `A workspace can hold at most 50 MB: its files are ${engine.megabytes(before)}, and the upload would make them ${engine.megabytes(before + data.length)}.`,
    );
  });

  it('a font file is never the main, and never a program', () => {
    expect(refused(planSetMain(fontsWorkspace(), 'fonts/Raleway-Bold.ttf'))).toBe("A font file can't be the main.");
  });
});

describe('a change lands in the store with the fonts', () => {
  afterEach(() => {
    store.update({ workspaceFiles: {}, workspaceFonts: {}, workspaceFolders: [], workspaceEntryPoints: [] });
  });

  it("a font file's rename moves the store's entry; a folder's delete takes its fonts", () => {
    store.update({
      workspaceId: 'ws-apply',
      workspaceFiles: { 'main.pathogen': MAIN },
      workspaceFonts: { 'fonts/Raleway-Bold.ttf': BOLD },
      workspaceFolders: [],
      workspaceEntryPoints: ['main.pathogen'],
      openFile: 'main.pathogen',
      openFiles: ['main.pathogen'],
      code: MAIN,
    });
    const state = (): WorkspaceState => ({
      files: { 'main.pathogen': MAIN },
      fonts: store.get('workspaceFonts') as Record<string, FontEntry>,
      folders: store.get('workspaceFolders') as string[],
      entryPoints: ['main.pathogen'],
    });
    const renamed = planRename(state(), 'fonts/Raleway-Bold.ttf', 'Raleway-Heavy');
    if (!renamed.ok) throw new Error(renamed.message);
    expect(applyToWorkspace(renamed.change).ok).toBe(true);
    expect(store.get('workspaceFonts')).toEqual({ 'fonts/Raleway-Heavy.ttf': BOLD });
    expect([...workspaceNow().fonts.keys()]).toEqual(['fonts/Raleway-Heavy.ttf']);

    const deleted = planDelete(state(), 'fonts');
    if (!deleted.ok) throw new Error(deleted.message);
    const result = applyToWorkspace(deleted.change);
    expect(result.ok && result.removed).toEqual(['fonts/Raleway-Heavy.ttf']);
    expect(store.get('workspaceFonts')).toEqual({});
    expect(store.get('workspaceFiles')).toEqual({ 'main.pathogen': MAIN });
  });
});
