import { BUILTIN_NAMES } from '../builtin-names';
import { parseLezer } from '../parser';
import { parser as styleParser } from '../parser/style.generated';
import { parseExpressionAtOffset } from '../parser/lezer-expression';
import { bindingNodesAt } from '../parser/reserved-bindings';
import { CALLBACK_METHODS } from '../callback-methods';

import type { Tree } from '@lezer/common';
import type { TextDocument } from './document';
import type { Range } from './types';
import type {
  Program,
  Statement,
  Expression,
  CasePattern,
  SourceLocation,
  FunctionCall,
  MethodCallExpression,
  LambdaExpression,
  PathArg,
  StyleBlockLiteral,
} from '../parser/ast';

// --- Built-in names that are always in scope ---
// The one table the parser, the evaluator and the language services share
// (builtin-names.ts), derived from the runtime's registries — a new
// constructor, enum or stdlib function is a builtin here the moment it
// exists.

// --- Types ---

export type DeclarationKind = 'variable' | 'function' | 'parameter' | 'loopVar' | 'enum' | 'blockParam' | 'import';

/**
 * How a declared name gets its value — the AST context type inference needs.
 * Carried on the Declaration so inference works on real expression nodes
 * instead of regex probes over source text (regex-audit Phase 5b).
 */
export type DeclTypeContext =
  /** let x = expr; */
  | { kind: 'init'; expr: Expression }
  /** let [a, b] = expr; — binding at position `index` */
  | { kind: 'arrayElement'; expr: Expression; index: number }
  /** let { key: a } = expr; — binding of property `key` */
  | { kind: 'objectProp'; expr: Expression; key: string }
  /** for (x in iterable) / for ([x, i] in iterable) — the element binding */
  | { kind: 'loopElement'; iterable: Expression }
  /** for (i in 0..10) counter, or the index binding of for ([x, i] in arr) — always a number */
  | { kind: 'loopIndex' }
  /** {|p| ...} trailing-block param at position `index` of a call */
  | { kind: 'blockParam'; call: FunctionCall | MethodCallExpression; index: number }
  /** {|p| ...} lambda-literal param at position `index` — no owning call, so
   *  the param type is uninferable (documented in the hover binding matrix),
   *  UNLESS the literal is the right operand of a `<<` worker application —
   *  those bind as blockParam of the owning builtin call instead. */
  | { kind: 'lambdaParam'; lambda: LambdaExpression; index: number };

export interface Declaration {
  name: string;
  kind: DeclarationKind;
  range: Range;
  scope: Scope;
  /** AST context for type inference; absent when the value is uninferable (fn params, enums, rest bindings) */
  typeContext?: DeclTypeContext;
  /** Declared with `const`: never assigned again (semantic tokens add `readonly`) */
  isConst?: boolean;
  /** Marked `export` (docs/modules.md "Exporting"). */
  exported?: true;
  /** A fn's parameter names, in order. */
  params?: string[];
  /** An enum's member names, in order. */
  members?: string[];
  /**
   * An imported name: the path as written in the import, and the name the
   * other file exports. No `name` for `* as`, which names the whole file, or
   * for a data import (`data: true`), which names a data file's content. A
   * data import's `statementFrom` is where its statement starts, which with
   * its file says which reading of the data it is (ModuleGraph.dataKeys).
   */
  importFrom?: { path: string; name?: string; data?: true; statementFrom?: number };
}

export interface Reference {
  name: string;
  range: Range;
  declaration: Declaration | null;
  isBuiltin: boolean;
  /**
   * Set when the reference sits inside a style-block value (`${ fill: c; }`).
   * These references carry FULL-WIDTH ranges (end > start, exact extents from
   * the inner style parser) unlike ordinary references, whose ranges are
   * zero-width and consumed via line-scan heuristics. `end > start` is the
   * discriminator consumers branch on.
   */
  inStyleValue?: true;
  /**
   * Set when the reference is the desugared value of a shorthand object
   * property (`{ x }` for `{ x: x }`). Rename must expand the shorthand
   * (`{ x: newName }`) instead of replacing the span, which would silently
   * rename the property key too.
   */
  inShorthandProperty?: true;
}

