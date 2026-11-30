// Highlighting for CSV and TSV files (phase 3b step 7, note 98; mockups v1's
// proposal A, approved in note 90): the header bold, and each cell coloured as
// Pathogen reads it on its own, in the JSON colours: a number as a number, true
// and false as JSON's, text in quotes as a string, other text plain. So a
// postcode such as 0150, which a leading zero keeps as text, stands out plain
// among the numbers.
//
// A cell's kind is the engine's (csvCellKind, the reader's own rule), so the
// colours can't drift from what an import reads. A column's type would need
// every cell, which only a read of the whole file gives: each cell is coloured
// on its own instead, and the page never reads a data file.
//
// The cells are split as the import that reads the file splits them: the
// first reading's hints (delimiter, decimal, header, skip, comment), or the
// extension's defaults. Comment lines and the lines `skip` passes over are
// shown as comments, since the import doesn't read them.

/** What the highlighting needs of an import's hints. */
export interface CsvShape {
  delimiter: string;
  decimal: '.' | ',';
  header: boolean;
  skip: number;
  comment: string | null;
}

/** The engine's csvCellKind. */
export type CsvCellKind = (cell: string, decimal: '.' | ',') => 'number' | 'boolean' | 'empty' | 'text';

/** Where the tokenizer is, carried from line to line. */
export interface CsvTokenState {
  /** Lines begun, blank ones included: the first line is 1. */
  line: number;
  /** The header row has been read, or the file has none. */
  headerDone: boolean;
  /** The row being read is the header. */
  inHeader: boolean;
  /** Inside a quoted cell that runs on from an earlier line. */
  inQuote: boolean;
}

/** The shape of hints, picked from an import's (or the defaults'). */
export function csvShapeOf(hints: CsvShape): CsvShape {
  const { delimiter, decimal, header, skip, comment } = hints;
  return { delimiter, decimal, header, skip, comment };
}

/** A key for a shape: two shapes with one key split and colour a file alike. */
export function csvShapeKey(shape: CsvShape): string {
  return JSON.stringify([shape.delimiter, shape.decimal, shape.header, shape.skip, shape.comment]);
}

export function startCsvState(shape: CsvShape): CsvTokenState {
  return { line: 0, headerDone: !shape.header, inHeader: false, inQuote: false };
}

const QUOTE = '"';
const HEADER_STYLE = 'propertyName strong';
/** The header's delimiters: bold too, so the whole line is (mockup 1a). */
const HEADER_DELIMITER_STYLE = 'punctuation strong';

/** Where the quoted text from `from` ends: just past its closing quote, or -1 if the line ends first. `""` is one quote. */
function closingQuote(text: string, from: number): number {
  let pos = from;
  for (;;) {
    const at = text.indexOf(QUOTE, pos);
    if (at === -1) return -1;
    if (text[at + 1] !== QUOTE) return at + 1;
    pos = at + 2;
  }
}

/**
 * Whether a line holds a cell with something in it (a row of empty cells, such
 * as `,,,,`, is skipped like a blank line). A quote left open holds a line
 * break, so it's a cell too: a line of quotes, spaces and delimiters alone
 * leaves one open when its quotes are odd in number (`""` is one quote).
 */
function holdsCell(text: string, delimiter: string): boolean {
  let quotes = 0;
  for (const ch of text) {
    if (ch === QUOTE) quotes++;
    else if (ch !== ' ' && ch !== delimiter) return true;
  }
  return quotes % 2 === 1;
}

/** A line begins (the tokenizer's first call on it, or a blank line): count it, and see what it is. */
function beginLine(text: string, state: CsvTokenState, shape: CsvShape): 'note' | 'row' {
  state.line += 1;
  if (state.inQuote) return 'row';
  if (state.line <= shape.skip) return 'note';
  if (shape.comment !== null && text.startsWith(shape.comment)) return 'note';
  if (!state.headerDone && holdsCell(text, shape.delimiter)) state.inHeader = true;
  return 'row';
}

/** The style of a whole cell: the header's, or its kind's colour; null for plain. */
function cellStyle(
  cell: string,
  quoted: boolean,
  state: CsvTokenState,
  shape: CsvShape,
  kindOf: CsvCellKind,
): string | null {
  if (state.inHeader) return HEADER_STYLE;
  const kind = kindOf(cell, shape.decimal);
  if (kind === 'number') return 'number';
  if (kind === 'boolean') return 'bool';
  return kind === 'text' && quoted ? 'string' : null;
}

/**
 * The token at `pos` in a line of a CSV file: where it ends, and its style
 * (null for plain). `state` is moved on: call it from the line's start to its
 * end, and `blankCsvLine` for an empty line.
 */
