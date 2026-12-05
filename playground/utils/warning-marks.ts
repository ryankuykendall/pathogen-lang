// A compile's warnings as the editor and the Console show them (note 131;
// docs/data-import.md and docs/svg-import.md, "In the editor"). Two kinds:
//
//   - the compile's own (a fillet that doesn't fit, a number that isn't
//     finite): made by the program as it ran, with a `[warn]` row already in
//     its log;
//   - the names the program reads that its imported files don't have (a data
//     file's key or column, an SVG file's id or class): made by the worker
//     after a compile that worked (`importWarnings`, src/compile-request.ts),
//     in the words VS Code underlines them with. They have no row of their
//     own in the log, so one is made here.
//
// Both are an underline in the file they're in, with their words in the
// editor's hover box.

import type { ErrorPosition } from './cm-error-highlight.js';
import type { ImportWarning, LogEntry } from '../types/compiler.js';

/** A compile's own warning, as much as the marks read (the library's CompileWarning). */
export interface CompileWarningLike {
  message?: string;
  line?: number;
  column?: number;
  /** The imported file it's in (`parts/gears.pathogen`); absent in the program compiled. */
  file?: string;
}

/** A name an imported file lacks (types/compiler.d.ts). */
export type ImportWarningLike = ImportWarning;

/** Both kinds, as a compile that worked leaves them. */
export interface CompileWarnings {
  compile: readonly CompileWarningLike[];
  imports: readonly ImportWarningLike[];
}

export const NO_WARNINGS: CompileWarnings = { compile: [], imports: [] };

const withoutSlash = (path: string): string => path.replace(/^\/+/, '');

/** Is a warning in the file the editor shows? One with no file is the compiled program's. */
function isIn(file: string | undefined, open: string, program: string): boolean {
  return file !== undefined ? withoutSlash(file) === open : program === open;
}

/**
 * The warning marks for the file the editor shows, `open`, after a compile of
 * `program`: one for each place, with every warning's words at that place for
 * the hover box.
 *
 * A place can have thousands of a compile's warnings (a fillet over every
 * glyph contour, at one call). Its words are each kind's first message, with
 * how many more there were like it, as the Console's row counts them
 * (`family`: the library's warningFamily, a message with its numbers taken
 * out). A name an imported file lacks is marked over the name itself.
 *
 * The names imported files lack come first: the editor draws the first 200
 * places (MAX_HIGHLIGHT_POSITIONS), and a program with more places than that
 * from its own warnings would otherwise lose every one of these.
 */
export function warningMarks(
  warnings: CompileWarnings,
  open: string | null,
  program: string,
  family: (message: string) => string = (message) => message,
): ErrorPosition[] {
  if (open === null) return [];
  const marks: ErrorPosition[] = [];
  const named: ErrorPosition[] = [];

  // A compile's own, by place, in the order they came.
  const places = new Map<string, { mark: ErrorPosition; kinds: Map<string, { first: string; count: number }> }>();
  for (const w of warnings.compile) {
    if (w.line == null || !isIn(w.file, open, program)) continue;
    const column = w.column ?? 1;
    const key = `${w.line}:${column}`;
    let place = places.get(key);
    if (!place) {
      place = { mark: { line: w.line, column, severity: 'warning' }, kinds: new Map() };
      places.set(key, place);
      marks.push(place.mark);
    }
    if (w.message === undefined) continue;
    const kind = family(w.message);
    const known = place.kinds.get(kind);
    if (known) known.count += 1;
    else place.kinds.set(kind, { first: w.message, count: 1 });
  }
  for (const { mark, kinds } of places.values()) {
    if (kinds.size === 0) continue;
    mark.hover = [...kinds.values()].map(({ first, count }) => (count > 1 ? `${first} (×${count} similar)` : first));
  }

  for (const w of warnings.imports) {
    if (!isIn(w.file, open, program)) continue;
    const reach = { endLine: w.endLine, endColumn: w.endColumn };
    // One mark a place: where a compile's own warning starts at the same character, the name's reach and both words.
    const shared = places.get(`${w.line}:${w.column}`)?.mark;
    if (shared) Object.assign(shared, reach, { hover: [...(shared.hover ?? []), w.message] });
    else named.push({ line: w.line, column: w.column, ...reach, severity: 'warning', hover: [w.message] });
  }
  return [...named, ...marks];
}

/**
 * The Console's rows for the names imported files lack: a `warn` row each, as
 * a compile's own warning has, with its line and, in a module, its file. They
 * go before the program's rows: they're known before the program runs, and a
 * loop's output doesn't bury them. Each keeps its column, so two names on one
 * line are two rows even when their messages differ only by a digit
 * (`row.col1 + row.col2`), which the Console's grouping would count as one.
 */
export function importWarningRows(warnings: readonly ImportWarningLike[]): LogEntry[] {
  return warnings.map((w) => ({
    line: w.line,
    column: w.column,
    severity: 'warn' as const,
    parts: [{ type: 'string' as const, value: `[warn] ${w.message}` }],
    ...(w.file !== undefined ? { file: withoutSlash(w.file) } : {}),
  }));
}
