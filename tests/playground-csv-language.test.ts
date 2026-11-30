// Phase 3b step 7 (note 98): the CSV highlighting, mockups v1's proposal A
// (approved in note 90): "each cell coloured as Pathogen reads it", the header
// bold, split as the import that reads the file splits it.

import { describe, expect, it } from 'vitest';

import {
  blankCsvLine,
  csvLanguage,
  csvLanguageShapeKey,
  csvShapeKey,
  csvShapeOf,
  nextCsvToken,
  startCsvState,
  tableHighlighting,
} from '../playground/utils/cm-csv-language';
import { csvCellKind } from '../src/data/csv-reader';
import { defaultHintsOf } from '../src/data/import-hints';

import type { CsvShape } from '../playground/utils/cm-csv-language';

const CSV = csvShapeOf(defaultHintsOf('csv'));
const TSV = csvShapeOf(defaultHintsOf('tsv'));

/** Each line's tokens as [text, style], as the editor would get them line by line. */
function tokens(doc: string, shape: CsvShape = CSV): [string, string | null][][] {
  const state = startCsvState(shape);
  return doc.split('\n').map((line) => {
    if (line === '') {
      blankCsvLine(state, shape);
      return [];
    }
    const out: [string, string | null][] = [];
    let pos = 0;
    while (pos < line.length) {
      const { end, style } = nextCsvToken(line, pos, state, shape, csvCellKind);
      expect(end).toBeGreaterThan(pos);
      out.push([line.slice(pos, end), style]);
      pos = end;
    }
    return out;
  });
}

/** The styled cells of a line, without its delimiters. */
const cells = (line: [string, string | null][]): [string, string | null][] =>
  line.filter(([, style]) => !style?.startsWith('punctuation'));

const CITIES = `name,x,y,population,capital,postcode
Oslo,60,30,709000,true,0150
Bergen,25,28,286000,false,5003
Tromsø,75,8,77000,false,9008
"Kristiansand, Agder",40,48,116000,false,4611
`;

describe('CSV highlighting (mockup 1a)', () => {
  it('the header is bold, its delimiters too', () => {
    const [header] = tokens(CITIES);
    expect(header.every(([, style]) => style?.endsWith('strong'))).toBe(true);
    expect(cells(header).map(([text]) => text)).toEqual(['name', 'x', 'y', 'population', 'capital', 'postcode']);
    expect(new Set(cells(header).map(([, style]) => style))).toEqual(new Set(['propertyName strong']));
  });

  it('each cell coloured as it reads on its own: 0150 plain among the numbers, 5003 a number', () => {
    const lines = tokens(CITIES);
    expect(cells(lines[1])).toEqual([
      ['Oslo', null],
      ['60', 'number'],
      ['30', 'number'],
      ['709000', 'number'],
      ['true', 'bool'],
      ['0150', null],
    ]);
    expect(cells(lines[2]).at(-1)).toEqual(['5003', 'number']);
    expect(cells(lines[4])[0]).toEqual(['"Kristiansand, Agder"', 'string']);
    expect(lines[1][1]).toEqual([',', 'punctuation']);
  });

  it('quotes don’t change a cell’s type: "12" is a number, "true" true', () => {
    const [, row] = tokens('a,b,c\n"12","true",""\n');
    expect(cells(row)).toEqual([
      ['"12"', 'number'],
      ['"true"', 'bool'],
      ['""', null],
    ]);
  });

  it('spaces around a cell are dropped before it is read; a quote written as two is one', () => {
    const [, row] = tokens('a,b\n  12 ,"the ""old"" town"\n');
    expect(row).toEqual([
      ['  ', null],
      ['12 ', 'number'],
      [',', 'punctuation'],
      ['"the ""old"" town"', 'string'],
    ]);
  });
});

describe('split as the import reads it', () => {
  it('semicolons and decimal commas: 1,5 is one cell, a number', () => {
    const shape = csvShapeOf({ ...defaultHintsOf('csv'), delimiter: ';', decimal: ',' });
    const [, row] = tokens('part;price;weight\nbolt;1,5;2\n', shape);
    expect(cells(row)).toEqual([
      ['bolt', null],
      ['1,5', 'number'],
      ['2', 'number'],
    ]);
  });

  it('read with commas, the same line is three plain cells and a number', () => {
    const [, row] = tokens('part;price;weight\nbolt;1,5;2\n');
    expect(cells(row)).toEqual([
      ['bolt;1', null],
      ['5;2', null],
    ]);
  });

  it('a TSV file is split at its tabs', () => {
    const [header, row] = tokens('name\tx\nBlindern\t1.5\n', TSV);
    expect(cells(header).map(([t]) => t)).toEqual(['name', 'x']);
    expect(cells(row)).toEqual([
      ['Blindern', null],
      ['1.5', 'number'],
    ]);
  });

  it('skip: the lines it passes over are comments, and the header comes after them', () => {
    const shape = csvShapeOf({ ...defaultHintsOf('csv'), skip: 2 });
    const lines = tokens('Survey 2026\n\nname,depth\nA,12\n', shape);
    expect(lines[0]).toEqual([['Survey 2026', 'comment']]);
    expect(lines[1]).toEqual([]);
    expect(cells(lines[2])).toEqual([
      ['name', 'propertyName strong'],
      ['depth', 'propertyName strong'],
    ]);
    expect(cells(lines[3])[1]).toEqual(['12', 'number']);
  });

  it('comment lines, before the header and after it, are comments', () => {
    const shape = csvShapeOf({ ...defaultHintsOf('csv'), comment: '#' });
    const lines = tokens('# units: metres\nname,depth\n# a note\nA,12\n', shape);
    expect(lines[0]).toEqual([['# units: metres', 'comment']]);
    expect(cells(lines[1])[0]).toEqual(['name', 'propertyName strong']);
    expect(lines[2]).toEqual([['# a note', 'comment']]);
    expect(cells(lines[3])[1]).toEqual(['12', 'number']);
  });

  it('without a comment hint, # is an ordinary cell', () => {
    const lines = tokens('name\n# a note\n');
    expect(lines[1]).toEqual([['# a note', null]]);
  });

  it('header: false: the first line is a row, coloured', () => {
    const shape = csvShapeOf({ ...defaultHintsOf('csv'), header: false });
    const [first] = tokens('Oslo,60\n', shape);
    expect(cells(first)).toEqual([
      ['Oslo', null],
      ['60', 'number'],
    ]);
  });

  it('blank lines and rows of empty cells before the header are passed over, as the import passes them', () => {
    const lines = tokens('\n,,,\nname,x\nA,1\n');
    expect(lines[1].every(([, style]) => style === 'punctuation')).toBe(true);
    expect(cells(lines[2])[0]).toEqual(['name', 'propertyName strong']);
    expect(cells(lines[3])[1]).toEqual(['1', 'number']);
  });
});

