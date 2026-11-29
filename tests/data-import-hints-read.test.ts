/**
 * Phase 3b, step 1c: reading an import's hints (docs/data-import.md "Hints",
 * "Declaring the columns", "A format in a module" and the Errors rows for
 * them; project-docs/modules/91-phase-3b-build-plan.md, decisions 3 and 5).
 *
 * One reader, readHints, takes the `{ … }` from the syntax tree, so every
 * mistake has a range to underline; the loader (step 2) and the editors
 * (step 3) share it. hintsFor fills in a .csv or .tsv file's defaults and
 * the key the reader cache uses; formatObjectOf finds a format written out
 * in a module. Every message is the docs' word for word.
 */
import { describe, expect, it } from 'vitest';

import { formatObjectOf, hintsFor, readHints } from '../src/data/import-hints';
import { lezerParser } from '../src/parser';

import type { HintsReading } from '../src/data/import-hints';

const HINT_LIST = 'The hints are columns, header, delimiter, decimal, skip and comment.';

/** readHints on the object after `with` in `import x from "./a.csv" with <object>;`. */
function read(objectText: string): HintsReading & { source: string } {
  const source = `import x from "./a.csv" with ${objectText};`;
  const hints = lezerParser.parse(source).topNode.getChild('ImportDeclaration')?.getChild('ImportHints');
  const object = hints?.getChild('ObjectLiteral');
  if (!object) throw new Error(`no object in ${source}`);
  return { ...readHints(object, source), source };
}

/** Each mistake as its message and the text it underlines. */
function mistakesOf(objectText: string): [string, string][] {
  const { mistakes, source } = read(objectText);
  return mistakes.map((m) => [m.message, source.slice(m.from, m.to)]);
}

describe('hints written out', () => {
  it('a semicolon file with decimal commas', () => {
    expect(read('{ delimiter: ";", decimal: "," }')).toMatchObject({
      hints: { delimiter: ';', decimal: ',' },
      mistakes: [],
    });
  });

  it('every hint, a tab written "\\t", and the columns in order', () => {
    const { hints, mistakes } = read(
      '{ header: false, delimiter: "\\t", skip: 2, comment: "#", columns: [{ key: "a", type: String }, { key: "Population (2020)", type: Integer }] }',
    );
    expect(mistakes).toEqual([]);
    expect(hints).toEqual({
      header: false,
      delimiter: '\t',
      skip: 2,
      comment: '#',
      columns: [
        { key: 'a', type: 'String' },
        { key: 'Population (2020)', type: 'Integer' },
      ],
    });
  });

  it('single quotes, a trailing comma, and a list over several lines', () => {
    const { hints, mistakes } = read("{\n  delimiter: ';',\n  columns: [\n    { key: 'x', type: Number },\n  ],\n}");
    expect(mistakes).toEqual([]);
    expect(hints).toEqual({ delimiter: ';', columns: [{ key: 'x', type: 'Number' }] });
  });

  it('an empty object is no hints', () => {
    expect(read('{}')).toMatchObject({ hints: {}, mistakes: [] });
  });

  it('comments anywhere: before and after a value, in the list, in a column', () => {
    const { hints, mistakes } = read(
      [
        '{',
        '  skip: // the title line',
        '    1, // then the header',
        '  delimiter: ";" // a European export',
        '  ,',
        '  columns: [',
        '    // the part number',
        '    { key: "part", // as the header has it',
        '      type: // always text',
        '        String },',
        '  ]',
        '}',
      ].join('\n'),
    );
    expect(mistakes).toEqual([]);
    expect(hints).toEqual({ skip: 1, delimiter: ';', columns: [{ key: 'part', type: 'String' }] });
  });

  it('escapes are read as every string in a program is: an unknown one keeps its backslash', () => {
    expect(read('{ columns: [{ key: "C:\\\\dir", type: String }, { key: "a\\b", type: Number }] }').hints).toEqual({
      columns: [
        { key: 'C:\\dir', type: 'String' },
        { key: 'a\\b', type: 'Number' },
      ],
    });
  });
});

