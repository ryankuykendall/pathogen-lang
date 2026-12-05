// CodeMirror 6 error highlight extension — marks error lines and character positions
// Supports multiple simultaneous error highlights; a position may carry
// severity 'warning' to render with the cm-warning-* classes instead.

export interface ErrorPosition {
  line: number;
  column: number;
  severity?: 'error' | 'warning';
  /** Words shown on hover over the mark: a data file's JSON mistake, as its import would give it. */
  message?: string;
  /**
   * Where the mark ends: the line, and the column after its last character
   * (both from 1). Without them the mark is the word at `column`, or one
   * character when there's no word there.
   */
  endLine?: number;
  endColumn?: number;
  /**
   * The warnings' words at this mark, for the editor's hover box over it
   * (note 131): the box language hover uses, not the browser's own tooltip
   * that `message` gets. Every warning at the place, since one mark is drawn
   * for a place however many warnings it has.
   */
  hover?: readonly string[];
}

/** A mark's words under the pointer, and the text they're about. */
export interface MarkWords {
  words: string[];
  from: number;
  to: number;
}

/** The document, as much as the marks read. */
export interface MarkDoc {
  lines: number;
  line: (n: number) => { from: number; to: number; length: number };
  sliceString: (from: number, to: number) => string;
}

/**
 * The text a position marks, as offsets: to its `endLine` and `endColumn`
 * when it has them, else the word at its column (letters, digits and `_`), or
 * one character where there's no word. Null for a line the document doesn't
 * have, or an empty line, which has no character to mark.
 */
export function markRange(doc: MarkDoc, position: ErrorPosition): { from: number; to: number } | null {
  const { line, column, endLine, endColumn } = position;
  if (line < 1 || line > doc.lines) return null;
  const lineObj = doc.line(line);
  // The column is clamped to the line: the text may have changed since the compile.
  const col = Math.max(1, Math.min(column, lineObj.length));
  const from = lineObj.from + col - 1;
  if (endColumn !== undefined) {
    const last = doc.line(Math.max(line, Math.min(endLine ?? line, doc.lines)));
    const to = Math.min(last.from + Math.max(0, endColumn - 1), last.to);
    if (to > from) return { from, to };
  }
  // Scan forward to the end of the identifier or word.
  const lineText = doc.sliceString(lineObj.from, lineObj.to);
  let endCol = col - 1; // 0-based index into lineText
  while (endCol < lineText.length && /[a-zA-Z0-9_]/.test(lineText[endCol])) endCol++;
  const wordTo = Math.min(lineObj.from + endCol, lineObj.to);
  const to = wordTo > from ? wordTo : Math.min(from + 1, lineObj.to);
  return from < to ? { from, to } : null;
}

/**
 * The hover words of the marks at `pos`, each once, in the marks' order, with
 * the text they cover together. Null when no mark with words is there. Reads
 * the positions that are drawn (deduplicated and capped), so a box never
 * speaks for a mark that isn't on the screen.
 *
 * `side` is which side of `pos` the pointer is on, as CodeMirror's hover
 * gives it (below zero: before it; above: after it). An offset at a mark's
 * end with the pointer after it is the next character, not the mark; so is
 * its start with the pointer before it.
 */
export function markWordsAt(doc: MarkDoc, positions: ErrorPosition[], pos: number, side = 0): MarkWords | null {
  let found: MarkWords | null = null;
  for (const position of dedupeHighlightPositions(positions)) {
    if (!position.hover || position.hover.length === 0) continue;
    const range = markRange(doc, position);
    if (!range || pos < range.from || pos > range.to) continue;
    if ((pos === range.to && side > 0) || (pos === range.from && side < 0)) continue;
    found ??= { words: [], from: range.from, to: range.to };
    for (const text of position.hover) if (!found.words.includes(text)) found.words.push(text);
    found.from = Math.min(found.from, range.from);
    found.to = Math.max(found.to, range.to);
  }
  return found;
}

/**
 * Upper bound on distinct positions decorated per pass. Every position costs
 * a line decoration plus a mark, and CodeMirror nests one <span> per mark
 * that covers the same text, then recurses through the nesting. A program
 * that emits thousands of warnings at one call site (a fillet applied to
 * every glyph contour) produced thousands of identical marks on one token
 * and overflowed the call stack (field report, 2026-09-05). Positions are
 * therefore deduplicated and capped before any decoration is built.
 */
export const MAX_HIGHLIGHT_POSITIONS = 200;