export function nextCsvToken(
  text: string,
  pos: number,
  state: CsvTokenState,
  shape: CsvShape,
  kindOf: CsvCellKind,
): { end: number; style: string | null } {
  const token = ((): { end: number; style: string | null } => {
    if (pos === 0 && beginLine(text, state, shape) === 'note') return { end: text.length, style: 'comment' };
    // The rest of a quoted cell begun on an earlier line: text, with a line break in it.
    if (state.inQuote) {
      const end = closingQuote(text, pos);
      if (end !== -1) state.inQuote = false;
      return { end: end === -1 ? text.length : end, style: state.inHeader ? HEADER_STYLE : 'string' };
    }
    if (text.startsWith(shape.delimiter, pos)) {
      return { end: pos + shape.delimiter.length, style: state.inHeader ? HEADER_DELIMITER_STYLE : 'punctuation' };
    }
    let start = pos;
    while (text[start] === ' ') start++;
    if (start > pos) return { end: start, style: null };
    if (text[pos] === QUOTE) {
      const end = closingQuote(text, pos + 1);
      if (end === -1) {
        state.inQuote = true;
        return { end: text.length, style: state.inHeader ? HEADER_STYLE : 'string' };
      }
      const cell = text.slice(pos + 1, end - 1).replaceAll('""', QUOTE);
      return { end, style: cellStyle(cell, true, state, shape, kindOf) };
    }
    let end = pos;
    while (end < text.length && !text.startsWith(shape.delimiter, end)) end++;
    return { end, style: cellStyle(text.slice(pos, end), false, state, shape, kindOf) };
  })();
  // The row ends with its line, unless a quoted cell runs on.
  if (token.end >= text.length && !state.inQuote && state.inHeader) {
    state.inHeader = false;
    state.headerDone = true;
  }
  return token;
}

/** An empty line: counted (skip counts every line), and the end of the header if it was one. */
export function blankCsvLine(state: CsvTokenState, shape: CsvShape): void {
  beginLine('', state, shape);
}

/** The parts of the engine (window.PathogenLang) the table highlighting needs; each may be missing from an older library. */
export interface CsvEngine {
  dataFormatOf?: (path: string) => string | null;
  csvCellKind?: CsvCellKind;
  defaultHintsOf?: (format: 'csv' | 'tsv') => CsvShape;
}

/**
 * How to highlight the data file at `path` as a table: its extension's
 * defaults and the engine's cell rule. Null for a JSON file, or with a
 * library too old to say, which keeps the JSON highlighting it had before.
 */
export function tableHighlighting(
  path: string,
  engine: CsvEngine | undefined = (globalThis as { PathogenLang?: CsvEngine }).PathogenLang,
): { format: 'csv' | 'tsv'; defaults: CsvShape; kindOf: CsvCellKind } | null {
  const format = engine?.dataFormatOf?.(path);
  if (format !== 'csv' && format !== 'tsv') return null;
  if (typeof engine?.csvCellKind !== 'function' || typeof engine.defaultHintsOf !== 'function') return null;
  return { format, defaults: csvShapeOf(engine.defaultHintsOf(format)), kindOf: engine.csvCellKind };
}

/** The parts of @codemirror/language's StreamLanguage this needs. */
export interface CsvStreamLanguageModule {
  StreamLanguage: {
    define: (spec: {
      name: string;
      startState: () => CsvTokenState;
      token: (stream: { string: string; pos: number }, state: CsvTokenState) => string | null;
      blankLine: (state: CsvTokenState) => void;
    }) => unknown;
  };
}

const shapeKeys = new WeakMap<object, string>();

/** A CodeMirror language for a CSV file read with `shape`, from the editor's own @codemirror/language. */
export function csvLanguage(language: CsvStreamLanguageModule, shape: CsvShape, kindOf: CsvCellKind): unknown {
  const fixed = csvShapeOf(shape);
  const defined = language.StreamLanguage.define({
    name: 'csv',
    startState: () => startCsvState(fixed),
    token(stream, state) {
      const { end, style } = nextCsvToken(stream.string, stream.pos, state, fixed, kindOf);
      stream.pos = end;
      return style;
    },
    blankLine: (state) => blankCsvLine(state, fixed),
  });
  if (typeof defined === 'object' && defined !== null) shapeKeys.set(defined, csvShapeKey(fixed));
  return defined;
}

/** The shape a language from csvLanguage splits with, as its key; null for any other extension. */
export function csvLanguageShapeKey(extension: unknown): string | null {
  return typeof extension === 'object' && extension !== null ? (shapeKeys.get(extension) ?? null) : null;
}
