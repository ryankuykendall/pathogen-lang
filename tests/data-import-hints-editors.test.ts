/**
 * Phase 3b, step 3b: the editors inside `with { }` (docs/data-import.md "In
 * the editor": "Inside `with { }`, completion offers the hints. After
 * `columns: `, it offers the whole list as read from the file, ready to
 * edit, and after `type: `, the four types. A hint that's wrong is
 * underlined as you type, with the message the compile would give. A mistake
 * in a format kept in a module is underlined at its line in the module, and
 * on its name after `with`." Mockups v2 give the list's and the types'
 * wordings.)
 *
 * Also a clause half typed: its own message, in the CLI and the editors,
 * where it used to be "Missing ';'" (note 92, carried to step 3).
 */
import { describe, expect, it } from 'vitest';

import { resolveModules } from '../src/host/load-modules';
import { getCompletions } from '../src/language-services/completion';
import { getDiagnostics } from '../src/language-services/diagnostics';
import { StringTextDocument } from '../src/language-services/document';
import { DiagnosticSeverity } from '../src/language-services/types';
import { parse } from '../src/parser';

import type { ModuleGraph, ModuleLoadError } from '../src/host/load-modules';
import type { HostReadResult, ProjectFileHost } from '../src/host/types';
import type { Diagnostic, Position } from '../src/language-services/types';

const CITIES =
  'name,x,y,population,capital\nOslo,60,30,709000,true\nBergen,25,28,286000,false\nTromsø,75,8,77000,false\n';
const FORMATS = 'module;\n\nexport const partsFormat = {\n  delimeter: ";"\n};\n';

const FILES: Record<string, string> = {
  '/data/cities.csv': CITIES,
  '/data/cities-noted.csv': `# Norway's largest cities\n${CITIES}`,
  '/data/points.csv': '10,20\n40,25\n70,60\n',
  '/data/parts.csv': 'part;count\nbolt;12\n',
  '/data/gears.json': '[{ "teeth": 12 }]',
  '/formats.pathogen': FORMATS,
};

function memoryHost(files: Record<string, string>): ProjectFileHost {
  return {
    projectLabel: '/Users/you/maps',
    readFile: async (path): Promise<HostReadResult> =>
      files[path] === undefined
        ? { ok: false, code: 'not-found', osPath: path }
        : { ok: true, bytes: new TextEncoder().encode(files[path]) },
  };
}

async function load(source: string, files = FILES): Promise<{ graph: ModuleGraph; errors: ModuleLoadError[] }> {
  return resolveModules(source, { host: memoryHost(files), entry: '/main.pathogen' });
}

/** The position of the last `|` in `raw`, and the text without it. */
function cursor(raw: string): { source: string; position: Position } {
  const at = raw.lastIndexOf('|');
  const before = raw.slice(0, at).split('\n');
  return {
    source: raw.slice(0, at) + raw.slice(at + 1),
    position: { line: before.length - 1, character: before[before.length - 1].length },
  };
}

async function completeAt(raw: string): Promise<string[]> {
  const { source, position } = cursor(raw);
  const { graph } = await load(source);
  return getCompletions(new StringTextDocument(source), position, { modules: graph }).map(
    (item) => `${item.label} | ${item.detail}${item.insertText === undefined ? '' : ` | ${item.insertText}`}`,
  );
}

const shown = (d: Diagnostic): string =>
  `${d.range.start.line + 1}:${d.range.start.character + 1}-${d.range.end.character + 1} ${d.message}`;

async function errorsOf(source: string, files = FILES): Promise<Diagnostic[]> {
  const { graph, errors } = await load(source, files);
  return getDiagnostics(new StringTextDocument(source), { modules: graph, loadErrors: errors }).filter(
    (d) => d.severity === DiagnosticSeverity.Error,
  );
}

const IMPORT = 'import cities from "./data/cities.csv" with ';

