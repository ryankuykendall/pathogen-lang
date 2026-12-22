/**
 * Phase 3b, step 1b: the column types String, Number, Integer and Boolean
 * (docs/data-import.md "Declaring the columns", docs/syntax.md "Built-in
 * names"; project-docs/modules/91-phase-3b-build-plan.md, decision 7).
 *
 * They're built-in values of their own kind, so a format in a module (an
 * ordinary object that runs) can hold them; they print by name, compare by
 * name, can't be declared, and the editors know them. Reading a CSV file with
 * them is step 2.
 */
import { describe, expect, it } from 'vitest';

import { compile, resolveModules } from '../src';
import { BUILTIN_NAME_ERROR_RE, BUILTIN_NAMES, builtinNameError } from '../src/builtin-names';
import { COLUMN_TYPES } from '../src/data/column-types';
import { getCompletions } from '../src/language-services/completion';
import { getDiagnostics } from '../src/language-services/diagnostics';
import { StringTextDocument } from '../src/language-services/document';
import { getHoverInfo } from '../src/language-services/hover';

import type { CompileResult, ProjectFileHost } from '../src';

/** What the compiled file logged, one line per log(), as the console shows it. */
function logsOf(result: CompileResult): string[] {
  return result.logs.map((l) => l.parts.map((p) => p.value).join(' '));
}

function errorOf(source: string): string {
  try {
    compile(source);
  } catch (e) {
    return (e as Error).message;
  }
  throw new Error('expected the compile to fail');
}

function memoryHost(files: Record<string, string>): ProjectFileHost {
  return {
    projectLabel: '/Users/you/parts',
    readFile: async (path) =>
      path in files
        ? { ok: true, bytes: new TextEncoder().encode(files[path]) }
        : { ok: false, code: 'not-found', osPath: `/Users/you/parts${path}` },
  };
}

describe('the four values', () => {
  it('are exactly String, Number, Integer and Boolean', () => {
    expect([...COLUMN_TYPES]).toEqual(['String', 'Number', 'Integer', 'Boolean']);
  });

  it('print by name, in log() and in a template', () => {
    expect(logsOf(compile('log(Integer);\nlog(`${Number}, ${String}, ${Boolean}`);'))).toEqual([
      'Integer',
      'Number, String, Boolean',
    ]);
  });

  it('print by name inside an object, as a column does', () => {
    expect(logsOf(compile('let column = { key: "population", type: Integer };\nlog(column);'))).toEqual([
      '{key: population, type: Integer}',
    ]);
  });

  it('compare by name', () => {
    const result = compile(
      'let column = { key: "x", type: Number };\nlog(column.type == Number, column.type == Integer, Integer != Boolean);',
    );
    expect(logsOf(result)).toEqual(['true false true']);
  });

  it('a case matches its own type', () => {
    const result = compile(
      'let t = Integer;\nswitch (t) {\n  case Number { log("number"); }\n  case Integer { log("integer"); }\n}',
    );
    expect(logsOf(result)).toEqual(['integer']);
  });

  it("aren't numbers: comparing one to a number, or doing arithmetic with it, is an error", () => {
    expect(errorOf('log(Integer == 1);')).toBe('Line 1: Binary operator == requires numeric operands');
    expect(errorOf('log(Integer != 1);')).toBe('Line 1: Binary operator != requires numeric operands');
    expect(errorOf('let n = Integer + 1;')).toBe('Line 1: Binary operator + requires numeric operands');
  });

  it("a case against something else doesn't match", () => {
    const result = compile('switch (1) {\n  case Integer { log("integer"); }\n  default { log("other"); }\n}');
    expect(logsOf(result)).toEqual(['other']);
  });

  it('have no properties, and are not functions', () => {
    // No position of its own, so it takes the line of the statement that was running.
    expect(errorOf('log(Integer.name);')).toBe(
      "Line 1: Property 'name' does not exist on Integer: a column type has no properties",
    );
    expect(errorOf('log(Integer());')).toBe('Line 1, col 5: Integer is not a function');
  });

  it('travel in objects and lists like any value: spread, Object.keys, indexing', () => {
    const result = compile(
      'let column = { key: "x", type: Integer };\nlet copy = { ...column };\nlog(copy.type, Object.keys(copy));\nlet types = [Number, Integer];\nlog(types[1]);',
    );
    expect(logsOf(result)).toEqual(['Integer [key, type]', 'Integer']);
  });
});

