/**
 * Rewriting font paths and font names when files move (docs/workspace-files.md
 * "Font files" and "Renaming, moving and deleting"; note 103, answer 2).
 *
 * - Renaming or moving a font file updates the `@font` paths that name it,
 *   and a moved program's own `./` and `../` font paths, so each still
 *   reaches the same file. A path a top-level `const` holds for an `@font`
 *   line (`const bold = "./fonts/Raleway-Bold.ttf"; @font bold 700;`) is
 *   updated in the `const`.
 * - Renaming a font file also changes the family styles call it by, its file
 *   name without the extension, so the `font-family` names that say the old
 *   one are updated where a style writes them out (`font-family:
 *   Raleway-Bold;`, in a list or in quotes), in quotes when the new name
 *   needs them (`'Inter.var'`: font-family-names.ts). A name a program builds some
 *   other way (`font-family: ${family};`) is the program's to change. When
 *   another font file has the same name, a style that says it may mean that
 *   one, so names are left alone.
 *
 * Pure, as importEditsForMoves is: it reads sources and returns edits, each
 * tagged, so a message can say which kinds of line changed. Paths are project
 * paths (`/fonts/Raleway-Bold.ttf`).
 */
import { planImports } from './load-modules';
import { pathAfterMoves, relativePath } from './move-imports';
import { classifyFontSource, projectPathStem, resolveProjectPath } from './paths';
import { familyNameInStyle } from '../font-family-names';
import { parseLezer } from '../parser';
import { fileKind } from '../workspace/files';

import type { SyntaxNode } from '@lezer/common';

import type { PathMove } from './move-imports';

/** One piece of text to replace. */
export interface FontTextEdit {
  /** An `@font` path (or the `const` that holds one), or a style's `font-family` name. */
  kind: 'font-path' | 'font-family';
  /**
   * Offsets of the text replaced: a path between its quotes; a name as
   * written, its quotes included, so a rename can add or keep them and its
   * Undo give back exactly what was there.
   */
  from: number;
  to: number;
  /** What `from`..`to` holds now. */
  written: string;
  /** What replaces it. */
  text: string;
  /** 1-based position of its first character. */
  line: number;
  column: number;
}

/** The font edits in one file, named by its path before the moves. */
export interface FileFontEdits {
  file: string;
  edits: FontTextEdit[];
}

/**
 * The edits that keep every `@font` path reaching the same font file once
 * `moves` are made, and every `font-family` name a style writes out naming
 * the same file. `fontPaths` are the project's font files before the moves:
 * a font file another one shares a name with keeps its styles as they are.
 * Only files that change are listed, in the order `files` gives them, each
 * with its edits in source order.
 */
export function fontEditsForMoves(
  files: ReadonlyMap<string, string> | Readonly<Record<string, string>>,
  moves: readonly PathMove[],
  fontPaths: readonly string[] = [],
): FileFontEdits[] {
  const entries = (files instanceof Map ? [...files.entries()] : Object.entries(files)).filter(([file]) =>
    file.endsWith('.pathogen'),
  );
  const programs = new Map<string, ParsedProgram>();
  for (const [file, source] of entries) programs.set(file, readProgram(file, source));
  const renamesOf = familyRenamesByFile(programs, moves, fontPaths);
  const out: FileFontEdits[] = [];
  for (const [file, source] of entries) {
    const program = programs.get(file)!;
    const fileAfter = pathAfterMoves(file, moves);
    const at = positionsIn(source);
    const edits: FontTextEdit[] = [];
    for (const { node: path, written, resolved } of program.fontFiles) {
      const target = pathAfterMoves(resolved, moves);
      // Still reaching the same file from where this file will be: keep its spelling.
      const reached = resolveProjectPath(written, fileAfter);
      if (reached.ok && reached.path === target) continue;
      const text = written.startsWith('/') ? target : relativePath(fileAfter, target);
      edits.push({
        kind: 'font-path',
        from: path.from + 1,
        to: path.to - 1,
        written,
        text,
        ...at(path.from + 1),
      });
    }
    const renamed = renamesOf.get(file);
    if (renamed) edits.push(...familyEdits(program.ast, source, renamed, at));
    edits.sort((a, b) => a.from - b.from);
    if (edits.length > 0) out.push({ file, edits });
  }
  return out;
}

/** What a program says about fonts and the files it imports. */
interface ParsedProgram {
  ast: unknown;
  /** Its `@font` file paths (the strings that hold them), each resolved to a project path. */
  fontFiles: { node: SyntaxNode; written: string; resolved: string }[];
  /** The families its `@font` lines load by name, lower-cased. */
  byName: Set<string>;
  /** The project paths it imports. */
  imports: string[];
}

