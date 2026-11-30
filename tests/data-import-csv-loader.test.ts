/**
 * Phase 3b, step 2b: the loader reads CSV and TSV files with their hints
 * (docs/data-import.md "CSV and TSV", "Hints", "A format in a module",
 * "Errors"; project-docs/modules/91-phase-3b-build-plan.md, decisions 2
 * and 5).
 *
 * A data file is known by its path and its hints: two imports of one file
 * with other hints are two values, the same hints in another order one. A
 * format is read from its module's syntax tree, once however many imports
 * use it. Each import finds its value by the file it's in and where its
 * statement starts.
 */
import { describe, expect, it } from 'vitest';

import { filesUsed } from '../playground/services/workspace-modules';
import { compile, resolveModules } from '../src';
import { formatModuleLoadError, graphForMessage, graphFromMessage } from '../src/host/load-modules';
import { moduleNotLoadedError } from '../src/module-messages';
import { editorModulePaths } from '../src/node';
import { parse } from '../src/parser';

import type { CompileResult, ModuleGraph, ProjectFileHost } from '../src';
import type { ImportDeclaration } from '../src/parser/ast';

function memoryHost(files: Record<string, string>): ProjectFileHost {
  return {
    projectLabel: '/Users/you/parts',
    readFile: async (path) =>
      path in files
        ? { ok: true, bytes: new TextEncoder().encode(files[path]) }
        : { ok: false, code: 'not-found', osPath: `/Users/you/parts${path}` },
  };
}

async function load(
  main: string,
  files: Record<string, string>,
  entry = '/main.pathogen',
): Promise<Awaited<ReturnType<typeof resolveModules>>> {
  return resolveModules(main, { host: memoryHost(files), entry });
}

/** The load errors as the CLI prints them. */
async function errorsOf(main: string, files: Record<string, string>): Promise<string[]> {
  const { errors } = await load(main, files);
  return errors.map((e) => formatModuleLoadError(e, 'main.pathogen'));
}

async function compiled(main: string, files: Record<string, string>, entry = '/main.pathogen'): Promise<CompileResult> {
  const { graph, errors } = await load(main, files, entry);
  expect(errors.map((e) => formatModuleLoadError(e, 'main.pathogen'))).toEqual([]);
  return compile(main, { modules: graph });
}

/** The program's own log lines: the loader's lines about each CSV import are tested in data-import-csv-notes.test.ts. */
const LOADER_NOTE =
  /^data\/[^:]+\.[ct]sv: (the column types were read from its cells|.+, so the rows leave (it|them) out\.)/;
const logsOf = (result: CompileResult): string[] =>
  result.logs.map((l) => l.parts.map((p) => p.value).join(' ')).filter((line) => !LOADER_NOTE.test(line));

const CITIES = 'name,x,y,population,capital\nOslo,60,30,709000,true\nBergen,25,28,286000,false\n';
const PARTS = 'part;price;count\nbolt;0,25;12\nnut;0,10;40\n';

describe('a CSV import', () => {
  it('reads the rows, keyed by the header, typed by column', async () => {
    const result = await compiled('import cities from "./data/cities.csv";\nlog(cities[0], cities.length);', {
      '/data/cities.csv': CITIES,
    });
    expect(logsOf(result)).toEqual(['{name: Oslo, x: 60, y: 30, population: 709000, capital: true} 2']);
  });

  it('a .tsv file is read with tabs', async () => {
    const result = await compiled('import s from "./data/s.tsv";\nlog(s[0]);', {
      '/data/s.tsv': 'name\tx\nOslo\t60\n',
    });
    expect(logsOf(result)).toEqual(['{name: Oslo, x: 60}']);
  });

  it('with its hints: a European export', async () => {
    const result = await compiled(
      'import parts from "./data/parts.csv" with { delimiter: ";", decimal: "," };\nlog(parts[0]);',
      {
        '/data/parts.csv': PARTS,
      },
    );
    expect(logsOf(result)).toEqual(['{part: bolt, price: 0.25, count: 12}']);
  });

  it('with declared columns: the types the program states', async () => {
    const result = await compiled(
      [
        'import parts from "./data/parts.csv" with {',
        '  delimiter: ";",',
        '  decimal: ",",',
        '  columns: [{ key: "part", type: String }, { key: "count", type: Integer }]',
        '};',
        'log(parts[1]);',
      ].join('\n'),
      { '/data/parts.csv': PARTS },
    );
    expect(logsOf(result)).toEqual(['{part: nut, count: 40}']);
  });
});

