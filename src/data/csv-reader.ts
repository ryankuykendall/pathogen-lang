/**
 * Our own CSV reader (docs/data-import.md "CSV and TSV", "Declaring the
 * columns", "How cells are read", "Hints"; project-docs/modules/
 * 91-phase-3b-build-plan.md, decision 6). Text and the import's hints in;
 * the rows as Pathogen values, or the first mistake with its place, out.
 *
 * - One pass over the text by index, with no backtracking: cells are sliced
 *   from the text, never built a character at a time. A file of millions of
 *   short rows reads in linear time.
 * - A line ends at \r\n, \n or \r. Lines count from 1 and columns in UTF-16
 *   units from 1, as the compiler counts them; a line break inside a quoted
 *   cell counts too, so every place after it is right.
 * - Rows are objects keyed by the header (or by `columns`), each a Map, so a
 *   column named `__proto__` is just a key. With `header: false` and no
 *   `columns`, a row is an array of its cells.
 * - Without `columns`, each column's type is read from its cells after the
 *   pass: until then a cell holds its text, and the number and true/false
 *   columns are converted in place. With `columns`, each cell is converted as
 *   it's read, and one that doesn't fit stops the reading at its place.
 * - Every message is in module-messages.ts, word for word as the docs give it.
 *   The loader puts the file's name and the line in front.
 */
import { levenshtein } from '../language-services/edit-distance';
import {
  csvCellsColumnsError,
  csvCellsFirstRowError,
  csvCellsHeaderError,
  csvCellTooLongError,
  csvCellTypeError,
  csvColumnNoNameError,
  csvColumnsSameNameError,
  csvDelimiterAdvice,
  csvHeaderNoColumnError,
  csvQuoteNotClosedError,
  csvTextAfterQuoteError,
} from '../module-messages';

import type { ColumnTypeName } from './column-types';
import type { DeclaredColumn, FullHints } from './import-hints';
import type { ArrayValue, BooleanValue, ObjectValue, Value } from '../evaluator/types';

/** A column in row order: its key and its type (declared, or read from its cells). */
export interface CsvColumn {
  key: string;
  type: ColumnTypeName;
}

/** Why a column read from its cells was kept as text: its first cell that isn't a number or true/false. */
export interface KeptAsText {
  line: number;
  cell: string;
  why: 'leading-zero' | 'long-number' | 'not-a-number' | 'not-true-or-false';
}

export interface CsvReadOptions {
  /** The file's name, for advice such as "rename it to prices.tsv" (e.g. "prices.csv"). */
  fileName: string;
  /** Which extension it has (the default delimiter came from it). */
  format: 'csv' | 'tsv';
  /** When the hints come from a format in a module: advice names it ("in partsFormat's columns, in formats.pathogen"). */
  where?: { format: string; module: string };
}

export type CsvReadResult =
  | {
      ok: true;
      /** The rows: objects keyed by column (header or `columns`), or with header: false and no columns, arrays of cells. */
      value: ArrayValue;
      /** The columns in row order. With header: false and no columns, one per position with key ''. Empty for an empty file. */
      columns: CsvColumn[];
      /** Whether the columns came from the `columns` hint. */
      declared: boolean;
      /** Header names the declared columns leave out, in file order (only with a header and `columns`). */
      leftOut: string[];
      /**
       * For columns read from cells that ended as String although some cells
       * looked like numbers or true/false: why, by column key. With header:
       * false and no columns, where every key is '', by position: '0', '1', …
       */
      keptAsText: Map<string, KeptAsText>;
      /**
       * When the header is one column holding another delimiter: the advice
       * an error about it gives (csvDelimiterAdvice), for the editors' hover
       * and "has no column" underline. Null otherwise.
       */
      advice: string | null;
    }
  | {
      ok: false;
      /** Without the file's name or line: the loader adds `data/cities.csv line 14, col 9: `. */
      message: string;
      line: number;
      /** 1-based, UTF-16 units; 1 when wholeLine. */
      column: number;
      offset: number;
      /** The message is about the whole line (no column): ragged rows, header problems, a missing declared column. */
      wholeLine: boolean;
    };

