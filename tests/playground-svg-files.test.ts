// @vitest-environment jsdom
//
// SVG import, step 6: an SVG file in the playground's workspace
// (docs/workspace-files.md "SVG files"; note 118; the list of what had to
// change is project-docs/modules/verify/svg-import/file-kind-branches.md).
//
// The playground used to ask "is it a data file, a font, or else Pathogen?".
// An SVG file is a fourth answer: text, as a data file is, but never a
// program or a module, never read as Pathogen, read-only, and with its own
// icon and view. These tests go through every service that asks.
// The real engine sits on window.PathogenLang, as the bundle does in the browser.

import { beforeAll, describe, expect, it, vi } from 'vitest';

import { readMessage } from '../playground/services/error-place.js';
import { tabItems } from '../playground/services/open-files.js';
import { saveRefusal } from '../playground/services/save-limits.js';
import {
  forgetSvgDetails,
  keepSvgDetails,
  onSvgDetails,
  svgDetailsFor,
  svgDetailsNow,
  svgDetailsVersion,
} from '../playground/services/svg-details.js';
import {
  canHold,
  kindReason,
  leftOutLine,
  svgProblem,
  textOf,
  tooLargeReason,
} from '../playground/services/uploads.js';
import {
  applyChange,
  deleteSummary,
  entryPointsAfterEdit,
  extensionFor,
  planDelete,
  planDuplicate,
  planMove,
  planRename,
  planSetMain,
  planUpload,
  renamedPath,
} from '../playground/services/workspace-edits.js';
import {
  fileToOpen,
  isDataFile,
  isImportedFile,
  isSvgFile,
  programToShow,
  workspaceTexts,
} from '../playground/services/workspace-files.js';
import { viewerLanguage } from '../playground/utils/cm-json-language.js';
import { FILE_ICONS, fileIcon } from '../playground/utils/file-icons.js';
import { KeptByText } from '../playground/utils/kept-by-text.js';
import { isSvgPath, snapshotViewerFiles, sourceFileKind } from '../playground/utils/snapshot-viewer-files.js';

import type { SvgDetailsAnswer } from '../playground/services/svg-details.js';
import type { Planned, WorkspaceState } from '../playground/services/workspace-edits.js';

// The API client reads its base as it loads.
vi.hoisted(() => {
  (globalThis as { __PATHOGEN_API_BASE__?: string }).__PATHOGEN_API_BASE__ = 'http://localhost:8787';
});

const loadEngine = async () => import('../src');
let engine: Awaited<ReturnType<typeof loadEngine>>;
beforeAll(async () => {
  engine = await loadEngine();
  (window as unknown as { PathogenLang: unknown }).PathogenLang = engine;
});

const SVG = 'xmlns="http://www.w3.org/2000/svg"';
const PLATE = `<svg ${SVG} viewBox="0 0 210 120">
  <g id="cuts"><rect id="outline" width="190" height="100" rx="8"/><circle class="hole" r="4"/></g>
</svg>
`;
const MAIN = 'import plate from "./art/plate.svg";\nplate.toPathBlock().drawTo(0, 0);\n';
const KIT = 'module;\nimport plate from "../art/plate.svg";\nexport const outline = plate.querySelector("#outline");\n';

const workspace = (): WorkspaceState => ({
  files: { 'main.pathogen': MAIN, 'parts/kit.pathogen': KIT, 'art/plate.svg': PLATE, 'data/sizes.json': '[4]' },
  fonts: {},
  folders: [],
  entryPoints: ['main.pathogen'],
});

/** The server takes the workspace: its own check of the files, folders and program list. */
function serverTakes(state: WorkspaceState): string | null {
  const checked = engine.checkWorkspaceManifest({
    files: Object.fromEntries(Object.keys(state.files).map((p) => [p, { sha256: '0'.repeat(64), size: 1 }])),
    folders: state.folders,
    entryPoints: state.entryPoints,
  });
  return checked.ok ? null : checked.message;
}

function made(state: WorkspaceState, planned: Planned): WorkspaceState {
  if (!planned.ok) throw new Error(`refused: ${planned.message}`);
  const after = applyChange(state, planned.change);
  expect(serverTakes(after)).toBeNull();
  // Its Undo puts the workspace back exactly.
  expect(applyChange(after, planned.undo)).toEqual(state);
  return after;
}

