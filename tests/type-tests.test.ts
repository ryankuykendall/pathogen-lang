/**
 * The type tests: isNumber, isInteger, isString, isBoolean, isArray, isObject, isAngle and
 * isNull (docs/stdlib.md "Type Tests").
 *
 * The contract:
 *   1. each takes one value of ANY type and answers true or false, never an error;
 *   2. every value has one type: a boolean and an angle are not numbers, though both
 *      take part in arithmetic and comparison;
 *   3. the argument arrives as it is. The usual route for a standard function would turn
 *      an angle into its radians before the function saw it, and would refuse a function
 *      value; these must do neither.
 */
import { describe, expect, it } from 'vitest';

import { compile, resolveModules } from '../src';
import { BUILTIN_NAMES } from '../src/builtin-names';
import { getCompletions } from '../src/language-services/completion';
import { StringTextDocument } from '../src/language-services/document';
import { getHoverInfo } from '../src/language-services/hover';
import { getSignatureHelp } from '../src/language-services/signature-help';

import type { ProjectFileHost } from '../src';

/** What each `log(…)` of a program printed, in order. */
function logged(source: string): string[] {
  return compile(source).logs.map((entry) => entry.parts.map((part) => part.value).join(' '));
}
/** The value of one expression, as `log` shows it. */
const valueOf = (expression: string, setup = ''): string => logged(`${setup}\nlog(${expression});`)[0];

const TESTS = ['isNumber', 'isInteger', 'isString', 'isBoolean', 'isArray', 'isObject', 'isAngle', 'isNull'] as const;
type TestName = (typeof TESTS)[number];

// Every kind of value, with the tests that answer true for it. Every other test answers false.
const VALUES: [label: string, setup: string, expression: string, yes: TestName[]][] = [
  ['an integer', '', '6', ['isNumber', 'isInteger']],
  ['zero', '', '0', ['isNumber', 'isInteger']],
  ['a negative integer', '', '-2', ['isNumber', 'isInteger']],
  ['2.0, the same number as 2', '', '2.0', ['isNumber', 'isInteger']],
  ['a number with a fraction', '', '-0.5', ['isNumber']],
  ['arithmetic that gives a whole number', '', '(7 - 0.5 * 2)', ['isNumber', 'isInteger']],
  ['NaN', '', '(0 / 0)', ['isNumber']],
  ['Infinity', '', '(1 / 0)', ['isNumber']],
  ['a percent', '', '5%', ['isNumber']],
  ['the number a constant gives', '', 'PI()', ['isNumber']],
  ['a string', "let v = 'x';", 'v', ['isString']],
  ['the empty string', "let v = '';", 'v', ['isString']],
  ['digits in quotes', "let v = '6';", 'v', ['isString']],
  ['a template string', 'let v = `fret ${3}`;', 'v', ['isString']],
  ['true', '', 'true', ['isBoolean']],
  ['false', '', 'false', ['isBoolean']],
  ['a comparison', '', '(3 > 2)', ['isBoolean']],
  ['what && gives', '', '(1 && 2)', ['isBoolean']],
  ['what a type test gives', '', 'isNumber(1)', ['isBoolean']],
  ['an array', 'let v = [1, 2];', 'v', ['isArray']],
  ['an empty array', 'let v = [];', 'v', ['isArray']],
  ['a range written as a value', 'let v = (1..3);', 'v', ['isArray']],
  ['an object', 'let v = { fret: 3 };', 'v', ['isObject']],
  ['an empty object', 'let v = {};', 'v', ['isObject']],
  ['an angle in degrees', '', '30deg', ['isAngle']],
  ['an angle in radians', '', '0.5rad', ['isAngle']],
  ['an angle of zero', '', '0deg', ['isAngle']],
  ['an angle as a multiple of pi', '', '0.5pi', ['isAngle']],
  ['null', 'let v = null;', 'v', ['isNull']],
  ['a key the object does not have', 'let row = { fret: 3 };', 'row.finger', ['isNull']],
  ['the first of an empty array', 'let list = [];', 'list.first', ['isNull']],
  // Built-in types that are none of the eight.
  ['a point', 'let v = Point(1, 2);', 'v', []],
  ['a color', 'let v = oklch(0.6 0.1 200);', 'v', []],
  ['a path layer', "let v = PathLayer('marks');", 'v', []],
  ['a style block', 'let v = #{ fill: none; };', 'v', []],
  ['a path block', 'let v = @{ h 10 };', 'v', []],
  ['a text block', 'let v = &{ text(0, 0)`a`; };', 'v', []],
  ['a built-in enum', '', 'Cap', []],
  ['a function named without its parentheses', '', 'PI', []],
  ['a type test named without its parentheses', '', 'isNumber', []],
  ['a function of the program', 'fn double(n) { return n * 2; }', 'double', []],
  ['a lambda', 'let v = {|n| n};', 'v', []],
];

