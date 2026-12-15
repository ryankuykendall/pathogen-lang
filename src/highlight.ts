// Browser-side syntax highlighter for Pathogen source code.
//
// Lazy-loaded by the workspace detail page (/u/:handle/:slug) on first
// expand of the "View source" disclosure. SEO crawlers and visitors
// with JS disabled see the raw <pre> emitted by the SSR worker; this
// module progressively enhances by walking the Lezer parse tree and
// wrapping each leaf in a <span class="..."> for CSS-driven coloring.
//
// Strictly smaller than dist/index.global.js because it imports only
// the Lezer parser table (and its transitive @lezer/highlight prop
// source), not the evaluator, stdlib, AST builder, or expression
// parser. Bundle size is measured via the standard build pipeline —
// keep an eye on dist/highlight.global.js after grammar changes.

import { parser as lezerParser } from './parser/pathogen.generated';

// Re-export so the workspace detail page can hand the same parser to
// CodeMirror's LRLanguage.define() without dragging in the full
// dist/index.global.js bundle (which adds the evaluator + stdlib +
// 9MB of compiler weight we don't need for read-only display).
export { lezerParser };

// Editor parser: same outer parser with the inner style-block grammar
// mounted over StyleContent (parseMixed) — structured highlighting inside
// `#{ ... }`. Small LR table; watch dist/highlight.global.js size.
export { editorParser } from './parser/editor-parser';
import { editorParser } from './parser/editor-parser';
import { colouredFunctionNameKind } from './parser/highlight';

// The tags the editor parser gives a function's and a method's name, for a
// host's highlight style to key on (see "Function names" in
// parser/highlight.ts for why a host can't use its own copies).
export { FUNCTION_NAME_TAG, METHOD_NAME_TAG } from './parser/highlight';

// A file's kind (program or module), the same call the compiler makes, and
// pathogen.json as the workspace writes it: the public page's View source shows
// several files with them (2e step 6), as the snapshots page does with the full
// bundle's (playground/utils/snapshot-viewer-files.ts).
export { isModuleSource } from './parser/module-source';
export { projectFileText as workspaceProjectFileText } from './workspace/files';
// A data file (phase 3a) by its extension, the workspace's own rule: shown with
// the braces and JSON highlighting, never read as Pathogen.
export { fileKind as workspaceFileKind } from './workspace/files';
// A CSV or TSV file (phase 3b step 7): its format, the sheet icon and the table
// highlighting, with each cell coloured as the reader reads it on its own.
// From the extension table itself: data-files.ts builds a set of every built-in name as it loads.
export { dataFormatOf } from './data/data-extensions';
export { csvCellKind } from './data/csv-reader';
export { defaultHintsOf } from './data/import-hints';

// Lookup table: Lezer grammar node names → CSS class names. Mirrors
// the semantic intent of pathogenHighlighting in src/parser/highlight.ts
// without importing the @lezer/highlight tag system at the call site.
// Add new entries here as the grammar grows; missing entries render
// as un-classed text (acceptable graceful degradation).
export const NODE_CLASS: Record<string, string> = {
  // Keywords — match the `kw<…>` macro names from pathogen.grammar.
  // tests/keyword-registry.test.ts fails if a grammar keyword is missing.
  let: 'kw',
  const: 'kw',
  fn: 'kw',
  for: 'kw',
  in: 'kw',
  if: 'kw',
  else: 'kw',
  return: 'kw',
  break: 'kw',
  continue: 'kw',
  apply: 'kw',
  layer: 'kw',
  text: 'kw',
  tspan: 'kw',
  define: 'kw',
  default: 'kw',
  calc: 'kw',
  enum: 'kw',
  switch: 'kw',
  case: 'kw',
  where: 'kw',
  ViewBox: 'kw',
  import: 'kw',
  export: 'kw',
  // Contextual (@extend) keywords: these node names exist only where the word
  // acts as a keyword; `from` or `module` used as a name stays an Identifier.
  with: 'kw',
  as: 'kw',
  from: 'kw',
  module: 'kw',
  // Block-opener keywords inside the path/style/text grammars.
  styleBlockOpen: 'kw',
  pathBlockOpen: 'kw',
  textBlockOpen: 'kw',
  fontDirectiveKw: 'kw',

  // Literals
  Number: 'num',
  String: 'str',
  ColorLiteral: 'str',
  CSSColorLiteral: 'str',
  // NOTE: template literal text runs are structural GAPS in the leaf-only
  // walk below (the lowercase template tokens are not node types), so they
  // emit with cls null — plain text. The former templateContent/Start/End
  // entries here were dead code and were removed 2026-07-26.
  BooleanLiteral: 'num',
  NullLiteral: 'num',

  // Identifiers
  Identifier: 'id',
  VariableName: 'fn',

  // Type names (layer types, enum names)
  LayerType: 'tp',

  // Operators that have named terms in the grammar
  RangeOp: 'op',
  HalfOpenRangeOp: 'op',
  // Path commands (M, L, H, V, C, S, Q, T, A, Z) read as operators in
  // the editor.
  pathCommandLetter: 'op',

  // Comments
  LineComment: 'cm',

  // Style block content: the editor parser mounts the inner style grammar
  // over StyleContent, so these are the inner grammar's node names. A
  // dashed property name (stroke-width) is ONE PropertyName token — never
  // split it. The bare StyleContent entry is the fallback for the rare
  // case where the mount is absent.
  PropertyName: 'pr',
  NumberUnit: 'num',
  StringLiteral: 'str',
  Template: 'str',
  Interp: 'str',
  StyleContent: 'str',
  StyleInterp: 'str',
};