export interface Scope {
  parent: Scope | null;
  declarations: Map<string, Declaration>;
  children: Scope[];
}

export interface ScopeInfo {
  root: Scope;
  declarations: Declaration[];
  references: Reference[];
  /** The Lezer tree the analysis came from (exact name positions are read from it on demand). */
  tree?: Tree;
}

/** Collector passed through the walk to accumulate declarations and references. */
interface Collector {
  decls: Declaration[];
  refs: Reference[];
  /** Full source + document — style-block value sub-parsing needs exact offsets. */
  source: string;
  document: TextDocument;
  /**
   * Bodies that run when called — fn and lambda bodies — walked at the end of
   * the statement list they appear in, so a name declared later in that list
   * resolves (names are lexical: the body runs after those declarations).
   * Null outside a statement list: walk at once.
   */
  deferred: (() => void)[] | null;
}

function defer(col: Collector, walk: () => void): void {
  if (col.deferred) col.deferred.push(walk);
  else walk();
}

// --- Analysis ---

export function analyzeScopes(document: TextDocument): ScopeInfo {
  const source = document.getText();

  // Lenient parse: Lezer's error recovery + the lenient AST builder keep the
  // scope tree usable while the user is mid-keystroke (an unterminated `vo.`
  // must not blank out completions/hover for the whole document). Strict
  // errors stay the diagnostics engine's job.
  let ast: Program;
  let tree: Tree;
  try {
    ({ ast, tree } = parseLezer(source));
  } catch {
    return { root: mkScope(null), declarations: [], references: [] };
  }

  const col: Collector = { decls: [], refs: [], source, document, deferred: null };
  const rootScope = mkScope(null);

  walkStatements(ast.body, rootScope, col);

  return { root: rootScope, declarations: col.decls, references: col.refs, tree };
}

// --- Exact name positions ---

/** Where a declaration's name is written; `shorthand` for `{ min }`, whose key is the same text. */
export interface DeclarationName {
  range: Range;
  shorthand: boolean;
}

const declarationNames = new WeakMap<ScopeInfo, Map<Declaration, DeclarationName>>();

/**
 * The exact position of each declaration's name. Declarations carry the
 * position of the statement that makes them (`let`, `fn`, the lambda, the
 * call with the trailing block); the name is the first binding of that name
 * the parse tree has at or after it that no earlier declaration took.
 * Computed once per analysis, on demand (rename and its quick fix).
 */
export function declarationName(info: ScopeInfo, decl: Declaration, document: TextDocument): DeclarationName | null {
  let names = declarationNames.get(info);
  if (!names) {
    names = computeDeclarationNames(info, document);
    declarationNames.set(info, names);
  }
  return names.get(decl) ?? null;
}

function computeDeclarationNames(info: ScopeInfo, document: TextDocument): Map<Declaration, DeclarationName> {
  const out = new Map<Declaration, DeclarationName>();
  if (!info.tree) return out;
  const source = document.getText();
  const byName = new Map<string, Array<{ from: number; to: number; shorthand: boolean; taken: boolean }>>();
  const cursor = info.tree.cursor();
  do {
    for (const b of bindingNodesAt(cursor)) {
      const name = source.slice(b.node.from, b.node.to);
      let list = byName.get(name);
      if (!list) byName.set(name, (list = []));
      list.push({ from: b.node.from, to: b.node.to, shorthand: b.shorthand, taken: false });
    }
  } while (cursor.next());
  for (const list of byName.values()) list.sort((a, b) => a.from - b.from);

  const ordered = info.declarations
    .map((decl, index) => ({ decl, index, anchor: document.offsetAt(decl.range.start) }))
    .sort((a, b) => a.anchor - b.anchor || a.index - b.index);
  for (const { decl, anchor } of ordered) {
    const list = byName.get(decl.name);
    const hit = list?.find((n) => !n.taken && n.from >= anchor);
    if (!hit) continue;
    hit.taken = true;
    out.set(decl, {
      range: { start: document.positionAt(hit.from), end: document.positionAt(hit.to) },
      shorthand: hit.shorthand,
    });
  }
  return out;
}