describe('they are built-in names', () => {
  it('each is a column type in the built-in table', () => {
    expect(COLUMN_TYPES.map((name) => BUILTIN_NAMES.get(name))).toEqual([
      'columnType',
      'columnType',
      'columnType',
      'columnType',
    ]);
  });

  it('declaring one is the built-in-name error, which the rename quick fix recognizes', () => {
    const message = 'Cannot use Number as a name — it is a built-in column type. Use another name';
    expect(builtinNameError('Number')).toBe(message);
    expect(BUILTIN_NAME_ERROR_RE.exec(message)?.[1]).toBe('Number');
    expect(errorOf('let Number = 1;')).toBe(`Parse error at line 1, column 5: ${message}`);
    expect(errorOf('fn scale(Integer) { return 1; }')).toBe(
      'Parse error at line 1, column 10: Cannot use Integer as a name — it is a built-in column type. Use another name',
    );
    expect(errorOf('for (Boolean in [1, 2]) { log(1); }')).toBe(
      'Parse error at line 1, column 6: Cannot use Boolean as a name — it is a built-in column type. Use another name',
    );
  });

  it('lowercase string and number stay ordinary names', () => {
    expect(logsOf(compile('let number = 3;\nlet string = "x";\nlog(number, string);'))).toEqual(['3 x']);
  });
});

describe('a format in a module holds them, as an ordinary object', () => {
  it('a module exports a format; the importer reads its columns and compares their types', async () => {
    const files = {
      '/formats.pathogen': [
        'module;',
        '',
        'export const partsFormat = {',
        '  delimiter: ";",',
        '  columns: [',
        '    { key: "part", type: String },',
        '    { key: "count", type: Integer }',
        '  ]',
        '};',
      ].join('\n'),
    };
    const main = [
      'import { partsFormat } from "./formats.pathogen";',
      'for (column in partsFormat.columns) {',
      '  log(column.key, column.type, column.type == Integer);',
      '}',
    ].join('\n');
    const { graph, errors } = await resolveModules(main, { host: memoryHost(files), entry: '/main.pathogen' });
    expect(errors).toEqual([]);
    expect(logsOf(compile(main, { modules: graph }))).toEqual(['part String false', 'count Integer true']);
  });
});

describe('the editors know them', () => {
  it('hover names what each one reads, in code and inside with { }', () => {
    const inCode = 'let t = Integer;';
    expect(getHoverInfo(new StringTextDocument(inCode), { line: 0, character: 10 })?.contents).toBe(
      "**Integer**\n\nInteger — a column type: each cell is a whole number (a CSV import's columns)",
    );
    const inHints = 'import c from "./c.csv" with { columns: [{ key: "a", type: Integer }] };';
    expect(
      getHoverInfo(new StringTextDocument(inHints), { line: 0, character: inHints.indexOf('Integer') + 2 })?.contents,
    ).toBe("**Integer**\n\nInteger — a column type: each cell is a whole number (a CSV import's columns)");
  });

  it('completion offers each with its description', () => {
    const typing = 'let t = ';
    const items = getCompletions(new StringTextDocument(typing), { line: 0, character: typing.length });
    const types = items.filter((i) => (COLUMN_TYPES as readonly string[]).includes(i.label));
    expect(types.map((i) => [i.label, i.detail]).sort((a, b) => a[0].localeCompare(b[0]))).toEqual([
      ['Boolean', "Boolean — a column type: each cell is true or false (a CSV import's columns)"],
      ['Integer', "Integer — a column type: each cell is a whole number (a CSV import's columns)"],
      ['Number', "Number — a column type: each cell is a number (a CSV import's columns)"],
      ['String', "String — a column type: each cell is its text, as written (a CSV import's columns)"],
    ]);
  });

  it('the editor underlines declaring one, with the same message', () => {
    expect(getDiagnostics(new StringTextDocument('let Boolean = true;')).map((d) => d.message)).toEqual([
      'Cannot use Boolean as a name — it is a built-in column type. Use another name',
    ]);
  });
});