type CsvRead = Extract<CsvReadResult, { ok: true }>;

const QUOTE = 0x22; // "
const SPACE = 0x20;
const NEWLINE = 0x0a;
const RETURN = 0x0d;
const ZERO = 0x30;
const NINE = 0x39;
const PLUS = 0x2b;
const MINUS = 0x2d;
const DOT = 0x2e;
const COMMA = 0x2c;
const LOWER_E = 0x65;
const UPPER_E = 0x45;

/** Past 15 digits, a whole number may lose its last ones (docs: "How cells are read"). */
const MAX_DIGITS = 15;

/** How many lines the delimiter advice looks through for a number written with a comma. */
const ADVICE_LINES = 1000;

/** true and false: fixed values, so every cell of a true/false column can share them. */
const TRUE: BooleanValue = { type: 'BooleanValue', value: 1 };
const FALSE: BooleanValue = { type: 'BooleanValue', value: 0 };

class CsvMistake {
  constructor(
    readonly offset: number,
    readonly line: number,
    readonly message: string,
    readonly wholeLine: boolean,
  ) {}
}

type NotANumber = 'leading-zero' | 'long-number' | 'not-a-number';

/** Why the last numberOf that returned NaN didn't read a number. */
let notANumber: NotANumber = 'not-a-number';

function fail(why: NotANumber): number {
  notANumber = why;
  return NaN;
}

/**
 * A cell as a number, or NaN (and why, in `notANumber`). A number is an
 * optional sign; digits with an optional decimal point and fraction, or a
 * fraction alone; an optional exponent. `decimal` is the decimal point's code.
 * Without `zeros`, a leading zero (`007`) keeps a cell text; a whole number of
 * more than 15 digits never reads, nor one too large to hold.
 */
function numberOf(cell: string, decimal: number, zeros: boolean): number {
  let i = 0;
  let code = cell.charCodeAt(0);
  if (code === PLUS || code === MINUS) code = cell.charCodeAt(++i);
  const whole = i;
  while (code >= ZERO && code <= NINE) code = cell.charCodeAt(++i);
  const wholeEnd = i;
  let fraction = false;
  if (code === decimal) {
    const start = ++i;
    code = cell.charCodeAt(i);
    while (code >= ZERO && code <= NINE) code = cell.charCodeAt(++i);
    if (i === start) return fail('not-a-number');
    fraction = true;
  }
  if (wholeEnd === whole && !fraction) return fail('not-a-number');
  let exponent = false;
  if (code === LOWER_E || code === UPPER_E) {
    code = cell.charCodeAt(++i);
    if (code === PLUS || code === MINUS) code = cell.charCodeAt(++i);
    const start = i;
    while (code >= ZERO && code <= NINE) code = cell.charCodeAt(++i);
    if (i === start) return fail('not-a-number');
    exponent = true;
  }
  if (i !== cell.length) return fail('not-a-number');
  if (!zeros && wholeEnd - whole > 1 && cell.charCodeAt(whole) === ZERO) return fail('leading-zero');
  if (!fraction && !exponent) {
    let first = whole;
    while (first < wholeEnd - 1 && cell.charCodeAt(first) === ZERO) first++;
    if (wholeEnd - first > MAX_DIGITS) return fail('long-number');
  }
  const value = Number(decimal === COMMA ? cell.replace(',', '.') : cell);
  return Number.isFinite(value) ? value : fail('not-a-number');
}

/** A cell already read as a number (numberOf): its value. */
function numberValue(cell: string, decimal: number): number {
  return Number(decimal === COMMA ? cell.replace(',', '.') : cell);
}

/** 1 for true, 0 for false, in any letter case; -1 for anything else. */
function booleanOf(cell: string): 1 | 0 | -1 {
  if (cell.length === 4) return cell.toLowerCase() === 'true' ? 1 : -1;
  if (cell.length === 5) return cell.toLowerCase() === 'false' ? 0 : -1;
  return -1;
}

