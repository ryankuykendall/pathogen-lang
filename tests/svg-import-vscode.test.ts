/**
 * SVG import, step 7: in VS Code (docs/svg-import.md "In each tool": "an SVG
 * file is read from the project folder … In VS Code, editing or saving an SVG
 * file redraws the preview when its program is shown, and rechecks the open
 * files that import it, as for a data file."; "In the editor": hover,
 * completion inside `querySelector("…")`, the underline).
 *
 * The extension's list of files an import reads, its rule for an open tab,
 * the preview's message to its webview (packages/vscode-pathogen/src/
 * preview-modules.ts) and the language server's imports (packages/
 * pathogen-language-server/src/modules.ts), in the manner of
 * tests/data-import-vscode.test.ts. Real folders on disk; `pathogen-lang`
 * resolves to the sources.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/* eslint-disable import-x/no-relative-packages, import-x/no-namespace -- as tests/data-import-vscode.test.ts: the packages' own sources, and the library whole, as the extension is handed it */
import { DocumentModules } from '../packages/pathogen-language-server/src/modules';
import * as extensionData from '../packages/vscode-pathogen/src/data-files';
import { modulesForCompile, previewModules } from '../packages/vscode-pathogen/src/preview-modules';
import * as lib from '../src';
import { DATA_EXTENSIONS, importFormatOf, SVG_EXTENSION } from '../src/data/data-extensions';
import * as node from '../src/node';

/**
 * The language's data extensions, less YAML: VS Code's copy gains `.yaml` and `.yml` at YAML
 * import's step 6 (note 135), with its watcher's glob, when this filter goes. Until then a YAML
 * import compiles there, but a save of the YAML file alone doesn't redraw (note 137's review).
 */
const DATA_EXTENSIONS_IN_VSCODE = DATA_EXTENSIONS.filter((extension) => extension !== '.yaml' && extension !== '.yml');
/* eslint-enable import-x/no-relative-packages, import-x/no-namespace */

const TMP = join(__dirname, 'tmp');
let project = '';

/** The docs page's plate (docs/svg-import.md). */
const PLATE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 120">
  <g id="cuts" transform="translate(10 10)">
    <rect id="outline" width="190" height="100" rx="8"/>
    <circle class="hole" cx="14" cy="14" r="4"/>
    <circle class="hole" cx="176" cy="14" r="4"/>
  </g>
</svg>
`;
const MAIN = `import plate from "./art/plate.svg";

