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
 *   Raleway-Bold;`, in a list or in quotes). A name a program builds some
 *   other way (`font-family: ${family};`) is the program's to change. When
 *   another font file has the same name, a style that says it may mean that
 *   one, so names are left alone.
 *
 * Pure, as importEditsForMoves is: it reads sources and returns edits, each
 * tagged, so a message can say which kinds of line changed. Paths are project
 * paths (`/fonts/Raleway-Bold.ttf`).
 */
import { pathAfterMoves, relativePath } from './move-imports';
import { classifyFontSource, projectPathStem, resolveProjectPath } from './paths';
import { parseLezer } from '../parser';
import { fileKind } from '../workspace/files';

import type { SyntaxNode } from '@lezer/common';

import type { PathMove } from './move-imports';

/** One piece of text to replace. */
export interface FontTextEdit {
  /** An `@font` path (or the `const` that holds one), or a style's `font-family` name. */
  kind: 'font-path' | 'font-family';
  /** Offsets of the text replaced: a path between its quotes, a name without them. */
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
  const renamed = familyRenames(moves, fontPaths);
  const entries = files instanceof Map ? [...files.entries()] : Object.entries(files);
  const out: FileFontEdits[] = [];
  for (const [file, source] of entries) {
    if (!file.endsWith('.pathogen') || (!source.includes('@font') && renamed.size === 0)) continue;
    const fileAfter = pathAfterMoves(file, moves);
    const { tree, ast } = parseLezer(source);
    const edits: FontTextEdit[] = [];
    for (const path of fontPathStrings(tree.topNode, source)) {
      const written = source.slice(path.from + 1, path.to - 1);
      if (classifyFontSource(written).kind !== 'file') continue;
      const resolved = resolveProjectPath(written, file);
      if (!resolved.ok) continue;
      const target = pathAfterMoves(resolved.path, moves);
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
        ...at(source, path.from + 1),
      });
    }
    if (renamed.size > 0) edits.push(...familyEdits(ast, source, renamed));
    edits.sort((a, b) => a.from - b.from);
    if (edits.length > 0) out.push({ file, edits });
  }
  return out;
}

/**
 * A file's text with its font edits made. Edits made for another version of
 * the text are refused rather than written into the wrong place: each edit's
 * `written` must still be where it was.
 */
export function applyFontEdits(source: string, edits: readonly FontTextEdit[]): string {
  let text = source;
  const ordered = [...edits].sort((a, b) => b.from - a.from);
  ordered.forEach((edit, i) => {
    if (source.slice(edit.from, edit.to) !== edit.written) {
      throw new Error(
        `The text at line ${edit.line} has changed since its edit was made (expected "${edit.written}"). Make the edits again from the current text.`,
      );
    }
    const later = ordered[i - 1];
    if (later && later.from < edit.to) throw new Error(`Two font edits overlap at line ${edit.line}.`);
    text = text.slice(0, edit.from) + edit.text + text.slice(edit.to);
  });
  return text;
}

/**
 * Old family name (lower-cased) → new, for each font file a move renames.
 * A folder's move, or one that keeps the name, renames no family. A name
 * that another font file, staying or moving elsewhere, also has is left out.
 */
function familyRenames(moves: readonly PathMove[], fontPaths: readonly string[]): Map<string, string> {
  const renamed = new Map<string, string>();
  for (const move of moves) {
    if (fileKind(move.from) !== 'font') continue;
    const before = projectPathStem(move.from);
    const after = projectPathStem(move.to);
    if (before === after) continue;
    const shared = fontPaths.some(
      (path) => path !== move.from && projectPathStem(path).toLowerCase() === before.toLowerCase(),
    );
    if (!shared) renamed.set(before.toLowerCase(), after);
  }
  return renamed;
}

/**
 * The strings that hold an `@font` line's source: the line's own string, or
 * the string of the top-level `const`/`let` it names. Each once.
 */
function fontPathStrings(top: SyntaxNode, source: string): SyntaxNode[] {
  const declared = new Map<string, SyntaxNode>();
  for (let node = top.firstChild; node; node = node.nextSibling) {
    if (node.name !== 'LetDeclaration') continue;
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

/** The edits for the font-family names a style writes out that a rename changes. */
function familyEdits(ast: unknown, source: string, renamed: Map<string, string>): FontTextEdit[] {
  const edits: FontTextEdit[] = [];
  const seen = new Set<object>();
  const visit = (node: unknown): void => {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    const record = node as Record<string, unknown>;
    if (record.type === 'StyleProperty' && record.name === 'font-family') {
      edits.push(...namesIn(record, source, renamed));
      return;
    }
    for (const value of Object.values(record)) {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === 'object') visit(value);
    }
  };
  visit(ast);
  return edits;
}

/** In one `font-family` value written out, each family name a rename changes. */
function namesIn(property: Record<string, unknown>, source: string, renamed: Map<string, string>): FontTextEdit[] {
  const start = (property.valueLoc as { offset?: number } | undefined)?.offset;
  const end = property.valueEnd as number | undefined;
  if (start === undefined || end === undefined) return [];
  const value = source.slice(start, end);
  // Only a value written out: not a template, an interpolation or a variable's name.
  if (value !== property.value || /[`$]/.test(value)) return [];
  const edits: FontTextEdit[] = [];
  let tokenStart = 0;
  for (let i = 0; i <= value.length; i++) {
    if (i < value.length && value[i] !== ',') continue;
    const raw = value.slice(tokenStart, i);
    const lead = raw.length - raw.trimStart().length;
    let from = start + tokenStart + lead;
    let to = start + tokenStart + raw.trimEnd().length;
    const quote = source[from];
    if ((quote === '"' || quote === "'") && source[to - 1] === quote && to - from >= 2) {
      from++;
      to--;
    }
    const name = source.slice(from, to);
    const after = renamed.get(name.toLowerCase());
    if (after !== undefined && after !== name) {
      edits.push({ kind: 'font-family', from, to, written: name, text: after, ...at(source, from) });
    }
    tokenStart = i + 1;
  }
  return edits;
}

/** 1-based line and column of an offset. */
function at(source: string, offset: number): { line: number; column: number } {
  const before = source.slice(0, offset);
  const lineStart = before.lastIndexOf('\n') + 1;
  return { line: before.split('\n').length, column: offset - lineStart + 1 };
}
