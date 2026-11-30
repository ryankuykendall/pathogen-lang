/**
 * Phase 3b, step 4: CSV imports in VS Code (docs/data-import.md "In each
 * tool": "Data files work as in the CLI … Editing or saving a data file
 * redraws the preview when its program is shown, and rechecks the open files
 * that import it.").
 *
 * The preview's message to its webview carries each reading of a data file
 * (its path and hints) and which reading each import is, so the webview draws
 * what the CLI draws: a file read with hints, one read two ways, one read
 * with a format from a module. The language server's rechecks follow the
 * file, whatever its hints. Real folders on disk; `pathogen-lang` resolves to
 * the sources.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runInNewContext } from 'node:vm';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DocumentModules } from '../packages/pathogen-language-server/src/modules';
import { modulesForCompile, previewModules } from '../packages/vscode-pathogen/src/preview-modules';
import { getWebviewContent } from '../packages/vscode-pathogen/src/webview-html';
import * as lib from '../src';
import * as node from '../src/node';

const TMP = join(__dirname, 'tmp');
let project = '';

const CITIES = '# Norway\nname;x;y\nOslo;60;30\nBergen;25;28\nTromsø;75;8\n';
const FORMATS =
  'module;\n\nexport const citiesFormat = {\n  delimiter: ";",\n  comment: "#",\n  columns: [{ key: "x", type: Number }, { key: "y", type: Number }]\n};\n';
const MAIN = [
  'import { citiesFormat } from "./formats.pathogen";',
  'import cities from "./data/cities.csv" with { delimiter: ";", comment: "#" };',
  'import points from "./data/cities.csv" with citiesFormat;',
  'import raw from "./data/cities.csv" with { comment: "#" };',
  'define ViewBox(0, 0, 100, 50);',
  'for (city in cities) {',
  '  circle(city.x, city.y, 4);',
  '}',
  'for (point in points) {',
  '  circle(point.x, point.y, 2);',
  '}',
  'log(raw[0]);',
  '',
].join('\n');

beforeAll(() => {
  mkdirSync(TMP, { recursive: true });
  project = mkdtempSync(join(TMP, 'vscode-csv-'));
  mkdirSync(join(project, 'data'));
  writeFileSync(join(project, 'pathogen.json'), '{}\n');
  writeFileSync(join(project, 'main.pathogen'), MAIN);
  writeFileSync(join(project, 'formats.pathogen'), FORMATS);
  writeFileSync(join(project, 'data', 'cities.csv'), CITIES);
});

afterAll(() => rmSync(project, { recursive: true, force: true }));

const noBuffers = (): undefined => undefined;
const main = (): string => join(project, 'main.pathogen');

/** What the CLI draws: the graph straight from the loader. */
async function cliDrawing(source = MAIN, openText: (p: string) => string | undefined = noBuffers): Promise<string[]> {
  const modules = await node.resolveEditorModules(main(), source, openText);
  expect(modules.errors).toEqual([]);
  return lib.compile(source, { modules: modules.graph }).layers.map((l) => l.data ?? '');
}

