/**
 * Phase 3b, step 2a: our own CSV reader (src/data/csv-reader.ts; note 91,
 * decision 6). The contract is docs/data-import.md "CSV and TSV", "Declaring
 * the columns", "How cells are read", "Hints" and the CSV rows of "Errors":
 * each message here is the docs' word for word, written out, never built
 * with the message functions.
 *
 * Lines and columns count as the compiler's do: lines from 1 (a line ends at
 * \r\n, \n or \r), columns in UTF-16 units from 1. The loader puts the file's
 * name in front: `data/cities.csv line 14, col 9: …`; mistake() gives the rest.
 */
import { describe, expect, it } from 'vitest';

import { readCsv } from '../src/data/csv-reader';
import { hintsFor } from '../src/data/import-hints';

import type { CsvReadResult } from '../src/data/csv-reader';
import type { Hints } from '../src/data/import-hints';

type Read = Extract<CsvReadResult, { ok: true }>;

interface Options {
  format?: 'csv' | 'tsv';
  fileName?: string;
  where?: { format: string; module: string };
}

/** Read with the hints an import gives, the defaults filled in as the loader fills them (hintsFor). */
function readWith(text: string, given: Hints = {}, options: Options = {}): CsvReadResult {
  const format = options.format ?? 'csv';
  return readCsv(text, hintsFor(given, format).hints, {
    fileName: options.fileName ?? `data.${format}`,
    format,
    where: options.where,
  });
}

function read(text: string, given: Hints = {}, options: Options = {}): Read {
  const result = readWith(text, given, options);
  if (!result.ok) throw new Error(`line ${result.line}, col ${result.column}: ${result.message}`);
  return result;
}

/**
 * A value as plain JS, for comparing: objects as objects (key order is
 * checked apart, with keysOf), arrays as arrays, true/false as booleans.
 */
function plain(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  const tagged = value as { type: string };
  if (tagged.type === 'ObjectValue') {
    const { properties } = value as { properties: Map<string, unknown> };
    return Object.fromEntries([...properties.entries()].map(([k, v]) => [k, plain(v)]));
  }
  if (tagged.type === 'ArrayValue') return (value as { elements: unknown[] }).elements.map(plain);
  if (tagged.type === 'BooleanValue') return (value as { value: number }).value === 1;
  throw new Error(`not a value a CSV file reads as: ${JSON.stringify(value)}`);
}

function rows(text: string, given: Hints = {}, options: Options = {}): unknown {
  return plain(read(text, given, options).value);
}

/** A row's keys, in order. */
function keysOf(result: Read, index: number): string[] {
  const row = result.value.elements[index] as { properties: Map<string, unknown> };
  return [...row.properties.keys()];
}

/** The mistake as the loader shows it after the file's name: `line 14, col 9: …`, or `line 14: …` for a whole line. */
function mistake(text: string, given: Hints = {}, options: Options = {}): string {
  const result = readWith(text, given, options);
  if (result.ok) throw new Error(`read without a mistake: ${JSON.stringify(text)}`);
  return result.wholeLine
    ? `line ${result.line}: ${result.message}`
    : `line ${result.line}, col ${result.column}: ${result.message}`;
}

/** The kept-as-text reasons, as plain entries. */
function kept(text: string, given: Hints = {}): unknown {
  return Object.fromEntries(read(text, given).keptAsText);
}

const CITIES =
  'name,x,y,population,capital\nOslo,60,30,709000,true\nBergen,25,28,286000,false\nTromsø,75,8,77000,false\n';

const CITY_ROWS = [
  { name: 'Oslo', x: 60, y: 30, population: 709000, capital: true },
  { name: 'Bergen', x: 25, y: 28, population: 286000, capital: false },
  { name: 'Tromsø', x: 75, y: 8, population: 77000, capital: false },
];

const DECLARED_CITIES: Hints = {
  columns: [
    { key: 'name', type: 'String' },
    { key: 'x', type: 'Number' },
    { key: 'y', type: 'Number' },
    { key: 'population', type: 'Integer' },
    { key: 'capital', type: 'Boolean' },
  ],
};

const FORMAT = { format: 'partsFormat', module: 'formats.pathogen' };

/** A file of `count` rows after `header`, each from `row`. */
function table(header: string, count: number, row: (i: number) => string): string {
  return [header, ...Array.from({ length: count }, (_, i) => row(i))].join('\n');
}