describe('what kind of file it is', () => {
  it('an SVG file is its own kind: imported by a name, as a data file is, and never a data file', () => {
    expect(['art/plate.svg', 'art/PLATE.SVG', 'data/sizes.json', 'main.pathogen', 'a.svgz'].map(isSvgFile)).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
    expect(isDataFile('art/plate.svg')).toBe(false);
    expect(['art/plate.svg', 'data/sizes.json', 'main.pathogen'].map(isImportedFile)).toEqual([true, true, false]);
  });

  it('it is never the program shown, and opens first only when the workspace holds nothing else', () => {
    const texts = workspaceTexts({
      workspaceFiles: { 'art/plate.svg': PLATE, 'z.pathogen': 'M 0 0' },
      workspaceFonts: {},
      workspaceFolders: [],
      workspaceEntryPoints: [],
      openFile: 'art/plate.svg',
      code: PLATE,
    });
    expect(programToShow(texts, null)).toBe('z.pathogen');
    expect(fileToOpen({ 'art/plate.svg': PLATE, 'z.pathogen': 'M 0 0' }, [])).toBe('z.pathogen');
    expect(fileToOpen({ 'art/plate.svg': PLATE }, [])).toBe('art/plate.svg');
    // With only SVG files, nothing is a program: main.pathogen, which has no text, so the preview draws nothing.
    const only = workspaceTexts({
      workspaceFiles: { 'art/plate.svg': PLATE },
      workspaceFonts: {},
      workspaceFolders: [],
      workspaceEntryPoints: [],
      openFile: 'art/plate.svg',
      code: PLATE,
    });
    expect(programToShow(only, null)).toBe('main.pathogen');
  });

  it('its tab and its icon are its own', () => {
    const items = tabItems(
      ['main.pathogen', 'art/plate.svg', 'data/sizes.json'],
      (path) => workspace().files[path],
      (_path, text) => text.startsWith('module;'),
    );
    expect(items.map((item) => [item.name, item.kind])).toEqual([
      ['main', 'program'],
      ['plate.svg', 'svg'],
      ['sizes.json', 'data'],
    ]);
    expect(fileIcon('svg', 'art/plate.svg')).toBe(FILE_ICONS.svg);
    expect(FILE_ICONS.svg).not.toBe(FILE_ICONS.data);
  });
});

describe("the workspace's edits", () => {
  it('an upload with an SVG file goes in: the file is never a program, so the save is taken', () => {
    const state: WorkspaceState = {
      files: { 'main.pathogen': 'M 0 0' },
      fonts: {},
      folders: [],
      entryPoints: ['main.pathogen'],
    };
    const after = made(
      state,
      planUpload(
        state,
        [
          { path: 'art/plate.svg', text: PLATE, whenTaken: 'keep-both' },
          { path: 'sketch.pathogen', text: 'M 1 1', whenTaken: 'keep-both' },
        ],
        '',
      ),
    );
    expect(Object.keys(after.files).sort()).toEqual(['art/plate.svg', 'main.pathogen', 'sketch.pathogen']);
    // Only the .pathogen file joined the list. (Before, the SVG file did, and the server refused the whole save.)
    expect(after.entryPoints).toEqual(['main.pathogen', 'sketch.pathogen']);
  });

  it('Replace puts the new text at the same path, and the program list stays as it was', () => {
    const state = workspace();
    const newer = PLATE.replace('rx="8"', 'rx="12"');
    const after = made(state, planUpload(state, [{ path: 'art/plate.svg', text: newer, whenTaken: 'replace' }], 'art'));
    expect(after.files['art/plate.svg']).toBe(newer);
    expect(after.entryPoints).toEqual(['main.pathogen']);
  });

  it('Rename… keeps .svg, whatever is typed, and the imports follow', () => {
    expect(extensionFor('art/plate.svg')).toBe('.svg');
    expect(renamedPath('art/plate.svg', 'badge', false)).toBe('art/badge.svg');
    expect(renamedPath('art/plate.svg', 'badge.svg', false)).toBe('art/badge.svg');
    expect(renamedPath('art/plate.svg', 'badge.SVG', false)).toBe('art/badge.svg');
    const state = workspace();
    const after = made(state, planRename(state, 'art/plate.svg', 'badge'));
    expect(Object.keys(after.files)).toContain('art/badge.svg');
    expect(after.files['art/badge.svg']).toBe(PLATE);
    expect(after.files['main.pathogen']).toContain('import plate from "./art/badge.svg";');
    expect(after.files['parts/kit.pathogen']).toContain('import plate from "../art/badge.svg";');
  });

  it('Move to… takes it to another folder, and the imports follow', () => {
    const state = workspace();
    const after = made(state, planMove(state, 'art/plate.svg', 'parts'));
    expect(after.files['parts/plate.svg']).toBe(PLATE);
    expect(after.files['main.pathogen']).toContain('import plate from "./parts/plate.svg";');
    expect(after.files['parts/kit.pathogen']).toContain('import plate from "./plate.svg";');
  });

  it('Duplicate copies it as an SVG file; it is never made the main; typing never lists it', () => {
    const state = workspace();
    const copied = made(state, planDuplicate(state, 'art/plate.svg'));
    const copy = Object.keys(copied.files).find((path) => path.startsWith('art/plate') && path !== 'art/plate.svg')!;
    expect(copy).toMatch(/^art\/plate.*\.svg$/);
    expect(copied.entryPoints).toEqual(['main.pathogen']);
    const main = planSetMain(state, 'art/plate.svg');
    expect(main.ok ? '(made)' : main.message).toBe("An SVG file can't be the main.");
    expect(entryPointsAfterEdit(state, 'art/plate.svg', 'M 0 0;')).toBeNull();
  });

  it("Delete… names the files that import it, and never reads an SVG file's text for imports", () => {
    const state = workspace();
    // Text that would read as an import, in an SVG file: it isn't one.
    state.files['art/trick.svg'] = `<svg ${SVG}><desc>import x from "./plate.svg";</desc></svg>`;
    expect(deleteSummary(state, 'art/plate.svg')).toEqual({
      files: ['art/plate.svg'],
      importers: ['main.pathogen', 'parts/kit.pathogen'],
    });
    const after = made(state, planDelete(state, 'art/plate.svg'));
    expect(Object.keys(after.files)).not.toContain('art/plate.svg');
  });
});

