/**
 * Phase 3b, step 2c: the log lines a CSV import writes (docs/data-import.md
 * "How cells are read": the types it read, as a declaration to paste;
 * "Declaring the columns": the columns left out).
 *
 * The loader words them; the graph carries them; every compile adds them to
 * its logs at the import's line, so the CLI (`--print-logs`), the
 * playground's console and the preview all show the same lines. They're
 * logs, never warnings: `--strict` doesn't fail on them.
 */
import { describe, expect, it } from 'vitest';

import { compile, resolveModules } from '../src';
import { graphForMessage, graphFromMessage } from '../src/host/load-modules';

import type { CompileResult, ProjectFileHost } from '../src';

function memoryHost(files: Record<string, string>): ProjectFileHost {
  return {
    projectLabel: '/Users/you/maps',
    readFile: async (path) =>
      path in files
        ? { ok: true, bytes: new TextEncoder().encode(files[path]) }
        : { ok: false, code: 'not-found', osPath: `/Users/you/maps${path}` },
  };
}

async function compiled(main: string, files: Record<string, string>): Promise<CompileResult> {
  const { graph, errors } = await resolveModules(main, { host: memoryHost(files), entry: '/main.pathogen' });
  expect(errors).toEqual([]);
  return compile(main, { modules: graph });
}

/** Each log as `[line N]` or `[file line N]` and its text, as `--print-logs` shows it. */
function logLines(result: CompileResult): string[] {
  return result.logs.map((l) => {
    const text = l.parts.map((p) => p.value).join(' ');
    return l.file ? `[${l.file} line ${l.line}] ${text}` : `[line ${l.line}] ${text}`;
  });
}

const CITIES = 'name,x,y,population,capital\nOslo,60,30,709000,true\nBergen,25,28,286000,false\n';
const DECLARATION =
  '[{ key: "name", type: String }, { key: "x", type: Number }, { key: "y", type: Number }, { key: "population", type: Number }, { key: "capital", type: Boolean }]';