describe('completion offers the hints inside with { }', () => {
  const ALL = [
    'columns | the columns your program uses, each { key: "…", type: … } | columns: ',
    'header | true: the first line names the columns; false: every line is a row | header: ',
    'delimiter | the character between cells, such as ";" | delimiter: ',
    'decimal | "," reads 3,25 as 3.25 | decimal: ',
    'skip | how many lines to skip before the header | skip: ',
    'comment | one character: a line that starts with it is skipped | comment: ',
  ];

  it('each hint, with what it does, as the docs give it', async () => {
    expect(await completeAt(`${IMPORT}{ |`)).toEqual(ALL);
    expect(await completeAt(`${IMPORT}{ | };`)).toEqual(ALL);
  });

  it('the ones given already are left out', async () => {
    expect(await completeAt(`${IMPORT}{ delimiter: ";", | };`)).toEqual(ALL.filter((h) => !h.startsWith('delimiter')));
  });

  it('as a name is typed, the hints that start with it', async () => {
    expect(await completeAt(`${IMPORT}{ de|`)).toEqual(ALL.filter((h) => h.startsWith('de')));
  });

  const hintsOffered = async (raw: string): Promise<string[]> =>
    (await completeAt(raw)).filter((item) => ALL.includes(item));

  it('only on a CSV or TSV file: a JSON, YAML or SVG file or a module takes none (YAML import, step 2)', async () => {
    expect(await completeAt('import points from "./data/points.tsv" with { |')).toEqual(ALL);
    for (const path of [
      './data/gears.json',
      './data/shop.yaml',
      './data/shop.yml',
      './art/plate.svg',
      './formats.pathogen',
    ]) {
      expect(await hintsOffered(`import gears from "${path}" with { |`), path).toEqual([]);
    }
  });

  it('not after a value a comma has not followed yet, nor in a comment (code review)', async () => {
    expect(await hintsOffered(`${IMPORT}{ header: true | };`)).toEqual([]);
    expect(await hintsOffered(`${IMPORT}{ // de|\n delimiter: ";" };`)).toEqual([]);
    expect(await hintsOffered(`${IMPORT}{ header: true, | };`)).toHaveLength(5);
  });
});

describe('after columns: , the whole list as read from the file (mockup v2)', () => {
  const DECLARATION =
    '[{ key: "name", type: String }, { key: "x", type: Number }, { key: "y", type: Number }, { key: "population", type: Number }, { key: "capital", type: Boolean }]';
  const OFFERED = `[{ key: "name", type: String }, …] | 5 columns, as read from data/cities.csv | ${DECLARATION}`;

  it('as the clause is typed, and in a clause already closed', async () => {
    expect(await completeAt(`${IMPORT}{ columns: |`)).toEqual([OFFERED]);
    expect(await completeAt(`${IMPORT}{ columns: | };`)).toEqual([OFFERED]);
  });

  it("read with the clause's other hints", async () => {
    expect(await completeAt('import cities from "./data/cities-noted.csv" with { comment: "#", columns: |')).toEqual([
      OFFERED.replace('data/cities.csv', 'data/cities-noted.csv'),
    ]);
  });

  it('without a header: each column in order, with a key to fill in', async () => {
    expect(await completeAt('import points from "./data/points.csv" with { header: false, columns: |')).toEqual([
      '[{ key: "…", type: Number }, …] | 2 columns, as read from data/points.csv | [{ key: "…", type: Number }, { key: "…", type: Number }]',
    ]);
  });

  it('a JSON file has no columns to offer', async () => {
    expect(await completeAt('import gears from "./data/gears.json" with { columns: |')).toEqual([]);
  });

  it('another hint with a mistake: nothing, rather than columns read without it (code review)', async () => {
    expect(await completeAt(`${IMPORT}{ delimiter: ";;", columns: |`)).toEqual([]);
  });
});

describe('after type: , the four types (mockup v2)', () => {
  const TYPES = [
    'String | text, as written',
    'Number | a number',
    'Integer | a whole number',
    'Boolean | true or false',
  ];

  it('in a column of columns', async () => {
    expect(await completeAt(`${IMPORT}{ columns: [{ key: "name", type: |`)).toEqual(TYPES);
    expect(await completeAt(`${IMPORT}{ columns: [{ key: "name", type: | }] };`)).toEqual(TYPES);
  });

  it('as one is typed', async () => {
    expect(await completeAt(`${IMPORT}{ columns: [{ key: "population", type: In| }] };`)).toEqual([
      'Integer | a whole number',
    ]);
  });
});