// --- Scope helpers ---

function mkScope(parent: Scope | null): Scope {
  const scope: Scope = { parent, declarations: new Map(), children: [] };
  if (parent) parent.children.push(scope);
  return scope;
}

function addDecl(
  scope: Scope,
  name: string,
  kind: DeclarationKind,
  loc: SourceLocation | undefined,
  col: Collector,
  typeContext?: DeclTypeContext,
): Declaration {
  const range = locToRange(loc);
  const decl: Declaration = { name, kind, range, scope, ...(typeContext ? { typeContext } : {}) };
  scope.declarations.set(name, decl);
  col.decls.push(decl);
  return decl;
}

function resolveId(name: string, loc: SourceLocation | undefined, scope: Scope, col: Collector): void {
  const range = locToRange(loc);
  let current: Scope | null = scope;
  while (current) {
    if (current.declarations.has(name)) {
      col.refs.push({ name, range, declaration: current.declarations.get(name)!, isBuiltin: false });
      return;
    }
    current = current.parent;
  }
  col.refs.push({ name, range, declaration: null, isBuiltin: BUILTIN_NAMES.has(name) });
}

// --- Statement walking ---

function walkStatements(stmts: Statement[], scope: Scope, col: Collector): void {
  const outer = col.deferred;
  const queue: (() => void)[] = [];
  col.deferred = queue;
  for (const stmt of stmts) walkStatement(stmt, scope, col);
  // fn and lambda bodies, now that every name this list declares exists
  for (const walk of queue) walk();
  col.deferred = outer;
}