describe('type tests: one answer for every value, never an error', () => {
  it.each(VALUES)('%s', (_label, setup, expression, yes) => {
    for (const test of TESTS) {
      expect(`${test}: ${valueOf(`${test}(${expression})`, setup)}`).toBe(`${test}: ${yes.includes(test)}`);
    }
  });

  it('covers each test with a value it answers true for and one it answers false for', () => {
    for (const test of TESTS) {
      expect(VALUES.some(([, , , yes]) => yes.includes(test))).toBe(true);
      expect(VALUES.some(([, , , yes]) => !yes.includes(test))).toBe(true);
    }
  });
});

describe('type tests on values a data file supplied', () => {
  const files: Record<string, string> = {
    '/data/chord.json':
      '{ "name": "C", "frets": [null, 3, 2, 0, 1, 0], "barre": false, "capo": 2.5, "tuning": { "low": 4 } }',
    '/data/chord.yaml': 'name: C\nfrets: [~, 3, 2, 0, 1, 0]\nbarre: false\ncapo: 2.5\ntuning:\n  low: 4\n',
    '/data/frets.csv': 'string,fret,finger\n6,,\n5,3,ring\n4,2.5,\n',
    '/data/marked.csv': 'string,fret\n6,x\n5,3\n4,2\n',
  };
  const host: ProjectFileHost = {
    projectLabel: '/Users/you/chords',
    readFile: async (path) =>
      path in files
        ? { ok: true, bytes: new TextEncoder().encode(files[path]) }
        : { ok: false, code: 'not-found', osPath: `/Users/you/chords${path}` },
  };
  /** The program's own log lines (the loader adds a line about each CSV import's column types). */
  const fromFile = async (source: string): Promise<string[]> => {
    const { graph, errors } = await resolveModules(source, { host, entry: '/main.pathogen' });
    expect(errors).toEqual([]);
    return compile(source, { modules: graph })
      .logs.map((entry) => entry.parts.map((part) => part.value).join(' '))
      .filter((line) => !line.startsWith('data/'));
  };

  it.each(['json', 'yaml'])('a %s file: each member answers to its own type', async (extension) => {
    const out = await fromFile(
      [
        `import chord from './data/chord.${extension}';`,
        'log(isObject(chord), isString(chord.name), isArray(chord.frets), isBoolean(chord.barre));',
        'log(isNumber(chord.capo), isInteger(chord.capo), isInteger(chord.tuning.low), isNull(chord.frets[0]));',
        'log(isNumber(chord.frets[0]), isNumber(chord.name), isNumber(chord.barre), isNumber(chord.missing));',
      ].join('\n'),
    );
    expect(out).toEqual(['true true true true', 'true false true true', 'false false false false']);
  });

  it('a CSV file: an empty cell is null, a filled cell of a number column is a number', async () => {
    const out = await fromFile(
      [
        "import rows from './data/frets.csv';",
        'log(isArray(rows), isObject(rows[0]));',
        'for (row in rows) { log(isNumber(row.fret), isInteger(row.fret), isNull(row.fret), isString(row.finger)); }',
      ].join('\n'),
    );
    expect(out).toEqual(['true true', 'false false true false', 'true true false true', 'true false false false']);
  });

  // docs/stdlib.md "If nothing draws, look at the column".
  it('a CSV column with one word in it: every cell is a string, so isNumber is false on every row', async () => {
    const out = await fromFile(
      "import rows from './data/marked.csv';\nfor (row in rows) { log(row.fret, isNumber(row.fret), isString(row.fret)); }",
    );
    expect(out).toEqual(['x false true', '3 false true', '2 false true']);
  });

  it('declared a Number, that column names the cell that is not one', async () => {
    const source =
      "import rows from './data/marked.csv' with { columns: [{ key: 'string', type: Integer }, { key: 'fret', type: Number }] };";
    const { errors } = await resolveModules(source, { host, entry: '/main.pathogen' });
    expect(errors.map((error) => error.message)).toEqual(["x in fret isn't a number. Fix the cell, or empty it."]);
  });
});