describe('a mistake in a format: on its name after with, and at its line in the module', () => {
  const MAIN =
    'import { partsFormat } from "./formats.pathogen";\nimport parts from "./data/parts.csv" with partsFormat;';
  const BLOCK =
    "formats.pathogen line 4, col 3: delimeter isn't a hint. Did you mean delimiter? The hints are columns, header, delimiter, decimal, skip and comment.\n  imported from main.pathogen line 1";

  it('in the file that uses it, on the name after with, in place of the line that imports the module', async () => {
    const errors = await errorsOf(MAIN);
    expect(errors.map(shown)).toEqual([`2:43-54 ${BLOCK}`]);
    expect(errors[0].alsoIn).toEqual({
      file: '/formats.pathogen',
      // From the mistake to the end of its line, as an error in another file is shown there.
      range: { start: { line: 3, character: 2 }, end: { line: 3, character: 16 } },
      message:
        "delimeter isn't a hint. Did you mean delimiter? The hints are columns, header, delimiter, decimal, skip and comment.\n  imported from main.pathogen line 1",
    });
  });

  it('every import that uses it, each once', async () => {
    const errors = await errorsOf(`${MAIN}\nimport more from "./data/cities.csv" with partsFormat;`);
    expect(errors.map((d) => shown(d).split(' ')[0])).toEqual(['2:43-54', '3:43-54']);
  });

  it('with a graph from an earlier text, where the name has moved: on the import, as before (code review)', async () => {
    const { graph, errors } = await load(MAIN);
    const now = `// parts by month\n${MAIN}`;
    const placed = getDiagnostics(new StringTextDocument(now), { modules: graph, loadErrors: errors }).filter(
      (d) => d.severity === DiagnosticSeverity.Error,
    );
    expect(placed.map((d) => d.alsoIn)).toEqual([undefined]);
  });

  it("a format that isn't written out, the same way", async () => {
    const errors = await errorsOf(MAIN, {
      ...FILES,
      '/formats.pathogen':
        'module;\nconst sharedFormat = { delimiter: ";" };\nexport const partsFormat = sharedFormat;\n',
    });
    expect(errors.map(shown)).toEqual([
      '2:43-54 formats.pathogen line 3, col 28: partsFormat must be written out, so it can be read before the program runs. Write its hints and columns here, without names or calls.\n  imported from main.pathogen line 1',
    ]);
  });
});

describe('a clause half typed: its own message, in the CLI and the editors', () => {
  const messageOf = (source: string): string[] =>
    getDiagnostics(new StringTextDocument(source))
      .filter((d) => d.source === 'pathogen-parser')
      .map(shown);
  const parseError = (source: string): string => {
    try {
      parse(source);
    } catch (err) {
      return (err as Error).message;
    }
    return 'no error';
  };
  const WITH = 'import c from "./data/c.csv" with';
  const NEEDS_HINTS =
    'with needs its hints after it: with { delimiter: ";" }, or the name of a format imported from a module.';

  it('with, and nothing after it', () => {
    // At `with`.
    expect(messageOf(`${WITH};`)).toEqual([`1:30-35 ${NEEDS_HINTS}`]);
    expect(messageOf(`${WITH} `).map((m) => m.replace(/-\d+ /, ' '))).toEqual([`1:30 ${NEEDS_HINTS}`]);
    expect(parseError(`${WITH};`)).toBe(`Parse error at line 1, column 30: ${NEEDS_HINTS}`);
  });

  it("with { … } that isn't closed", () => {
    const NOT_CLOSED = "with { … } isn't closed: end its hints with }.";
    // At its `{`.
    const at = (source: string): string[] => messageOf(source).map((m) => m.replace(/-\d+ /, ' '));
    expect(at(`${WITH} { delimiter: ";"`)).toEqual([`1:35 ${NOT_CLOSED}`]);
    expect(at(`${WITH} { \nlog(c);`)).toEqual([`1:35 ${NOT_CLOSED}`]);
  });

  it('a hint with no value after its colon: at its name', () => {
    expect(messageOf(`${WITH} { columns: };`)).toEqual([
      '1:37-48 columns needs a value, such as columns: [{ key: "name", type: String }].',
    ]);
    expect(messageOf(`${WITH} { skip: };`)).toEqual(['1:37-45 skip needs a value, such as skip: 2.']);
  });

  it("a column's type with nothing after it: at type", () => {
    expect(messageOf(`${WITH} { columns: [{ key: "a", type: }] };`)).toEqual([
      '1:59-70 type needs a value: String, Number, Integer or Boolean.',
    ]);
  });
});