// Anonymous-token text fallback: Lezer emits anonymous tokens (those
// declared as bare literal strings in the grammar like "=" or "+")
// with `type.name === ""`. The map above can't reach them by name, so
// we pattern-match on the slice text for short tokens. Keeps the
// bundle tiny — no regex backtracking, just direct lookup.
const ANON_OP_CLASS: Record<string, string> = {
  '+': 'op',
  '-': 'op',
  '*': 'op',
  '/': 'op',
  '%': 'op',
  '==': 'op',
  '!=': 'op',
  '<=': 'op',
  '>=': 'op',
  '<': 'op',
  '>': 'op',
  '||': 'op',
  '&&': 'op',
  '<<': 'op',
  '!': 'op',
  '=': 'op',
  '?': 'op',
  ':': 'op',
  '...': 'op',
};

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function classFor(typeName: string, text: string): string | null {
  const named = NODE_CLASS[typeName];
  if (named) return named;
  if (typeName === '' && text.length <= 3) {
    const anon = ANON_OP_CLASS[text];
    if (anon) return anon;
  }
  return null;
}

// One classified slice of source text. `cls` is null for gaps
// (whitespace between leaves) and tokens with no class mapping.
export interface HighlightToken {
  text: string;
  cls: string | null;
}

// Flat, in-order token stream covering the entire source: every
// character of `source` appears in exactly one token, in order.
function flatTokens(source: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  // Empty input: skip the walk; the cursor's behavior on an empty tree
  // is fine but the bookkeeping below assumes at least one iteration.
  if (source.length === 0) return tokens;

  // Editor parser: style-block interiors get structured tokens (property
  // names, values) instead of one opaque string blob.
  const tree = editorParser.parse(source);
  const cur = tree.cursor();
  let cursorPos = 0;

  // Leaf-only depth-first walk. The outer loop descends into the first
  // child until it hits a leaf, emits, then climbs to the next sibling
  // (or the next ancestor's sibling if no siblings remain).
  while (true) {
    while (cur.firstChild()) {
      // Descend.
    }

    // Emit any gap between the previous leaf's end and this leaf's
    // start (Lezer skips whitespace; we capture it as raw text to
    // preserve formatting).
    if (cur.from > cursorPos) {
      tokens.push({ text: source.slice(cursorPos, cur.from), cls: null });
    }

    const text = source.slice(cur.from, cur.to);
    if (text.length > 0) {
      // A function's name (the name an fn defines, a name being called) takes
      // `fn`, and a method's name being called `mt`: the tree has no node for
      // either, so the Identifier is asked.
      const kind = colouredFunctionNameKind(cur);
      tokens.push({ text, cls: kind === 'method' ? 'mt' : kind ? 'fn' : classFor(cur.type.name, text) });
    }
    cursorPos = cur.to;

    // Advance to the next leaf: try a sibling first, then climb
    // parents until one has a sibling. Run-out signals end of tree.
    while (!cur.nextSibling()) {
      if (!cur.parent()) {
        if (cursorPos < source.length) {
          tokens.push({ text: source.slice(cursorPos), cls: null });
        }
        return tokens;
      }
    }
  }
}

// Token-level API: one array per source line, tokens carrying the same
// classes highlightPathogen emits as CSS class names. Multi-line
// tokens (comments, template strings, whitespace gaps) are split at
// newlines, each piece keeping its class. Invariant:
//   lines.map(ts => ts.map(t => t.text).join('')).join('\n') === source
// Consumed by the playground's export legend to emit per-token colored
// <tspan>s.
export function highlightPathogenTokens(source: string): HighlightToken[][] {
  const lines: HighlightToken[][] = [[]];
  for (const tok of flatTokens(source)) {
    const parts = tok.text.split('\n');
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) lines.push([]);
      if (parts[i].length > 0) {
        lines[lines.length - 1].push({ text: parts[i], cls: tok.cls });
      }
    }
  }
  return lines;
}

export function highlightPathogen(source: string): string {
  const parts: string[] = [];
  for (const tok of flatTokens(source)) {
    parts.push(tok.cls ? `<span class="${tok.cls}">${escapeHtml(tok.text)}</span>` : escapeHtml(tok.text));
  }
  return parts.join('');
}