/**
 * How one cell reads on its own (docs/data-import.md "How cells are read"),
 * by the rules for a column read from its cells: a number, true or false,
 * empty, or text. `cell` is the cell as the reader slices it: without its
 * quotes, `""` as one quote. Its spaces are dropped first, as the reader drops
 * them before reading a type, so quotes don't change a cell's type.
 *
 * The editors colour each cell by it (phase 3b step 7, mockup 1a): a column's
 * type needs every cell, which only a read of the whole file gives, and the
 * page never reads a data file.
 */
export function csvCellKind(cell: string, decimal: '.' | ','): 'number' | 'boolean' | 'empty' | 'text' {
  const text = trimSpaces(cell);
  if (text === '') return 'empty';
  if (!Number.isNaN(numberOf(text, decimal === ',' ? COMMA : DOT, false))) return 'number';
  return booleanOf(text) >= 0 ? 'boolean' : 'text';
}

/** Text without the spaces (U+0020 only) at its ends. */
function trimSpaces(text: string): string {
  let start = 0;
  let end = text.length;
  while (start < end && text.charCodeAt(start) === SPACE) start++;
  while (end > start && text.charCodeAt(end - 1) === SPACE) end--;
  return start === 0 && end === text.length ? text : text.slice(start, end);
}

/**
 * The name a misspelled one most likely means: the nearest by edit distance,
 * ignoring case, within a third of its length (at least one edit). The reach
 * of a hint's "Did you mean" (import-hints.ts).
 */
