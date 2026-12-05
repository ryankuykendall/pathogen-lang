/**
 * What the editors know of an imported SVG file (docs/svg-import.md "In the
 * editor"): which file an expression's elements come from, the line hover
 * shows for it, the ids and classes offered inside `querySelector("…")`, and
 * the underline for a selector that names one the file doesn't have.
 *
 * Everything here reads a file's summary (src/svg-file/summary.ts), never its
 * tree. The graph is passed in as data; nothing here reads a file.
 */
import { ITEM_FIRST, lookupIn, nearestKey } from './data-shapes';
import { analyzeScopes } from './scope-analysis';
import { declarationFinder, findDeclaration } from './type-inference-ast';
import { DiagnosticSeverity } from './types';
import { isSvgPath } from '../data/data-extensions';
import { dataFileOf } from '../host/load-modules';
import { resolveProjectPath } from '../host/paths';
import { fileLabel, svgNoNameWarning } from '../module-messages';
import { parseExpression } from '../parser/lezer-expression';
import { namesIn, parseSelector } from '../svg-file/selectors';
import { namedClass, namedId, svgNamedNote, svgSummaryOf } from '../svg-file/summary';
import { isSvgDocumentValue } from '../svg-file/value';

import type { Tree } from '@lezer/common';

import type { CompletionItem } from './completion';
import type { NameLookup } from './data-shapes';
import type { TextDocument } from './document';
import type { Declaration, ScopeInfo } from './scope-analysis';
import type { Diagnostic, Position } from './types';
import type { ModuleGraph } from '../host/load-modules';
import type { Expression } from '../parser/ast';
import type { SvgFileSummary, SvgNamedElement } from '../svg-file/summary';

/** An SVG file an expression's value comes from: the file as messages name it, and its summary. */
export interface SvgReach {
  /** `art/plate.svg`. */
  file: string;
  summary: SvgFileSummary;
}

/** Whether a declaration is the name of an SVG import: `plate` in `import plate from "./art/plate.svg";`. */
export function isSvgImport(decl: Declaration): boolean {
  return decl.kind === 'import' && decl.importFrom?.data === true && isSvgPath(decl.importFrom.path);
}

/** How deep the walk follows names into the expressions that declare them. */
const MAX_DEPTH = 16;

/** The methods that give elements of the file they're called on, or a list of them. */
const QUERIES: ReadonlySet<string> = new Set(['querySelector', 'querySelectorAll']);

/** Array methods that give back the same items: a list of elements stays a list of that file's elements. */
const KEEPS_ITEMS: ReadonlySet<string> = new Set(['filter', 'slice', 'reverse', 'sort']);

/** The SVG file a declared name's value comes from: the import itself, an element found in it, a list of them. */
export function svgFileOfDeclaration(decl: Declaration, graph: ModuleGraph, depth = 0): SvgReach | null {
  if (depth > MAX_DEPTH) return null;
  if (decl.kind === 'import') {
    if (!isSvgImport(decl)) return null;
    // The editors ask about the document the graph was built from (its entry).
    const resolved = resolveProjectPath(decl.importFrom!.path, graph.entry);
    const file = resolved.ok
      ? dataFileOf(graph, graph.entry, decl.importFrom!.statementFrom, resolved.path)
      : undefined;
    if (file?.format !== 'svg') return null;
    const summary = file.svg ?? (isSvgDocumentValue(file.value) ? svgSummaryOf(file.value) : null);
    return summary ? { file: fileLabel(file.path), summary } : null;
  }
  const context = decl.typeContext;
  if (!context) return null;
  const from = (expr: Expression): SvgReach | null => svgFileOfExpression(expr, lookupIn(decl.scope), graph, depth + 1);
  switch (context.kind) {
    case 'init':
      return from(context.expr);
    case 'loopElement':
      return from(context.iterable);
    case 'arrayElement':
      return from(context.expr);
    case 'blockParam': {
      const call = context.call;
      if (call.type !== 'MethodCallExpression') return null;
      const itemIndex = call.method === 'reduce' ? 1 : ITEM_FIRST.has(call.method) ? 0 : -1;
      return context.index === itemIndex ? from(call.object) : null;
    }
    default:
      return null;
  }
}

/**
 * The SVG file an expression's value comes from: the import's name
 * (`plate`), what a query on it finds (`plate.querySelector("#cuts")`), an
 * item of a list of those, and names declared from them. Null for anything
 * else: `plate.viewBox`, `el.boundingBox()`, a name that isn't from an SVG file.
 */