describe("the preview's message to its webview", () => {
  it('each reading of a file, by its hints, and which one each import is', async () => {
    const found = await previewModules({ lib, node }, main(), MAIN, noBuffers);
    expect(found.errors).toEqual([]);
    // What postMessage carries: JSON.
    const sent = JSON.parse(JSON.stringify(found.message));
    const readings = (sent.data as [string, { path: string; format: string; hints?: { delimiter: string } }][]).map(
      ([key, file]) => [key.split('\0')[0], file.path, file.format, file.hints?.delimiter],
    );
    expect(readings).toEqual([
      ['/data/cities.csv', '/data/cities.csv', 'csv', ';'],
      ['/data/cities.csv', '/data/cities.csv', 'csv', ','],
      ['/data/cities.csv', '/data/cities.csv', 'csv', ';'],
    ]);
    // Three readings (the format declares columns), each import placed on one.
    expect(new Set(sent.data.map(([key]: [string]) => key)).size).toBe(3);
    const [[file, places]] = sent.dataKeys as [string, [number, string][]][];
    expect(file).toBe('/main.pathogen');
    // In the file's order (an import naming a format is read last).
    const inOrder = [...places].sort(([a], [b]) => a - b);
    expect(inOrder.map(([offset]) => MAIN.slice(offset, offset + 11))).toEqual([
      'import citi',
      'import poin',
      'import raw ',
    ]);
  });

  it('the webview draws what the CLI draws, every reading as its import reads it', async () => {
    const found = await previewModules({ lib, node }, main(), MAIN, noBuffers);
    const sent = JSON.parse(JSON.stringify(found.message));
    const drawn = lib.compile(MAIN, { modules: modulesForCompile(sent, lib) });
    expect(drawn.layers.map((l) => l.data ?? '')).toEqual(await cliDrawing());
    // Three cities at radius 4 and three points at radius 2.
    expect(drawn.layers[0].data?.match(/M/g)).toHaveLength(6);
    // The loader's lines about each reading come through too, as the CLI logs them; then the program's own.
    const cli = lib.compile(MAIN, { modules: (await node.resolveEditorModules(main(), MAIN, noBuffers)).graph });
    expect(drawn.logs).toEqual(cli.logs);
    // `raw` is read with commas (only comment: "#"), so its rows are one column: read with `;`, they'd split.
    expect(drawn.logs.at(-1)?.parts.map((p) => p.value)).toEqual(['{name;x;y: Oslo;60;30}']);
  });

  it("the webview page's own copy (graphFromUpdate) builds what modulesForCompile builds (code review)", async () => {
    // The page's inline script, run here with the real library as its PathogenLang.
    const html = getWebviewContent('compiler.js', 'pan-zoom.js', 'source', 'nonce');
    const start = html.indexOf('function graphFromUpdate(');
    let depth = 0;
    let end = html.indexOf('{', start);
    for (; end < html.length; end++) {
      if (html[end] === '{') depth++;
      if (html[end] === '}' && --depth === 0) break;
    }
    const graphFromUpdate = runInNewContext(`${html.slice(start, end + 1)}\ngraphFromUpdate;`, {
      PathogenLang: lib,
      Map,
    }) as (modules: unknown) => unknown;
    const found = await previewModules({ lib, node }, main(), MAIN, noBuffers);
    const sent = JSON.parse(JSON.stringify(found.message));
    const fromPage = lib.compile(MAIN, { modules: graphFromUpdate(sent) as never });
    const fromTests = lib.compile(MAIN, { modules: modulesForCompile(sent, lib) });
    expect(start).toBeGreaterThan(0);
    expect([fromPage.layers, fromPage.logs]).toEqual([fromTests.layers, fromTests.logs]);
    expect(fromPage.layers.map((l) => l.data ?? '')).toEqual(await cliDrawing());
  });

  it("an open CSV file's unsaved text is what the preview draws", async () => {
    const csvPath = join(project, 'data', 'cities.csv');
    const edited = '# Norway\nname;x;y\nOslo;60;30\n';
    const openText = (p: string): string | undefined => (p === csvPath ? edited : undefined);
    const found = await previewModules({ lib, node }, main(), MAIN, openText);
    const sent = JSON.parse(JSON.stringify(found.message));
    const drawn = lib.compile(MAIN, { modules: modulesForCompile(sent, lib) });
    expect(drawn.layers.map((l) => l.data ?? '')).toEqual(await cliDrawing(MAIN, openText));
    expect(drawn.layers[0].data?.match(/M/g)).toHaveLength(2);
    expect(found.watched).toEqual([join(project, 'formats.pathogen'), csvPath]);
  });

  it("the VS Code fixture project's preview draws what the CLI draws (note 93: it failed until this step)", async () => {
    const fixture = join(__dirname, '..', 'packages', 'vscode-pathogen', 'test-fixtures', 'modules');
    const source = readFileSync(join(fixture, 'main.pathogen'), 'utf8');
    const found = await previewModules({ lib, node }, join(fixture, 'main.pathogen'), source, noBuffers);
    expect(found.errors).toEqual([]);
    const drawn = lib.compile(source, { modules: modulesForCompile(JSON.parse(JSON.stringify(found.message)), lib) });
    const cli = await node.resolveEditorModules(join(fixture, 'main.pathogen'), source, noBuffers);
    expect(drawn.layers).toEqual(lib.compile(source, { modules: cli.graph }).layers);
  });

  it("a JSON file's reading is keyed by its path, as in 3a", async () => {
    writeFileSync(join(project, 'data', 'gears.json'), '[{ "x": 10, "y": 10 }]');
    const source = 'import gears from "./data/gears.json";\ncircle(gears[0].x, gears[0].y, 5);\n';
    const found = await previewModules({ lib, node }, main(), source, noBuffers);
    const sent = JSON.parse(JSON.stringify(found.message));
    expect(sent.data.map(([key]: [string]) => key)).toEqual(['/data/gears.json']);
    expect(lib.compile(source, { modules: modulesForCompile(sent, lib) }).layers[0].data).toBe(
      lib.compile('circle(10, 10, 5);').layers[0].data,
    );
  });
});

describe("the language server's rechecks follow the file, whatever its hints", () => {
  it('an edit to the CSV rechecks the document that imports it with hints', async () => {
    const documents = new DocumentModules(noBuffers);
    const mainUri = pathToFileURL(main()).href;
    await documents.refresh(mainUri, MAIN);
    expect(documents.dependents(pathToFileURL(join(project, 'data', 'cities.csv')).href)).toEqual([mainUri]);
  });
});