function readProgram(file: string, source: string): ParsedProgram {
  const { tree, ast } = parseLezer(source);
  const fontFiles: ParsedProgram['fontFiles'] = [];
  const byName = new Set<string>();
  for (const node of fontPathStrings(tree.topNode, source)) {
    const written = source.slice(node.from + 1, node.to - 1);
    const kind = classifyFontSource(written);
    if (kind.kind === 'family') byName.add(kind.family.toLowerCase());
    if (kind.kind !== 'file') continue;
    const resolved = resolveProjectPath(written, file);
    if (resolved.ok) fontFiles.push({ node, written, resolved: resolved.path });
  }
  const imports: string[] = [];
  for (const planned of planImports(source)) {
    const resolved = resolveProjectPath(planned.written, file);
    if (resolved.ok) imports.push(resolved.path);
  }
  return { ast, fontFiles, byName, imports };
}

/**
 * For each program, the families a move renames that it may use: a font
 * file's name changes for the programs that compile with that file, which
 * are those joined by imports to one whose `@font` line loads it. Not when
 * one of them also loads that family by name, or another font file has the
 * same name: a style that says it may mean that font.
 */
function familyRenamesByFile(
  programs: ReadonlyMap<string, ParsedProgram>,
  moves: readonly PathMove[],
  fontPaths: readonly string[],
): Map<string, Map<string, string>> {
  const out = new Map<string, Map<string, string>>();
  // Imports join programs both ways: a module's fonts reach the programs that import it, and theirs reach it.
  const joined = new Map<string, Set<string>>();
  const join = (a: string, b: string): void => {
    if (!joined.has(a)) joined.set(a, new Set());
    joined.get(a)!.add(b);
  };
  for (const [file, program] of programs) {
    for (const target of program.imports) {
      if (!programs.has(target)) continue;
      join(file, target);
      join(target, file);
    }
  }
  for (const move of moves) {
    if (fileKind(move.from) !== 'font') continue;
    const before = projectPathStem(move.from);
    const after = projectPathStem(move.to);
    const key = before.toLowerCase();
    if (before === after) continue;
    if (fontPaths.some((path) => path !== move.from && projectPathStem(path).toLowerCase() === key)) continue;
    const reached = new Set<string>();
    const queue = [...programs].filter(([, p]) => p.fontFiles.some((f) => f.resolved === move.from)).map(([f]) => f);
    for (const file of queue) reached.add(file);
    // An array's iterator also reaches the files pushed while it runs.
    for (const file of queue) {
      for (const next of joined.get(file) ?? []) {
        if (!reached.has(next)) {
          reached.add(next);
          queue.push(next);
        }
      }
    }
    if ([...reached].some((file) => programs.get(file)!.byName.has(key))) continue;
    for (const file of reached) {
      if (!out.has(file)) out.set(file, new Map());
      out.get(file)!.set(key, after);
    }
  }
  return out;
}

/**
 * A file's text with its font edits made. Edits made for another version of
 * the text are refused rather than written into the wrong place: each edit's
 * `written` must still be where it was.
 */
export function applyFontEdits(source: string, edits: readonly FontTextEdit[]): string {
  // In source order, the text between the edits and each edit's text, joined once.
  const ordered = [...edits].sort((a, b) => a.from - b.from);
  const pieces: string[] = [];
  let kept = 0;
  for (const edit of ordered) {
    if (source.slice(edit.from, edit.to) !== edit.written) {
      throw new Error(
        `The text at line ${edit.line} has changed since its edit was made (expected "${edit.written}"). Make the edits again from the current text.`,
      );
    }
    if (edit.from < kept) throw new Error(`Two font edits overlap at line ${edit.line}.`);
    pieces.push(source.slice(kept, edit.from), edit.text);
    kept = edit.to;
  }
  pieces.push(source.slice(kept));
  return pieces.join('');
}

/**
 * The strings that hold an `@font` line's source: the line's own string, or
 * the string of the top-level `const`/`let` it names. Each once.
 */
function fontPathStrings(top: SyntaxNode, source: string): SyntaxNode[] {
  const declared = new Map<string, SyntaxNode>();
  for (let child = top.firstChild; child; child = child.nextSibling) {
    // `export const bold = "…";` holds its declaration one level down.
    const node = child.name === 'ExportDeclaration' ? child.getChild('LetDeclaration') : child;
    if (node?.name !== 'LetDeclaration') continue;
    const name = node.getChild('VariableName');
    // The expression after `=`: only a string alone holds a path to move.
    let value = name?.nextSibling ?? null;
    while (value?.name === '=') value = value.nextSibling;
    if (name && value?.name === 'String') declared.set(source.slice(name.from, name.to), value);
  }
  const found = new Map<number, SyntaxNode>();
  for (let node = top.firstChild; node; node = node.nextSibling) {
    if (node.name !== 'FontDirective') continue;
    const direct = node.getChild('String');
    const named = node.getChild('Identifier');
    const string = direct ?? (named ? declared.get(source.slice(named.from, named.to)) : undefined);
    // A string not closed yet (`@font "./fo` while typing) has no path to move.
    if (string && string.to - string.from >= 2 && source[string.to - 1] === source[string.from]) {
      found.set(string.from, string);
    }
  }
  return [...found.values()].sort((a, b) => a.from - b.from);
}