export function svgFileOfExpression(
  expr: Expression,
  lookup: NameLookup,
  graph: ModuleGraph,
  depth = 0,
): SvgReach | null {
  if (depth > MAX_DEPTH) return null;
  switch (expr.type) {
    case 'Identifier': {
      const decl = lookup(expr.name);
      return decl ? svgFileOfDeclaration(decl, graph, depth + 1) : null;
    }
    case 'MethodCallExpression':
      if (!QUERIES.has(expr.method) && !KEEPS_ITEMS.has(expr.method)) return null;
      return svgFileOfExpression(expr.object, lookup, graph, depth + 1);
    case 'IndexExpression':
      return svgFileOfExpression(expr.object, lookup, graph, depth + 1);
    default:
      return null;
  }
}

/** How many ids hover lists before it stops. */
const IDS_SHOWN = 12;

/** A number as hover shows it: at most two decimals, so 793.7007874015749 reads 793.7. */
const shown = (value: number): string => String(Number(value.toFixed(2)));

/**
 * What an SVG file holds, for hover on its import's name:
 * `art/plate.svg · viewBox 0 0 210 120 · 3 shapes · ids: cuts, outline`.
 * A file with no viewBox, or no ids, leaves that part out.
 */
export function describeSvgFile(reach: SvgReach): string {
  const { viewBox, shapes, ids } = reach.summary;
  const parts = [reach.file];
  if (viewBox) parts.push(`viewBox ${[viewBox.x, viewBox.y, viewBox.width, viewBox.height].map(shown).join(' ')}`);
  parts.push(`${shapes.toLocaleString('en-US')} ${shapes === 1 ? 'shape' : 'shapes'}`);
  if (ids.length > 0) {
    const listed = ids.slice(0, IDS_SHOWN).join(', ');
    parts.push(`ids: ${ids.length > IDS_SHOWN ? `${listed}, … (${ids.length.toLocaleString('en-US')} ids)` : listed}`);
  }
  return parts.join(' · ');
}

/** How far back a receiver may reach: past this, it isn't one a person wrote before a dot. */
const CHAIN_REACH = 2000;