describe("the docs' examples", () => {
  it('cities.csv: rows keyed by the header, in its order, with the types read from the cells', () => {
    const result = read(CITIES);
    expect(plain(result.value)).toEqual(CITY_ROWS);
    expect(keysOf(result, 0)).toEqual(['name', 'x', 'y', 'population', 'capital']);
    expect(result.columns).toEqual([
      { key: 'name', type: 'String' },
      { key: 'x', type: 'Number' },
      { key: 'y', type: 'Number' },
      { key: 'population', type: 'Number' },
      { key: 'capital', type: 'Boolean' },
    ]);
    expect(result.declared).toBe(false);
    expect(result.leftOut).toEqual([]);
    expect(result.keptAsText.size).toBe(0);
  });

  it('cities.csv with its columns declared reads the same, with the declared types', () => {
    const result = read(CITIES, DECLARED_CITIES);
    expect(plain(result.value)).toEqual(CITY_ROWS);
    expect(result.columns).toEqual(DECLARED_CITIES.columns);
    expect(result.declared).toBe(true);
    expect(result.keptAsText.size).toBe(0);
  });

  it('prices.csv with { delimiter: ";", decimal: "," }', () => {
    const text = 'part;price;weight\nbolt;0,25;1,5\nnut;0,10;0,8\n';
    expect(rows(text, { delimiter: ';', decimal: ',' })).toEqual([
      { part: 'bolt', price: 0.25, weight: 1.5 },
      { part: 'nut', price: 0.1, weight: 0.8 },
    ]);
  });

  it('survey.csv: comment "#" and skip 2 read it the same way', () => {
    const text = '# Survey of 2026-11-02\n# depth in metres\nstation,depth\n1,2.5\n2,4.1\n';
    const expected = [
      { station: 1, depth: 2.5 },
      { station: 2, depth: 4.1 },
    ];
    expect(rows(text, { comment: '#' })).toEqual(expected);
    expect(rows(text, { skip: 2 })).toEqual(expected);
  });

  it('points.csv with header: false: each row an array of its cells, typed by column', () => {
    const result = read('10,20\n40,25\n70,60\n', { header: false });
    expect(plain(result.value)).toEqual([
      [10, 20],
      [40, 25],
      [70, 60],
    ]);
    expect(result.columns).toEqual([
      { key: '', type: 'Number' },
      { key: '', type: 'Number' },
    ]);
    expect(result.declared).toBe(false);
  });

  it('header: false, skip: 1 and columns rename a header whose names differ', () => {
    const text = 'Teil,Preis (EUR)\nbolt,0.25\nnut,0.10\n';
    const result = read(text, {
      header: false,
      skip: 1,
      columns: [
        { key: 'part', type: 'String' },
        { key: 'price', type: 'Number' },
      ],
    });
    expect(plain(result.value)).toEqual([
      { part: 'bolt', price: 0.25 },
      { part: 'nut', price: 0.1 },
    ]);
    expect(result.leftOut).toEqual([]);
  });

  it('a column the file has but columns leaves out is left out of the rows, and named', () => {
    const text = 'name,region,x,notes\nOslo,east,60,capital\n';
    const result = read(text, {
      columns: [
        { key: 'x', type: 'Number' },
        { key: 'name', type: 'String' },
      ],
    });
    expect(plain(result.value)).toEqual([{ x: 60, name: 'Oslo' }]);
    // The rows hold the columns in the order columns lists them.
    expect(keysOf(result, 0)).toEqual(['x', 'name']);
    expect(result.leftOut).toEqual(['region', 'notes']);
  });

  it('hover\'s "zip (String): kept as text because line 3 holds 02134"', () => {
    const result = read('name,zip\nOslo,12345\nBoston,02134\n');
    expect(result.columns[1]).toEqual({ key: 'zip', type: 'String' });
    expect(plain(result.value)).toEqual([
      { name: 'Oslo', zip: '12345' },
      { name: 'Boston', zip: '02134' },
    ]);
    expect(Object.fromEntries(result.keptAsText)).toEqual({ zip: { line: 3, cell: '02134', why: 'leading-zero' } });
  });
});