function nearestName(name: string, names: readonly string[]): string | null {
  const reach = Math.max(1, Math.floor(name.length / 3));
  let best: string | null = null;
  let bestDistance = Infinity;
  for (const candidate of names) {
    const distance = levenshtein(name.toLowerCase(), candidate.toLowerCase());
    if (distance <= reach && distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

/** The file's name with the other format's extension: `prices.csv` → `prices.tsv`. */
function renamed(fileName: string, format: 'csv' | 'tsv'): string {
  const base = fileName.slice(fileName.lastIndexOf('/') + 1);
  const dot = base.lastIndexOf('.');
  return `${dot > 0 ? base.slice(0, dot) : base}.${format}`;
}

/** What a column read from its cells has held so far. */
interface ColumnReading {
  /** A cell that isn't empty has been read. */
  filled: boolean;
  /** The kind of the first cell that read as a number or as true/false. */
  first: 'number' | 'boolean' | null;
  /** The first cell that isn't a number, and the first that isn't true or false. */
  notNumber: KeptAsText | null;
  notBoolean: KeptAsText | null;
}

function newReading(): ColumnReading {
  return { filled: false, first: null, notNumber: null, notBoolean: null };
}

/** The type a column's cells give it (docs: "How cells are read"), and why it was kept as text. */
function typeOfReading(reading: ColumnReading): { type: ColumnTypeName; kept: KeptAsText | null } {
  if (reading.filled && !reading.notNumber) return { type: 'Number', kept: null };
  if (reading.filled && !reading.notBoolean) return { type: 'Boolean', kept: null };
  const kept = reading.first === 'number' ? reading.notNumber : reading.first === 'boolean' ? reading.notBoolean : null;
  return { type: 'String', kept };
}

class Reader {
  private readonly text: string;

  private readonly hints: FullHints;

  private readonly options: CsvReadOptions;

  private pos = 0;

  private line = 1;

  // The row just read: its cells (null when empty), where each starts, and its line.
  private readonly cells: (string | null)[] = [];

  private readonly starts: number[] = [];

  private readonly cellLines: number[] = [];

  private count = 0;

  private rowStart = 0;

  private rowLine = 0;

  /** Where the row's text ends, before its line break. */
  private rowEnd = 0;

  private readonly delimiterCode: number;

  /** The delimiter is two UTF-16 units (one character outside the BMP). */
  private readonly delimiterWide: boolean;

  private readonly decimalCode: number;

  constructor(text: string, hints: FullHints, options: CsvReadOptions) {
    this.text = text;
    this.hints = hints;
    this.options = options;
    this.delimiterCode = hints.delimiter.charCodeAt(0);
    this.delimiterWide = hints.delimiter.length > 1;
    this.decimalCode = hints.decimal === ',' ? COMMA : DOT;
  }

  read(): CsvRead {
    const { hints } = this;
    for (let i = 0; i < hints.skip && this.pos < this.text.length; i++) this.skipLine();
    if (!this.nextRow()) {
      const columns = hints.columns ? hints.columns.map(({ key, type }) => ({ key, type })) : [];
      return this.result([], columns, [], new Map());
    }
    if (hints.header) return hints.columns ? this.readDeclaredWithHeader(hints.columns) : this.readWithHeader();
    return hints.columns ? this.readDeclaredWithoutHeader(hints.columns) : this.readWithoutHeader();
  }

  private result(
    rows: Value[],
    columns: CsvColumn[],
    leftOut: string[],
    keptAsText: Map<string, KeptAsText>,
    advice: string | null = null,
  ): CsvRead {
    return {
      ok: true,
      value: { type: 'ArrayValue', elements: rows },
      columns,
      declared: this.hints.columns !== null,
      leftOut,
      keptAsText,
      advice,
    };
  }

  // --- The rows ---

  private isDelimiterAt(code: number, pos: number): boolean {
    return code === this.delimiterCode && (!this.delimiterWide || this.text.startsWith(this.hints.delimiter, pos));
  }

  /** Step past the line at `pos` and its line break. */
  private skipLine(): void {
    const { text } = this;
    const length = text.length;
    let pos = this.pos;
    let code = text.charCodeAt(pos);
    while (pos < length && code !== NEWLINE && code !== RETURN) code = text.charCodeAt(++pos);
    this.pos = pos;
    this.skipBreak(code);
  }

  /** Step past the line break at `pos`, if there is one (`code` is the character there). */
  private skipBreak(code: number): void {
    if (code === RETURN) {
      this.pos++;
      if (this.text.charCodeAt(this.pos) === NEWLINE) this.pos++;
      this.line++;
    } else if (code === NEWLINE) {
      this.pos++;
      this.line++;
    }
  }

  /**
   * Read the next row with a cell in it, past comment lines, blank lines and
   * rows of empty cells. False at the end of the file.
   */
  private nextRow(): boolean {
    const { text, cells } = this;
    const comment = this.hints.comment;
    const commentCode = comment === null ? -1 : comment.charCodeAt(0);
    for (;;) {
      if (this.pos >= text.length) return false;
      if (
        comment !== null &&
        text.charCodeAt(this.pos) === commentCode &&
        (comment.length === 1 || text.startsWith(comment, this.pos))
      ) {
        this.skipLine();
        continue;
      }
      this.readCells();
      for (let i = 0; i < this.count; i++) if (cells[i] !== null) return true;
    }
  }

  /** Read one row's cells, from the start of a line to the line break that ends it (outside quotes). */
  private readCells(): void {
    const { text, cells, starts, cellLines } = this;
    const length = text.length;
    this.rowStart = this.pos;
    this.rowLine = this.line;
    let count = 0;
    for (;;) {
      let pos = this.pos;
      let code = text.charCodeAt(pos);
      while (code === SPACE) code = text.charCodeAt(++pos);
      starts[count] = pos;
      cellLines[count] = this.line;
      let cell: string | null;
      if (code === QUOTE) {
        cell = this.readQuoted(pos);
        pos = this.pos;
        code = text.charCodeAt(pos);
      } else {
        const start = pos;
        while (pos < length && code !== NEWLINE && code !== RETURN && !this.isDelimiterAt(code, pos)) {
          code = text.charCodeAt(++pos);
        }
        let end = pos;
        while (end > start && text.charCodeAt(end - 1) === SPACE) end--;
        cell = end > start ? text.slice(start, end) : null;
      }
      cells[count++] = cell;
      if (pos < length && this.isDelimiterAt(code, pos)) {
        this.pos = pos + this.hints.delimiter.length;
        continue;
      }
      this.rowEnd = pos;
      this.pos = pos;
      this.skipBreak(code);
      break;
    }
    this.count = count;
  }

  /**
   * A quoted cell from its opening quote at `open`, with `""` read as one
   * quote; the delimiter and line breaks inside are text. Leaves `pos` at the
   * delimiter or line break after it. Null for `""`.
   */
  private readQuoted(open: number): string | null {
    const { text } = this;
    const length = text.length;
    const openLine = this.line;
    let pos = open + 1;
    let runStart = pos;
    let out = '';
    for (;;) {
      if (pos >= length) throw new CsvMistake(open, openLine, csvQuoteNotClosedError(), false);
      const code = text.charCodeAt(pos);
      if (code === QUOTE) {
        if (text.charCodeAt(pos + 1) !== QUOTE) break;
        out += text.slice(runStart, pos + 1);
        pos += 2;
        runStart = pos;
        continue;
      }
      if (code === NEWLINE || (code === RETURN && text.charCodeAt(pos + 1) !== NEWLINE)) this.line++;
      pos++;
    }
    const cell = out + text.slice(runStart, pos);
    let code = text.charCodeAt(++pos);
    while (code === SPACE) code = text.charCodeAt(++pos);
    if (pos < length && code !== NEWLINE && code !== RETURN && !this.isDelimiterAt(code, pos)) {
      throw new CsvMistake(pos, this.line, csvTextAfterQuoteError(), false);
    }
    this.pos = pos;
    // Quotes keep the spaces at a cell's ends, but a cell of only spaces is empty, quoted or not.
    return trimSpaces(cell) === '' ? null : cell;
  }

  // --- Mistakes ---

  private failAt(index: number, message: string): never {
    throw new CsvMistake(this.starts[index], this.cellLines[index], message, false);
  }

  private failRow(message: string): never {
    throw new CsvMistake(this.rowStart, this.rowLine, message, true);
  }

  /**
   * When a header of one column, or a line of one cell, holds another
   * delimiter: the advice that names it. `ownRow` is the row whose numbers
   * show whether to name `decimal: ","`, and `after` where the lines after
   * the header (or from the first row) start.
   */
  /** The other delimiter a header of one column (or a line of one cell) holds most often, or null. */
  private separatorIn(text: string): string | null {
    const { delimiter } = this.hints;
    const candidates = this.options.format === 'tsv' ? [';', '|', ','] : [';', '\t', '|'];
    let separator: string | null = null;
    let most = 0;
    for (const candidate of candidates) {
      if (candidate === delimiter) continue;
      const times = text.split(candidate).length - 1;
      if (times > most) {
        separator = candidate;
        most = times;
      }
    }
    return separator;
  }

  private delimiterAdvice(
    subject: 'header' | 'line',
    text: string,
    ownRow: { from: number; to: number } | null,
    after: number,
  ): string | null {
    const { format } = this.options;
    const { delimiter } = this.hints;
    const separator = this.separatorIn(text);
    if (separator === null) return null;
    // A tab in a .csv, or a comma in a .tsv, read with the extension's own delimiter: the other extension reads it.
    const other = format === 'csv' ? 'tsv' : 'csv';
    if (separator === (format === 'csv' ? '\t' : ',') && delimiter === (format === 'csv' ? ',' : '\t')) {
      return csvDelimiterAdvice(subject, text, separator, { rename: renamed(this.options.fileName, other) });
    }
    const decimal =
      separator !== ',' &&
      this.hints.decimal !== ',' &&
      ((ownRow !== null && this.holdsCommaNumbers(separator, ownRow.from, ownRow.to)) ||
        this.holdsCommaNumbers(separator, after, this.text.length));
    return csvDelimiterAdvice(subject, text, separator, { decimal });
  }

  /** Whether a line in [from, to), split at `separator`, holds a number written with a comma, such as `0,25`. */
  private holdsCommaNumbers(separator: string, from: number, to: number): boolean {
    const { text } = this;
    let start = from;
    for (let lines = 0; start < to && lines < ADVICE_LINES; lines++) {
      let end = start;
      while (end < to && text.charCodeAt(end) !== NEWLINE && text.charCodeAt(end) !== RETURN) end++;
      for (const part of text.slice(start, end).split(separator)) {
        const cell = trimSpaces(part);
        if (cell.includes(',') && !Number.isNaN(numberOf(cell, COMMA, true))) return true;
      }
      // `\r\n` is one line break.
      start = end + (text.charCodeAt(end) === RETURN && text.charCodeAt(end + 1) === NEWLINE ? 2 : 1);
    }
    return false;
  }

  // --- Columns read from their cells ---

  /**
   * Note a cell that isn't empty in a column whose type comes from its cells.
   * Its type is read without the spaces quotes keep: quotes don't change a
   * cell's type.
   */
  private note(reading: ColumnReading, cell: string, line: number): void {
    reading.filled = true;
    // Once both firsts and the first kind are known, more cells can't change what's kept.
    if (reading.notNumber && reading.notBoolean && reading.first) return;
    const text = trimSpaces(cell);
    if (!Number.isNaN(numberOf(text, this.decimalCode, false))) {
      reading.first ??= 'number';
      reading.notBoolean ??= { line, cell, why: 'not-true-or-false' };
      return;
    }
    reading.notNumber ??= { line, cell, why: notANumber };
    if (booleanOf(text) >= 0) reading.first ??= 'boolean';
    else reading.notBoolean ??= { line, cell, why: 'not-true-or-false' };
  }

  /** Each column's type from its readings; the number and true/false cells converted in place. */
  private typeColumns(
    readings: ColumnReading[],
    keys: string[],
    rows: Value[],
    keptKey: (index: number) => string,
    cellOf: (row: Value, index: number) => Value,
    setCell: (row: Value, index: number, value: Value) => void,
  ): { columns: CsvColumn[]; keptAsText: Map<string, KeptAsText> } {
    const columns: CsvColumn[] = [];
    const keptAsText = new Map<string, KeptAsText>();
    readings.forEach((reading, index) => {
      const { type, kept } = typeOfReading(reading);
      columns.push({ key: keys[index], type });
      if (kept) keptAsText.set(keptKey(index), kept);
      if (type === 'String') return;
      for (const row of rows) {
        const cell = cellOf(row, index);
        if (typeof cell !== 'string') continue;
        const text = trimSpaces(cell);
        setCell(row, index, type === 'Number' ? numberValue(text, this.decimalCode) : booleanOf(text) ? TRUE : FALSE);
      }
    });
    return { columns, keptAsText };
  }

  // --- With a header ---

  /**
   * The header row just read: its names, trimmed, and how many count. The
   * nameless columns that end it (`name,x,y,,`) are optional in each row,
   * and their cells must be empty unless `columns` leaves them out.
   */
  private readHeader(): { names: string[]; named: number; line: number; start: number; end: number } {
    const names: string[] = [];
    for (let i = 0; i < this.count; i++) names.push(trimSpaces(this.cells[i] ?? ''));
    let named = names.length;
    while (named > 0 && names[named - 1] === '') named--;
    return { names, named, line: this.rowLine, start: this.rowStart, end: this.pos };
  }

  /** A row's cell count against the header's: from its named columns up to all of them. */
  private checkCount(
    header: { names: string[]; named: number; start: number; end: number },
    adviceFor: () => string | null,
  ): void {
    const { count } = this;
    if (count >= header.named && count <= header.names.length) return;
    this.failRow(csvCellsHeaderError(count, header.named, adviceFor()));
  }

  /** The advice for a header of one column, from the row at hand when it's ragged. */
  private headerAdvice(
    header: { names: string[]; named: number; end: number },
    ownRow: { from: number; to: number } | null,
  ): string | null {
    return header.named === 1 ? this.delimiterAdvice('header', header.names[0], ownRow, header.end) : null;
  }

  private readWithHeader(): CsvRead {
    const header = this.readHeader();
    const { names, named } = header;
    const failHeader = (message: string): never => {
      throw new CsvMistake(header.start, header.line, message, true);
    };
    const seen = new Map<string, number>();
    for (let i = 0; i < named; i++) {
      if (names[i] === '') failHeader(csvColumnNoNameError(i + 1));
      const before = seen.get(names[i]);
      if (before !== undefined) failHeader(csvColumnsSameNameError(before + 1, i + 1, names[i]));
      seen.set(names[i], i);
    }
    const keys = names.slice(0, named);
    const readings = keys.map(newReading);
    const rows: Value[] = [];
    const { cells, cellLines } = this;
    while (this.nextRow()) {
      this.checkCount(header, () => this.headerAdvice(header, { from: this.rowStart, to: this.rowEnd }));
      // A cell under a trailing column with no name: at the row that holds it.
      for (let i = named; i < this.count; i++) {
        if (cells[i] !== null) throw new CsvMistake(this.rowStart, this.rowLine, csvColumnNoNameError(i + 1), true);
      }
      const properties = new Map<string, Value>();
      for (let i = 0; i < named; i++) {
        const cell = cells[i];
        properties.set(keys[i], cell);
        if (cell !== null) this.note(readings[i], cell, cellLines[i]);
      }
      rows.push({ type: 'ObjectValue', properties } satisfies ObjectValue);
    }
    const { columns, keptAsText } = this.typeColumns(
      readings,
      keys,
      rows,
      (index) => keys[index],
      (row, index) => (row as ObjectValue).properties.get(keys[index]) ?? null,
      (row, index, value) => (row as ObjectValue).properties.set(keys[index], value),
    );
    return this.result(rows, columns, [], keptAsText, this.oneColumnAdvice(header, rows));
  }

  /**
   * A file that reads, but as one column holding another delimiter: the advice
   * its errors would give, for the editors. Only when its rows split at that
   * delimiter into as many parts as the header (the first 1,000 rows): a
   * column of notes whose header happens to hold a `;` reads as it should.
   */
  private oneColumnAdvice(
    header: { names: string[]; named: number; end: number },
    rows: readonly Value[],
  ): string | null {
    if (header.named !== 1) return null;
    const separator = this.separatorIn(header.names[0]);
    if (separator === null) return null;
    const parts = header.names[0].split(separator).length;
    const key = header.names[0];
    for (let i = 0; i < rows.length && i < ADVICE_LINES; i++) {
      const cell = (rows[i] as ObjectValue).properties.get(key);
      if (typeof cell !== 'string' || cell.split(separator).length !== parts) return null;
    }
    return this.headerAdvice(header, null);
  }

  private readDeclaredWithHeader(declared: DeclaredColumn[]): CsvRead {
    const header = this.readHeader();
    const { names } = header;
    const failHeader = (message: string): never => {
      throw new CsvMistake(header.start, header.line, message, true);
    };
    // The header's names, each once, in file order.
    const distinct = [...new Set(names.filter((name) => name !== ''))];
    const at: number[] = [];
    for (const { key } of declared) {
      const first = names.indexOf(key);
      if (first < 0) {
        const advice = this.headerAdvice(header, null);
        failHeader(
          csvHeaderNoColumnError(key, distinct, advice ? null : nearestName(key, distinct), advice, this.options.where),
        );
      }
      const second = names.indexOf(key, first + 1);
      if (second >= 0) failHeader(csvColumnsSameNameError(first + 1, second + 1, key));
      at.push(first);
    }
    const keys = new Set(declared.map((column) => column.key));
    const leftOut = distinct.filter((name) => !keys.has(name));
    const rows: Value[] = [];
    while (this.nextRow()) {
      this.checkCount(header, () => this.headerAdvice(header, { from: this.rowStart, to: this.rowEnd }));
      const properties = new Map<string, Value>();
      for (let k = 0; k < declared.length; k++) {
        properties.set(declared[k].key, this.declaredValue(at[k], declared[k]));
      }
      rows.push({ type: 'ObjectValue', properties } satisfies ObjectValue);
    }
    return this.result(
      rows,
      declared.map(({ key, type }) => ({ key, type })),
      leftOut,
      new Map(),
    );
  }

  // --- Without a header ---

  private readWithoutHeader(): CsvRead {
    const firstLine = this.rowLine;
    const width = this.count;
    const readings = Array.from({ length: width }, newReading);
    const rows: Value[] = [];
    const { cells, cellLines } = this;
    do {
      if (this.count !== width) this.failRow(csvCellsFirstRowError(this.count, firstLine, width));
      const elements: Value[] = cells.slice(0, width);
      for (let i = 0; i < width; i++) {
        const cell = cells[i];
        if (cell !== null) this.note(readings[i], cell, cellLines[i]);
      }
      rows.push({ type: 'ArrayValue', elements } satisfies ArrayValue);
    } while (this.nextRow());
    const { columns, keptAsText } = this.typeColumns(
      readings,
      readings.map(() => ''),
      rows,
      (index) => String(index),
      (row, index) => (row as ArrayValue).elements[index],
      (row, index, value) => {
        (row as ArrayValue).elements[index] = value;
      },
    );
    return this.result(rows, columns, [], keptAsText);
  }

  private readDeclaredWithoutHeader(declared: DeclaredColumn[]): CsvRead {
    const width = declared.length;
    // When the first row is one cell holding another delimiter, a ragged row says which.
    const firstCell = this.count === 1 ? this.cells[0] : null;
    const firstStart = this.rowStart;
    const rows: Value[] = [];
    do {
      if (this.count !== width) {
        const ownRow = { from: this.rowStart, to: this.rowEnd };
        const advice = firstCell === null ? null : this.delimiterAdvice('line', firstCell, ownRow, firstStart);
        this.failRow(csvCellsColumnsError(this.count, width, advice));
      }
      const properties = new Map<string, Value>();
      for (let k = 0; k < width; k++) properties.set(declared[k].key, this.declaredValue(k, declared[k]));
      rows.push({ type: 'ObjectValue', properties } satisfies ObjectValue);
    } while (this.nextRow());
    return this.result(
      rows,
      declared.map(({ key, type }) => ({ key, type })),
      [],
      new Map(),
    );
  }

  // --- Declared columns ---

  /**
   * The cell at `index` in the row just read, as its declared column's type;
   * a cell that doesn't fit stops the reading. A String keeps the cell as
   * written; the other types read it without the spaces quotes keep.
   */
  private declaredValue(index: number, column: DeclaredColumn): Value {
    const cell = this.cells[index];
    if (cell === null) return null;
    const { key, type } = column;
    if (type === 'String') return cell;
    const { where } = this.options;
    const text = trimSpaces(cell);
    if (type === 'Boolean') {
      const value = booleanOf(text);
      if (value < 0) {
        this.failAt(index, csvCellTypeError(text, key, type, text === '0' || text === '1' ? 'zero-one' : null, where));
      }
      return value ? TRUE : FALSE;
    }
    const value = numberOf(text, this.decimalCode, true);
    if (Number.isNaN(value)) {
      if (notANumber === 'long-number') this.failAt(index, csvCellTooLongError(text, key, where));
      const commas = this.decimalCode === DOT && text.includes(',') && !Number.isNaN(numberOf(text, COMMA, true));
      this.failAt(index, csvCellTypeError(text, key, type, commas ? 'decimal-comma' : null, where));
    }
    if (type === 'Integer' && !Number.isInteger(value)) {
      this.failAt(index, csvCellTypeError(text, key, type, 'decimals', where));
    }
    return value;
  }
}

/** Where the line holding `offset` starts. */
function lineStartOf(text: string, offset: number): number {
  let start = offset;
  while (start > 0) {
    const code = text.charCodeAt(start - 1);
    if (code === NEWLINE || code === RETURN) break;
    start--;
  }
  return start;
}

/**
 * Read a CSV or TSV file's text (any byte-order mark already dropped) with
 * the import's hints: its rows, or the first mistake in it.
 */
export function readCsv(text: string, hints: FullHints, options: CsvReadOptions): CsvReadResult {
  try {
    return new Reader(text, hints, options).read();
  } catch (caught) {
    if (!(caught instanceof CsvMistake)) throw caught;
    const { offset, line, message, wholeLine } = caught;
    const column = wholeLine ? 1 : offset - lineStartOf(text, offset) + 1;
    return { ok: false, message, line, column, offset, wholeLine };
  }
}
