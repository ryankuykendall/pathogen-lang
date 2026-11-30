/**
 * An import's hints (docs/data-import.md "Hints", "Declaring the columns",
 * "A format in a module"; project-docs/modules/91-phase-3b-build-plan.md,
 * decisions 3 and 5).
 *
 * readHints reads the `{ … }` after `with`, or a format's object in a
 * module, from the syntax tree, so every mistake has a range to underline.
 * The loader and the editors share it, so the editors underline exactly what
 * a compile reports. A hint's value must be written out: a string, a number,
 * true or false, and for `columns` a list of `{ key: "…", type: … }` whose
 * types are the four column types. Nothing here runs code.
 *
 * hintsFor fills in a .csv or .tsv file's defaults, checks what only the
 * defaults make wrong, and gives the key the reader cache keeps a reading
 * under. formatObjectOf finds `export const <name> = { … }` in a module.
 * Every message is in module-messages.ts, word for word as the docs give it.
 */
import { levenshtein } from '../language-services/edit-distance';
import {
  columnKeyTextError,
  columnKeyTwiceError,
  columnPartError,
  columnShapeError,
  columnTypeQuotedError,
  columnTypeUnknownError,
  decimalIsDelimiterError,
  formatNotWrittenOutError,
  hintCharacterError,
  hintGivenTwiceError,
  hintKindError,
  hintNotWrittenOutError,
  hintSpreadError,
  hintUnknownError,
} from '../module-messages';
import { COLUMN_TYPES, isColumnTypeName } from './column-types';
import { parseStringContent } from '../parser/string-content';

import type { SyntaxNode, Tree } from '@lezer/common';

import type { ColumnTypeName } from './column-types';

/** The hints, in the order the docs list them. */
export const HINT_NAMES = ['columns', 'header', 'delimiter', 'decimal', 'skip', 'comment'] as const;

export type HintName = (typeof HINT_NAMES)[number];

export interface DeclaredColumn {
  key: string;
  type: ColumnTypeName;
}

/** The hints an import gives, as written: a hint left out isn't here. */
export interface Hints {
  columns?: DeclaredColumn[];
  header?: boolean;
  delimiter?: string;
  decimal?: '.' | ',';
  skip?: number;
  comment?: string;
}

/** What a mistake underlines, by offset in the file it's in. */
export interface HintMistake {
  from: number;
  to: number;
  message: string;
}

export interface HintsReading {
  hints: Hints;
  mistakes: HintMistake[];
  /** Where each hint's value is, for a mistake only the file's defaults reveal (hintsFor). */
  valueRanges: Partial<Record<HintName, { from: number; to: number }>>;
}

/** Every hint with its value: the ones given, and the defaults for the rest. */
export interface FullHints {
  columns: DeclaredColumn[] | null;
  header: boolean;
  delimiter: string;
  decimal: '.' | ',';
  skip: number;
  comment: string | null;
}

const HINT_SET: ReadonlySet<string> = new Set(HINT_NAMES);
const COLUMN_PARTS = ['key', 'type'] as const;

/**
 * The name a misspelled one most likely means: the nearest by edit distance,
 * ignoring case, within a third of its length (at least one edit). The same
 * reach as a data key's "Did you mean" (language-services/data-shapes.ts).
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

/** A string literal's text, read as every string in a program is (parser/string-content.ts). */
function stringText(node: SyntaxNode, source: string): string {
  return parseStringContent(source.slice(node.from, node.to));
}

/** A comment is trivia: it sits in the tree beside the nodes it's between. */
function isTrivia(node: SyntaxNode): boolean {
  return node.name === 'LineComment';
}

/** A property's name: an identifier, or a name in quotes. */
function propertyName(property: SyntaxNode, source: string): { name: string; node: SyntaxNode } | null {
  const first = property.firstChild;
  if (!first) return null;
  if (first.name === 'Identifier') return { name: source.slice(first.from, first.to), node: first };
  if (first.name === 'String') return { name: stringText(first, source), node: first };
  return null;
}

/**
 * A property's value: every node after its `:` (a call is a name then its
 * arguments, with no node around both). Null for a shorthand `{ name }`.
 */
function propertyValue(property: SyntaxNode): { nodes: SyntaxNode[]; from: number; to: number } | null {
  const nodes: SyntaxNode[] = [];
  let afterColon = false;
  for (let child = property.firstChild; child; child = child.nextSibling) {
    if (isTrivia(child)) continue;
    if (afterColon) nodes.push(child);
    else if (child.name === ':') afterColon = true;
  }
  if (nodes.length === 0) return null;
  return { nodes, from: nodes[0].from, to: nodes[nodes.length - 1].to };
}