describe('cells and quotes', () => {
  it('spaces around a cell, and around a header name, are dropped', () => {
    const result = read('name, x, y\nOslo, 60, 30\n');
    expect(plain(result.value)).toEqual([{ name: 'Oslo', x: 60, y: 30 }]);
  });

  it('tabs are not dropped', () => {
    const result = read('name,x\nOslo,\t12\nBergen,3\n');
    expect(plain(result.value)).toEqual([
      { name: 'Oslo', x: '\t12' },
      { name: 'Bergen', x: '3' },
    ]);
  });

  it('a cell in double quotes holds the delimiter, line breaks and spaces at its ends', () => {
    const result = read('name,full\nOslo, "Oslo, Norway"\nBergen,"two\nlines"\nTromsø," spaced "\n');
    expect(plain(result.value)).toEqual([
      { name: 'Oslo', full: 'Oslo, Norway' },
      { name: 'Bergen', full: 'two\nlines' },
      { name: 'Tromsø', full: ' spaced ' },
    ]);
  });

  it('inside quotes, two quotes are one', () => {
    expect(rows('name\n"the ""old"" town"\n""""\n')).toEqual([{ name: 'the "old" town' }, { name: '"' }]);
  });

  it('a quote anywhere else in a cell is an ordinary character', () => {
    expect(rows('height,code\n5\'11",ab"c\n6\'2",x"y"z\n')).toEqual([
      { height: '5\'11"', code: 'ab"c' },
      { height: '6\'2"', code: 'x"y"z' },
    ]);
  });

  it("quotes don't change a cell's type", () => {
    expect(rows('n,flag\n"12","true"\n"3.5","FALSE"\n')).toEqual([
      { n: 12, flag: true },
      { n: 3.5, flag: false },
    ]);
    // Nor the spaces quotes keep: the type is read without them, a String keeps them.
    expect(rows('n,s\n" 12 "," a "\n')).toEqual([{ n: 12, s: ' a ' }]);
  });

  it('an empty cell is nothing, only spaces, or "" (quoted or not), and is null', () => {
    const result = read('a,b,c,d,e\n1,,   ,"","  "\n2,x,y,z,w\n');
    expect(plain(result.value)).toEqual([
      { a: 1, b: null, c: null, d: null, e: null },
      { a: 2, b: 'x', c: 'y', d: 'z', e: 'w' },
    ]);
  });

  it('a line ends at \\r\\n, \\n or \\r, and the last break is optional', () => {
    const expected = [
      { name: 'Oslo', x: 60 },
      { name: 'Bergen', x: 25 },
    ];
    expect(rows('name,x\r\nOslo,60\r\nBergen,25\r\n')).toEqual(expected);
    expect(rows('name,x\rOslo,60\rBergen,25')).toEqual(expected);
    expect(rows('name,x\nOslo,60\r\nBergen,25\r')).toEqual(expected);
    expect(rows('name,x\nOslo,"a\r\nb"\n')).toEqual([{ name: 'Oslo', x: 'a\r\nb' }]);
  });

  it('blank lines are skipped anywhere, and rows of empty cells too, before the header or after it', () => {
    const text = '\n,,\n  \nname,x\n\nOslo,60\n,,\n,\n\n\nBergen,25\n\n';
    expect(rows(text)).toEqual([
      { name: 'Oslo', x: 60 },
      { name: 'Bergen', x: 25 },
    ]);
    // A row of empty cells can have any number of them.
    expect(rows('name,x\n,,,,,,\nOslo,60\n')).toEqual([{ name: 'Oslo', x: 60 }]);
  });

  it('a comment is a line whose first character is the comment character, outside quotes', () => {
    const text = '# notes\nname,note\n# between rows\nOslo,#1\n  # not a comment,x\nBergen,"two\n# lines"\n';
    expect(rows(text, { comment: '#' })).toEqual([
      { name: 'Oslo', note: '#1' },
      { name: '# not a comment', note: 'x' },
      { name: 'Bergen', note: 'two\n# lines' },
    ]);
  });

  it("skip counts every line, blank and comment lines included, and keeps the file's line numbers", () => {
    const text = 'title\n\n# note\nname,x\nOslo,N/A\n';
    expect(rows(text, { skip: 3 })).toEqual([{ name: 'Oslo', x: 'N/A' }]);
    expect(read(text, { skip: 3 }).keptAsText.size).toBe(0);
    expect(mistake(text, { skip: 3, columns: [{ key: 'x', type: 'Number' }] })).toBe(
      "line 5, col 6: N/A in x isn't a number. Fix the cell, or empty it.",
    );
    // A skip past the end leaves an empty file.
    expect(read(text, { skip: 9 }).value.elements).toEqual([]);
  });

  it('a .tsv file has a tab between cells; a delimiter can be any one character', () => {
    expect(rows('name\tx\nOslo, Norway\t 60 \n', {}, { format: 'tsv' })).toEqual([{ name: 'Oslo, Norway', x: 60 }]);
    expect(rows('a|b\n1|"x|y"\n', { delimiter: '|' })).toEqual([{ a: 1, b: 'x|y' }]);
    const wide = String.fromCodePoint(0x1f600);
    expect(rows(`a${wide}b\n1${wide}2\n`, { delimiter: wide })).toEqual([{ a: 1, b: 2 }]);
  });

  it('a column named __proto__ is just a key', () => {
    const result = read('__proto__,constructor\n1,2\n');
    expect(keysOf(result, 0)).toEqual(['__proto__', 'constructor']);
    const row = result.value.elements[0] as { properties: Map<string, unknown> };
    expect(row.properties.get('__proto__')).toBe(1);
  });
});