define ViewBox(0, 0, 210, 120);
let outline = plate.querySelector("#outline");
outline.toPathBlock().drawTo(10, 10);
`;

beforeAll(() => {
  mkdirSync(TMP, { recursive: true });
  project = mkdtempSync(join(TMP, 'vscode-svg-'));
  mkdirSync(join(project, 'art'));
  mkdirSync(join(project, 'parts'));
  writeFileSync(join(project, 'pathogen.json'), '{}\n');
  writeFileSync(join(project, 'main.pathogen'), MAIN);
  writeFileSync(join(project, 'art', 'plate.svg'), PLATE);
  writeFileSync(join(project, 'art', 'broken.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><g></svg>');
  writeFileSync(join(project, 'art', 'notes.txt'), 'not an import');
  writeFileSync(join(project, 'parts', 'kit.pathogen'), 'module;\nexport const n = 1;\n');
});

afterAll(() => rmSync(project, { recursive: true, force: true }));

/**
 * What MAIN draws for a plate whose outline is `width` wide: the `<rect>` is
 * `width` by 100 with corners of radius 8, inside a group moved by (10, 10),
 * and `drawTo(10, 10)` puts the file's origin at (10, 10). So the pen moves
 * to the block's start, (10 + 8, 10) from there, then goes round the
 * rectangle: straight edges of `width - 16` and 84, and four arcs of radius 8.
 */
function outlineDrawn(width: number): string {
  const [rx, height] = [8, 100];
  const [across, down] = [width - 2 * rx, height - 2 * rx];
  return [
    'M 10 10',
    `m ${10 + rx} 10`,
    `l ${across} 0`,
    `a ${rx} ${rx} 0 0 1 ${rx} ${rx}`,
    `l 0 ${down}`,
    `a ${rx} ${rx} 0 0 1 -${rx} ${rx}`,
    `l -${across} 0`,
    `a ${rx} ${rx} 0 0 1 -${rx} -${rx}`,
    `l 0 -${down}`,
    `a ${rx} ${rx} 0 0 1 ${rx} -${rx}`,
    'z',
  ].join(' ');
}

const noBuffers = (): undefined => undefined;
const main = (): string => join(project, 'main.pathogen');
const platePath = (): string => join(project, 'art', 'plate.svg');
const tab = (fsPath: string, text: string, isDirty: boolean) => ({ uri: { fsPath }, isDirty, getText: () => text });

describe("the extension's copy of what an import reads", () => {
  it('is the language’s data files and SVG (src/data/data-extensions.ts), and SVG is not a data file', () => {
    expect(extensionData.DATA_EXTENSIONS).toEqual(DATA_EXTENSIONS_IN_VSCODE);
    expect(extensionData.IMPORTED_EXTENSIONS).toEqual([...DATA_EXTENSIONS_IN_VSCODE, SVG_EXTENSION]);
    // Every extension in the copy is one the language imports, and none is left out.
    expect(extensionData.IMPORTED_EXTENSIONS.every((ext) => importFormatOf(`/p/file${ext}`) !== null)).toBe(true);
    expect(extensionData.DATA_EXTENSIONS).not.toContain('.svg');
  });

  it.each<[string, boolean]>([
    ['/p/art/plate.svg', true],
    ['C:\\p\\art\\PLATE.SVG', true],
    ['/p/data/gears.json', true],
    ['/p/cities.csv', true],
    ['/p/pathogen.json', false],
    ['/p/main.pathogen', false],
    ['/p/plate.svgz', false],
    ['/p/.svg', false],
    ['/p/notes.txt', false],
  ])('%s is a file an import reads: %s', (filePath, expected) => {
    expect(extensionData.isImportedFile(filePath)).toBe(expected);
  });

  it('the language reads the same names, in any letter case', () => {
    expect([
      importFormatOf('/p/art/plate.svg'),
      importFormatOf('/p/art/PLATE.SVG'),
      importFormatOf('/p/a.svgz'),
    ]).toEqual(['svg', 'svg', null]);
  });

  it("the watchers' glob takes in SVG files, with .pathogen files, pathogen.json and data files", () => {
    expect(extensionData.IMPORTABLE_FILES_GLOB).toBe('**/*.{pathogen,json,geojson,topojson,fold,csv,tsv,svg}');
  });

  it("an SVG file's tab counts only with unsaved edits, as a data file's does: clean, the disk is read, as in the CLI", () => {
    expect(extensionData.openTabText(tab('/p/art/plate.svg', PLATE, false))).toBeUndefined();
    expect(extensionData.openTabText(tab('/p/art/plate.svg', PLATE, true))).toBe(PLATE);
    expect(extensionData.openTabText(tab('C:\\p\\art\\PLATE.SVG', PLATE, false))).toBeUndefined();
  });
});

describe('the shared editor helpers (src/node)', () => {
  it("resolveEditorModules reads a document's SVG file, and editorModulePaths lists it so an edit rechecks", async () => {
    const modules = await node.resolveEditorModules(main(), MAIN, noBuffers);
    expect(modules.errors).toEqual([]);
    expect([...(modules.graph.data?.keys() ?? [])]).toEqual(['/art/plate.svg']);
    expect(modules.graph.data!.get('/art/plate.svg')!.format).toBe('svg');
    expect(node.editorModulePaths(modules)).toEqual([platePath()]);
  });

  it("listProjectDataFiles: the project's SVG files, for completing an import's path", async () => {
    expect(await node.listProjectDataFiles(project)).toEqual(['/art/broken.svg', '/art/plate.svg']);
  });
});

describe("the preview's message to its webview", () => {
  it('sends the SVG file as text, and the webview draws from it what the CLI draws', async () => {
    const found = await previewModules({ lib, node }, main(), MAIN, noBuffers);
    expect([found.errors, found.watched]).toEqual([[], [platePath()]]);
    // What postMessage carries: JSON. The file is read again on the other side.
    const sent = JSON.parse(JSON.stringify(found.message)) as { data: [string, Record<string, unknown>][] };
    expect(sent.data).toEqual([
      [
        '/art/plate.svg',
        {
          path: '/art/plate.svg',
          key: '/art/plate.svg',
          format: 'svg',
          text: PLATE,
          name: 'plate',
          importedFrom: [{ file: '/main.pathogen', line: 1, column: 19 }],
        },
      ],
    ]);
    const drawn = lib.compile(MAIN, { modules: modulesForCompile(sent as never, lib) });
    // The CLI's own reading of the same folder.
    const cli = await node.resolveEditorModules(main(), MAIN, noBuffers);
    const expected = lib.compile(MAIN, { modules: cli.graph });
    expect(drawn.layers.map((l) => l.data)).toEqual(expected.layers.map((l) => l.data));
    // And it is the plate's outline, from the file's own numbers.
    expect(drawn.layers.map((l) => l.data)).toEqual([outlineDrawn(190)]);
  });

  it("an open SVG file's unsaved text is what the preview draws", async () => {
    const edited = PLATE.replace('width="190"', 'width="90"');
    const found = await previewModules({ lib, node }, main(), MAIN, (p) => (p === platePath() ? edited : undefined));
    const sent = JSON.parse(JSON.stringify(found.message));
    const drawn = lib.compile(MAIN, { modules: modulesForCompile(sent, lib) });
    expect(drawn.layers.map((l) => l.data)).toEqual([outlineDrawn(90)]);
  });

  it("a mistake in the SVG file stops the preview, in the CLI's words: the file and the place, then the import", async () => {
    const source = 'import art from "./art/broken.svg";\n';
    const found = await previewModules({ lib, node }, main(), source, noBuffers);
    expect(found.errors).toEqual([
      "Error: art/broken.svg line 1, col 44: </svg> closes a <g> that's still open.\n  imported from main.pathogen line 1",
    ]);
  });
});

describe("the language server's imports", () => {
  const uriOf = (path: string): string => pathToFileURL(join(project, ...path.split('/'))).href;
  const document = new lib.StringTextDocument(MAIN);

  it('an SVG file is one the document depends on: editing it rechecks the document', async () => {
    const modules = new DocumentModules(noBuffers);
    await modules.refresh(uriOf('main.pathogen'), MAIN);
    expect(modules.dependents(uriOf('art/plate.svg'))).toEqual([uriOf('main.pathogen')]);
  });

  it('one that failed to load is one too: fixing it, unsaved, rechecks the document', async () => {
    const modules = new DocumentModules(noBuffers);
    const loaded = await modules.refresh(uriOf('main.pathogen'), 'import art from "./art/broken.svg";\n');
    expect(loaded.errors).toHaveLength(1);
    expect(modules.dependents(uriOf('art/broken.svg'))).toEqual([uriOf('main.pathogen')]);
  });

  it('hover, completion and the underline read the file (docs "In the editor")', async () => {
    const modules = new DocumentModules(noBuffers);
    await modules.refresh(uriOf('main.pathogen'), MAIN);
    const options = modules.optionsFor(uriOf('main.pathogen'));
    expect(lib.getHoverInfo(document, { line: 0, character: 8 }, options)?.contents).toBe(
      '**plate** — *imported SVG file*\n\nart/plate.svg · viewBox 0 0 210 120 · 3 shapes · ids: cuts, outline',
    );
    // Inside the quotes of querySelector("#…"), after the #: ids only.
    expect(MAIN.split('\n')[3].slice(0, 36)).toBe('let outline = plate.querySelector("#');
    const items = lib.getCompletions(document, { line: 3, character: 36 }, options);
    expect(items.map((item) => `${item.label} ${item.detail}`)).toEqual(['#cuts group · 3 shapes', '#outline rect']);

    const typo = MAIN.replace('"#outline"', '"#outlne"');
    await modules.refresh(uriOf('main.pathogen'), typo);
    const warnings = lib
      .getDiagnostics(new lib.StringTextDocument(typo), modules.optionsFor(uriOf('main.pathogen')))
      .filter((d) => d.source === 'pathogen-svg');
    expect(warnings.map((d) => [d.severity, d.range.start.line, d.message])).toEqual([
      [2, 3, 'art/plate.svg has no element with the id outlne. Did you mean outline?'],
    ]);
  });

  it("an open SVG file's unsaved text is what the document's hover reads", async () => {
    const edited = PLATE.replace('id="outline"', 'id="edge"');
    const modules = new DocumentModules((p) => (p === platePath() ? edited : undefined));
    await modules.refresh(uriOf('main.pathogen'), MAIN);
    const hover = lib.getHoverInfo(document, { line: 0, character: 8 }, modules.optionsFor(uriOf('main.pathogen')));
    expect(hover?.contents).toBe(
      '**plate** — *imported SVG file*\n\nart/plate.svg · viewBox 0 0 210 120 · 3 shapes · ids: cuts, edge',
    );
  });

  it("the project's files for completing paths: modules and SVG files", async () => {
    const modules = new DocumentModules(noBuffers);
    await modules.refresh(uriOf('main.pathogen'), MAIN);
    await modules.listed(uriOf('main.pathogen'));
    expect(modules.optionsFor(uriOf('main.pathogen')).projectFiles).toEqual([
      '/art/broken.svg',
      '/art/plate.svg',
      '/parts/kit.pathogen',
    ]);
  });
});