describe('one file, several ways to read it', () => {
  const twice = [
    'import a from "./data/parts.csv" with { delimiter: ";", decimal: "," };',
    'import b from "./data/parts.csv" with { decimal: ",", delimiter: ";", header: true };',
    'import raw from "./data/parts.csv" with { delimiter: ";" };',
    'log(a[0].price, b[0].price, raw[0].price);',
  ].join('\n');

  it('the same hints in another order, or a hint given its default, are one reading; other hints another', async () => {
    const { graph, errors } = await load(twice, { '/data/parts.csv': PARTS });
    expect(errors).toEqual([]);
    expect([...(graph.data?.keys() ?? [])].length).toBe(2);
    const keys = [...(graph.dataKeys?.get('/main.pathogen')?.values() ?? [])];
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[0]);
    expect(logsOf(compile(twice, { modules: graph }))).toEqual(['0.25 0.25 0,25']);
  });

  it('a file with no hints is kept under its path', async () => {
    const { graph } = await load('import cities from "./data/cities.csv";', { '/data/cities.csv': CITIES });
    expect([...(graph.data?.keys() ?? [])]).toEqual(['/data/cities.csv']);
  });

  it("each import finds its value by its statement's place, in an entry that isn't main.pathogen and in a module", async () => {
    const entry = '/demos/map.pathogen';
    const main =
      'import a from "../data/parts.csv" with { delimiter: ";" };\nimport { first } from "../lib/first.pathogen";\nlog(a[0].price, first);';
    const files = {
      '/data/parts.csv': PARTS,
      '/lib/first.pathogen':
        'module;\n\nimport b from "../data/parts.csv" with { delimiter: ";", decimal: "," };\nexport const first = b[0].price;\n',
    };
    const { graph } = await load(main, files, entry);
    // The loader's place for each statement is the AST's own.
    const astOffsets = (source: string): number[] =>
      parse(source)
        .body.filter((s): s is ImportDeclaration => s.type === 'ImportDeclaration')
        .map((s) => s.loc?.offset ?? -1);
    expect([...(graph.dataKeys?.get(entry)?.keys() ?? [])]).toEqual(astOffsets(main).slice(0, 1));
    expect([...(graph.dataKeys?.get('/lib/first.pathogen')?.keys() ?? [])]).toEqual(
      astOffsets(files['/lib/first.pathogen']),
    );
    expect(logsOf(compile(main, { modules: graph }))).toEqual(['0,25 0.25']);
  });

  it("a mistake reading one way is that reading's alone", async () => {
    const main = [
      'import good from "./data/parts.csv" with { delimiter: ";" };',
      'import bad from "./data/parts.csv" with { delimiter: ";", header: false, columns: [{ key: "part", type: String }] };',
    ].join('\n');
    expect(await errorsOf(main, { '/data/parts.csv': PARTS })).toEqual([
      'Error: data/parts.csv line 1: 3 cells, but columns lists 1.\n  imported from main.pathogen line 2',
    ]);
  });
});

describe('a format in a module', () => {
  const FORMATS = [
    'module;',
    '',
    'export const partsFormat = {',
    '  delimiter: ";",',
    '  decimal: ",",',
    '  columns: [{ key: "part", type: String }, { key: "price", type: Number }]',
    '};',
    '',
  ].join('\n');

  it('named after `with`: braces, a name of its own, or a namespace', async () => {
    for (const [imports, format] of [
      ['import { partsFormat } from "./formats.pathogen";', 'partsFormat'],
      ['import { partsFormat as euroFormat } from "./formats.pathogen";', 'euroFormat'],
      ['import * as formats from "./formats.pathogen";', 'formats.partsFormat'],
    ]) {
      const main = `${imports}\nimport parts from "./data/parts.csv" with ${format};\nlog(parts[0]);`;
      const result = await compiled(main, { '/formats.pathogen': FORMATS, '/data/parts.csv': PARTS });
      expect(logsOf(result), format).toEqual(['{part: bolt, price: 0.25}']);
    }
  });

  it('its import can come after the import that uses it', async () => {
    const main =
      'import parts from "./data/parts.csv" with partsFormat;\nimport { partsFormat } from "./formats.pathogen";\nlog(parts[1].price);';
    const result = await compiled(main, { '/formats.pathogen': FORMATS, '/data/parts.csv': PARTS });
    expect(logsOf(result)).toEqual(['0.1']);
  });

  it('a mistake in it is reported once, at its line, with the import that brought the module in', async () => {
    const main = [
      '// main.pathogen',
      'import { partsFormat } from "./formats.pathogen";',
      'import parts2025 from "./data/parts-2025.csv" with partsFormat;',
      'import parts2026 from "./data/parts-2026.csv" with partsFormat;',
    ].join('\n');
    const formats = FORMATS.replace('  delimiter: ";",', '  delimeter: ";",');
    expect(
      await errorsOf(main, {
        '/formats.pathogen': formats,
        '/data/parts-2025.csv': PARTS,
        '/data/parts-2026.csv': PARTS,
      }),
    ).toEqual([
      "Error: formats.pathogen line 4, col 3: delimeter isn't a hint. Did you mean delimiter? The hints are columns, header, delimiter, decimal, skip and comment.\n  imported from main.pathogen line 2",
    ]);
  });

  it("not written out where it's exported", async () => {
    const formats = 'module;\n\nconst sharedFormat = { delimiter: ";" };\nexport const partsFormat = sharedFormat;\n';
    expect(
      await errorsOf(
        'import { partsFormat } from "./formats.pathogen";\nimport p from "./data/parts.csv" with partsFormat;',
        {
          '/formats.pathogen': formats,
          '/data/parts.csv': PARTS,
        },
      ),
    ).toEqual([
      'Error: formats.pathogen line 4, col 28: partsFormat must be written out, so it can be read before the program runs. Write its hints and columns here, without names or calls.\n  imported from main.pathogen line 1',
    ]);
  });

  it("a name after `with` that isn't imported from a module", async () => {
    expect(await errorsOf('import p from "./data/parts.csv" with partsFormat;', { '/data/parts.csv': PARTS })).toEqual([
      'main.pathogen:1:39: error: partsFormat isn\'t imported from a module. Import it from the module that exports it, as import { partsFormat } from "./formats.pathogen";, or write the hints out: with { … }.',
    ]);
  });

  it("a module that doesn't export it says what it does export", async () => {
    expect(
      await errorsOf('import { other } from "./formats.pathogen";\nimport p from "./data/parts.csv" with other;', {
        '/formats.pathogen': 'module;\n\nexport const partsFormat = { delimiter: ";" };\n',
        '/data/parts.csv': PARTS,
      }),
    ).toEqual(['main.pathogen:2:39: error: formats.pathogen has no export named other. It exports: partsFormat.']);
  });
});