describe('quote mistakes', () => {
  it('a quote that never closes, at the quote', () => {
    const text = `${table('name,x', 12, (i) => `c${i},${i}`)}\nNarvik, "Narvik\n,5\n`;
    expect(mistake(text)).toBe(
      'line 14, col 9: the quote that opens here isn\'t closed before the file ends. Close it, or if the " is part of the text, put the whole cell in quotes and write each " inside it as "".',
    );
    const result = readWith(text);
    expect(result).toMatchObject({ ok: false, offset: text.indexOf('"Narvik'), wholeLine: false });
  });

  it("text after a closing quote, at that text; spaces aren't counted", () => {
    const text = 'name,note,x\nOslo,"a" ,1\nBergen, "b"  ,2\nBergen, "the "old" town",3\n';
    expect(mistake(text)).toBe(
      'line 4, col 15: there\'s text after this cell\'s closing quote. Put the whole cell in quotes, and write each " inside it as "".',
    );
  });

  it('places after a quoted cell of several lines are counted from the right line', () => {
    const text = 'name,count\n"two\r\nlines\rand more",1\nb,"x" y\n';
    expect(mistake(text)).toBe(
      'line 5, col 7: there\'s text after this cell\'s closing quote. Put the whole cell in quotes, and write each " inside it as "".',
    );
  });
});

describe('the header', () => {
  it('columns at the end with no name and no cells are dropped; a row may have their cells or not', () => {
    const result = read('name,x,y,,\nOslo,60,30,,\nBergen,25,28\nTromsø,75,8,\n');
    expect(result.columns.map((column) => column.key)).toEqual(['name', 'x', 'y']);
    expect(plain(result.value)).toEqual([
      { name: 'Oslo', x: 60, y: 30 },
      { name: 'Bergen', x: 25, y: 28 },
      { name: 'Tromsø', x: 75, y: 8 },
    ]);
  });

  it('a column with no name', () => {
    expect(mistake('name,x,,population\nOslo,60,30,709000\n')).toBe(
      'line 1: column 3 has no name. Name it in the header, or delete the column.',
    );
    // At the end, with a cell in some row: at the row that holds the cell (the code review's finding 6).
    expect(mistake('# a note\nname,x,,\nOslo,60\nBergen,25,,7\n', { comment: '#' })).toBe(
      'line 4: column 4 has no name. Name it in the header, or delete the column.',
    );
  });

  it('two columns with one name', () => {
    expect(mistake('name,population,x,y,population\nOslo,1,2,3,4\n')).toBe(
      'line 1: columns 2 and 5 are both named population. Rename one of them.',
    );
  });

  it('the header is checked from left to right', () => {
    expect(mistake('a,,a\n1,2,3\n')).toBe('line 1: column 2 has no name. Name it in the header, or delete the column.');
    expect(mistake('a,b,a,\n1,2,3,4\n')).toBe('line 1: columns 1 and 3 are both named a. Rename one of them.');
  });

  it('every row has as many cells as the header', () => {
    const text = `${table('name,x,y,population,capital', 12, (i) => `c${i},1,2,3,true`)}\nOslo,60,30,709000\n`;
    expect(mistake(text)).toBe('line 14: 4 cells, but the header has 5');
    expect(mistake('name,x\nOslo,60,30\n')).toBe('line 2: 3 cells, but the header has 2');
    expect(mistake('name,x\nOslo\n')).toBe('line 2: 1 cell, but the header has 2');
    // A message about a whole line: column 1, at the line's start.
    expect(readWith('name,x\r\nOslo\r\n')).toMatchObject({ ok: false, line: 2, column: 1, offset: 8, wholeLine: true });
    // The header's columns: the nameless ones that end it are optional.
    expect(mistake('name,x,y,,\nOslo,60\n')).toBe('line 2: 2 cells, but the header has 3');
    expect(mistake('name,x,y,,\nOslo,60,30,,,\n')).toBe('line 2: 6 cells, but the header has 3');
  });

  it("a file that's empty, or holds only a header, gives an empty array", () => {
    for (const text of ['', '\n\n', ',,,\n', '# note\n']) {
      const result = read(text, { comment: '#' });
      expect(result.value.elements).toEqual([]);
      expect(result.columns).toEqual([]);
      expect(result.declared).toBe(false);
    }
    const onlyHeader = read('name,x,y\n');
    expect(onlyHeader.value.elements).toEqual([]);
    expect(onlyHeader.columns).toEqual([
      { key: 'name', type: 'String' },
      { key: 'x', type: 'String' },
      { key: 'y', type: 'String' },
    ]);
    const declared = read('', DECLARED_CITIES);
    expect(declared.columns).toEqual(DECLARED_CITIES.columns);
    expect(declared.declared).toBe(true);
    expect(read('', { header: false }).columns).toEqual([]);
  });

  it('a header-only file with columns is still checked, and its left-out columns named', () => {
    const result = read('name,region,x\n', { columns: [{ key: 'x', type: 'Number' }] });
    expect(result.value.elements).toEqual([]);
    expect(result.leftOut).toEqual(['name', 'region']);
    expect(mistake('name,region\n', { columns: [{ key: 'x', type: 'Number' }] })).toBe(
      'line 1: the header has no column x. Its columns are name and region. Rename the column in the file, or change its key in columns.',
    );
  });
});