function walkStatement(stmt: Statement, scope: Scope, col: Collector): void {
  switch (stmt.type) {
    case 'LetDeclaration': {
      // Walk value first (before name is in scope)
      walkExpr(stmt.value, scope, col);
      // Bind names; a `const` marks each one (semantic tokens show it readonly).
      const bind = (name: string, typeContext?: DeclTypeContext): void => {
        const decl = addDecl(scope, name, 'variable', stmt.loc, col, typeContext);
        if (stmt.kind === 'const') decl.isConst = true;
        if (stmt.exported) decl.exported = true;
      };
      if (stmt.pattern) {
        if (stmt.pattern.type === 'ArrayDestructuringPattern') {
          stmt.pattern.elements.forEach((elem, index) =>
            bind(elem, { kind: 'arrayElement', expr: stmt.value, index }),
          );
          if (stmt.pattern.rest) bind(stmt.pattern.rest);
        } else if (stmt.pattern.type === 'ObjectDestructuringPattern') {
          for (const prop of stmt.pattern.properties) {
            bind(prop.alias || prop.key, { kind: 'objectProp', expr: stmt.value, key: prop.key });
          }
          if (stmt.pattern.rest) bind(stmt.pattern.rest);
        }
      } else {
        bind(stmt.name, { kind: 'init', expr: stmt.value });
      }
      break;
    }
    case 'AssignmentStatement':
      walkExpr(stmt.value, scope, col);
      resolveId(stmt.name, stmt.loc, scope, col);
      break;
    case 'FunctionDefinition': {
      const fnDecl = addDecl(scope, stmt.name, 'function', stmt.loc, col);
      fnDecl.params = stmt.params;
      if (stmt.exported) fnDecl.exported = true;
      const fnScope = mkScope(scope);
      for (const p of stmt.params) addDecl(fnScope, p, 'parameter', stmt.loc, col);
      defer(col, () => walkStatements(stmt.body, fnScope, col));
      break;
    }
    case 'EnumDefinition': {
      const enumDecl = addDecl(scope, stmt.name, 'enum', stmt.loc, col);
      enumDecl.members = stmt.members.map((m) => m.name);
      if (stmt.exported) enumDecl.exported = true;
      for (const m of stmt.members) {
        if (m.value) walkExpr(m.value, scope, col);
      }
      break;
    }
    case 'ForLoop': {
      walkExpr(stmt.start, scope, col);
      walkExpr(stmt.end, scope, col);
      const loopScope = mkScope(scope);
      addDecl(loopScope, stmt.variable, 'loopVar', stmt.loc, col, { kind: 'loopIndex' });
      walkStatements(stmt.body, loopScope, col);
      break;
    }
    case 'ForEachLoop': {
      walkExpr(stmt.iterable, scope, col);
      const eachScope = mkScope(scope);
      addDecl(eachScope, stmt.variable, 'loopVar', stmt.loc, col, { kind: 'loopElement', iterable: stmt.iterable });
      if (stmt.indexVariable) addDecl(eachScope, stmt.indexVariable, 'loopVar', stmt.loc, col, { kind: 'loopIndex' });
      walkStatements(stmt.body, eachScope, col);
      break;
    }
    case 'IfStatement': {
      walkExpr(stmt.condition, scope, col);
      const thenScope = mkScope(scope);
      walkStatements(stmt.consequent, thenScope, col);
      if (stmt.alternate) {
        const elseScope = mkScope(scope);
        walkStatements(stmt.alternate, elseScope, col);
      }
      break;
    }
    case 'SwitchStatement': {
      // Discriminant resolves in the enclosing scope; every clause gets its
      // own child scope so destructuring bindings from one case are invisible
      // to its siblings (mirrors IfStatement's then/else split).
      walkExpr(stmt.discriminant, scope, col);
      for (const c of stmt.cases) {
        const caseScope = mkScope(scope);
        // Comma alternatives must bind the same NAMES (builder-enforced) but
        // may bind them from different positions or keys (`case [px, py],
        // [py, px]`, `case {radius: r}, {size: r}`). Only the alternative
        // that matches at runtime decides where a name comes from, so with
        // several alternatives the bindings carry no type context rather
        // than the last alternative's (which would be wrong for the rest).
        const withTypeContext = c.patterns.length === 1;
        for (const pattern of c.patterns) {
          walkCasePattern(pattern, stmt.discriminant, c.loc, caseScope, col, withTypeContext);
        }
        // Guard runs after the pattern binds, so it sees the bound names.
        if (c.guard) walkExpr(c.guard, caseScope, col);
        walkStatements(c.body, caseScope, col);
      }
      if (stmt.defaultCase) {
        const defaultScope = mkScope(scope);
        walkStatements(stmt.defaultCase.body, defaultScope, col);
      }
      break;
    }
    case 'LayerApplyBlock': {
      walkExpr(stmt.layerName, scope, col);
      const blockScope = mkScope(scope);
      walkStatements(stmt.body, blockScope, col);
      break;
    }
    case 'LayerDefinition':
      walkExpr(stmt.name, scope, col);
      walkExpr(stmt.styleExpr, scope, col);
      break;
    case 'ViewBoxDefinition':
      walkExpr(stmt.originX, scope, col);
      walkExpr(stmt.originY, scope, col);
      walkExpr(stmt.width, scope, col);
      walkExpr(stmt.height, scope, col);
      break;
    case 'PathCommand':
      for (const arg of stmt.args) walkPathArg(arg, scope, col);
      break;
    case 'ExpressionStatement':
      walkExpr(stmt.expression, scope, col);
      break;
    case 'ReturnStatement':
      walkExpr(stmt.value, scope, col);
      break;
    case 'BreakStatement':
    case 'ContinueStatement':
      // No child expressions or declarations
      break;
    case 'TextStatement':
      walkExpr(stmt.x, scope, col);
      walkExpr(stmt.y, scope, col);
      if (stmt.rotation) walkExpr(stmt.rotation, scope, col);
      if (stmt.styles) walkExpr(stmt.styles, scope, col);
      if (stmt.content) walkExpr(stmt.content, scope, col);
      if (stmt.body) for (const item of stmt.body) walkStatement(item as Statement, scope, col);
      break;
    case 'IndexedAssignmentStatement':
      walkExpr(stmt.object, scope, col);
      walkExpr(stmt.index, scope, col);
      walkExpr(stmt.value, scope, col);
      break;
    case 'MemberAssignmentStatement':
      walkExpr(stmt.object, scope, col);
      walkExpr(stmt.value, scope, col);
      break;
    case 'ImportDeclaration': {
      // Each imported name is declared here, fixed like a const (docs/modules.md).
      // What it holds lives in the other file: nothing here reads that file, but
      // the declaration says where to look (module-exports.ts reads it there).
      const bindImport = (name: string, loc: SourceLocation | undefined, imported?: string): void => {
        const decl = addDecl(scope, name, 'import', loc ?? stmt.loc, col);
        decl.isConst = true;
        decl.importFrom = imported === undefined ? { path: stmt.source } : { path: stmt.source, name: imported };
      };
      if (stmt.namespace) bindImport(stmt.namespace.local, stmt.namespace.loc);
      for (const spec of stmt.specifiers) bindImport(spec.local, spec.localLoc, spec.imported);
      if (stmt.defaultImport) {
        // A data file's content (docs/data-import.md): no name in another file stands behind it.
        const decl = addDecl(scope, stmt.defaultImport.local, 'import', stmt.defaultImport.loc ?? stmt.loc, col);
        decl.isConst = true;
        decl.importFrom = {
          path: stmt.source,
          data: true,
          ...(stmt.loc ? { statementFrom: stmt.loc.offset } : {}),
        };
      }
      // `with partsFormat` uses the import that brings the format in, which can
      // come later among the imports: resolved once every import is declared.
      // A `with { … }` object is never walked: it isn't code that runs, and its
      // hints have their own checks (readHints), so a name in it isn't an
      // undefined variable on top of "needs its value written out".
      const hints = stmt.hints;
      if (hints?.kind === 'format') defer(col, () => resolveId(hints.name, hints.nameLoc, scope, col));
      break;
    }
    case 'Comment':
    case 'FontDirective':
    case 'ModuleHeader':
      break;
  }
}