describe("hints where they don't belong, and hints the defaults make wrong", () => {
  it('a JSON file takes no hints', async () => {
    expect(
      await errorsOf('import gears from "./data/gears.json" with { skip: 1 };', { '/data/gears.json': '[]' }),
    ).toEqual(['main.pathogen:1:39: error: A JSON file takes no hints. Remove with { … } from this import.']);
  });

  it('a module takes no hints', async () => {
    expect(
      await errorsOf('import { a } from "./lib.pathogen" with { skip: 1 };', {
        '/lib.pathogen': 'module;\n\nexport const a = 1;\n',
      }),
    ).toEqual(['main.pathogen:1:36: error: A module takes no hints. Remove with { … } from this import.']);
  });

  it("with a format's name, the message names it, at the with (step 5: the Errors row's second form)", async () => {
    const formats = { '/formats.pathogen': 'module;\n\nexport const partsFormat = { delimiter: ";" };\n' };
    expect(
      await errorsOf(
        'import { partsFormat } from "./formats.pathogen";\nimport gears from "./data/gears.json" with partsFormat;',
        {
          ...formats,
          '/data/gears.json': '[]',
        },
      ),
    ).toEqual(['main.pathogen:2:39: error: A JSON file takes no hints. Remove with partsFormat from this import.']);
    expect(
      await errorsOf(
        'import { partsFormat } from "./formats.pathogen";\nimport { a } from "./lib.pathogen" with partsFormat;',
        {
          ...formats,
          '/lib.pathogen': 'module;\n\nexport const a = 1;\n',
        },
      ),
    ).toEqual(['main.pathogen:2:36: error: A module takes no hints. Remove with partsFormat from this import.']);
    expect(
      await errorsOf(
        'import * as formats from "./formats.pathogen";\nimport gears from "./data/gears.json" with formats.partsFormat;',
        { ...formats, '/data/gears.json': '[]' },
      ),
    ).toEqual([
      'main.pathogen:2:39: error: A JSON file takes no hints. Remove with formats.partsFormat from this import.',
    ]);
  });

  it("a hint's mistake, at the hint", async () => {
    expect(
      await errorsOf('import parts from "./data/parts.csv" with { delimeter: ";" };', { '/data/parts.csv': PARTS }),
    ).toEqual([
      "main.pathogen:1:45: error: delimeter isn't a hint. Did you mean delimiter? The hints are columns, header, delimiter, decimal, skip and comment.",
    ]);
  });

  it('decimal "," in a .csv with no delimiter: at the decimal, where it is written', async () => {
    expect(
      await errorsOf('import parts from "./data/parts.csv" with { decimal: "," };', { '/data/parts.csv': PARTS }),
    ).toEqual([
      'main.pathogen:1:54: error: decimal and delimiter are both ",". A file with commas in its numbers is usually separated by semicolons: import it with { delimiter: ";", decimal: "," }.',
    ]);
  });
});