describe('without a header', () => {
  it('every row has as many cells as the first, whose line is named', () => {
    expect(mistake('10,20\n40,25\n70,60,5\n', { header: false })).toBe('line 3: 3 cells, but line 1 has 2');
    expect(mistake('title\n\n10,20\n40\n', { header: false, skip: 1 })).toBe('line 4: 1 cell, but line 3 has 2');
  });

  it('with columns, every row has as many cells as columns lists', () => {
    const columns: Hints['columns'] = [
      { key: 'x', type: 'Number' },
      { key: 'y', type: 'Number' },
    ];
    expect(rows('10,20\n40,25\n', { header: false, columns })).toEqual([
      { x: 10, y: 20 },
      { x: 40, y: 25 },
    ]);
    expect(mistake('10,20\n40,25\n70,60,5\n', { header: false, columns })).toBe(
      'line 3: 3 cells, but columns lists 2.',
    );
  });

  it('the kept-as-text reasons are keyed by position', () => {
    const result = read('1,02134,true\n2,12345,maybe\n', { header: false });
    expect(result.columns).toEqual([
      { key: '', type: 'Number' },
      { key: '', type: 'String' },
      { key: '', type: 'String' },
    ]);
    expect(Object.fromEntries(result.keptAsText)).toEqual({
      '1': { line: 1, cell: '02134', why: 'leading-zero' },
      '2': { line: 2, cell: 'maybe', why: 'not-true-or-false' },
    });
  });
});

describe('the delimiter advice', () => {
  it('a header of one column holding semicolons, with numbers holding commas', () => {
    const text = 'part;price;weight\nbolt;0,25;1,5\nnut;0,10;0,8\n';
    expect(mistake(text, {}, { fileName: 'prices.csv' })).toBe(
      'line 2: 3 cells, but the header has 1. The header is one column, part;price;weight: if the file is separated by semicolons, import it with { delimiter: ";", decimal: "," }.',
    );
  });

  it('decimal is named from the ragged row itself, however far down it is', () => {
    const text = `${table('part;price', 1500, (i) => `p${i};${i}`)}\nnut;0,5\n`;
    expect(mistake(text)).toBe(
      'line 1502: 2 cells, but the header has 1. The header is one column, part;price: if the file is separated by semicolons, import it with { delimiter: ";", decimal: "," }.',
    );
  });

  it('a header of one column holding vertical bars', () => {
    expect(mistake('part|price\nbolt|1,5\n')).toBe(
      'line 2: 2 cells, but the header has 1. The header is one column, part|price: if the file is separated by vertical bars, import it with { delimiter: "|", decimal: "," }.',
    );
  });

  it('a .csv file separated by tabs is told to rename itself to .tsv', () => {
    const text = 'part\tprice\tweight\nbolt\t0,25\t1,5\n';
    expect(mistake(text, {}, { fileName: 'prices.csv' })).toBe(
      'line 2: 3 cells, but the header has 1. The header is one column, part\tprice\tweight: if the file is separated by tabs, rename it to prices.tsv.',
    );
  });

  it('a .tsv file separated by commas is told to rename itself to .csv', () => {
    const text = 'part,price\nbolt,0.25\n';
    const given: Hints = { columns: [{ key: 'price', type: 'Number' }] };
    expect(mistake(text, given, { format: 'tsv', fileName: 'prices.tsv' })).toBe(
      'line 1: the header has no column price. The header is one column, part,price: if the file is separated by commas, rename it to prices.csv.',
    );
  });

  it('with another delimiter given, a tab is named as a hint, not a new extension', () => {
    expect(mistake('a\tb\n1\t2;3\n', { delimiter: ';' })).toBe(
      'line 2: 2 cells, but the header has 1. The header is one column, a\tb: if the file is separated by tabs, import it with { delimiter: "\\t" }.',
    );
  });

  it('the advice replaces the column list in "has no column"', () => {
    const text = 'part;price;count\nbolt;0.25;10\n';
    expect(mistake(text, { columns: [{ key: 'price', type: 'Number' }] })).toBe(
      'line 1: the header has no column price. The header is one column, part;price;count: if the file is separated by semicolons, import it with { delimiter: ";" }.',
    );
    expect(mistake('part;price\nbolt;0,25\n', { columns: [{ key: 'price', type: 'Number' }] }, { where: FORMAT })).toBe(
      'line 1: the header has no column price. The header is one column, part;price: if the file is separated by semicolons, import it with { delimiter: ";", decimal: "," }.',
    );
  });

  it('a line of one cell, without a header and with columns', () => {
    const columns: Hints['columns'] = [
      { key: 'a', type: 'Number' },
      { key: 'b', type: 'Number' },
      { key: 'c', type: 'Number' },
    ];
    expect(mistake('10;20;30\n40;50;60\n', { header: false, columns })).toBe(
      'line 1: 1 cell, but columns lists 3. The line is one cell, 10;20;30: if the file is separated by semicolons, import it with { delimiter: ";" }.',
    );
  });

  it('no advice when the header has more than one column, or holds no other delimiter', () => {
    expect(mistake('a;b,c\n1,2,3\n')).toBe('line 2: 3 cells, but the header has 2');
    expect(mistake('name\nOslo,1\n')).toBe('line 2: 2 cells, but the header has 1');
  });
});