// --- Case pattern walking ---

/**
 * Value/range patterns are expressions resolved in the case scope;
 * destructuring patterns declare bindings there with the same type-context
 * metadata `let` destructuring records (the discriminant plays the role of
 * the initializer), so hover / inlay type inference works on bound names.
 */
function walkCasePattern(
  pattern: CasePattern,
  discriminant: Expression,
  loc: SourceLocation | undefined,
  scope: Scope,
  col: Collector,
  withTypeContext: boolean,
): void {
  switch (pattern.type) {
    case 'ValuePattern':
      walkExpr(pattern.value, scope, col);
      break;
    case 'RangePattern':
      if (pattern.start) walkExpr(pattern.start, scope, col);
      if (pattern.end) walkExpr(pattern.end, scope, col);
      break;
    case 'ArrayDestructuringPattern':
      pattern.elements.forEach((elem, index) =>
        addDecl(
          scope, elem, 'variable', pattern.loc ?? loc, col,
          withTypeContext ? { kind: 'arrayElement', expr: discriminant, index } : undefined,
        ),
      );
      if (pattern.rest) addDecl(scope, pattern.rest, 'variable', pattern.loc ?? loc, col);
      break;
    case 'ObjectDestructuringPattern':
      for (const prop of pattern.properties) {
        addDecl(
          scope, prop.alias || prop.key, 'variable', pattern.loc ?? loc, col,
          withTypeContext ? { kind: 'objectProp', expr: discriminant, key: prop.key } : undefined,
        );
      }
      if (pattern.rest) addDecl(scope, pattern.rest, 'variable', pattern.loc ?? loc, col);
      break;
  }
}

// --- Path arg walking ---

