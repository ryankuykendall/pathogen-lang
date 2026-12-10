// The playground's compile, asked for the names a program reads that its
// imported files don't have (src/compile-request.ts, `importWarnings`;
// docs/data-import.md and docs/svg-import.md, "In the editor"). Reading one
// gives null, so the compile works; the editor underlines the name. The
// worker makes the warnings beside the files it has just read: the page reads
// neither a data file nor an SVG file.
//
// Each request is built as the page builds it: its imports walked without
// reading data, the answers recorded, and read again by answerCompileRequest.
import { describe, expect, it } from 'vitest';

import {
  answerCompileRequest,
  createMemoryProjectHost,
  DiagnosticSeverity,
  getDiagnostics,
  getImportedFileWarnings,
  recordingHost,
  resolveModules,
  resolveModulesWithoutReadingData,
  StringTextDocument,
} from '../src';
import { PAGE_YAML_READ_LIMIT } from '../src/data/data-extensions';

type Files = Record<string, string>;

const GEARS_JSON =
  '[\n  { "name": "drive", "x": 55, "y": 50, "radius": 40 },\n  { "name": "idler", "x": 120, "y": 50, "radius": 24 }\n]\n';
const PLATE_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 120">\n  <rect id="outline" x="10" y="10" width="190" height="100"/>\n  <circle class="hole" cx="24" cy="24" r="4"/>\n</svg>\n';
const CITIES_CSV = 'city,population,region\nLyon,522000,ARA\nNice,342000,PACA\n';

/** The request the page sends for `entry`: its imports as the page's walk recorded them. */
async function request(
  files: Files,
  options: Record<string, unknown> = { importWarnings: true },
  entry = 'main.pathogen',
) {
  const recorded = recordingHost(createMemoryProjectHost(new Map(Object.entries(files)), { label: 'Plate' }));
  await resolveModulesWithoutReadingData(files[entry], { host: recorded.host, entry: `/${entry}` });
  return structuredClone({
    id: 1,
    type: 'compileWithContext' as const,
    source: files[entry],
    options: { imports: { entry: `/${entry}`, label: 'Plate', answers: recorded.answers }, ...options },
  });
}

/** Where `text` is written in `source`: 1-based, the end after its last character. */
function placeOf(source: string, text: string) {
  const offset = source.indexOf(text);
  expect(offset).toBeGreaterThanOrEqual(0);
  const before = source.slice(0, offset);
  const line = before.split('\n').length;
  const column = offset - before.lastIndexOf('\n');
  return { line, column, endLine: line, endColumn: column + text.length };
}

/** What VS Code underlines in `file`: getDiagnostics' warnings about imported files, with the file as the document. */
async function editorWarnings(files: Files, file: string) {
  const host = createMemoryProjectHost(new Map(Object.entries(files)), { label: 'Plate' });
  const { graph } = await resolveModules(files[file], { host, entry: `/${file}` });
  return getDiagnostics(new StringTextDocument(files[file]), { modules: graph })
    .filter(
      (d) => d.severity === DiagnosticSeverity.Warning && (d.source === 'pathogen-data' || d.source === 'pathogen-svg'),
    )
    .map((d) => ({
      line: d.range.start.line + 1,
      column: d.range.start.character + 1,
      endLine: d.range.end.line + 1,
      endColumn: d.range.end.character + 1,
      message: d.message,
    }));
}

