// Phase 3b step 7 (note 98): the editors colour each CSV cell as the reader
// reads it on its own (mockup 1a, "each cell coloured as Pathogen reads it").
// csvCellKind is that rule, kept in the reader so the two can't drift: here
// each cell's kind is held to the type the reader gives a column of that one
// cell, written in quotes and, where it can be, without.

import { describe, expect, it } from 'vitest';

import { csvCellKind, readCsv } from '../src/data/csv-reader';
import { defaultHintsOf } from '../src/data/import-hints';

/** The type the reader gives a one-column file of `cell`, or null when it reads no row. */
function columnType(cell: string, decimal: '.' | ',', quoted: boolean): string | null {
  const delimiter = decimal === ',' ? ';' : ',';
  const written = quoted ? `"${cell.replaceAll('"', '""')}"` : cell;
  const result = readCsv(
    `v\n${written}\n`,
    { ...defaultHintsOf('csv'), delimiter, decimal },
    { fileName: 'cells.csv', format: 'csv' },
  );
  if (!result.ok) throw new Error(result.message);
  return result.value.elements.length === 0 ? null : result.columns[0].type;
}

const KIND_OF_TYPE: Record<string, string> = { Number: 'number', Boolean: 'boolean', String: 'text' };

const POINT_CELLS = [
  '60',
  '0',
  '-1.5',
  '+7',
  '.5',
  '1e3',
  '1E-3',
  '0.30000000000000004',
  '123456789012345',
  '1234567890123456',
  '0150',
  '007',
  '-0150',
  ' 12 ',
  '1.',
  '1,234',
  'NaN',
  'Infinity',
  '0x1F',
  '12%',
  '$12',
  'true',
  'FALSE',
  'True',
  'yes',
  'Oslo',
  'Kristiansand, Agder',
  'the "old" town',
];
const COMMA_CELLS = ['0,25', '1,5', '1.5', '1,234', '12', '0,', 'true'];

describe('csvCellKind: a cell as the reader reads it on its own', () => {
  it.each(POINT_CELLS)('%j with a decimal point', (cell) => {
    expect(KIND_OF_TYPE[columnType(cell, '.', true) ?? '']).toBe(csvCellKind(cell, '.'));
    const safe = !/[,"]/.test(cell);
    if (safe) expect(KIND_OF_TYPE[columnType(cell, '.', false) ?? '']).toBe(csvCellKind(cell, '.'));
  });

  it.each(COMMA_CELLS)('%j with a decimal comma', (cell) => {
    expect(KIND_OF_TYPE[columnType(cell, ',', true) ?? '']).toBe(csvCellKind(cell, ','));
  });

  it('pins the kinds the highlighting shows (mockup 1a)', () => {
    expect(csvCellKind('60', '.')).toBe('number');
    expect(csvCellKind('0150', '.')).toBe('text');
    expect(csvCellKind('5003', '.')).toBe('number');
    expect(csvCellKind('true', '.')).toBe('boolean');
    expect(csvCellKind('Kristiansand, Agder', '.')).toBe('text');
    expect(csvCellKind('1,5', ',')).toBe('number');
    expect(csvCellKind('1,5', '.')).toBe('text');
  });

  it('an empty cell, or one of only spaces, is empty: the reader reads no row of it', () => {
    expect(csvCellKind('', '.')).toBe('empty');
    expect(csvCellKind('   ', '.')).toBe('empty');
    expect(columnType('   ', '.', true)).toBeNull();
  });

  it('a format with no hints has its extension’s delimiter', () => {
    expect(defaultHintsOf('csv')).toEqual({
      columns: null,
      header: true,
      delimiter: ',',
      decimal: '.',
      skip: 0,
      comment: null,
    });
    expect(defaultHintsOf('tsv').delimiter).toBe('\t');
  });
});