describe('a quoted cell with a line break', () => {
  it('runs on as text, and the row goes on after it', () => {
    const lines = tokens('note,x\n"line one\nline two",5\n');
    expect(lines[1]).toEqual([['"line one', 'string']]);
    expect(lines[2]).toEqual([
      ['line two"', 'string'],
      [',', 'punctuation'],
      ['5', 'number'],
    ]);
  });

  it('in the header, it stays the header until its row ends', () => {
    const lines = tokens('"first\nname",x\nA,1\n');
    expect(lines[0]).toEqual([['"first', 'propertyName strong']]);
    expect(cells(lines[1])).toEqual([
      ['name"', 'propertyName strong'],
      ['x', 'propertyName strong'],
    ]);
    expect(cells(lines[2])[1]).toEqual(['1', 'number']);
  });

  it('a header that opens with a quote alone on its line is still the header (code review)', () => {
    const lines = tokens('"\nname",x\nA,1\n');
    expect(lines[0]).toEqual([['"', 'propertyName strong']]);
    expect(cells(lines[1])).toEqual([
      ['name"', 'propertyName strong'],
      ['x', 'propertyName strong'],
    ]);
    expect(cells(lines[2])[1]).toEqual(['1', 'number']);
    // An empty quoted cell, closed on its line, holds nothing: the header comes after it.
    const empty = tokens('"",""\nname,x\n');
    expect(cells(empty[1])[0]).toEqual(['name', 'propertyName strong']);
  });

  it('a blank line inside quotes is part of the cell', () => {
    const lines = tokens('note,x\n"a\n\nb",5\n');
    expect(lines[3]).toEqual([
      ['b"', 'string'],
      [',', 'punctuation'],
      ['5', 'number'],
    ]);
  });
});

describe('which files are tables', () => {
  it('a CSV or TSV file, by the engine’s format, in any letter case; JSON isn’t', async () => {
    const engine = await import('../src');
    expect(tableHighlighting('data/cities.csv', engine)?.defaults).toEqual(CSV);
    expect(tableHighlighting('data/stations.TSV', engine)?.defaults).toEqual(TSV);
    expect(tableHighlighting('data/gears.json', engine)).toBeNull();
  });

  it('a static page’s highlight bundle has what the read-only viewer needs', async () => {
    const bundle = await import('../src/highlight');
    expect(tableHighlighting('data/cities.csv', bundle)?.format).toBe('csv');
    expect(tableHighlighting('data/cities.csv', bundle)?.kindOf('0150', '.')).toBe('text');
  });

  it('a library too old to say keeps the JSON highlighting', () => {
    expect(tableHighlighting('data/cities.csv', { dataFormatOf: () => 'csv' })).toBeNull();
    expect(tableHighlighting('data/cities.csv', undefined)).toBeNull();
  });
});

describe('the CodeMirror language', () => {
  it('is a StreamLanguage named csv that moves the stream, and knows its shape', () => {
    let spec: Parameters<Parameters<typeof csvLanguage>[0]['StreamLanguage']['define']>[0] | null = null;
    const language = {
      StreamLanguage: {
        define: (s: NonNullable<typeof spec>) => {
          spec = s;
          return { defined: true };
        },
      },
    };
    const shape = csvShapeOf({ ...defaultHintsOf('csv'), delimiter: ';' });
    const defined = csvLanguage(language, shape, csvCellKind);
    expect(spec!.name).toBe('csv');
    const state = spec!.startState();
    const stream = { string: 'a;b', pos: 0 };
    expect(spec!.token(stream, state)).toBe('propertyName strong');
    expect(stream.pos).toBe(1);
    expect(csvLanguageShapeKey(defined)).toBe(csvShapeKey(shape));
    expect(csvLanguageShapeKey({})).toBeNull();
    expect(csvShapeKey(shape)).not.toBe(csvShapeKey(CSV));
  });
});