describe('the types read from the cells, as a declaration to paste', () => {
  it('an import with no hints: the whole with { … }', async () => {
    const result = await compiled('// main.pathogen\nimport cities from "./data/cities.csv";', {
      '/data/cities.csv': CITIES,
    });
    expect(logLines(result)).toEqual([
      `[line 2] data/cities.csv: the column types were read from its cells. To declare them, add this after the path: with { columns: ${DECLARATION} }`,
    ]);
    // A log, never a warning, so --strict doesn't fail on it.
    expect(result.warnings ?? []).toEqual([]);
  });

  it('an import with hints already: the columns, to add inside its with { }', async () => {
    const result = await compiled('import parts from "./data/parts.csv" with { delimiter: ";" };', {
      '/data/parts.csv': 'part;count\nbolt;12\n',
    });
    expect(logLines(result)).toEqual([
      '[line 1] data/parts.csv: the column types were read from its cells. To declare them, add this inside its with { }: columns: [{ key: "part", type: String }, { key: "count", type: Number }]',
    ]);
  });

  it('hints from a format: the columns, to add to the format, in its module', async () => {
    const result = await compiled(
      'import { partsFormat } from "./formats.pathogen";\nimport parts from "./data/parts.csv" with partsFormat;',
      {
        '/formats.pathogen': 'module;\n\nexport const partsFormat = { delimiter: ";" };\n',
        '/data/parts.csv': 'part;count\nbolt;12\n',
      },
    );
    expect(logLines(result)).toEqual([
      '[line 2] data/parts.csv: the column types were read from its cells. To declare them, add this to partsFormat, in formats.pathogen: columns: [{ key: "part", type: String }, { key: "count", type: Number }]',
    ]);
  });

  it('without a header: each column in order, with a key to fill in', async () => {
    const result = await compiled('import points from "./data/points.csv" with { header: false };', {
      '/data/points.csv': '10,20\n40,25\n',
    });
    expect(logLines(result)).toEqual([
      '[line 1] data/points.csv: the column types were read from its cells. To declare them, add this inside its with { }: columns: [{ key: "…", type: Number }, { key: "…", type: Number }]',
    ]);
  });

  it('an empty file, or one with only a header, logs nothing: there are no types to read', async () => {
    const result = await compiled(
      'import a from "./data/a.csv";\nimport b from "./data/b.csv";\nimport c from "./data/c.csv";',
      { '/data/a.csv': '', '/data/b.csv': 'name,x\n', '/data/c.csv': 'name,x\nOslo,60\n' },
    );
    // Only c, which has a row.
    expect(logLines(result)).toEqual([
      '[line 3] data/c.csv: the column types were read from its cells. To declare them, add this after the path: with { columns: [{ key: "name", type: String }, { key: "x", type: Number }] }',
    ]);
  });

  it("an import in a module: labelled with the module's file, as its log() lines are, and before them", async () => {
    const result = await compiled('import { count } from "./lib/count.pathogen";\nlog(count);', {
      '/lib/count.pathogen':
        'module;\n\nimport cities from "../data/cities.csv";\nexport const count = cities.length;\nlog(count);\n',
      '/data/cities.csv': CITIES,
    });
    expect(logLines(result)).toEqual([
      `[lib/count.pathogen line 3] data/cities.csv: the column types were read from its cells. To declare them, add this after the path: with { columns: ${DECLARATION} }`,
      '[lib/count.pathogen line 5] 2',
      '[line 2] 2',
    ]);
  });

  it('each import of one reading writes its own line, at its own line', async () => {
    const result = await compiled('import { a } from "./lib/a.pathogen";\nimport b from "./data/cities.csv";', {
      '/lib/a.pathogen': 'module;\n\nimport cities from "../data/cities.csv";\nexport const a = cities;\n',
      '/data/cities.csv': CITIES,
    });
    // The module first: main's line 1 reaches it before main's line 2 is read.
    expect(logLines(result).map((line) => line.slice(0, line.indexOf(']') + 1))).toEqual([
      '[lib/a.pathogen line 3]',
      '[line 2]',
    ]);
  });

  it("an import written over several lines: at its path's line, where its errors are", async () => {
    const result = await compiled('import cities\n  from "./data/cities.csv"\n  with { comment: "#" };', {
      '/data/cities.csv': CITIES,
    });
    expect(logLines(result)).toEqual([
      `[line 2] data/cities.csv: the column types were read from its cells. To declare them, add this inside its with { }: columns: ${DECLARATION}`,
    ]);
  });

  it("a file that doesn't read writes no line", async () => {
    const { graph, errors } = await resolveModules('import cities from "./data/cities.csv";', {
      host: memoryHost({ '/data/cities.csv': 'name,x\nOslo,60,30\n' }),
      entry: '/main.pathogen',
    });
    expect(errors.map((e) => e.message)).toEqual(['3 cells, but the header has 2']);
    expect(graph.notes).toBeUndefined();
  });

  it('a key that needs escapes pastes as a Pathogen string that reads the same columns', async () => {
    const files = {
      '/data/k.csv': '"Population (2020)","say ""hi""",back\\slash,Tromsø,${x},`tick`\n1,2,3,4,5,6\n',
    };
    const inferred = await compiled('import k from "./data/k.csv";\nlog(k[0]);', files);
    const [note, row] = logLines(inferred);
    expect(note).toContain(
      '[{ key: "Population (2020)", type: Number }, { key: "say \\"hi\\"", type: Number }, { key: "back\\\\slash", type: Number }, { key: "Tromsø", type: Number }, { key: "${x}", type: Number }, { key: "`tick`", type: Number }]',
    );
    // Pasted after the path, it declares every column: no line, the same row.
    const declaration = note.slice(note.indexOf('with { columns:'));
    const declared = await compiled(`import k from "./data/k.csv" ${declaration};\nlog(k[0]);`, files);
    expect(logLines(declared)).toEqual([row]);
  });
});

describe('the columns a declaration leaves out', () => {
  const declared = (columns: string): string =>
    `import cities from "./data/cities.csv" with { columns: [${columns}] };`;

  it("several, in the file's order", async () => {
    const result = await compiled(declared('{ key: "name", type: String }, { key: "x", type: Number }'), {
      '/data/cities.csv': 'name,region,x,notes\nOslo,Østlandet,60,capital\n',
    });
    expect(logLines(result)).toEqual([
      "[line 1] data/cities.csv: region and notes aren't in columns, so the rows leave them out.",
    ]);
  });

  it('one', async () => {
    const result = await compiled(declared('{ key: "name", type: String }, { key: "x", type: Number }'), {
      '/data/cities.csv': 'name,x,postcode\nOslo,60,0150\n',
    });
    expect(logLines(result)).toEqual([
      "[line 1] data/cities.csv: postcode isn't in columns, so the rows leave it out.",
    ]);
  });

  it('none left out, no line', async () => {
    const result = await compiled(declared('{ key: "name", type: String }, { key: "x", type: Number }'), {
      '/data/cities.csv': 'name,x\nOslo,60\n',
    });
    expect(logLines(result)).toEqual([]);
  });
});

describe('a graph posted to another thread carries the lines', () => {
  it('the worker and the preview log what the CLI logs', async () => {
    const main = '// main.pathogen\nimport cities from "./data/cities.csv";';
    const { graph } = await resolveModules(main, {
      host: memoryHost({ '/data/cities.csv': CITIES }),
      entry: '/main.pathogen',
    });
    const back = graphFromMessage(structuredClone(graphForMessage(graph)), 'worker');
    const posted = logLines(compile(main, { modules: back }));
    expect(posted).toEqual(logLines(compile(main, { modules: graph })));
    expect(posted).toEqual([
      `[line 2] data/cities.csv: the column types were read from its cells. To declare them, add this after the path: with { columns: ${DECLARATION} }`,
    ]);
  });
});