describe("a hint that isn't one", () => {
  it('the nearest hint, at the name', () => {
    expect(mistakesOf('{ delimeter: ";" }')).toEqual([
      [`delimeter isn't a hint. Did you mean delimiter? ${HINT_LIST}`, 'delimeter'],
    ]);
  });

  it("JavaScript's type: a file is read by its extension", () => {
    expect(mistakesOf('{ type: "csv" }')).toEqual([
      [`type isn't a hint. A file is read by its extension. ${HINT_LIST}`, 'type'],
    ]);
  });

  it('nothing near: the list', () => {
    expect(mistakesOf('{ encoding: "utf-8" }')).toEqual([[`encoding isn't a hint. ${HINT_LIST}`, 'encoding']]);
  });

  it('a quoted name is the same name', () => {
    expect(mistakesOf('{ "delimeter": ";" }')).toEqual([
      [`delimeter isn't a hint. Did you mean delimiter? ${HINT_LIST}`, '"delimeter"'],
    ]);
  });
});

describe("a hint's value of the wrong kind, at the value", () => {
  it.each([
    ['{ header: "yes" }', 'header is true or false', '"yes"'],
    ['{ delimiter: ";;" }', 'delimiter is one character, such as ";"', '";;"'],
    ['{ delimiter: 1 }', 'delimiter is one character, such as ";"', '1'],
    ['{ decimal: ";" }', 'decimal is "." or ","', '";"'],
    ['{ skip: 1.5 }', 'skip is a whole number of lines, such as 2', '1.5'],
    ['{ skip: -1 }', 'skip is a whole number of lines, such as 2', '-1'],
    ['{ skip: 2deg }', 'skip is a whole number of lines, such as 2', '2deg'],
    ['{ comment: "//" }', 'comment is one character, such as "#"', '"//"'],
    ['{ columns: "name" }', 'columns is a list of columns, such as [{ key: "name", type: String }]', '"name"'],
    ['{ columns: [] }', 'columns is a list of columns, such as [{ key: "name", type: String }]', '[]'],
  ])('%s', (object, message, underlined) => {
    expect(mistakesOf(object)).toEqual([[message, underlined]]);
  });
});

describe("a hint's value that isn't written out", () => {
  it.each([
    [
      '{ delimiter: sep }',
      'delimiter needs its value written out, such as delimiter: ";". The file is read before the program runs.',
      'sep',
    ],
    [
      '{ header: !skipHeader }',
      'header needs its value written out, such as header: false. The file is read before the program runs.',
      '!skipHeader',
    ],
    [
      '{ skip: 1 + 1 }',
      'skip needs its value written out, such as skip: 2. The file is read before the program runs.',
      '1 + 1',
    ],
    [
      '{ decimal: pick(",") }',
      'decimal needs its value written out, such as decimal: ",". The file is read before the program runs.',
      'pick(",")',
    ],
    [
      '{ comment }',
      'comment needs its value written out, such as comment: "#". The file is read before the program runs.',
      'comment',
    ],
    [
      '{ columns: myColumns }',
      'columns needs its value written out, such as columns: [{ key: "name", type: String }]. The file is read before the program runs.',
      'myColumns',
    ],
  ])('%s', (object, message, underlined) => {
    expect(mistakesOf(object)).toEqual([[message, underlined]]);
  });

  it('`...` names what it spreads', () => {
    expect(mistakesOf('{ ...partsFormat, skip: 1 }')).toEqual([
      [
        'with { … } takes hints written out, not ...partsFormat. For a file that needs other hints, export a second format with every hint written out.',
        '...partsFormat',
      ],
    ]);
  });
});

describe("a delimiter or comment that can't be one", () => {
  it.each([
    [
      '{ delimiter: " " }',
      "delimiter can't be a space: spaces around cells are dropped. Put commas, semicolons or tabs between the cells.",
      '" "',
    ],
    ['{ delimiter: "\\"" }', "delimiter can't be a double quote: quotes hold a cell's text.", '"\\""'],
    ['{ delimiter: "\\n" }', "delimiter can't be a line break: each line is a row.", '"\\n"'],
    ['{ comment: "\\"" }', "comment can't be a double quote: quotes hold a cell's text.", '"\\""'],
    ['{ comment: "\\n" }', "comment can't be a line break: each line is a row.", '"\\n"'],
    ['{ delimiter: ";", comment: ";" }', "comment can't be the delimiter.", '";"'],
  ])('%s', (object, message, underlined) => {
    const found = mistakesOf(object);
    expect(found).toEqual([[message, underlined]]);
  });
});