describe('an upload', () => {
  it('holds .svg; the reasons for one left out are the docs’', async () => {
    expect([canHold('plate.svg'), canHold('PLATE.SVG'), canHold('plate.svgz'), canHold('notes.txt')]).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(kindReason('notes.txt', '')).toBe(
      'a workspace holds .pathogen files, data files (.json, .geojson, .topojson, .fold, .yaml, .yml, .csv and .tsv), SVG files (.svg) and font files (.ttf, .otf, .woff and .woff2).',
    );
    // docs/workspace-files.md "Uploading files": `map.svg: 8.2 MB, more than the 5 MB an SVG file can be in a workspace.`
    expect(leftOutLine({ name: 'map.svg', reason: tooLargeReason('map.svg', 8.2 * 1024 * 1024) })).toBe(
      'map.svg: 8.2 MB, more than the 5 MB an SVG file can be in a workspace.',
    );
    const notText = textOf(new Uint8Array([0x3c, 0xff, 0xfe]).buffer, 'plate.svg');
    expect(notText).toEqual({ problem: "isn't UTF-8 text, so it can't be an SVG file." });
    // "SVG files": `notes.svg isn't an SVG file: its first element is <html>, not <svg>.`
    const problem = await svgProblem('<html><body/></html>');
    expect(leftOutLine({ name: 'notes.svg', reason: problem!, sentence: true })).toBe(
      "notes.svg isn't an SVG file: its first element is <html>, not <svg>.",
    );
    expect(await svgProblem(PLATE)).toBeNull();
  });

  it("asks the worker when given one, and says so if the worker can't answer", async () => {
    const asked: string[] = [];
    // The worker's response is unpacked by the client; here its answer is taken from it, as the client does.
    const viaWorker = async (text: string): Promise<SvgDetailsAnswer> => {
      asked.push(text);
      const response = engine.answerSvgDetails({ id: 1, type: 'svgDetails', text });
      if (!response.success) throw new Error(response.error);
      return response.answer;
    };
    expect(await svgProblem(PLATE, viaWorker)).toBeNull();
    expect(await svgProblem(`<svg ${SVG}><g></svg>`, viaWorker)).toBe(
      "line 1, col 44: </svg> closes a <g> that's still open.",
    );
    expect(asked).toHaveLength(2);
    expect(await svgProblem(PLATE, async () => Promise.reject(new Error('Worker error')))).toBe('couldn’t be read.');
  });
});