/** A value written out: one literal, or a minus sign before a number. */
type Literal =
  | { kind: 'string'; value: string; node: SyntaxNode }
  | { kind: 'number'; value: number }
  | { kind: 'boolean'; value: boolean }
  | { kind: 'array'; node: SyntaxNode }
  | { kind: 'object'; node: SyntaxNode }
  | { kind: 'name'; name: string };

function literalOf(nodes: SyntaxNode[], source: string): Literal | null {
  if (nodes.length !== 1) return null;
  const [node] = nodes;
  switch (node.name) {
    case 'String':
      return { kind: 'string', value: stringText(node, source), node };
    case 'Number': {
      // A unit is part of the token (`2deg`): not a plain number.
      const value = Number(source.slice(node.from, node.to));
      return { kind: 'number', value };
    }
    case 'BooleanLiteral':
      return { kind: 'boolean', value: source.slice(node.from, node.to) === 'true' };
    case 'ArrayLiteral':
      return { kind: 'array', node };
    case 'ObjectLiteral':
      return { kind: 'object', node };
    case 'Identifier':
      return { kind: 'name', name: source.slice(node.from, node.to) };
    case 'UnaryExpression': {
      const [sign, operand] = [node.firstChild, node.lastChild];
      if (sign?.name === '-' && operand?.name === 'Number' && operand !== sign) {
        return { kind: 'number', value: -Number(source.slice(operand.from, operand.to)) };
      }
      return null;
    }
    default:
      return null;
  }
}

/** The elements of an array literal: each one's nodes, and any `...`. */
function elementsOf(array: SyntaxNode): SyntaxNode[] {
  const elements: SyntaxNode[] = [];
  for (let child = array.firstChild; child; child = child.nextSibling) {
    if (isTrivia(child)) continue;
    if (child.name !== '[' && child.name !== ']' && child.name !== ',') elements.push(child);
  }
  return elements;
}

/** Read the `{ … }` of an import's hints, or of a format exported from a module. */
export function readHints(object: SyntaxNode, source: string): HintsReading {
  const hints: Hints = {};
  const mistakes: HintMistake[] = [];
  const valueRanges: HintsReading['valueRanges'] = {};
  const seen = new Set<string>();
  const mistake = (from: number, to: number, message: string): void => {
    mistakes.push({ from, to, message });
  };

  for (let child = object.firstChild; child; child = child.nextSibling) {
    if (child.name === 'SpreadElement') {
      mistake(child.from, child.to, hintSpreadError(source.slice(child.from, child.to)));
      continue;
    }
    if (child.name !== 'ObjectProperty') continue;
    const named = propertyName(child, source);
    if (!named) continue;
    const { name, node: nameNode } = named;
    if (!HINT_SET.has(name)) {
      mistake(nameNode.from, nameNode.to, hintUnknownError(name, nearestName(name, HINT_NAMES), HINT_NAMES));
      continue;
    }
    const hint = name as HintName;
    if (seen.has(hint)) {
      mistake(nameNode.from, nameNode.to, hintGivenTwiceError(hint));
      continue;
    }
    seen.add(hint);
    const value = propertyValue(child);
    // `{ comment }` names a variable: not written out.
    if (!value) {
      mistake(nameNode.from, nameNode.to, hintNotWrittenOutError(hint));
      continue;
    }
    valueRanges[hint] = { from: value.from, to: value.to };
    const literal = literalOf(value.nodes, source);
    if (!literal || literal.kind === 'name') {
      mistake(value.from, value.to, hintNotWrittenOutError(hint));
      continue;
    }
    const wrongKind = (): void => mistake(value.from, value.to, hintKindError(hint));
    switch (hint) {
      case 'header':
        if (literal.kind === 'boolean') hints.header = literal.value;
        else wrongKind();
        break;
      case 'delimiter':
      case 'comment': {
        // One character: one code point, so "é" counts as one.
        if (literal.kind !== 'string' || !/^[\s\S]$/u.test(literal.value)) {
          wrongKind();
          break;
        }
        const refused = refusedCharacter(hint, literal.value);
        if (refused) mistake(value.from, value.to, refused);
        else hints[hint] = literal.value;
        break;
      }
      case 'decimal':
        if (literal.kind === 'string' && (literal.value === '.' || literal.value === ','))
          hints.decimal = literal.value;
        else wrongKind();
        break;
      case 'skip':
        if (literal.kind === 'number' && Number.isInteger(literal.value) && literal.value >= 0)
          hints.skip = literal.value;
        else wrongKind();
        break;
      case 'columns': {
        if (literal.kind !== 'array') {
          wrongKind();
          break;
        }
        const columns = readColumns(literal.node, source, mistake);
        if (columns === 'empty') wrongKind();
        else if (columns) hints.columns = columns;
        break;
      }
    }
  }

  // Hints that are each right but wrong together, at the later one's value.
  if (hints.comment !== undefined && hints.comment === hints.delimiter && valueRanges.comment) {
    mistake(valueRanges.comment.from, valueRanges.comment.to, hintCharacterError('comment', 'delimiter'));
    delete hints.comment;
  }
  if (hints.decimal !== undefined && hints.decimal === hints.delimiter && valueRanges.decimal) {
    mistake(valueRanges.decimal.from, valueRanges.decimal.to, decimalIsDelimiterError(hints.decimal));
    delete hints.decimal;
  }
  mistakes.sort((a, b) => a.from - b.from);
  return { hints, mistakes, valueRanges };
}