function walkPathArg(arg: PathArg, scope: Scope, col: Collector): void {
  switch (arg.type) {
    case 'Identifier':
      resolveId(arg.name, arg.loc, scope, col);
      break;
    case 'CalcExpression':
      walkExpr(arg.expression, scope, col);
      break;
    case 'FunctionCall':
      walkFnCall(arg, scope, col);
      break;
    case 'MemberExpression':
      walkExpr(arg, scope, col);
      break;
    case 'IndexExpression':
      walkExpr(arg.object, scope, col);
      walkExpr(arg.index, scope, col);
      break;
    case 'MethodCallExpression':
      walkMethodCall(arg, scope, col);
      break;
    case 'NumberLiteral':
    case 'BooleanLiteral':
      break;
  }
}

// --- Expression walking ---

function walkExpr(expr: Expression, scope: Scope, col: Collector): void {
  switch (expr.type) {
    case 'Identifier':
      resolveId(expr.name, expr.loc, scope, col);
      break;
    case 'FunctionCall':
      walkFnCall(expr, scope, col);
      break;
    case 'MethodCallExpression':
      walkMethodCall(expr, scope, col);
      break;
    case 'LambdaExpression': {
      // Lambda literal: params bind inside a fresh scope, like block params.
      const lambdaScope = mkScope(scope);
      expr.params.forEach((p, index) =>
        addDecl(lambdaScope, p, 'blockParam', expr.loc, col, { kind: 'lambdaParam', lambda: expr, index }),
      );
      defer(col, () => walkStatements(expr.body, lambdaScope, col));
      break;
    }
    case 'MemberExpression':
      walkExpr(expr.object, scope, col);
      break;
    case 'IndexExpression':
      walkExpr(expr.object, scope, col);
      walkExpr(expr.index, scope, col);
      break;
    case 'BinaryExpression':
      walkExpr(expr.left, scope, col);
      // << worker application: a lambda literal applied to a callback builtin
      // (arr.map() << {|v| ...}) HAS an owning call site — bind its params as
      // blockParam of that call so inferBlockParam types them exactly like
      // trailing-block params (go/pb member completions + hover).
      if (
        expr.operator === '<<' &&
        expr.right.type === 'LambdaExpression' &&
        expr.left.type === 'MethodCallExpression' &&
        !expr.left.block &&
        CALLBACK_METHODS.has(expr.left.method)
      ) {
        const lambda = expr.right;
        const owningCall = expr.left;
        const lambdaScope = mkScope(scope);
        lambda.params.forEach((p, index) =>
          addDecl(lambdaScope, p, 'blockParam', lambda.loc, col, { kind: 'blockParam', call: owningCall, index }),
        );
        walkStatements(lambda.body, lambdaScope, col);
      } else {
        walkExpr(expr.right, scope, col);
      }
      break;
    case 'UnaryExpression':
      walkExpr(expr.argument, scope, col);
      break;
    case 'RangeExpression':
      walkExpr(expr.start, scope, col);
      walkExpr(expr.end, scope, col);
      break;
    case 'TernaryExpression':
      walkExpr(expr.condition, scope, col);
      walkExpr(expr.consequent, scope, col);
      walkExpr(expr.alternate, scope, col);
      break;
    case 'SwitchExpression': {
      // Mirrors the SwitchStatement case: discriminant in the enclosing
      // scope, one child scope per arm, default in its own scope.
      walkExpr(expr.discriminant, scope, col);
      for (const arm of expr.arms) {
        const armScope = mkScope(scope);
        const withTypeContext = arm.patterns.length === 1;
        for (const pattern of arm.patterns) {
          walkCasePattern(pattern, expr.discriminant, arm.loc, armScope, col, withTypeContext);
        }
        if (arm.guard) walkExpr(arm.guard, armScope, col);
        walkExpr(arm.value, armScope, col);
      }
      walkExpr(expr.defaultValue, mkScope(scope), col);
      break;
    }
    case 'CalcExpression':
      walkExpr(expr.expression, scope, col);
      break;
    case 'ArrayLiteral':
      for (const el of expr.elements) walkExpr(el.type === 'SpreadElement' ? el.argument : el, scope, col);
      break;
    case 'ObjectLiteral':
      for (const p of expr.properties) {
        if (p.type === 'SpreadElement') {
          walkExpr(p.argument, scope, col);
          continue;
        }
        const before = col.refs.length;
        walkExpr(p.value, scope, col);
        // A shorthand property's value is a single desugared Identifier —
        // tag its reference so rename expands rather than replaces.
        if (p.shorthand && col.refs.length === before + 1 && col.refs[before].name === p.key) {
          col.refs[before].inShorthandProperty = true;
        }
      }
      break;
    case 'TemplateLiteral':
      for (const part of expr.parts) { if (typeof part !== 'string') walkExpr(part, scope, col); }
      break;
    case 'LayerConstructorExpression':
      // The constructor name is a field, not a child expression; record it
      // as a builtin reference so it gets colored like Point(...) does.
      resolveId(expr.layerType, expr.loc, scope, col);
      walkExpr(expr.name, scope, col);
      if (expr.styleExpr) walkExpr(expr.styleExpr, scope, col);
      break;
    case 'PathBlockExpression':
      walkStatements(expr.body as Statement[], scope, col);
      break;
    case 'TextBlockExpression':
      walkStatements(expr.body as Statement[], scope, col);
      break;
    case 'StyleBlockLiteral':
      collectStyleBlockReferences(expr, scope, col);
      break;
    case 'NumberLiteral':
    case 'StringLiteral':
    case 'BooleanLiteral':
    case 'NullLiteral':
    case 'ColorLiteral':
      break;
  }
}