describe('a mistake in an SVG file, read from the compile’s message', () => {
  it('is placed in the file, with the import that read it', () => {
    const message = [
      "art/plate.svg line 4, col 3: </g> closes a <path> that's still open.",
      '  imported from main.pathogen line 2',
    ].join('\n');
    expect(readMessage(message, 'main.pathogen')).toEqual([
      {
        file: 'art/plate.svg',
        line: 4,
        column: 3,
        text: "</g> closes a <path> that's still open.",
        steps: [{ kind: 'imported from', file: 'main.pathogen', line: 2 }],
        site: { line: 2, column: 1 },
      },
    ]);
  });

  it("a file that isn't SVG has no place in it: under its name, at the program's import", () => {
    const message = [
      "art/notes.svg isn't an SVG file: its first element is <html>, not <svg>.",
      '  imported from main.pathogen line 1',
    ].join('\n');
    expect(readMessage(message, 'main.pathogen')).toEqual([
      {
        file: 'art/notes.svg',
        line: null,
        column: null,
        text: "isn't an SVG file: its first element is <html>, not <svg>.",
        steps: [{ kind: 'imported from', file: 'main.pathogen', line: 1 }],
        site: { line: 1, column: 1 },
      },
    ]);
  });

  it("a mistake inside a shape is the program's line that read it", () => {
    const message =
      'Line 2, col 1: <rect id="outline"> at art/plate.svg line 2 has width="50%". Pathogen reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in.';
    const [reading] = readMessage(message, 'main.pathogen');
    expect([reading.file, reading.line, reading.column]).toEqual(['main.pathogen', 2, 1]);
    expect(reading.text).toContain('at art/plate.svg line 2 has width="50%"');
  });
});

describe('a save past the limit', () => {
  it('names an SVG file as one', () => {
    const big = `<svg ${SVG}><title>${'x'.repeat(5 * 1024 * 1024)}</title></svg>`;
    const refusal = saveRefusal({
      texts: new Map([
        ['main.pathogen', MAIN],
        ['art/map.svg', big],
      ]),
      fonts: new Map(),
      folders: [],
      entryPoints: ['main.pathogen'],
      openFile: 'main.pathogen',
    });
    expect(refusal).toEqual({
      file: 'art/map.svg',
      message:
        'Not saved: 5.1 MB, more than the 5 MB an SVG file can be in a workspace. Your edits stay in the editor.',
    });
  });
});

describe('the read-only viewers (a snapshot, the review screen, View source)', () => {
  it('an SVG file is its own kind, shown as plain text, and never read as Pathogen', () => {
    const calls: string[] = [];
    const viewerEngine = {
      isModuleSource: (text: string): boolean => {
        calls.push(text);
        return text.startsWith('module;');
      },
      workspaceProjectFileText: engine.workspaceProjectFileText,
      workspaceFileKind: engine.workspaceFileKind,
    };
    expect(isSvgPath('art/plate.svg', viewerEngine)).toBe(true);
    // Text that starts like a module: still an SVG file, and never asked.
    expect(sourceFileKind('art/plate.svg', 'module;', viewerEngine)).toBe('svg');
    expect(calls).toEqual([]);
    expect(viewerLanguage('svg', PLATE)).toBe('plain');

    const { viewer } = snapshotViewerFiles(
      {
        files: {
          'main.pathogen': { text: MAIN },
          'art/plate.svg': { text: PLATE },
          'data/sizes.json': { text: '[4]' },
        },
        entryPoints: ['main.pathogen'],
      } as Parameters<typeof snapshotViewerFiles>[0],
      viewerEngine,
    );
    const kinds = Object.fromEntries(viewer.files.map((file) => [file.path, file.kind]));
    expect(kinds).toMatchObject({ 'main.pathogen': 'program', 'art/plate.svg': 'svg', 'data/sizes.json': 'data' });
    expect(viewer.files.find((file) => file.path === 'art/plate.svg')!.text).toBe(PLATE);
  });
});