/** Why a character can't be the delimiter or the comment character, or null. */
function refusedCharacter(hint: 'delimiter' | 'comment', char: string): string | null {
  if (char === '"') return hintCharacterError(hint, 'double quote');
  if (char === '\n' || char === '\r') return hintCharacterError(hint, 'line break');
  if (hint === 'delimiter' && char === ' ') return hintCharacterError(hint, 'space');
  return null;
}

/**
 * The declared columns, or 'empty' for `[]`, or null when a mistake leaves
 * none to use. Each mistake is reported; a column with one is left out.
 */
function readColumns(
  array: SyntaxNode,
  source: string,
  mistake: (from: number, to: number, message: string) => void,
): DeclaredColumn[] | 'empty' | null {
  const elements = elementsOf(array);
  if (elements.length === 0) return 'empty';
  const columns: DeclaredColumn[] = [];
  const keys = new Set<string>();
  let failed = false;
  for (const element of elements) {
    if (element.name === 'SpreadElement') {
      mistake(element.from, element.to, hintNotWrittenOutError('columns'));
      failed = true;
      continue;
    }
    if (element.name !== 'ObjectLiteral') {
      mistake(element.from, element.to, columnShapeError(null));
      failed = true;
      continue;
    }
    const column = readColumn(element, source, mistake);
    if (!column) {
      failed = true;
      continue;
    }
    if (keys.has(column.key)) {
      mistake(column.keyFrom, column.keyTo, columnKeyTwiceError(column.key));
      failed = true;
      continue;
    }
    keys.add(column.key);
    columns.push({ key: column.key, type: column.type });
  }
  return failed ? null : columns;
}

function readColumn(
  object: SyntaxNode,
  source: string,
  mistake: (from: number, to: number, message: string) => void,
): (DeclaredColumn & { keyFrom: number; keyTo: number }) | null {
  let key: { value: string; from: number; to: number } | null = null;
  let type: ColumnTypeName | null = null;
  let hadKey = false;
  let hadType = false;
  let failed = false;
  // A part with another name (`name: "x"`) says what to write: no "has no key" on top.
  let misnamed = false;
  for (let child = object.firstChild; child; child = child.nextSibling) {
    if (child.name === 'SpreadElement') {
      mistake(child.from, child.to, hintNotWrittenOutError('columns'));
      failed = true;
      continue;
    }
    if (child.name !== 'ObjectProperty') continue;
    const named = propertyName(child, source);
    if (!named) continue;
    const { name, node: nameNode } = named;
    if (name !== 'key' && name !== 'type') {
      mistake(nameNode.from, nameNode.to, columnPartError(name, nearestName(name, COLUMN_PARTS)));
      failed = true;
      misnamed = true;
      continue;
    }
    // A key or type written twice: the column is read by its first, as a hint is.
    if ((name === 'key' && hadKey) || (name === 'type' && hadType)) {
      mistake(nameNode.from, nameNode.to, hintGivenTwiceError(name));
      failed = true;
      continue;
    }
    const value = propertyValue(child);
    const literal = value ? literalOf(value.nodes, source) : null;
    const at = value ?? { from: nameNode.from, to: nameNode.to };
    if (name === 'key') {
      hadKey = true;
      if (literal?.kind === 'string' && literal.value !== '') key = { value: literal.value, from: at.from, to: at.to };
      else {
        mistake(at.from, at.to, columnKeyTextError());
        failed = true;
      }
      continue;
    }
    hadType = true;
    if (literal?.kind === 'name' && isColumnTypeName(literal.name)) {
      type = literal.name;
    } else if (literal?.kind === 'string') {
      const meant = COLUMN_TYPES.find((t) => t.toLowerCase() === literal.value.toLowerCase());
      mistake(
        at.from,
        at.to,
        meant
          ? columnTypeQuotedError(meant)
          : columnTypeUnknownError(literal.value, nearestName(literal.value, COLUMN_TYPES), COLUMN_TYPES),
      );
      failed = true;
    } else {
      const written = source.slice(at.from, at.to);
      mistake(at.from, at.to, columnTypeUnknownError(written, nearestName(written, COLUMN_TYPES), COLUMN_TYPES));
      failed = true;
    }
  }
  if (!hadKey || !hadType) {
    if (!misnamed) {
      mistake(object.from, object.to, columnShapeError(!hadKey && !hadType ? 'key or type' : !hadKey ? 'key' : 'type'));
    }
    return null;
  }
  if (failed || !key || !type) return null;
  return { key: key.value, type, keyFrom: key.from, keyTo: key.to };
}