describe('decimal and delimiter the same', () => {
  it('both commas: the usual fix is named', () => {
    expect(mistakesOf('{ delimiter: ",", decimal: "," }')).toEqual([
      [
        'decimal and delimiter are both ",". A file with commas in its numbers is usually separated by semicolons: import it with { delimiter: ";", decimal: "," }.',
        '","',
      ],
    ]);
  });

  it('both points: no second sentence', () => {
    expect(mistakesOf('{ delimiter: ".", decimal: "." }')).toEqual([['decimal and delimiter are both ".".', '"."']]);
  });
});

describe('a hint given twice', () => {
  it('at the second, which is ignored', () => {
    const { hints, mistakes, source } = read('{ skip: 1, skip: 2 }');
    expect(mistakes.map((m) => [m.message, source.slice(m.from, m.to)])).toEqual([['skip is given twice', 'skip']]);
    expect(hints).toEqual({ skip: 1 });
  });
});

describe('columns', () => {
  it('a key listed twice', () => {
    expect(
      mistakesOf('{ columns: [{ key: "population", type: Number }, { key: "population", type: Integer }] }'),
    ).toEqual([['columns lists population twice. Remove one of them.', '"population"']]);
  });

  it('a column without its type, or its key', () => {
    expect(mistakesOf('{ columns: [{ key: "x" }] }')).toEqual([
      ['Each column is { key: "…", type: … }: this one has no type.', '{ key: "x" }'],
    ]);
    expect(mistakesOf('{ columns: [{ type: Number }] }')).toEqual([
      ['Each column is { key: "…", type: … }: this one has no key.', '{ type: Number }'],
    ]);
  });

  it('a key or type written twice: the second is the mistake', () => {
    expect(mistakesOf('{ columns: [{ key: "a", type: String, key: "b" }] }')).toEqual([['key is given twice', 'key']]);
    expect(mistakesOf('{ columns: [{ key: "a", type: String, type: Number }] }')).toEqual([
      ['type is given twice', 'type'],
    ]);
  });

  it("`name` isn't part of a column", () => {
    expect(mistakesOf('{ columns: [{ name: "x", type: Number }] }')).toEqual([
      ["name isn't part of a column. Did you mean key?", 'name'],
    ]);
  });

  it('a column that is not an object', () => {
    expect(mistakesOf('{ columns: ["x"] }')).toEqual([['Each column is { key: "…", type: … }.', '"x"']]);
  });

  it('a key that is not written out as text', () => {
    expect(mistakesOf('{ columns: [{ key: label, type: Number }] }')).toEqual([
      ['A column\'s key is its name in quotes, such as key: "population".', 'label'],
    ]);
  });

  it.each([
    ['Integr', "Integr isn't a column type. Did you mean Integer? The types are String, Number, Integer and Boolean."],
    [
      'integer',
      "integer isn't a column type. Did you mean Integer? The types are String, Number, Integer and Boolean.",
    ],
    ['Date', "Date isn't a column type. The types are String, Number, Integer and Boolean."],
  ])('the type %s', (type, message) => {
    expect(mistakesOf(`{ columns: [{ key: "x", type: ${type} }] }`)).toEqual([[message, type]]);
  });

  it('a type in quotes', () => {
    expect(mistakesOf('{ columns: [{ key: "x", type: "Number" }] }')).toEqual([
      ['type is written without quotes: type: Number.', '"Number"'],
    ]);
  });
});