/** One place fontEditsForMoves may edit: an `@font` path's text, or a `font-family` name a style writes out. */
export interface FontRef {
  kind: 'font-path' | 'font-family';
  /** Offsets of the text: a path between its quotes, a name as written, its quotes included. */
  from: number;
  to: number;
  written: string;
}

/**
 * Every place fontEditsForMoves may edit in a source, in source order: the
 * text of each `@font` line's string (once for a `const` several lines
 * name, and only once it's closed), and each `font-family` name a style
 * writes out. Each edit fontEditsForMoves returns is one of these, so an
 * editor can find an edit again among them, by its kind, its text and how
 * many alike come before it, after typing has moved it (the playground's
 * Undo of a rename).
 */
export function fontRefsIn(source: string): FontRef[] {
  const { tree, ast } = parseLezer(source);
  const refs: FontRef[] = fontPathStrings(tree.topNode, source).map((node) => ({
    kind: 'font-path',
    from: node.from + 1,
    to: node.to - 1,
    written: source.slice(node.from + 1, node.to - 1),
  }));
  forEachFamilyProperty(ast, (property) => {
    for (const name of familyNamesIn(property, source)) refs.push({ kind: 'font-family', ...name });
  });
  return refs.sort((a, b) => a.from - b.from);
}

/** The edits for the font-family names a style writes out that a rename changes. */
function familyEdits(
  ast: unknown,
  source: string,
  renamed: Map<string, string>,
  at: (offset: number) => { line: number; column: number },
): FontTextEdit[] {
  const edits: FontTextEdit[] = [];
  forEachFamilyProperty(ast, (property) => {
    for (const { from, to, written } of familyNamesIn(property, source)) {
      const after = renamed.get(unquoted(written).toLowerCase());
      if (after === undefined) continue;
      const text = familyAsWritten(written, after);
      if (text !== written) edits.push({ kind: 'font-family', from, to, written, text, ...at(from) });
    }
  });
  return edits;
}

/** A family name as written, without its quotes. */
function unquoted(written: string): string {
  const quote = written[0];
  return (quote === '"' || quote === "'") && written.length >= 2 && written.endsWith(quote)
    ? written.slice(1, -1)
    : written;
}

/**
 * The new name, written as the old one was: in its quotes when it had them,
 * and in quotes when it didn't but the new name needs them (`Raleway-Bold`
 * renamed to `Raleway.Bold.ttf` is `'Raleway.Bold'`).
 */
function familyAsWritten(written: string, name: string): string {
  return unquoted(written) === written ? familyNameInStyle(name) : `${written[0]}${name}${written[0]}`;
}

/** Each `font-family` style property in a program's AST, once. */
function forEachFamilyProperty(ast: unknown, visitProperty: (property: Record<string, unknown>) => void): void {
  const seen = new Set<object>();
  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    const record = node as Record<string, unknown>;
    if (record.type === 'StyleProperty' && record.name === 'font-family') {
      visitProperty(record);
      return;
    }
    for (const value of Object.values(record)) {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === 'object') visit(value);
    }
  };
  visit(ast);
}

/** In one `font-family` value written out, each family name, its quotes included. */
function familyNamesIn(property: Record<string, unknown>, source: string): Omit<FontRef, 'kind'>[] {
  const start = (property.valueLoc as { offset?: number } | undefined)?.offset;
  const end = property.valueEnd as number | undefined;
  if (start === undefined || end === undefined) return [];
  const value = source.slice(start, end);
  // Only a value written out: not a template, an interpolation or a variable's name.
  if (value !== property.value || /[`$]/.test(value)) return [];
  const names: Omit<FontRef, 'kind'>[] = [];
  let tokenStart = 0;
  for (let i = 0; i <= value.length; i++) {
    if (i < value.length && value[i] !== ',') continue;
    const raw = value.slice(tokenStart, i);
    const lead = raw.length - raw.trimStart().length;
    const from = start + tokenStart + lead;
    const to = start + tokenStart + raw.trimEnd().length;
    names.push({ from, to, written: source.slice(from, to) });
    tokenStart = i + 1;
  }
  return names;
}

/**
 * 1-based line and column of offsets in one source, found from its line
 * starts, read once: a rename can edit thousands of names in one file, and
 * reading the text before each one again took seconds.
 */
function positionsIn(source: string): (offset: number) => { line: number; column: number } {
  const starts = [0];
  for (let i = source.indexOf('\n'); i !== -1; i = source.indexOf('\n', i + 1)) starts.push(i + 1);
  return (offset) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (starts[mid] <= offset) low = mid;
      else high = mid - 1;
    }
    return { line: low + 1, column: offset - starts[low] + 1 };
  };
}
