import { NodeType, Parser, Tree } from '@lezer/common';
import { styleTags, tags as t } from '@lezer/highlight';

import type { Input, PartialParse, SyntaxNode, SyntaxNodeRef, TreeFragment } from '@lezer/common';

/// Space-separated keyword node names (the `kw<…>` specializations plus the
/// `with`/`as`/`from`/`module` @extend keywords). Exported so the keyword drift
/// guard can compare it against the grammar.
export const KEYWORD_NODE_NAMES =
  'define default ViewBox calc layer apply text tspan for in if else let const enum fn return break continue switch case where import export with as from module';

/// Syntax highlighting tags for the Pathogen language grammar.
/// Maps Lezer parse tree node types to CodeMirror highlight tags.
export const pathogenHighlighting = styleTags({
  // Keywords — every kw<> term in pathogen.grammar plus the @extend
  // contextual keywords (with, as, from, module). Checked by tests/keyword-registry.test.ts.
  [KEYWORD_NODE_NAMES]: t.keyword,

  // Path-command suffix clauses: corner-op and label kinds read as functions
  'CornerOpCall/Identifier LabelCall/Identifier': t.function(t.variableName),

  // Literals
  Number: t.number,
  String: t.string,
  BooleanLiteral: t.bool,
  NullLiteral: t.null,
  ColorLiteral: t.color,
  CSSColorLiteral: t.color,
  // Template literal: the composite node takes the string style; the
  // lowercase template tokens (templateContent, templateStart, …) are NOT
  // node types (Lezer lowercase rule) — styling them is dead code. Nested
  // interpolation expressions' own token styles override within their ranges.
  TemplateLiteral: t.special(t.string),

  // Path commands
  pathCommandLetter: t.operatorKeyword,

  // Layer types
  LayerType: t.typeName,

  // Identifiers
  Identifier: t.variableName,
  VariableName: t.definition(t.variableName),

  // Operators
  'RangeOp HalfOpenRangeOp': t.operator,
  '"+" "-" "*" "/" "%" "!" "==" "!=" "<=" ">=" "<" ">" "||" "&&" "<<" "=" "?" ":"': t.operator,

  // Special block delimiters
  'styleBlockOpen pathBlockOpen textBlockOpen': t.keyword,

  // Font directive
  fontDirectiveKw: t.keyword,

  // Punctuation
  '"(" ")"': t.paren,
  '"[" "]"': t.squareBracket,
  '"{" "}"': t.brace,
  '"," ";"': t.separator,
  '"."': t.derefOperator,
  '"..."': t.punctuation,

  // Style block content
  StyleContent: t.special(t.string),
  StyleInterp: t.special(t.string),

  // Comments
  LineComment: t.lineComment,

  // Structural
  'ForLoop ForEachLoop': t.controlKeyword,
  'IfStatement ElseClause': t.controlKeyword,
  'SwitchStatement CaseClause DefaultClause WhereGuard TextSwitchStatement TextCaseClause TextDefaultClause SwitchExpression CaseArm DefaultArm': t.controlKeyword,
  FunctionDefinition: t.function(t.definition(t.variableName)),
  EnumDefinition: t.definition(t.typeName),
});

// ─── Function names ────────────────────────────────────────────
//
// A function's name and a method's name each take a colour of their own
// (decided 2026-12-15 from the mockups in
// project-docs/modules-articles/verify/function-colour: "variant B").
//
// The grammar has no node for a call: `gear(3)` is an Identifier followed by
// its sibling ArgList, and `.drawTo(x)` is `"." Identifier ArgList`. styleTags
// above matches a node by its ancestors, never by its siblings, so it can't
// tell a name being called from a name being read, nor an fn's name from its
// parameters (all are FunctionDefinition/VariableName). functionNameKind looks
// at the node itself, and both highlighters ask it: the build-time one
// (src/highlight.ts) as it walks, and CodeMirror through an overlay
// (functionNameParser, mounted by editor-parser.ts).
//
// A call node in the grammar would make this a fact of the tree that every
// walker reads, and the overlay unnecessary. That is a change to the parser,
// the AST builder, the formatter and the walkers, and is on the backlog
// (project-docs/modules/backlog.md, "A call node in the grammar").

/// What an Identifier is when it names a function: the name an `fn` defines, a
/// name being called, or a method being called after a dot.
export type FunctionNameKind = 'definition' | 'call' | 'method';