function isNameChar(code: number): boolean {
  return (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95;
}

/**
 * The receiver that ends at offset `end` of `source`, as an expression: names,
 * dots, bracketed indexes and calls (`plate.querySelector("#cuts")`,
 * `shapes[0]`). Read backwards from `end` in place, so each call costs only
 * the receiver's length. Null when what's there isn't such a chain.
 */
export function receiverEndingAt(source: string, end: number): Expression | null {
  const limit = Math.max(0, end - CHAIN_REACH);
  // A chain is often broken before a dot, one call to a line: the space there is part of it.
  const beforeSpace = (from: number): number => {
    let at = from;
    while (at > limit && isSpace(source.charCodeAt(at - 1))) at--;
    return at;
  };
  let start = beforeSpace(end);
  const last = start;
  for (;;) {
    const closing = source.charCodeAt(start - 1);
    if (closing === 93 /* ] */ || closing === 41 /* ) */) {
      // A bracketed index or a call's arguments, balanced. Text in quotes isn't counted.
      const open = closing === 93 ? 91 : 40;
      let depth = 0;
      let at = start - 1;
      for (; at >= limit; at--) {
        const code = source.charCodeAt(at);
        if (code === 34 /* " */ || code === 39 /* ' */) {
          // Back to the quote that opens this text: the nearest one with no backslash before it.
          // Never past the limit: a stray apostrophe mustn't cost a walk to the top of the file.
          let opens = at - 1;
          while (opens >= limit && (source.charCodeAt(opens) !== code || source.charCodeAt(opens - 1) === 92)) opens--;
          if (opens < limit) return null;
          at = opens;
        } else if (code === closing) depth++;
        else if (code === open && --depth === 0) break;
      }
      if (at < limit) return null;
      start = at;
      if (closing === 93) continue;
    }
    let at = start;
    while (at > limit && isNameChar(source.charCodeAt(at - 1))) at--;
    // A name starts with a letter or `_`.
    while (at < start && source.charCodeAt(at) >= 48 && source.charCodeAt(at) <= 57) at++;
    if (at === start) break;
    start = at;
    const dot = beforeSpace(start);
    if (source.charCodeAt(dot - 1) !== 46 /* . */) break;
    start = beforeSpace(dot - 1);
  }
  const text = source.slice(start, last);
  // What begins with a bracket may be the end of something longer, written with a space before
  // the bracket (`shapes [0]`, `pick (plate)`): read alone it would be another expression, so it isn't read.
  if (text === '' || text.startsWith('(') || text.startsWith('[')) return null;
  return parseExpression(text);
}

function isSpace(code: number): boolean {
  return code === 32 || code === 9 || code === 10 || code === 13;
}

/**
 * A file's ids and classes as sets, and the near names already found for
 * misspelled ones: kept by summary, since an editor checks the same selectors
 * again on every keystroke, and a summary never changes.
 */
interface NameIndex {
  id: Set<string>;
  class: Set<string>;
  near: Map<string, string | null>;
}
const nameIndexes = new WeakMap<SvgFileSummary, NameIndex>();

function nameIndexOf(summary: SvgFileSummary): NameIndex {
  let index = nameIndexes.get(summary);
  if (!index) {
    index = { id: new Set(summary.ids), class: new Set(summary.classes), near: new Map() };
    nameIndexes.set(summary, index);
  }
  return index;
}

/**
 * How many of a file's names one pass of the underlines may compare with
 * misspelled ones. A drawing has a few hundred ids and a program a few
 * misspellings, far under this. A file with 60,000 ids and a program with a
 * thousand misspelled selectors would otherwise take a minute; past the limit
 * a warning comes without its "Did you mean", and the next pass goes on from
 * what this one found.
 */
const NEAR_NAME_BUDGET = 400_000;

/** The name of this kind a misspelled one most likely means, or null; `undefined` when the pass has no budget left to look. */
function nearName(
  index: NameIndex,
  kind: 'id' | 'class',
  name: string,
  budget: { left: number },
): string | null | undefined {
  const key = `${kind} ${name}`;
  const known = index.near.get(key);
  if (known !== undefined) return known;
  if (budget.left < index[kind].size) return undefined;
  budget.left -= index[kind].size;
  const near = nearestKey(name, index[kind]);
  index.near.set(key, near);
  return near;
}

/**
 * Inside the quotes of `querySelector("…")` or `querySelectorAll("…")`, up to
 * the cursor: the call's receiver ends at `receiverEnd`, the quote is `quote`,
 * and `typed` is the selector so far.
 */
const SELECTOR_BEFORE_CURSOR = /\.(?:querySelector|querySelectorAll)\(\s*(["'])((?:(?!\1)[^\n\\])*)$/;

/**
 * Completion inside `querySelector("…")` on an SVG file or one of its
 * elements (docs/svg-import.md "In the editor"): the file's ids as `#id` and
 * its classes as `.class`. After a `#` only ids, after a `.` only classes. An
 * id that can't be written after `#` (Figma's `Frame 1`) is offered as
 * `[id='Frame 1']`. Null when the cursor isn't in such a selector, or the
 * receiver isn't from an SVG file the graph holds.
 */
export function svgSelectorCompletions(
  textBefore: string,
  position: Position,
  document: TextDocument,
  graph: ModuleGraph | undefined,
  scopes: () => ScopeInfo,
): CompletionItem[] | null {
  if (!graph?.data?.size) return null;
  const match = SELECTOR_BEFORE_CURSOR.exec(textBefore);
  if (!match) return null;
  const receiver = receiverEndingAt(textBefore, match.index);
  if (!receiver) return null;
  const reach = svgFileOfExpression(receiver, (name) => findDeclaration(scopes(), name, position), graph);
  if (!reach) return null;

  const [, quote, typed] = match;
  // Inside `[…]`, an attribute's name or value: nothing of the file's to offer.
  if (typed.lastIndexOf('[') > typed.lastIndexOf(']')) return [];
  // What's being typed: `#outl`, `.ho`, or nothing yet. A bare word is an element's name.
  const token = /[#.]?[-\w]*$/.exec(typed)![0];
  const marked = token.startsWith('#') || token.startsWith('.');
  if (token !== '' && !marked) return [];

  const start = textBefore.length - token.length;
  const range = { start: document.positionAt(start), end: position };
  const lower = token.toLowerCase();
  const { summary } = reach;
  const items: CompletionItem[] = [];
  // The ids, then the classes, each in the file's order, as its view lists them. An editor that
  // sorts by the text (VS Code) gets the whole order; one that sorts by the two-digit rank at its
  // start and then by name (the playground's) gets the first RANKED of each kind in order.
  const offer = (item: SvgNamedElement, order: number): void => {
    const written = `${item.kind === 'id' ? '#' : '.'}${item.name}`;
    if (!written.toLowerCase().startsWith(lower)) return;
    // One with no plain way to write it (a quote or a backslash in an id, a class that can't follow a dot) isn't offered.
    if (item.selector === null) return;
    const top = item.kind === 'id' ? 9 : 9 + RANKED + 1;
    const rank = top + Math.min(order, RANKED);
    items.push({
      label: item.selector,
      kind: 'constant',
      // What it is, as the file's view says it: `group · 5 shapes`, `rect`, `4 circles`.
      detail: svgNamedNote(item),
      sortText: `${String(rank).padStart(2, '0')}${String(order).padStart(6, '0')}`,
      range,
      ...(item.selector === written ? {} : { filterText: written }),
    });
  };
  const stringQuote = quote === "'" ? "'" : '"';
  for (let i = 0; i < summary.ids.length; i++) offer(namedId(summary, i, stringQuote), i);
  for (let i = 0; i < summary.classes.length; i++) offer(namedClass(summary, i), i);
  return items;
}

/** How many ids, and how many classes, keep the file's order in an editor that ranks in two digits. */
const RANKED = 40;

/**
 * A selector that names an id or a class its SVG file doesn't have: a warning
 * at that name, with the nearest one the file has (docs/svg-import.md "In the
 * editor"). `querySelector` gives null for it, so the program still runs.
 * Only a plain string is read: one with an escape or `${…}` is left alone, and
 * so is a selector Pathogen doesn't read (the compile says why).
 */
export function svgSelectorDiagnostics(
  tree: Tree,
  source: string,
  document: TextDocument,
  graph: ModuleGraph,
): Diagnostic[] {
  const found: Diagnostic[] = [];
  // The document's scopes, read once, and its declarations by name: a lookup for every query in the file.
  let find: ReturnType<typeof declarationFinder> | null = null;
  const budget = { left: NEAR_NAME_BUDGET };
  tree.iterate({
    enter(node) {
      if (node.name !== '.') return;
      const method = node.node.nextSibling;
      const args = method?.nextSibling;
      if (method?.name !== 'Identifier' || args?.name !== 'ArgList') return;
      if (!QUERIES.has(source.slice(method.from, method.to))) return;
      const string = args.firstChild?.nextSibling;
      if (string?.name !== 'String' || string.nextSibling?.name !== ')') return;
      const written = source.slice(string.from, string.to);
      const quote = written[0];
      if (written.length < 2 || !written.endsWith(quote)) return;
      const selector = written.slice(1, -1);
      if (selector.includes('\\') || selector.includes(quote)) return;

      const receiver = receiverEndingAt(source, node.from);
      if (!receiver) return;
      const at = document.positionAt(node.from);
      find ??= declarationFinder(analyzeScopes(document));
      const declared = find;
      const reach = svgFileOfExpression(receiver, (name) => declared(name, at), graph);
      if (!reach) return;

      let names: { ids: string[]; classes: string[] };
      try {
        names = namesIn(parseSelector(selector));
      } catch {
        return;
      }
      const index = nameIndexOf(reach.summary);
      // The selector with each `[…]` blanked: a `#a` inside an attribute's value isn't where the id is written.
      let outside: string | null = null;
      const check = (kind: 'id' | 'class', name: string): void => {
        if (index[kind].has(name)) return;
        outside ??= selector.replace(/\[[^\]]*\]?/g, (part) => ' '.repeat(part.length));
        // Where the name is written; when it can't be found as written, the whole selector.
        const place = new RegExp(`\\${kind === 'id' ? '#' : '.'}${escapeForRegExp(name)}(?![-\\w])`).exec(outside);
        const from = place ? string.from + 1 + place.index : string.from;
        const to = place ? from + place[0].length : string.to;
        found.push({
          range: { start: document.positionAt(from), end: document.positionAt(to) },
          severity: DiagnosticSeverity.Warning,
          message: svgNoNameWarning(reach.file, kind, name, nearName(index, kind, name, budget) ?? null),
          source: 'pathogen-svg',
        });
      };
      for (const id of new Set(names.ids)) check('id', id);
      for (const name of new Set(names.classes)) check('class', name);
    },
  });
  return found;
}

function escapeForRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