/** Distinct (line, column, severity) positions in first-seen order, at most `max`. */
export function dedupeHighlightPositions(positions: ErrorPosition[], max = MAX_HIGHLIGHT_POSITIONS): ErrorPosition[] {
  const seen = new Set<string>();
  const out: ErrorPosition[] = [];
  for (const p of positions) {
    const key = `${p.line}:${p.column}:${p.severity ?? 'error'}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
    if (out.length >= max) break;
  }
  return out;
}

interface ErrorState {
  errors: ErrorPosition[];
  decorations: unknown; // Decoration.none or DecorationSet
  /**
   * The text has changed since these marks were set. They're drawn again at
   * their lines and columns until the next compile replaces them, but what
   * sits there may be other text now, so the hover box says nothing for them.
   */
  edited: boolean;
}

interface ErrorHighlightResult {
  extension: unknown[];
  setError(editorView: unknown, position: ErrorPosition): void;
  setErrors(editorView: unknown, positions: ErrorPosition[]): void;
  clearError(editorView: unknown): void;
  /** The hover words of the marks at an offset of the editor's text (markWordsAt). */
  wordsAt: (editorView: unknown, pos: number, side?: number) => MarkWords | null;
}

// The CM modules are passed in to avoid tight coupling to specific CM imports
interface StateEffectType {
  of(value: unknown): unknown;
}

interface CmStateModule {
  StateEffect: {
    define<T>(): StateEffectType;
  };
  StateField: {
    define<T>(config: {
      create(): T;
      update(state: T, tr: unknown): T;
      provide: (f: unknown) => unknown;
    }): unknown;
  };
}

interface CmViewModule {
  Decoration: {
    none: unknown;
    line: (spec: { class: string; attributes?: Record<string, string> }) => { range: (from: number) => unknown };
    mark: (spec: { class: string; attributes?: Record<string, string> }) => {
      range: (from: number, to: number) => unknown;
    };
    set(decorations: unknown[], sort?: boolean): unknown;
  };
  EditorView: {
    decorations: {
      from(field: unknown, getter: (state: unknown) => unknown): unknown;
    };
  };
}

export function errorHighlightExtension(cmStateModule: CmStateModule, cmViewModule: CmViewModule): ErrorHighlightResult {
  const { StateEffect, StateField } = cmStateModule;
  const { Decoration, EditorView } = cmViewModule;

  const setErrorsEffect = StateEffect.define<ErrorPosition[]>();
  const clearErrorEffect = StateEffect.define<null>();

  // Build decorations for a single error position
  function buildDecosForPosition(doc: MarkDoc, position: ErrorPosition, decos: unknown[]): void {
    const { line, severity = 'error', message } = position;
    if (line < 1 || line > doc.lines) return;

    const lineObj = doc.line(line);
    // A message shows on hover over the whole line too: a mistake at the end
    // of a file is placed on an empty line, which has no character to mark.
    const attributes = message !== undefined ? { attributes: { title: message } } : {};

    // Line highlight
    decos.push(Decoration.line({ class: `cm-${severity}-line`, ...attributes }).range(lineObj.from));

    // The mark itself: the position's own reach, or the word at its column.
    const range = markRange(doc, position);
    if (range) decos.push(Decoration.mark({ class: `cm-${severity}-char`, ...attributes }).range(range.from, range.to));
  }

  // Build decorations for all error positions
  function buildDecorations(doc: MarkDoc, errors: ErrorPosition[]): unknown {
    if (errors.length === 0) return Decoration.none;
    const decos: unknown[] = [];
    for (const position of dedupeHighlightPositions(errors)) buildDecosForPosition(doc, position, decos);
    return decos.length > 0 ? Decoration.set(decos, true) : Decoration.none;
  }

  const errorField = StateField.define<ErrorState>({
    create(): ErrorState {
      return { errors: [], decorations: Decoration.none, edited: false };
    },
    update(state: ErrorState, tr: { effects: Array<{ is(type: StateEffectType): boolean; value: unknown }>; docChanged: boolean; state: { doc: unknown } }): ErrorState {
      for (const effect of tr.effects) {
        if (effect.is(setErrorsEffect)) {
          const errors = effect.value as ErrorPosition[];
          return { errors, decorations: buildDecorations(tr.state.doc as MarkDoc, errors), edited: false };
        }
        if (effect.is(clearErrorEffect)) {
          return { errors: [], decorations: Decoration.none, edited: false };
        }
      }
      // On doc change, re-create decorations from stored errors to survive full doc replacement
      if (tr.docChanged && state.errors.length > 0) {
        return {
          errors: state.errors,
          decorations: buildDecorations(tr.state.doc as MarkDoc, state.errors),
          edited: true,
        };
      }
      return state;
    },
    provide: (f: unknown) => EditorView.decorations.from(f, (s: unknown) => (s as ErrorState).decorations),
  });

  return {
    extension: [errorField],
    setError(editorView: unknown, position: ErrorPosition): void {
      this.setErrors(editorView, [position]);
    },
    setErrors(editorView: unknown, positions: ErrorPosition[]): void {
      (editorView as { dispatch(spec: { effects: unknown }): void }).dispatch({ effects: (setErrorsEffect as unknown as { of(value: ErrorPosition[]): unknown }).of(positions) });
    },
    clearError(editorView: unknown): void {
      (editorView as { dispatch(spec: { effects: unknown }): void }).dispatch({ effects: (clearErrorEffect as unknown as { of(value: null): unknown }).of(null) });
    },
    wordsAt(editorView: unknown, pos: number, side = 0): MarkWords | null {
      const { state } = editorView as {
        state: { doc: MarkDoc; field: (field: unknown, require?: boolean) => ErrorState | undefined };
      };
      // An editor without the marks' field (none today) has no words; nor do marks the text has moved under.
      const held = state.field(errorField, false);
      return held && !held.edited ? markWordsAt(state.doc, held.errors, pos, side) : null;
    },
  };
}