/// The kind of function name `node` is, or null: a name that is read, passed,
/// declared by `let`, a parameter, or a property read after a dot. A keyword
/// (`calc`, `layer`, `text`) and a layer type (`PathLayer`) are not
/// Identifiers, so they are never function names; `Point(…)` and `Color(…)`
/// are plain calls.
export function functionNameKind(node: SyntaxNode): FunctionNameKind | null {
  if (node.name !== 'Identifier') return null;
  const parent = node.parent;
  if (parent?.name === 'VariableName') {
    const definition = parent.parent;
    const named = definition?.name === 'FunctionDefinition' && definition.getChild('VariableName')?.from === parent.from;
    return named ? 'definition' : null;
  }
  // A call has its arguments next; a method can also be called with a block
  // and no parentheses (`items.map {|item| … }`).
  const next = node.nextSibling?.name;
  const afterDot = node.prevSibling?.name === '.';
  if (next === 'ArgList') return afterDot ? 'method' : 'call';
  if (next === 'TrailingBlock' && afterDot) return 'method';
  return null;
}

/// The kinds that take the function colour.
export const COLOURED_FUNCTION_NAMES: ReadonlySet<FunctionNameKind> = new Set<FunctionNameKind>(['definition', 'call', 'method']);

/// The kind of `node` when it is a function name that takes a colour, else null.
export function colouredFunctionNameKind(node: SyntaxNodeRef): FunctionNameKind | null {
  if (node.name !== 'Identifier') return null;
  const kind = functionNameKind(node.node);
  return kind !== null && COLOURED_FUNCTION_NAMES.has(kind) ? kind : null;
}

/// Whether `node` is a function name that takes a colour (the overlay's ranges).
export function isColouredFunctionName(node: SyntaxNodeRef): boolean {
  return colouredFunctionNameKind(node) !== null;
}

/// The tags a function name and a method name take in CodeMirror.
///
/// A host that colours them must key its style on THESE objects (the library
/// exports them), not on its own `tags.function(tags.variableName)`: the
/// library bundles its own copy of @lezer/highlight, and a modified tag gets
/// its id when it is first made, so the two copies number them differently.
/// The stock styles (defaultHighlightStyle, oneDark, github) match by id, so
/// they can't be relied on for these; playground/utils/function-name-colours.ts
/// holds the style that is.
export const FUNCTION_NAME_TAG = t.function(t.variableName);
export const METHOD_NAME_TAG = t.function(t.propertyName);

const functionNamesType = NodeType.define({ id: 0, name: 'FunctionNames' });
const functionNameType = NodeType.define({
  id: 1,
  name: 'FunctionName',
  props: [styleTags({ FunctionName: FUNCTION_NAME_TAG })],
});
const methodNameType = NodeType.define({
  id: 2,
  name: 'MethodName',
  props: [styleTags({ MethodName: METHOD_NAME_TAG })],
});

/// Whether the name at `from` comes after a member dot. The overlay's parser
/// is handed ranges, not nodes, so it can't ask the tree again; the tree
/// already chose the ranges (isColouredFunctionName), and among those only a
/// method name has a single "." before it (".." is a range's operator).
function followsMemberDot(input: Input, from: number): boolean {
  let at = from;
  while (at > 0 && /\s/.test(input.read(at - 1, at))) at--;
  return at > 0 && input.read(at - 1, at) === '.' && (at < 2 || input.read(at - 2, at - 1) !== '.');
}

/// The "parser" of the function-name overlay: it is handed the ranges of the
/// function names (isColouredFunctionName picked them) and answers with a tree
/// holding one FunctionName or MethodName node over each. An overlay is
/// invisible to plain tree iteration, so everything that walks the editor's
/// tree still meets an Identifier there; only highlighting (and resolveInner)
/// enters it.
class FunctionNameParser extends Parser {
  createParse(input: Input, _fragments: readonly TreeFragment[], ranges: readonly { from: number; to: number }[]): PartialParse {
    const start = ranges[0].from;
    const end = ranges[ranges.length - 1].to;
    const tree = new Tree(
      functionNamesType,
      ranges.map((r) => new Tree(followsMemberDot(input, r.from) ? methodNameType : functionNameType, [], [], r.to - r.from)),
      ranges.map((r) => r.from - start),
      end - start,
    );
    return { parsedPos: end, stoppedAt: null, stopAt: () => undefined, advance: () => tree };
  }
}

export const functionNameParser: Parser = new FunctionNameParser();