describe('type tests in a condition', () => {
  it("the docs example: only the pressed strings draw, and the 'x' is no error", () => {
    const source = [
      "let frets = ['x', 3, 2, 0, 1, 0];",
      'for ([fret, index] in frets) {',
      '  if (isNumber(fret) && fret > 0) {',
      '    circle(20 + index * 12, 20 + fret * 16, 4);',
      '  }',
      '}',
    ].join('\n');
    // One circle for each pressed string: (index, fret) of (1, 3), (2, 2) and (4, 1). The
    // string that isn't played ('x') and the two open ones (0) draw nothing.
    const circleAt = (index: number, fret: number): string =>
      `M ${20 + index * 12 - 4} ${20 + fret * 16} a 4 4 0 1 1 8 0 a 4 4 0 1 1 -8 0`;
    expect(compile(source).layers[0].data).toBe([circleAt(1, 3), circleAt(2, 2), circleAt(4, 1)].join(' '));
    // The test the docs warn against stops on the same list.
    expect(() => compile(source.replace('isNumber(fret)', 'fret != null'))).toThrow(
      /Binary operator > requires numeric operands/,
    );
  });

  it('turns away what `!= null` lets through', () => {
    const setup = "let cells = [3, null, 'x', [1], { fret: 1 }, true, 30deg];";
    expect(valueOf('cells.filter {|cell| return isNumber(cell) && cell > 0; }', setup)).toBe('[3]');
    expect(() => valueOf('cells.filter {|cell| return cell != null && cell > 0; }', setup)).toThrow(
      /Binary operator > requires numeric operands/,
    );
  });

  it('a number with a fractional part: isNumber and not isInteger', () => {
    expect(valueOf('[1, 2.5, 3.0, -0.25].filter {|n| return isNumber(n) && !isInteger(n); }')).toBe('[2.5, -0.25]');
  });

  it('works in if, in a conditional expression, in assert and in a path argument', () => {
    expect(logged("if (isString('a')) { log('yes'); } else { log('no'); }")).toEqual(['yes']);
    expect(valueOf('isAngle(90deg) ? 1 : 2')).toBe('1');
    expect(() => compile("assert(isNumber('6'), 'the fret must be a number');")).toThrow(
      /assertion failed: the fret must be a number/,
    );
    expect(compile('M calc(isNumber(4) ? 10 : 20) 0').layers[0].data).toBe('M 10 0');
  });

  it('held in a variable, a type test still sees its argument as it is', () => {
    expect(logged('let test = isAngle; log(test(30deg), test(30));')).toEqual(['true false']);
  });

  it('an argument is worked out once, and its error is its own', () => {
    expect(() => compile('log(isNumber(missing));')).toThrow(/Undefined variable: missing/);
    expect(
      logged('let calls = 0; fn next() { calls = calls + 1; return calls; } log(isNumber(next())); log(calls);'),
    ).toEqual(['true', '1']);
  });
});

describe('type tests take exactly one argument', () => {
  it.each(TESTS)('%s() and %s(1, 2) are errors that name the call', (test) => {
    expect(() => compile(`log(${test}());`)).toThrow(
      new RegExp(`Line 1, col 5: ${test}\\(\\) expects 1 argument, got 0`),
    );
    expect(() => compile(`let ok = true;\nlog(${test}(1, 2));`)).toThrow(
      new RegExp(`Line 2, col 5: ${test}\\(\\) expects 1 argument, got 2`),
    );
  });
});

describe('type tests are built-in names', () => {
  it.each(TESTS)('%s is reserved as a function', (test) => {
    expect(BUILTIN_NAMES.get(test)).toBe('function');
    expect(() => compile(`let ${test} = 1;`)).toThrow(
      new RegExp(`Cannot use ${test} as a name — it is a built-in function`),
    );
    expect(() => compile(`fn ${test}(v) { return 1; }`)).toThrow(new RegExp(`Cannot use ${test} as a name`));
  });
});

describe('type tests in the editor', () => {
  /** A one-line program with the cursor at `|`. */
  const at = (source: string) => ({
    document: new StringTextDocument(source.replace('|', '')),
    position: { line: 0, character: source.indexOf('|') },
  });

  it.each(TESTS)('%s is offered with its one argument, and its hover says what it answers', (test) => {
    const completion = at('let ok = is|');
    const item = getCompletions(completion.document, completion.position).find((entry) => entry.label === test);
    expect(item?.detail).toContain(`${test}(value) — \`true\` for`);

    const hover = at(`let ok = ${test.slice(0, 3)}|${test.slice(3)}(3);`);
    const info = getHoverInfo(hover.document, hover.position);
    expect(info?.contents).toContain(`**${test}**`);
    expect(info?.contents).toContain(`${test}(value) — \`true\` for`);
  });

  it('signature help names the one argument', () => {
    const { document, position } = at('let ok = isNumber(|');
    const help = getSignatureHelp(document, position);
    expect(help?.signatures[0].label).toContain('isNumber(value');
    expect(help?.signatures[0].parameters).toHaveLength(1);
  });

  it('a variable set from a type test is a boolean', () => {
    const { document, position } = at('let o|k = isNumber(3);');
    expect(getHoverInfo(document, position)?.contents).toContain('boolean');
  });
});