describe('a compile that worked says which names its imported files lack', () => {
  it('a key no item of a data file has: at the key, in the editor’s words', async () => {
    const main =
      'import gears from "./data/gears.json";\nfor (gear in gears) {\n  log(gear.radus);\n  circle(gear.x, gear.y, gear.radius);\n}\n';
    const files = { 'main.pathogen': main, 'data/gears.json': GEARS_JSON };
    const response = await answerCompileRequest(await request(files));
    expect(response.success).toBe(true);
    const expected = [{ ...placeOf(main, 'radus'), message: 'data/gears.json has no key radus. Did you mean radius?' }];
    expect(response.importWarnings).toEqual(expected);
    expect(await editorWarnings(files, 'main.pathogen')).toEqual(expected);
  });

  it('an id an SVG file doesn’t have: at the `#name`, and the program still draws what it found', async () => {
    const main =
      'import plate from "./art/plate.svg";\nlet outline = plate.querySelector("#outlne");\nfor (hole in plate.querySelectorAll(".hole")) {\n  hole.toPathBlock().drawTo(0, 0);\n}\n';
    const files = { 'main.pathogen': main, 'art/plate.svg': PLATE_SVG };
    const response = await answerCompileRequest(await request(files));
    expect(response.success).toBe(true);
    const expected = [
      {
        ...placeOf(main, '#outlne'),
        message: 'art/plate.svg has no element with the id outlne. Did you mean outline?',
      },
    ];
    expect(response.importWarnings).toEqual(expected);
    expect(await editorWarnings(files, 'main.pathogen')).toEqual(expected);
    // The hole is drawn: the warning is beside the result, not in its place.
    const drawn = (response.result as { layers: { data: string }[] }).layers.map((l) => l.data).join(' ');
    expect(drawn).toMatch(/^M /);
  });

  it('a column the file has but `columns` leaves out, and a class the file lacks: each in the order written', async () => {
    const main =
      'import cities from "./data/cities.csv" with { columns: [{ key: "city", type: String }] };\nimport plate from "./art/plate.svg";\nlog(cities[0].region);\nlog(plate.querySelectorAll(".hol").length);\n';
    const files = { 'main.pathogen': main, 'data/cities.csv': CITIES_CSV, 'art/plate.svg': PLATE_SVG };
    const response = await answerCompileRequest(await request(files));
    expect(response.success).toBe(true);
    expect(response.importWarnings).toEqual([
      {
        ...placeOf(main, 'region);'),
        endColumn: placeOf(main, 'region);').column + 'region'.length,
        message: "data/cities.csv has a column region, but this import's columns leave it out. Add it to columns.",
      },
      {
        ...placeOf(main, '.hol"'),
        endColumn: placeOf(main, '.hol"').column + '.hol'.length,
        message: 'art/plate.svg has no element with the class hol. Did you mean hole?',
      },
    ]);
    expect(response.importWarnings).toEqual(await editorWarnings(files, 'main.pathogen'));
  });

  it('in a module the program imports: under the module’s path, at its own line, read from its own folder', async () => {
    const module =
      'module;\nimport gears from "../data/gears.json";\nexport fn train() {\n  for (gear in gears) {\n    log(gear.radus);\n    circle(gear.x, gear.y, gear.radius);\n  }\n}\n';
    const main = 'import { train } from "./parts/train.pathogen";\ntrain();\n';
    const files = { 'main.pathogen': main, 'parts/train.pathogen': module, 'data/gears.json': GEARS_JSON };
    const response = await answerCompileRequest(await request(files));
    expect(response.success).toBe(true);
    const inModule = { ...placeOf(module, 'radus'), message: 'data/gears.json has no key radus. Did you mean radius?' };
    // Named as a compile's own warning names a module: no leading slash.
    expect(response.importWarnings).toEqual([{ file: 'parts/train.pathogen', ...inModule }]);
    // The same as the editor gives with the module itself open.
    expect(await editorWarnings(files, 'parts/train.pathogen')).toEqual([inModule]);
  });

  it('the program’s first, then each module’s', async () => {
    const module = 'module;\nimport gears from "../data/gears.json";\nexport const first = gears[0].nme;\n';
    const main =
      'import { first } from "./parts/first.pathogen";\nimport gears from "./data/gears.json";\nlog(first, gears[1].radus);\n';
    const files = { 'main.pathogen': main, 'parts/first.pathogen': module, 'data/gears.json': GEARS_JSON };
    const response = await answerCompileRequest(await request(files));
    expect(response.success).toBe(true);
    expect(response.importWarnings).toEqual([
      { ...placeOf(main, 'radus'), message: 'data/gears.json has no key radus. Did you mean radius?' },
      {
        file: 'parts/first.pathogen',
        ...placeOf(module, 'nme'),
        message: 'data/gears.json has no key nme. Did you mean name?',
      },
    ]);
  });
});

