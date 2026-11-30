/**
 * Phase 3b, step 3a: the editors read CSV imports (docs/data-import.md "In
 * the editor"; mockups v2, approved, for every wording they show).
 *
 * - Hover names each column with its type, as a declaration writes it; the
 *   columns kept as text and why; the columns `columns` leaves out; and the
 *   delimiter advice for a header of one column.
 * - Completion offers a row's columns after a dot, with their types.
 * - A column no row has is underlined with the nearest one, a column left out
 *   by `columns` with how to add it, and a header of one column with the
 *   delimiter advice.
 * - An import read with hints is found by where its statement starts, so two
 *   imports of one file with other hints each show their own reading.
 */
import { describe, expect, it } from 'vitest';

import { resolveModules } from '../src/host/load-modules';
import { getCompletions } from '../src/language-services/completion';
import { getDiagnostics } from '../src/language-services/diagnostics';
import { StringTextDocument } from '../src/language-services/document';
import { getHoverInfo } from '../src/language-services/hover';
import { DiagnosticSeverity } from '../src/language-services/types';

import type { ModuleGraph, ModuleLoadError } from '../src/host/load-modules';
import type { HostReadResult, ProjectFileHost } from '../src/host/types';
import type { Position } from '../src/language-services/types';

const CITIES =
  'name,x,y,population,capital\nOslo,60,30,709000,true\nBergen,25,28,286000,false\nTromsø,75,8,77000,false\n';