describe("an SVG file's details on the page (services/svg-details.ts)", () => {
  const answerOf = (text: string): SvgDetailsAnswer =>
    (engine.answerSvgDetails({ id: 1, type: 'svgDetails', text }) as unknown as { answer: SvgDetailsAnswer }).answer;

  it('are asked of the worker once a text, kept by path, and listeners hear each answer', async () => {
    forgetSvgDetails();
    const asked: string[] = [];
    const look = async (text: string): Promise<SvgDetailsAnswer> => {
      asked.push(text);
      return answerOf(text);
    };
    const heard: number[] = [];
    const stop = onSvgDetails(() => heard.push(svgDetailsVersion()));
    const before = svgDetailsVersion();

    const [first, again] = await Promise.all([
      svgDetailsFor('art/plate.svg', PLATE, look),
      svgDetailsFor('art/plate.svg', PLATE, look),
    ]);
    expect(first).toBe(again);
    expect(first.ok && first.details.ids).toEqual(['cuts', 'outline']);
    expect(asked).toEqual([PLATE]);
    await Promise.resolve();
    expect(heard).toEqual([before + 1]);
    // Read already: at once, with no ask.
    expect(svgDetailsNow('art/plate.svg', PLATE)).toBe(first);

    // A Replace is a new text at the same path: asked again, and the old answer isn't given for it.
    const newer = PLATE.replace('id="cuts"', 'id="cut-lines"');
    const replaced = await svgDetailsFor('art/plate.svg', newer, look);
    expect(replaced.ok && replaced.details.ids).toEqual(['cut-lines', 'outline']);
    expect(asked).toEqual([PLATE, newer]);
    stop();
  });

  it('an upload keeps the answer it already has; a worker that fails is asked again next time', async () => {
    forgetSvgDetails();
    const kept = answerOf(PLATE);
    keepSvgDetails('art/plate.svg', PLATE, kept);
    expect(svgDetailsNow('art/plate.svg', PLATE)).toBe(kept);

    let fails = true;
    const look = async (text: string): Promise<SvgDetailsAnswer> => {
      if (fails) throw new Error('Worker error');
      return answerOf(text);
    };
    await expect(svgDetailsFor('art/other.svg', PLATE, look)).rejects.toThrow('Worker error');
    fails = false;
    const second = await svgDetailsFor('art/other.svg', PLATE, look);
    expect(second.ok).toBe(true);
  });

  it('answers out of order: a Replace while the first text is still being read keeps the newer text’s answer', async () => {
    forgetSvgDetails();
    const newer = PLATE.replace('id="cuts"', 'id="cut-lines"');
    // Each ask answers when the test says so.
    const waiting = new Map<string, (answer: SvgDetailsAnswer) => void>();
    const look = async (text: string): Promise<SvgDetailsAnswer> =>
      new Promise((resolve) => {
        waiting.set(text, resolve);
      });
    const heard: number[] = [];
    const stop = onSvgDetails(() => heard.push(svgDetailsVersion()));
    const before = svgDetailsVersion();

    const old = svgDetailsFor('art/plate.svg', PLATE, look);
    const replaced = svgDetailsFor('art/plate.svg', newer, look);
    // The newer text's answer comes first, then the older one's.
    waiting.get(newer)!(answerOf(newer));
    await replaced;
    await Promise.resolve();
    waiting.get(PLATE)!(answerOf(PLATE));
    await old;
    await Promise.resolve();

    // Whoever asked about the old text still hears its answer; it isn't kept, and no listener is told of it.
    expect(((await old) as { details: { ids: string[] } }).details.ids).toEqual(['cuts', 'outline']);
    const now = svgDetailsNow('art/plate.svg', newer);
    expect(now?.ok && now.details.ids).toEqual(['cut-lines', 'outline']);
    expect(heard).toEqual([before + 1]);
    stop();
  });
});

describe('a value kept for each of the last few long texts (utils/kept-by-text.ts)', () => {
  it('gives back what was kept for the same text, and nothing for another', () => {
    const kept = new KeptByText<number>(3);
    kept.set('a', 1);
    expect(kept.get('a')).toBe(1);
    // The same characters in another string are the same text.
    expect(kept.get(['a'].join(''))).toBe(1);
    expect(kept.get('b')).toBeUndefined();
    // A value that is itself falsy is still a value.
    kept.set('zero', 0);
    expect(kept.get('zero')).toBe(0);
  });

  it('lets go of the one asked for longest ago, so a text asked for at every save stays', () => {
    const kept = new KeptByText<string>(3);
    kept.set('the file that never changes', 'steady');
    // A file being typed in: a new text at each save, and the steady one asked for each time.
    for (let save = 1; save <= 10; save++) {
      kept.set(`typed ${save}`, `t${save}`);
      expect(kept.get('the file that never changes')).toBe('steady');
      expect(kept.size).toBeLessThanOrEqual(3);
    }
    // The last two typed texts are still there; older ones went.
    expect([kept.get('typed 10'), kept.get('typed 9'), kept.get('typed 8')]).toEqual(['t10', 't9', undefined]);

    // Without being asked for, the oldest goes first.
    const plain = new KeptByText<number>(2);
    plain.set('one', 1);
    plain.set('two', 2);
    plain.set('three', 3);
    expect([plain.get('one'), plain.get('two'), plain.get('three')]).toEqual([undefined, 2, 3]);
  });

  it('drops a value only while it is still the one kept', () => {
    const kept = new KeptByText<object>(2);
    const first = {};
    const second = {};
    kept.set('a', first);
    kept.set('a', second);
    kept.drop('a', first);
    expect(kept.get('a')).toBe(second);
    kept.drop('a', second);
    expect(kept.get('a')).toBeUndefined();
    expect(kept.size).toBe(0);
  });
});