describe("hintsFor: a .csv or .tsv file's defaults, and the key the reader cache uses", () => {
  it('fills in the defaults by extension', () => {
    expect(hintsFor({}, 'csv').hints).toEqual({
      header: true,
      delimiter: ',',
      decimal: '.',
      skip: 0,
      comment: null,
      columns: null,
    });
    expect(hintsFor({}, 'tsv').hints.delimiter).toBe('\t');
  });

  it('decimal "," in a .csv with no delimiter: the default comma clashes', () => {
    const { mistake } = hintsFor({ decimal: ',' }, 'csv');
    expect(mistake).toBe(
      'decimal and delimiter are both ",". A file with commas in its numbers is usually separated by semicolons: import it with { delimiter: ";", decimal: "," }.',
    );
    expect(hintsFor({ decimal: ',' }, 'tsv').mistake).toBeUndefined();
  });

  it('the same hints in another order, or a hint given its default, have one key', () => {
    const plain = hintsFor({ delimiter: ';', decimal: ',' }, 'csv').key;
    expect(hintsFor({ decimal: ',', delimiter: ';' }, 'csv').key).toBe(plain);
    expect(hintsFor({ decimal: ',', delimiter: ';', header: true, skip: 0 }, 'csv').key).toBe(plain);
    expect(hintsFor({}, 'csv').key).toBe('');
    expect(hintsFor({ delimiter: ',' }, 'csv').key).toBe('');
    expect(hintsFor({ delimiter: '\t' }, 'tsv').key).toBe('');
  });

  it('columns in another order are another key: the rows hold them in that order', () => {
    const ab = hintsFor(
      {
        columns: [
          { key: 'a', type: 'String' },
          { key: 'b', type: 'Number' },
        ],
      },
      'csv',
    ).key;
    const ba = hintsFor(
      {
        columns: [
          { key: 'b', type: 'Number' },
          { key: 'a', type: 'String' },
        ],
      },
      'csv',
    ).key;
    expect(ab).not.toBe(ba);
    expect(ab).not.toBe('');
  });
});

describe('formatObjectOf: a format written out in a module', () => {
  const module = (body: string): string => `module;\n\n${body}\n`;
  const find = (source: string, name: string): ReturnType<typeof formatObjectOf> =>
    formatObjectOf(lezerParser.parse(source), source, name);

  it('the object of `export const <name> = { … }`, read like with { … }', () => {
    const source = module(
      'export const partsFormat = {\n  delimeter: ";",\n  columns: [{ key: "part", type: String }]\n};',
    );
    const found = find(source, 'partsFormat');
    if (!found || 'mistake' in found) throw new Error('expected an object');
    const { hints, mistakes } = readHints(found.object, source);
    expect(hints).toEqual({ columns: [{ key: 'part', type: 'String' }] });
    expect(mistakes.map((m) => [m.message, source.slice(m.from, m.to)])).toEqual([
      [`delimeter isn't a hint. Did you mean delimiter? ${HINT_LIST}`, 'delimeter'],
    ]);
  });

  it('a format that is not written out where it is exported: at its value', () => {
    for (const value of ['sharedFormat', 'makeFormat()', 'formats.parts']) {
      const source = module(`export const partsFormat = ${value};`);
      const found = find(source, 'partsFormat');
      expect(
        found && 'mistake' in found
          ? [found.mistake.message, source.slice(found.mistake.from, found.mistake.to)]
          : null,
      ).toEqual([
        'partsFormat must be written out, so it can be read before the program runs. Write its hints and columns here, without names or calls.',
        value,
      ]);
    }
  });

  it('a module with no such export: nothing here (the import says what the module exports)', () => {
    expect(find(module('export const other = { skip: 1 };'), 'partsFormat')).toBeNull();
    expect(find(module('const partsFormat = { skip: 1 };'), 'partsFormat')).toBeNull();
    expect(find(module('export fn partsFormat() { return 1; }'), 'partsFormat')).toBeNull();
  });

  it('comments around the object are trivia', () => {
    const source = module('export const partsFormat = // the parts list\n  { skip: 1 } // one title line\n;');
    const found = find(source, 'partsFormat');
    if (!found || 'mistake' in found) throw new Error('expected an object');
    expect(readHints(found.object, source).hints).toEqual({ skip: 1 });
  });

  it("a declaration that doesn't parse (no `;`): nothing here, its parse error is the message", () => {
    expect(find(module('export const partsFormat = { skip: 1 }'), 'partsFormat')).toBeNull();
  });
});