const FILES: Record<string, string> = {
  '/data/cities.csv': CITIES,
  '/data/cities-noted.csv': `# Norway's largest cities\n${CITIES}`,
  '/data/towns.csv':
    'name,x,y,population,capital,postcode\nOslo,60,30,709000,true,0150\nBergen,25,28,286000,false,5003\n',
  '/data/regions.csv': 'name,region,x,notes\nOslo,Østlandet,60,capital\n',
  '/data/mixed.csv': 'id,count,flag,zip\n4012888888881881,12,true,0150\n1,N/A,yes,5003\n',
  '/data/gaps.csv': 'name,population\nOslo,\nBergen,286000\n',
  '/data/places.csv': 'name,Population (2020),length\nLyon,522250,3\n',
  '/data/parts.csv': 'part;count\nbolt;12\nnut;40\n',
  '/data/notes.csv': 'Notes; misc\nhello\nworld\n',
  '/data/tabbed.csv': 'part\tcount\nbolt\t12\nnut\t40\n',
  '/data/points.csv': '10,20\n40,25\n70,60\n',
  '/data/empty.csv': '',
  '/data/header.csv': 'name,x\n',
  '/data/gears.json': '[{ "name": "drive", "teeth": 12, "round": true }]',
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

async function load(source: string): Promise<{ graph: ModuleGraph; errors: ModuleLoadError[] }> {
  return resolveModules(source, { host: memoryHost(FILES), entry: '/main.pathogen' });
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

async function hoverAt(raw: string): Promise<string | null> {
  const { source, position } = cursor(raw);
  const { graph, errors } = await load(source);
  expect(errors).toEqual([]);
  return getHoverInfo(new StringTextDocument(source), position, { modules: graph })?.contents ?? null;
}

async function completeAt(raw: string): Promise<string[]> {
  const { source, position } = cursor(raw);
  const { graph } = await load(source);
  return getCompletions(new StringTextDocument(source), position, { modules: graph }).map(
    (item) => `${item.label} ${item.detail}${item.insertText === undefined ? '' : ` → ${item.insertText}`}`,
  );
}

async function warningsOf(source: string): Promise<string[]> {
  const { graph, errors } = await load(source);
  expect(errors).toEqual([]);
  return getDiagnostics(new StringTextDocument(source), { modules: graph, loadErrors: errors })
    .filter((d) => d.severity === DiagnosticSeverity.Warning)
    .map((d) => `${d.range.start.line + 1}:${d.range.start.character + 1}-${d.range.end.character + 1} ${d.message}`);
}

const header = (name: string): string => `**${name}** — *imported data*\n\n`;

describe('hover names each column with its type, as a declaration writes it', () => {
  const ROWS =
    'data/cities.csv · 3 rows: name (String), x (Number), y (Number), population (Number), capital (Boolean)';

  it("types read from the cells (the docs' example)", async () => {
    expect(await hoverAt('import cit|ies from "./data/cities.csv";')).toBe(`${header('cities')}${ROWS}`);
  });

  it('on a use, and for an import with hints, found by where its statement starts', async () => {
    expect(await hoverAt('import cities from "./data/cities-noted.csv" with { comment: "#" };\nlog(cit|ies);')).toBe(
      `${header('cities')}${ROWS.replace('cities.csv', 'cities-noted.csv')}`,
    );
  });

  it('declared columns: Integer as declared, and the columns left out (mockup v2)', async () => {
    const declared =
      'import towns from "./data/towns.csv" with { columns: [{ key: "name", type: String }, { key: "x", type: Number }, { key: "y", type: Number }, { key: "population", type: Integer }, { key: "capital", type: Boolean }] };\nlog(tow|ns);';
    expect(await hoverAt(declared)).toBe(
      `${header('towns')}data/towns.csv · 2 rows: name (String), x (Number), y (Number), population (Integer), capital (Boolean)\n\nLeft out, since columns doesn't list it: postcode`,
    );
  });

  it('two columns left out', async () => {
    expect(
      await hoverAt(
        'import regions from "./data/regions.csv" with { columns: [{ key: "name", type: String }, { key: "x", type: Number }] };\nlog(regi|ons);',
      ),
    ).toBe(
      `${header('regions')}data/regions.csv · 1 row: name (String), x (Number)\n\nLeft out, since columns doesn't list them: region, notes`,
    );
  });

  it('a column kept as text names the first cell that kept it so (mockup v2)', async () => {
    expect(await hoverAt('import tow|ns from "./data/towns.csv";')).toBe(
      `${header('towns')}data/towns.csv · 2 rows: name (String), x (Number), y (Number), population (Number), capital (Boolean), postcode (String)\n\npostcode (String): kept as text because line 2 holds 0150, which starts with a zero`,
    );
  });

  it('each reason a column is kept as text', async () => {
    expect(await hoverAt('import mix|ed from "./data/mixed.csv";')).toBe(
      [
        `${header('mixed')}data/mixed.csv · 2 rows: id (String), count (String), flag (String), zip (String)`,
        'id (String): kept as text because line 2 holds 4012888888881881, a whole number of more than 15 digits',
        "count (String): kept as text because line 3 holds N/A, which isn't a number",
        "flag (String): kept as text because line 3 holds yes, which isn't true or false",
        'zip (String): kept as text because line 2 holds 0150, which starts with a zero',
      ].join('\n\n'),
    );
  });

  it('a header of one column: the advice the error gives', async () => {
    expect(await hoverAt('import par|ts from "./data/parts.csv";')).toBe(
      `${header('parts')}data/parts.csv · 2 rows: part;count (String)\n\nThe header is one column, part;count: if the file is separated by semicolons, import it with { delimiter: ";" }.`,
    );
  });

  it('a .csv separated by tabs: told to rename itself to .tsv', async () => {
    expect(await hoverAt('import par|ts from "./data/tabbed.csv";')).toBe(
      `${header('parts')}data/tabbed.csv · 2 rows: part\tcount (String)\n\nThe header is one column, part\tcount: if the file is separated by tabs, rename it to tabbed.tsv.`,
    );
  });

  it("one column that holds a ; but isn't split by it: no advice (code review)", async () => {
    expect(await hoverAt('import not|es from "./data/notes.csv";')).toBe(
      `${header('notes')}data/notes.csv · 2 rows: Notes; misc (String)`,
    );
  });

  it('without a header: each row an array of cells, typed by column', async () => {
    expect(await hoverAt('import poi|nts from "./data/points.csv" with { header: false };')).toBe(
      `${header('points')}data/points.csv · 3 rows of 2 cells: Number, Number`,
    );
  });

  it('an empty file, and one with only a header', async () => {
    expect(await hoverAt('import emp|ty from "./data/empty.csv";')).toBe(`${header('empty')}data/empty.csv · no rows`);
    expect(await hoverAt('import hea|der from "./data/header.csv";')).toBe(
      `${header('header')}data/header.csv · no rows: name (String), x (String)`,
    );
  });

  it('a JSON file is described as before', async () => {
    expect(await hoverAt('import gea|rs from "./data/gears.json";')).toBe(
      `${header('gears')}data/gears.json · an array of 1 object: name, teeth, round`,
    );
  });
});

describe("completion offers a row's columns after a dot, with their types", () => {
  const LOOP = (from: string): string => `${from}\nfor (city in cities) {\n  log(city.|);\n}`;

  it('types read from the cells', async () => {
    expect(await completeAt(LOOP('import cities from "./data/cities.csv";'))).toEqual([
      'name String',
      'x Number',
      'y Number',
      'population Number',
      'capital Boolean',
    ]);
  });

  it('declared columns, Integer included, in the order columns lists them; an import with hints', async () => {
    expect(
      await completeAt(
        LOOP(
          'import cities from "./data/cities-noted.csv" with { comment: "#", columns: [{ key: "population", type: Integer }, { key: "name", type: String }] };',
        ),
      ),
    ).toEqual(['population Integer', 'name String']);
  });

  it("a column's type comes from the column, not its first cell", async () => {
    expect(await completeAt('import cities from "./data/gaps.csv";\nlog(cities[0].|);')).toEqual([
      'name String',
      'population Number',
    ]);
  });

  it('a column that needs brackets, in its bracket form', async () => {
    expect(await completeAt('import places from "./data/places.csv";\nlog(places[0].|);')).toEqual([
      'name String',
      'Population (2020) Number → ["Population (2020)"]',
      'length Number → ["length"]',
    ]);
  });

  it('two imports of one file with other hints: each its own columns', async () => {
    const both =
      'import all from "./data/regions.csv";\nimport some from "./data/regions.csv" with { columns: [{ key: "name", type: String }] };\n';
    expect(await completeAt(`${both}log(all[0].|);`)).toEqual([
      'name String',
      'region String',
      'x Number',
      'notes String',
    ]);
    expect(await completeAt(`${both}log(some[0].|);`)).toEqual(['name String']);
  });

  it('a JSON key is named as a CSV declaration writes its type', async () => {
    expect(await completeAt('import gears from "./data/gears.json";\nlog(gears[0].|);')).toEqual([
      'name String',
      'teeth Number',
      'round Boolean',
    ]);
  });

  it("a column's value is not a row: no columns after it (code review)", async () => {
    const offered = await completeAt(LOOP('import cities from "./data/cities.csv";').replace('city.|', 'city.name.|'));
    expect(offered.filter((item) => /^(name|x|y|population|capital) /.test(item))).toEqual([]);
  });
});

describe('the underlines', () => {
  it('a column no row has, with the nearest one', async () => {
    expect(await warningsOf('import cities from "./data/cities.csv";\nlog(cities[0].populaton);')).toEqual([
      '2:15-24 data/cities.csv has no column populaton. Did you mean population?',
    ]);
  });

  it("a column the file has but this import's columns leave out", async () => {
    expect(
      await warningsOf(
        'import towns from "./data/towns.csv" with { columns: [{ key: "name", type: String }] };\nfor (town in towns) {\n  log(town.postcode);\n}',
      ),
    ).toEqual([
      "3:12-20 data/towns.csv has a column postcode, but this import's columns leave it out. Add it to columns.",
    ]);
  });

  it('a header of one column: the delimiter advice in place of a near name', async () => {
    expect(await warningsOf('import parts from "./data/parts.csv";\nlog(parts[0].count);')).toEqual([
      '2:14-19 data/parts.csv has no column count. The header is one column, part;count: if the file is separated by semicolons, import it with { delimiter: ";" }.',
    ]);
  });

  it('a .csv separated by tabs: the rename advice', async () => {
    expect(await warningsOf('import parts from "./data/tabbed.csv";\nlog(parts[0].count);')).toEqual([
      '2:14-19 data/tabbed.csv has no column count. The header is one column, part\tcount: if the file is separated by tabs, rename it to tabbed.tsv.',
    ]);
  });

  it('a JSON file still says key', async () => {
    expect(await warningsOf('import gears from "./data/gears.json";\nlog(gears[0].teth);')).toEqual([
      '2:14-18 data/gears.json has no key teth. Did you mean teeth?',
    ]);
  });
});

describe('a graph a keystroke old still finds an import read one way', () => {
  it('hover after a line typed above the imports', async () => {
    const before = 'import cities from "./data/cities-noted.csv" with { comment: "#" };\nlog(cities);';
    const { graph } = await load(before);
    const { source, position } = cursor(`// a note\n${before.replace('log(cities)', 'log(cit|ies)')}`);
    expect(getHoverInfo(new StringTextDocument(source), position, { modules: graph })?.contents).toContain(
      'data/cities-noted.csv · 3 rows',
    );
  });
});