describe('a mistake in the file', () => {
  it('a whole line: no column', async () => {
    expect(
      await errorsOf('// main.pathogen\nimport cities from "./data/cities.csv";', {
        '/data/cities.csv': 'name,x\nOslo,60\nBergen,25,28\n',
      }),
    ).toEqual(['Error: data/cities.csv line 3: 3 cells, but the header has 2\n  imported from main.pathogen line 2']);
  });

  it("a format's advice names it as each program writes it, even when the reading is cached", async () => {
    const files = {
      '/formats.pathogen':
        'module;\n\nexport const partsFormat = { delimiter: ";", columns: [{ key: "part", type: String }, { key: "count", type: Integer }] };\n',
      '/data/parts.csv': 'part;count\nbolt;12.5\n',
    };
    const braces = await errorsOf(
      'import { partsFormat } from "./formats.pathogen";\nimport p from "./data/parts.csv" with partsFormat;',
      files,
    );
    const namespace = await errorsOf(
      'import * as formats from "./formats.pathogen";\nimport p from "./data/parts.csv" with formats.partsFormat;',
      files,
    );
    expect([braces, namespace]).toEqual([
      [
        "Error: data/parts.csv line 2, col 6: 12.5 in count isn't a whole number. For a column with decimals, declare it as a Number in partsFormat's columns, in formats.pathogen.\n  imported from main.pathogen line 2",
      ],
      [
        "Error: data/parts.csv line 2, col 6: 12.5 in count isn't a whole number. For a column with decimals, declare it as a Number in formats.partsFormat's columns, in formats.pathogen.\n  imported from main.pathogen line 2",
      ],
    ]);
  });
});

describe('a graph built from an earlier text of the file, where each import started elsewhere', () => {
  // A surface can hold a graph a keystroke old (the playground's language
  // services key theirs by the import paths alone). A file read one way, as
  // every JSON file is, still binds; one read two ways isn't guessed at.
  const files = { '/data/gears.json': '[{ "teeth": 12 }]', '/data/parts.csv': PARTS };
  const shifted = (main: string): string => `\n// a line typed above the imports\n${main}`;

  it('a JSON file, and a CSV file read one way, still bind', async () => {
    const main =
      'import gears from "./data/gears.json";\nimport parts from "./data/parts.csv" with { delimiter: ";", decimal: "," };\nlog(gears[0].teeth, parts[0].price);';
    const { graph } = await load(main, files);
    expect(logsOf(compile(shifted(main), { modules: graph }))).toEqual(logsOf(compile(main, { modules: graph })));
    expect(logsOf(compile(main, { modules: graph }))).toEqual(['12 0.25']);
  });

  it('a CSV file read two ways is "not loaded" rather than the other reading', async () => {
    const main =
      'import parts from "./data/parts.csv" with { delimiter: ";", decimal: "," };\nimport raw from "./data/parts.csv" with { delimiter: ";" };\nlog(parts[0].price, raw[0].price);';
    const { graph } = await load(main, files);
    expect(logsOf(compile(main, { modules: graph }))).toEqual(['0.25 0,25']);
    expect(() => compile(shifted(main), { modules: graph })).toThrow(moduleNotLoadedError('./data/parts.csv'));
  });
});

describe('what an editor watches: the files, never the keys', () => {
  const main = 'import a from "./data/cities.csv" with { comment: "#" };\nimport b from "./data/cities.csv";';

  it("the playground's files used and the editors' watched paths name each file once, by its path", async () => {
    const { graph, unread } = await load(main, { '/data/cities.csv': CITIES });
    expect([...(graph.data?.keys() ?? [])].length).toBe(2);
    expect(filesUsed({ modules: graph, unread } as unknown as Parameters<typeof filesUsed>[0])).toEqual([
      'data/cities.csv',
    ]);
    expect(editorModulePaths({ root: '/root', graph, unread })).toEqual(['/root/data/cities.csv']);
  });
});

describe('a graph posted to another thread', () => {
  it('carries how each file is read, and reads it again the same way', async () => {
    const main =
      'import a from "./data/parts.csv" with { delimiter: ";", decimal: "," };\nimport raw from "./data/parts.csv" with { delimiter: ";" };\nlog(a[0].price, raw[0].price);';
    const { graph } = await load(main, { '/data/parts.csv': PARTS });
    const posted = structuredClone(graphForMessage(graph));
    const back: ModuleGraph = graphFromMessage(posted, 'worker');
    expect([...(back.data?.keys() ?? [])]).toEqual([...(graph.data?.keys() ?? [])]);
    expect(logsOf(compile(main, { modules: back }))).toEqual(['0.25 0,25']);
  });
});

describe('fixed, as JSON is', () => {
  it("a CSV file's rows can't change", async () => {
    const main = 'import cities from "./data/cities.csv";\ncities[0]["x"] = 1;';
    const { graph } = await load(main, { '/data/cities.csv': CITIES });
    expect(() => compile(main, { modules: graph })).toThrow(/Cannot change an object inside cities/);
  });
});