describe('and says nothing where there’s nothing to say', () => {
  const main = 'import gears from "./data/gears.json";\nlog(gears[0].radus);\n';
  const files = { 'main.pathogen': main, 'data/gears.json': GEARS_JSON };

  it('not asked: the answer has no list, and the result is the same either way', async () => {
    const asked = await answerCompileRequest(await request(files));
    const plain = await answerCompileRequest(await request(files, {}));
    expect(plain.success).toBe(true);
    expect('importWarnings' in plain).toBe(false);
    expect(asked.result).toEqual(plain.result);
  });

  it('every name is there: an empty list', async () => {
    const good = { ...files, 'main.pathogen': 'import gears from "./data/gears.json";\nlog(gears[0].radius);\n' };
    const response = await answerCompileRequest(await request(good));
    expect(response.success).toBe(true);
    expect(response.importWarnings).toEqual([]);
  });

  it('a program with no imports: an empty list', async () => {
    const response = await answerCompileRequest(await request({ 'main.pathogen': 'circle(10, 10, 5);\n' }));
    expect(response.success).toBe(true);
    expect(response.importWarnings).toEqual([]);
  });

  it('a compile that fails has its error, and no list: the null was used', async () => {
    const failing = {
      ...files,
      'main.pathogen': 'import gears from "./data/gears.json";\ncircle(0, 0, gears[0].radus + 1);\n',
    };
    const response = await answerCompileRequest(await request(failing, { importWarnings: true, placeErrors: true }));
    expect(response.success).toBe(false);
    expect('importWarnings' in response).toBe(false);
    // The failure's diagnostics still hold the warning, with the error, as the editors give both.
    expect(response.diagnostics?.map((d) => d.message)).toContain(
      'data/gears.json has no key radus. Did you mean radius?',
    );
  });
});

describe('a YAML file the page leaves unread (YAML import, step 3; docs/data-import.md "In the editor")', () => {
  const line = '- { name: part, size: 4 }\n';
  const LARGE = line.repeat(Math.ceil((PAGE_YAML_READ_LIMIT + 1) / line.length));
  const MAIN = 'import parts from "./data/parts.yaml";\nlog(parts[0].sise);\nM 0 0 h 10\n';

  /**
   * What the page's own graph for the editors holds, as workspace-modules.ts builds it: the
   * page runs no program with it (workspace-view.ts leaves a program that imports an unread
   * file to the compile), so what it gives is its load errors and the warnings it can make.
   */
  async function onThePage(files: Files) {
    const host = createMemoryProjectHost(new Map(Object.entries(files)), { label: 'Plate' });
    const { graph, errors } = await resolveModules(files['main.pathogen'], {
      host,
      entry: '/main.pathogen',
      readYamlUpTo: PAGE_YAML_READ_LIMIT,
    });
    const warnings = getImportedFileWarnings(new StringTextDocument(files['main.pathogen']), graph);
    return { graph, errors, warnings };
  }

  it('a key it doesn’t have is underlined after each compile, from the worker, and the program draws', async () => {
    const files = { 'main.pathogen': MAIN, 'data/parts.yaml': LARGE };
    const page = await onThePage(files);
    expect([...page.graph.data!.values()][0].notRead).toEqual({ bytes: LARGE.length });
    expect(page.warnings).toEqual([]);
    const response = await answerCompileRequest(await request(files));
    expect(response.success).toBe(true);
    expect(response.importWarnings).toEqual([
      {
        ...placeOf(MAIN, 'sise'),
        message: 'data/parts.yaml has no key sise. Did you mean size?',
      },
    ]);
    const drawn = (response.result as { layers: { data: string }[] }).layers.map((l) => l.data).join(' ');
    expect(drawn).toBe('M 0 0 h 10');
  });

  it('a mistake in it: not on the page, which doesn’t read it; the compile places it on the import', async () => {
    const files = { 'main.pathogen': MAIN, 'data/parts.yaml': `${LARGE}- name: last\n\tsize: 4\n` };
    const page = await onThePage(files);
    expect(page.errors).toEqual([]);
    const response = await answerCompileRequest(await request(files, { importWarnings: true, placeErrors: true }));
    expect(response.success).toBe(false);
    const tabLine = LARGE.split('\n').length + 1;
    expect(response.diagnostics?.map((d) => d.message)).toEqual([
      `data/parts.yaml line ${tabLine}, col 1: a tab indents this line. YAML indents with spaces.\n  imported from main.pathogen line 1`,
    ]);
  });
});