// --- Style-block value references ---

const STYLE_VALUE_WRAP_PREFIX = '_: ';

/** `${...}` interpolations inside a template token — one brace-nesting level,
 * mirroring the inner grammar's `interp` token definition. */
const TEMPLATE_INTERP_RE = /\$\{((?:[^{}]|\{[^{}]*\})*)\}/g;

/**
 * Emit references for identifiers inside style-block values, using the
 * `StyleProperty.valueLoc`/`valueEnd` extents for exact document offsets.
 *
 * Value text is parsed with the INNER style grammar (the same tokenizer the
 * editor mounts over `StyleContent`), wrapped as `_: <value>;` so it reads as
 * one declaration. Reference rule (matches evaluator semantics — resolved
 * identifiers substitute, unresolved ones pass through as raw CSS):
 *   - bare identifiers and Member HEADS → a Reference only when the scope
 *     chain resolves to a USER declaration (builtins don't count: in
 *     `stroke-linejoin: round;` the evaluator keeps `round` as CSS);
 *   - Call callees (`drop-shadow`, `.alpha`) and Member tails → never;
 *   - template `${...}` interpolations are real Pathogen expressions and use
 *     normal reference semantics (builtins included).
 *
 * Unlike ordinary references (zero-width ranges), these carry FULL-WIDTH
 * ranges so rename/semantic-tokens/find-references can use them directly.
 */
function collectStyleBlockReferences(expr: StyleBlockLiteral, scope: Scope, col: Collector): void {
  for (const prop of expr.properties) {
    if (!prop.valueLoc || prop.valueEnd === undefined || prop.valueEnd <= prop.valueLoc.offset) continue;
    const valueText = col.source.slice(prop.valueLoc.offset, prop.valueEnd);
    const wrapped = STYLE_VALUE_WRAP_PREFIX + valueText + ';';
    const baseOffset = prop.valueLoc.offset - STYLE_VALUE_WRAP_PREFIX.length;

    styleParser.parse(wrapped).iterate({
      enter: (n) => {
        if (n.name === 'Template' || n.name === 'Interp') {
          // Bare `${...}` value interpolations carry references exactly like
          // template interps — the regex in collectTemplateInterpRefs
          // matches `${...}` spans in either wrapper.
          collectTemplateInterpRefs(wrapped.slice(n.from, n.to), baseOffset + n.from, scope, col);
          return false;
        }
        if (n.name !== 'Identifier') return true;

        const parent = n.node.parent;
        if (parent) {
          // Call callee (`drop-shadow(`, `.alpha(`) — a function name, not a value ref.
          if (parent.name === 'Call' && parent.firstChild?.from === n.from) return true;
          // Member tail (`c.alpha`, `a.b`) — property/method name, not a value ref.
          if (parent.name === 'Member' && parent.firstChild?.from !== n.from) return true;
        }

        const name = wrapped.slice(n.from, n.to);
        const decl = resolveInChain(name, scope);
        if (!decl) return true; // unresolved → CSS keyword/token, not a reference

        const from = baseOffset + n.from;
        const to = baseOffset + n.to;
        col.refs.push({
          name,
          range: { start: col.document.positionAt(from), end: col.document.positionAt(to) },
          declaration: decl,
          isBuiltin: false,
          inStyleValue: true,
        });
        return true;
      },
    });
  }
}