describe('types read from the cells', () => {
  it('numbers', () => {
    const result = read('n\n12\n-3.5\n+2\n.5\n1e3\n-2.5E-4\n0\n0.5\n-0.25\n0.30000000000000004\n1E5\n');
    expect(result.columns).toEqual([{ key: 'n', type: 'Number' }]);
    expect((plain(result.value) as { n: number }[]).map((row) => row.n)).toEqual([
      12, -3.5, 2, 0.5, 1000, -2.5e-4, 0, 0.5, -0.25, 0.30000000000000004, 100000,
    ]);
  });

  it('true and false, in any letter case', () => {
    const result = read('flag\ntrue\nFALSE\nTrue\nfAlSe\n');
    expect(result.columns).toEqual([{ key: 'flag', type: 'Boolean' }]);
    expect(plain(result.value)).toEqual([{ flag: true }, { flag: false }, { flag: true }, { flag: false }]);
  });

  it('a column of 0 and 1 holds numbers', () => {
    expect(rows('flag\n0\n1\n')).toEqual([{ flag: 0 }, { flag: 1 }]);
  });

  it('anything else is strings, as written; a column of empty cells counts as strings', () => {
    const result = read('name,notes\nOslo,\nBergen,\n');
    expect(result.columns).toEqual([
      { key: 'name', type: 'String' },
      { key: 'notes', type: 'String' },
    ]);
    expect(plain(result.value)).toEqual([
      { name: 'Oslo', notes: null },
      { name: 'Bergen', notes: null },
    ]);
    // Nothing in either looked like a number or true/false.
    expect(result.keptAsText.size).toBe(0);
  });

  it("empty cells don't count toward the type, and stay null", () => {
    const result = read('name,x\na,1\nb,\nc,""\nd,2\n');
    expect(result.columns[1]).toEqual({ key: 'x', type: 'Number' });
    expect(plain(result.value)).toEqual([
      { name: 'a', x: 1 },
      { name: 'b', x: null },
      { name: 'c', x: null },
      { name: 'd', x: 2 },
    ]);
  });

  it('a leading zero keeps a column text', () => {
    for (const cell of ['007', '02134', '-007', '00.5']) {
      expect(kept(`code\n12\n${cell}\n`)).toEqual({ code: { line: 3, cell, why: 'leading-zero' } });
    }
  });

  it("a whole number of more than 15 digits keeps a column text; a long decimal doesn't", () => {
    expect(kept('id\n123456789012345\n4012888888881881\n')).toEqual({
      id: { line: 3, cell: '4012888888881881', why: 'long-number' },
    });
    expect(rows('id\n123456789012345\n1234567890123456.5\n')).toEqual([
      { id: 123456789012345 },
      { id: 1234567890123456.5 },
    ]);
  });

  it('thousands separators, currency, percent, hex, NaN, Infinity, dates, times, N/A and 1e400 are text', () => {
    for (const cell of [
      '"1,234"',
      '1 234',
      '$12',
      '12%',
      '0x1F',
      'NaN',
      'Infinity',
      '2026-11-02',
      '09:30',
      'N/A',
      '1e400',
      '-',
      '12.',
      '1.2.3',
      '1e',
      '+',
      '.',
    ]) {
      const written = cell === '"1,234"' ? '1,234' : cell;
      expect(kept(`n\n5\n${cell}\n`)).toEqual({ n: { line: 3, cell: written, why: 'not-a-number' } });
    }
  });

  it('a column of true and false with another word', () => {
    expect(kept('flag\ntrue\nyes\nfalse\n')).toEqual({ flag: { line: 3, cell: 'yes', why: 'not-true-or-false' } });
    // A number among true/false: the column was true/false first.
    expect(kept('flag\ntrue\n12\n')).toEqual({ flag: { line: 3, cell: '12', why: 'not-true-or-false' } });
  });

  it('the first cell that kept the column text, in file order', () => {
    expect(kept('count\nN/A\n12\nn/a\n13\n')).toEqual({ count: { line: 2, cell: 'N/A', why: 'not-a-number' } });
    expect(kept('count\n\n12\n-\n\n')).toEqual({ count: { line: 4, cell: '-', why: 'not-a-number' } });
  });

  it('decimal "," reads 3,25 as 3.25, and 1.234,5 as text', () => {
    expect(rows('x\n3,25\n-0,5\n', { delimiter: ';', decimal: ',' })).toEqual([{ x: 3.25 }, { x: -0.5 }]);
    expect(kept('x;y\n3,25;1\n1.234,5;2\n', { delimiter: ';', decimal: ',' })).toEqual({
      x: { line: 3, cell: '1.234,5', why: 'not-a-number' },
    });
  });
});