/** A file's default delimiter: a comma for .csv, a tab for .tsv. */
function defaultDelimiter(format: 'csv' | 'tsv'): string {
  return format === 'tsv' ? '\t' : ',';
}

/**
 * The key a reading is kept under: the hints that differ from the file's
 * defaults, in a fixed order; '' when all are the defaults. Columns keep
 * their order, which the rows hold.
 */
export function hintsKeyOf(full: FullHints, format: 'csv' | 'tsv'): string {
  const parts: string[] = [];
  if (full.columns) parts.push(`columns=${JSON.stringify(full.columns.map((c) => [c.key, c.type]))}`);
  if (!full.header) parts.push('header=false');
  if (full.delimiter !== defaultDelimiter(format)) parts.push(`delimiter=${JSON.stringify(full.delimiter)}`);
  if (full.decimal !== '.') parts.push(`decimal=${JSON.stringify(full.decimal)}`);
  if (full.skip !== 0) parts.push(`skip=${full.skip}`);
  if (full.comment !== null) parts.push(`comment=${JSON.stringify(full.comment)}`);
  return parts.join(';');
}

/**
 * Every hint with the file's defaults; a mistake only those defaults make
 * (decimal "," or comment "," against a .csv file's comma), with the hint it
 * belongs to; and the key a reading is kept under. Hints in another order,
 * or a hint given its default, have one key (docs/data-import.md: "count as
 * the same"); columns keep their order, which the rows hold.
 */
export function hintsFor(
  hints: Hints,
  format: 'csv' | 'tsv',
): { hints: FullHints; key: string; mistake?: string; mistakeAt?: HintName } {
  const full: FullHints = {
    columns: hints.columns ?? null,
    header: hints.header ?? true,
    delimiter: hints.delimiter ?? defaultDelimiter(format),
    decimal: hints.decimal ?? '.',
    skip: hints.skip ?? 0,
    comment: hints.comment ?? null,
  };
  const key = hintsKeyOf(full, format);
  if (hints.delimiter === undefined && full.decimal === full.delimiter) {
    return { hints: full, key, mistake: decimalIsDelimiterError(full.decimal), mistakeAt: 'decimal' };
  }
  if (hints.delimiter === undefined && full.comment === full.delimiter) {
    return { hints: full, key, mistake: hintCharacterError('comment', 'delimiter'), mistakeAt: 'comment' };
  }
  return { hints: full, key };
}

/** A CSV or TSV file's hints when no import gives any: its extension's delimiter, and every other hint's default. */
export function defaultHintsOf(format: 'csv' | 'tsv'): FullHints {
  return hintsFor({}, format).hints;
}

/**
 * The object of `export const <name> = { … }` at a module's top level, read
 * like `with { … }`; a mistake at the value when the export isn't written
 * out (a name, a call, a namespace's member); null when the module exports
 * no const of that name (the import's own check names what it does export),
 * or when the declaration doesn't parse (its parse error is the message).
 */
export function formatObjectOf(
  tree: Tree,
  source: string,
  name: string,
): { object: SyntaxNode } | { mistake: HintMistake } | null {
  for (let statement = tree.topNode.firstChild; statement; statement = statement.nextSibling) {
    if (statement.name !== 'ExportDeclaration') continue;
    const declaration = statement.getChild('LetDeclaration');
    const declared = declaration?.getChild('VariableName');
    if (!declaration || !declared || source.slice(declared.from, declared.to) !== name) continue;
    const nodes: SyntaxNode[] = [];
    let afterEquals = false;
    let ended = false;
    for (let child = declaration.firstChild; child; child = child.nextSibling) {
      if (child.type.isError) return null;
      if (isTrivia(child)) continue;
      if (child.name === ';') {
        ended = true;
        break;
      }
      if (afterEquals) nodes.push(child);
      else if (child.name === '=') afterEquals = true;
    }
    if (!ended || nodes.length === 0) return null;
    if (nodes.length === 1 && nodes[0].name === 'ObjectLiteral') return { object: nodes[0] };
    const from = nodes[0].from;
    const to = nodes[nodes.length - 1].to;
    return { mistake: { from, to, message: formatNotWrittenOutError(name) } };
  }
  return null;
}