/**
 * References inside a style-value template's `${...}` interpolations. These
 * are full Pathogen expressions — parse each with the standard expression
 * parser (locations adjusted to the document; NOTE: consume only line/column
 * from the adjusted locs — an older note found the `.offset` math, now
 * adjustParsedLocations in ast-builder.ts, unreliable on multi-line documents)
 * and reuse walkExpr, keeping resolved + builtin refs.
 */
function collectTemplateInterpRefs(templateText: string, templateDocFrom: number, scope: Scope, col: Collector): void {
  TEMPLATE_INTERP_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = TEMPLATE_INTERP_RE.exec(templateText)) !== null) {
    const exprText = m[1];
    if (!exprText.trim()) continue;
    const exprDocFrom = templateDocFrom + m.index + 2; // past `${`
    const parsed = parseExpressionAtOffset(exprText, exprDocFrom, col.source);
    if (!parsed) continue;

    const temp: Collector = { decls: [], refs: [], source: col.source, document: col.document, deferred: null };
    walkExpr(parsed, scope, temp);
    for (const ref of temp.refs) {
      if (!ref.declaration && !ref.isBuiltin) continue;
      const start = ref.range.start;
      col.refs.push({
        ...ref,
        range: { start, end: { line: start.line, character: start.character + ref.name.length } },
        inStyleValue: true,
      });
    }
  }
}

/** Walk the scope chain for a user declaration; null when unresolved. */
function resolveInChain(name: string, scope: Scope): Declaration | null {
  let current: Scope | null = scope;
  while (current) {
    const decl = current.declarations.get(name);
    if (decl) return decl;
    current = current.parent;
  }
  return null;
}

function walkFnCall(expr: FunctionCall, scope: Scope, col: Collector): void {
  resolveId(expr.name, expr.loc, scope, col);
  for (const arg of expr.args) walkExpr(arg, scope, col);
  if (expr.block) {
    const blockScope = mkScope(scope);
    // Anchored at the block, so a same-named parameter of a lambda in the
    // arguments isn't taken for it (declarationName).
    expr.block.params.forEach((p, index) =>
      addDecl(blockScope, p, 'blockParam', expr.block!.loc ?? expr.loc, col, { kind: 'blockParam', call: expr, index }),
    );
    walkStatements(expr.block.body, blockScope, col);
  }
}

function walkMethodCall(expr: MethodCallExpression, scope: Scope, col: Collector): void {
  walkExpr(expr.object, scope, col);
  for (const arg of expr.args) walkExpr(arg, scope, col);
  if (expr.block) {
    const blockScope = mkScope(scope);
    expr.block.params.forEach((p, index) =>
      addDecl(blockScope, p, 'blockParam', expr.block!.loc ?? expr.loc, col, { kind: 'blockParam', call: expr, index }),
    );
    walkStatements(expr.block.body, blockScope, col);
  }
}

// --- Helpers ---

function locToRange(loc: SourceLocation | undefined): Range {
  if (!loc) return { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } };
  const pos = { line: loc.line - 1, character: loc.column - 1 };
  return { start: pos, end: pos };
}