describe('declared columns', () => {
  it('each type reads its cells', () => {
    const text = 'zip,code,n,i,b\n02134,1.50,007,12.0,TRUE\n"1,234",1001,-007,1e3,false\n,,,,\nx,,,,\n';
    const result = read(text, {
      columns: [
        { key: 'zip', type: 'String' },
        { key: 'code', type: 'String' },
        { key: 'n', type: 'Number' },
        { key: 'i', type: 'Integer' },
        { key: 'b', type: 'Boolean' },
      ],
    });
    expect(plain(result.value)).toEqual([
      { zip: '02134', code: '1.50', n: 7, i: 12, b: true },
      { zip: '1,234', code: '1001', n: -7, i: 1000, b: false },
      { zip: 'x', code: null, n: null, i: null, b: null },
    ]);
    expect(result.keptAsText.size).toBe(0);
  });

  it('decimal "," applies to Number and Integer columns', () => {
    const columns: Hints['columns'] = [
      { key: 'price', type: 'Number' },
      { key: 'count', type: 'Integer' },
    ];
    expect(rows('price;count\n0,25;3,0\n', { delimiter: ';', decimal: ',', columns })).toEqual([
      { price: 0.25, count: 3 },
    ]);
  });

  it("a key the header doesn't have lists the header's names", () => {
    const columns: Hints['columns'] = [
      { key: 'part', type: 'String' },
      { key: 'price', type: 'Number' },
    ];
    expect(mistake('part,cost,count\nbolt,1,2\n', { columns })).toBe(
      'line 1: the header has no column price. Its columns are part, cost and count. Rename the column in the file, or change its key in columns.',
    );
    expect(mistake('part,cost,count\nbolt,1,2\n', { columns }, { where: FORMAT })).toBe(
      "line 1: the header has no column price. Its columns are part, cost and count. Rename the column in the file, or change its key in partsFormat's columns, in formats.pathogen.",
    );
  });

  it('with a close match, "Did you mean" takes the list\'s place; the letter case must match', () => {
    expect(mistake('part,Price,count\nbolt,1,2\n', { columns: [{ key: 'price', type: 'Number' }] })).toBe(
      'line 1: the header has no column price. Did you mean Price? Rename the column in the file, or change its key in columns.',
    );
    expect(mistake('name,Population\nOslo,1\n', { columns: [{ key: 'population', type: 'Integer' }] })).toBe(
      'line 1: the header has no column population. Did you mean Population? Rename the column in the file, or change its key in columns.',
    );
  });

  it('only the columns it lists need a name of their own', () => {
    const result = read('name,,x,x,y,\nOslo,a,1,2,3,b\n', {
      columns: [
        { key: 'name', type: 'String' },
        { key: 'y', type: 'Number' },
      ],
    });
    expect(plain(result.value)).toEqual([{ name: 'Oslo', y: 3 }]);
    expect(result.leftOut).toEqual(['x']);
    expect(mistake('name,x,y,x\nOslo,1,2,3\n', { columns: [{ key: 'x', type: 'Number' }] })).toBe(
      'line 1: columns 2 and 4 are both named x. Rename one of them.',
    );
  });

  it("a cell that doesn't fit, at its line and column", () => {
    const columns: Hints['columns'] = [
      { key: 'part', type: 'String' },
      { key: 'price', type: 'Number' },
      { key: 'count', type: 'Integer' },
    ];
    const text = `${table('part,price,count', 45, (i) => `p${i},0.25,${i}`)}\nbolts,0.25,N/A\n`;
    expect(mistake(text, { columns })).toBe(
      "line 47, col 12: N/A in count isn't a whole number. Fix the cell, or empty it.",
    );
    const result = readWith(text, { columns });
    expect(result).toMatchObject({ ok: false, offset: text.indexOf('N/A'), wholeLine: false });
    expect(mistake('part,price,count\nbolt,$12,1\n', { columns })).toBe(
      "line 2, col 6: $12 in price isn't a number. Fix the cell, or empty it.",
    );
    expect(mistake('capital\nyes\n', { columns: [{ key: 'capital', type: 'Boolean' }] })).toBe(
      "line 2, col 1: yes in capital isn't true or false. Fix the cell, or empty it.",
    );
  });

  it("a quoted cell's place is its opening quote", () => {
    expect(mistake('a,count\nx,  "N/A"\n', { columns: [{ key: 'count', type: 'Integer' }] })).toBe(
      "line 2, col 5: N/A in count isn't a whole number. Fix the cell, or empty it.",
    );
  });

  it('a row with the wrong number of cells is named before a cell in it', () => {
    expect(mistake('a,b,c\nx,1\n', { columns: [{ key: 'a', type: 'Integer' }] })).toBe(
      'line 2: 2 cells, but the header has 3',
    );
  });

  it('when a hint or another type would read the cell, the advice names it', () => {
    const price: Hints = { delimiter: ';', columns: [{ key: 'price', type: 'Number' }] };
    expect(mistake('price\n0,25\n', price)).toBe(
      'line 2, col 1: 0,25 in price isn\'t a number. If the file\'s numbers use commas, add decimal: "," to the import.',
    );
    expect(mistake('count\n0,25\n', { delimiter: ';', columns: [{ key: 'count', type: 'Integer' }] })).toBe(
      'line 2, col 1: 0,25 in count isn\'t a whole number. If the file\'s numbers use commas, add decimal: "," to the import.',
    );
    expect(mistake('capital\ntrue\n0\n', { columns: [{ key: 'capital', type: 'Boolean' }] })).toBe(
      "line 3, col 1: 0 in capital isn't true or false. For a column of 0 and 1, declare it as a Number.",
    );
    expect(mistake('count\n2.5\n', { columns: [{ key: 'count', type: 'Integer' }] })).toBe(
      "line 2, col 1: 2.5 in count isn't a whole number. For a column with decimals, declare it as a Number.",
    );
    // With decimal ",", a point is no hint's: fix the cell.
    expect(mistake('price\n1.5\n', { delimiter: ';', decimal: ',', columns: [{ key: 'price', type: 'Number' }] })).toBe(
      "line 2, col 1: 1.5 in price isn't a number. Fix the cell, or empty it.",
    );
  });

  it('a Number or Integer cell of more than 15 digits', () => {
    for (const type of ['Number', 'Integer'] as const) {
      expect(mistake('id\n4012888888881881\n', { columns: [{ key: 'id', type }] })).toBe(
        'line 2, col 1: 4012888888881881 in id is too long to hold exactly. Declare id as a String.',
      );
    }
    // Leading zeros aren't digits it holds.
    expect(rows('id\n000000000000000123\n', { columns: [{ key: 'id', type: 'Integer' }] })).toEqual([{ id: 123 }]);
  });

  it('with a format from a module, the advice names the format', () => {
    const options = { where: FORMAT };
    expect(mistake('price\n0,25\n', { delimiter: ';', columns: [{ key: 'price', type: 'Number' }] }, options)).toBe(
      'line 2, col 1: 0,25 in price isn\'t a number. If the file\'s numbers use commas, add decimal: "," to partsFormat, in formats.pathogen.',
    );
    expect(mistake('capital\n1\n', { columns: [{ key: 'capital', type: 'Boolean' }] }, options)).toBe(
      "line 2, col 1: 1 in capital isn't true or false. For a column of 0 and 1, declare it as a Number in partsFormat's columns, in formats.pathogen.",
    );
    expect(mistake('count\n2.5\n', { columns: [{ key: 'count', type: 'Integer' }] }, options)).toBe(
      "line 2, col 1: 2.5 in count isn't a whole number. For a column with decimals, declare it as a Number in partsFormat's columns, in formats.pathogen.",
    );
    expect(mistake('id\n4012888888881881\n', { columns: [{ key: 'id', type: 'Number' }] }, options)).toBe(
      "line 2, col 1: 4012888888881881 in id is too long to hold exactly. Declare id as a String in partsFormat's columns, in formats.pathogen.",
    );
    expect(mistake('count\nN/A\n', { columns: [{ key: 'count', type: 'Integer' }] }, options)).toBe(
      "line 2, col 1: N/A in count isn't a whole number. Fix the cell, or empty it.",
    );
  });

  it('a long cell is cut short in a message', () => {
    const long = 'x'.repeat(100);
    expect(mistake(`n\n${long}\n`, { columns: [{ key: 'n', type: 'Number' }] })).toBe(
      `line 2, col 1: ${'x'.repeat(60)}… in n isn't a number. Fix the cell, or empty it.`,
    );
    expect(mistake('n\n"two\nlines"\n', { columns: [{ key: 'n', type: 'Number' }] })).toBe(
      "line 2, col 1: two… in n isn't a number. Fix the cell, or empty it.",
    );
  });
});

describe('a large file', () => {
  it('reads 200,000 rows in one pass', () => {
    const text = table('id,x,y,name,flag', 200_000, (i) => `${i},${i * 0.5},-${i},"name, ${i}",${i % 2 === 0}`);
    const started = performance.now();
    const result = read(text);
    const took = performance.now() - started;
    expect(result.value.elements.length).toBe(200_000);
    expect(result.columns.map((column) => column.type)).toEqual(['Number', 'Number', 'Number', 'String', 'Boolean']);
    expect(plain(result.value.elements[199_999])).toEqual({
      id: 199_999,
      x: 99_999.5,
      y: -199_999,
      name: 'name, 199999',
      flag: false,
    });
    // Linear: a quadratic reader would take minutes here.
    expect(took).toBeLessThan(5000);
  });
});
