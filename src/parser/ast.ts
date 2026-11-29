// AST Node Types for pathogen-lang

// Source location (1-based line/column plus absolute offset)
export interface SourceLocation {
  line: number;
  column: number;
  offset: number;
}

// Comment node. A `//` comment is legal anywhere whitespace is; the ones that
// sit in a LIST — a statement list, between switch clauses, between text-body
// items — survive into the AST so the formatter can re-emit them on their own
// line. The evaluator ignores them. A comment anywhere else (inside an array
// literal, a call's arguments, a method chain) has no AST node: the formatter
// finds it in the parse tree and keeps its statement verbatim.
export interface Comment {
  type: 'Comment';
  text: string;
  loc: SourceLocation;
}

export type Node =
  | Program
  | Comment
  | LetDeclaration
  | AssignmentStatement
  | IndexedAssignmentStatement
  | MemberAssignmentStatement
  | ExpressionStatement
  | ForLoop
  | ForEachLoop
  | IfStatement
  | SwitchStatement
  | SwitchExpression
  | FunctionDefinition
  | EnumDefinition
  | PathCommand
  | ViewBoxDefinition
  | LayerDefinition
  | LayerApplyBlock
  | TextStatement
  | CalcExpression
  | FunctionCall
  | LambdaExpression
  | TernaryExpression
  | BinaryExpression
  | UnaryExpression
  | MemberExpression
  | NullLiteral
  | BooleanLiteral
  | SpreadElement
  | ArrayLiteral
  | ObjectLiteral
  | IndexExpression
  | MethodCallExpression
  | LayerConstructorExpression
  | ColorLiteral
  | Identifier
  | NumberLiteral
  | StringLiteral
  | TemplateLiteral
  | StyleBlockLiteral
  | PathBlockExpression
  | TextBlockExpression
  | FontDirective
  | ImportDeclaration
  | ModuleHeader;

export interface Program {
  type: 'Program';
  body: Statement[];
}

export type Statement =
  | Comment
  | LetDeclaration
  | AssignmentStatement
  | IndexedAssignmentStatement
  | MemberAssignmentStatement
  | ExpressionStatement
  | ForLoop
  | ForEachLoop
  | IfStatement
  | SwitchStatement
  | FunctionDefinition
  | EnumDefinition
  | ReturnStatement
  | BreakStatement
  | ContinueStatement
  | PathCommand
  | ViewBoxDefinition
  | LayerDefinition
  | LayerApplyBlock
  | TextStatement
  | FontDirective
  | ImportDeclaration
  | ModuleHeader;

/**
 * `module;` (docs/modules.md "Exporting"): the file is a module. Only a module
 * can be imported, and its top level can't draw. module-check.ts makes sure it
 * is the first statement; the AST builder rejects it anywhere below the top level.
 */
export interface ModuleHeader {
  type: 'ModuleHeader';
  loc?: SourceLocation;
}

/** Whether a program starts with `module;` (after any comments). */
export function isModuleProgram(program: Program): boolean {
  for (const statement of program.body) {
    if (statement.type === 'Comment') continue;
    return statement.type === 'ModuleHeader';
  }
  return false;
}

/**
 * `export` in front of a top-level declaration (docs/modules.md). It is a flag
 * on the declaration rather than a wrapper node, so every walker that handles
 * the declaration keeps working. Only `const`, `fn` and `enum` carry it; the
 * AST builder rejects `export let` and anything not at the top level.
 */
export interface Exportable {
  exported?: boolean;
  /** Where the `export` keyword is; `loc` stays the declaration keyword's. */
  exportLoc?: SourceLocation;
}

// import { gear, Teeth as Kind } from "./parts/gears.pathogen";
// import * as gears from "./parts/gears.pathogen";
// import gears from "./data/gears.json";  (a data file: docs/data-import.md)
export interface ImportDeclaration {
  type: 'ImportDeclaration';
  /**
   * The path exactly as written between the quotes. No escapes are processed:
   * a path has no use for `\n`, and `".\reports\x.pathogen"` must reach the
   * backslash rule as typed (src/host/load-modules.ts importPathMistake).
   */
  source: string;
  /** The path token with its quotes, so the formatter can keep it as written. */
  sourceToken?: string;
  /** Where the path string starts (its opening quote). */
  sourceLoc?: SourceLocation;
  /** Named imports, in order. Empty for a namespace import and a data import. */
  specifiers: ImportSpecifier[];
  /** `* as gears`: every export under one name. */
  namespace?: { local: string; loc?: SourceLocation };
  /**
   * `import gears from "…"`: a name for a data file's content. The path
   * rules (src/host/load-modules.ts importPathMistake) refuse it for a
   * `.pathogen` path, which has no default export.
   */
  defaultImport?: { local: string; loc?: SourceLocation };
  /**
   * `with { … }` or `with partsFormat` after the path: how to read a CSV or
   * TSV file (docs/data-import.md "Hints"). Parsed after any import; whether
   * this file can take hints, and whether the hints are right, are the
   * loader's and readHints' to say (src/data/import-hints.ts).
   */
  hints?: ImportHints;
  loc?: SourceLocation;
}

/**
 * An import's `with` clause. Its hints are read from the syntax tree, where
 * each one has a range to underline, never from this node: the object form
 * keeps only its place, so the formatter can print it as written.
 */
export type ImportHints =
  | {
      kind: 'object';
      /** Where `with` starts. */
      loc?: SourceLocation;
      /** The object literal `{ … }`, from its `{` to just after its `}`. */
      objectFrom: number;
      objectTo: number;
    }
  | {
      kind: 'format';
      /** Where `with` starts. */
      loc?: SourceLocation;
      /** `partsFormat`, or the namespace in `formats.partsFormat`. */
      name: string;
      nameLoc?: SourceLocation;
      /** `partsFormat` in `formats.partsFormat`. */
      member?: string;
      memberLoc?: SourceLocation;
    };

// `gear` (imported and local are the same name) or `gear as cog`.
export interface ImportSpecifier {
  /** The name the other file exports. */
  imported: string;
  /** The name it has in this file. */
  local: string;
  /** Where the imported name is written. */
  loc?: SourceLocation;
  /** Where the local name is written: the alias after `as`, else the same as loc. */
  localLoc?: SourceLocation;
}

// let x = 10; or let [a, b] = expr; or let { x, y } = expr;
export interface LetDeclaration extends Exportable {
  type: 'LetDeclaration';
  // `const` fixes the binding (phase 0a step 4; docs/syntax.md "const"): it
  // can't be assigned or declared again in the same scope. The contents of
  // a const array or object stay mutable, as in JavaScript.
  kind: 'let' | 'const';
  name: string;
  pattern?: ArrayDestructuringPattern | ObjectDestructuringPattern;
  value: Expression;
  loc?: SourceLocation;
}

// x = 10;
export interface AssignmentStatement {
  type: 'AssignmentStatement';
  name: string;
  value: Expression;
  loc?: SourceLocation;
}

// for (i in 0..10) { ... }  or  for (i in 0..<10) { ... }
export interface ForLoop {
  type: 'ForLoop';
  variable: string;
  start: Expression;
  end: Expression;
  /** false for the half-open `a..<b` form; absent or true means inclusive `a..b`. */
  inclusive?: boolean;
  body: Statement[];
  loc?: SourceLocation;
}

// for (item in list) { ... } or for ([item, index] in list) { ... }
export interface ForEachLoop {
  type: 'ForEachLoop';
  variable: string;
  indexVariable?: string;
  iterable: Expression;
  body: Statement[];
  loc?: SourceLocation;
}

// if (condition) { ... } else { ... }
export interface IfStatement {
  type: 'IfStatement';
  condition: Expression;
  consequent: Statement[];
  alternate: Statement[] | null;
  loc?: SourceLocation;
}

// switch (value) { case pattern { ... } default { ... } }
// No fallthrough: the first matching case runs and the switch ends. Case
// bodies are ordinary blocks (loop-transparent break/continue, own scope).
// Text-block switches reuse this node with TextBodyItem[] bodies, exactly as
// TextIfStatement reuses IfStatement.
export interface SwitchStatement {
  type: 'SwitchStatement';
  discriminant: Expression;
  cases: SwitchCase[];              // source order; never contains the default
  defaultCase: SwitchDefault | null; // builder guarantees: last clause, at most one
  /** Comments after the last clause, before the closing brace. Formatter-only. */
  trailingComments?: Comment[];
  loc?: SourceLocation;
}

// case p1, p2 where guard { ... }
export interface SwitchCase {
  type: 'SwitchCase';
  patterns: CasePattern[];          // >= 1; comma alternatives share the body and the guard
  guard: Expression | null;         // `where` expression, evaluated after bindings
  body: Statement[];
  /** Comments on the lines before this clause (typically a commented-out clause). Formatter-only. */
  leadingComments?: Comment[];
  loc?: SourceLocation;
}

// default { ... }
export interface SwitchDefault {
  type: 'SwitchDefault';
  body: Statement[];
  /** Comments on the lines before `default`. Formatter-only. */
  leadingComments?: Comment[];
  loc?: SourceLocation;
}

// A case pattern: a value compared with `==` rules, a numeric range, or a
// destructuring shape that binds names for the body.
export type CasePattern =
  | ValuePattern
  | RangePattern
  | ArrayDestructuringPattern
  | ObjectDestructuringPattern;

// case expr — any expression; a bare name is the variable's value, never a binding
export interface ValuePattern {
  type: 'ValuePattern';
  value: Expression;
  loc?: SourceLocation;
}

// case a..b / a..<b / ..b / ..<b / a..
export interface RangePattern {
  type: 'RangePattern';
  start: Expression | null;         // null = open lower bound
  end: Expression | null;           // null = open upper bound
  inclusive: boolean;               // `..` true, `..<` false (only meaningful with an end)
  loc?: SourceLocation;
}

// switch (value) { case pattern { expr } default { expr } } — the expression
// form. Same clauses as the statement, but each arm holds ONE expression and
// `default` is mandatory (the builder enforces it) so a value always results.
export interface SwitchExpression {
  type: 'SwitchExpression';
  discriminant: Expression;
  arms: SwitchArm[];
  defaultValue: Expression;
  loc?: SourceLocation;
}

// case p1, p2 where guard { expr }
export interface SwitchArm {
  type: 'SwitchArm';
  patterns: CasePattern[];
  guard: Expression | null;
  value: Expression;
  loc?: SourceLocation;
}

// fn name(a, b) { ... }
export interface FunctionDefinition extends Exportable {
  type: 'FunctionDefinition';
  name: string;
  params: string[];
  body: Statement[];
  loc?: SourceLocation;
}

// return expr;
export interface ReturnStatement {
  type: 'ReturnStatement';
  value: Expression;
  /** True for the expression-bodied lambda sugar {|v| v * 2} — the return
   *  was synthesized, so the formatter must not print the keyword. */
  implicit?: boolean;
  loc?: SourceLocation;
}

// break;
export interface BreakStatement {
  type: 'BreakStatement';
  loc?: SourceLocation;
}

// continue;
export interface ContinueStatement {
  type: 'ContinueStatement';
  loc?: SourceLocation;
}

// `with <cornerOp>(...)` — behavior recorded on the vertex this command creates
export interface CornerOpAnnotation {
  kind: 'fillet' | 'chamfer' | 'ellipticalFillet';
  args: Expression[];
  loc?: SourceLocation;
}

// `as segment('name')` / `as endpoint('name')` — labels attached to this command
export interface LabelAnnotation {
  kind: 'segment' | 'endpoint';
  name: Expression; // expression-valued so loop labels like segment('rib-${i}') work
  loc?: SourceLocation;
}

export interface PathCommandAnnotations {
  cornerOp?: CornerOpAnnotation;
  labels?: LabelAnnotation[];
}

// M x y, L 10 20, etc.
export interface PathCommand {
  type: 'PathCommand';
  command: string; // M, m, L, l, H, h, V, v, C, c, S, s, Q, q, T, t, A, a, Z, z
  args: PathArg[];
  annotations?: PathCommandAnnotations;
  loc?: SourceLocation;
}

export type PathArg =
  | NumberLiteral
  | BooleanLiteral
  | Identifier
  | CalcExpression
  | FunctionCall
  | MemberExpression
  | IndexExpression
  | MethodCallExpression;

// calc(x + 10)
export interface CalcExpression {
  type: 'CalcExpression';
  expression: Expression;
  loc?: SourceLocation;
}

// Shared shape of a block-with-params: trailing blocks and lambda literals
export interface BlockFunction {
  params: string[];
  body: Statement[];
  /** Where a trailing block starts (its `{`); a lambda's own `loc` is on LambdaExpression. */
  loc?: SourceLocation;
}

// Lambda literal: {|a, b| return a + b; } in expression position
export interface LambdaExpression extends BlockFunction {
  type: 'LambdaExpression';
  loc?: SourceLocation;
}

// sin(x), star(10, 20, 5, 6)
export interface FunctionCall {
  type: 'FunctionCall';
  name: string;
  args: Expression[];
  block?: BlockFunction; // Trailing block: {|param1, param2, ...| statements}
  loc?: SourceLocation;
}

// x + y, x * 2, etc.
export interface BinaryExpression {
  type: 'BinaryExpression';
  operator: '+' | '-' | '*' | '/' | '%' | '<' | '>' | '<=' | '>=' | '==' | '!=' | '&&' | '||' | '<<';
  left: Expression;
  right: Expression;
}

// condition ? consequent : alternate
export interface TernaryExpression {
  type: 'TernaryExpression';
  condition: Expression;
  consequent: Expression;
  alternate: Expression;
}

// (a..b) / (a..<b) — a range as a VALUE: evaluates to a fresh array of the
// numbers `for (i in a..b)` visits. The parentheses are part of the literal, so
// for headers and case arms (ForLoop / RangePattern) never produce this node.
export interface RangeExpression {
  type: 'RangeExpression';
  start: Expression;
  end: Expression;
  /** `..` true, `..<` false */
  inclusive: boolean;
  loc?: SourceLocation;
}

// -x, !x
export interface UnaryExpression {
  type: 'UnaryExpression';
  operator: '-' | '!';
  argument: Expression;
  loc?: SourceLocation;
}

// Property access: ctx.x, ctx.position.x
export interface MemberExpression {
  type: 'MemberExpression';
  object: Expression;
  property: string;
}

// Variable reference
export interface Identifier {
  type: 'Identifier';
  name: string;
  loc?: SourceLocation;
}

// Numeric literal
export interface NumberLiteral {
  type: 'NumberLiteral';
  value: number;
  unit?: 'deg' | 'rad' | 'pi' | '%'; // Optional unit suffix (angle or percent)
  loc?: SourceLocation;
}

// String literal (for log messages)
export interface StringLiteral {
  type: 'StringLiteral';
  value: string;
  loc?: SourceLocation;
}

// Template literal: `hello ${name}!`
export interface TemplateLiteral {
  type: 'TemplateLiteral';
  parts: (string | Expression)[]; // Alternating strings and expressions
  loc?: SourceLocation;
}

// null literal
export interface NullLiteral {
  type: 'NullLiteral';
  loc?: SourceLocation;
}

// boolean literal
export interface BooleanLiteral {
  type: 'BooleanLiteral';
  value: boolean;
  loc?: SourceLocation;
}

// enum definition
export interface EnumDefinition extends Exportable {
  type: 'EnumDefinition';
  name: string;
  members: { name: string; value?: Expression }[];
  loc?: SourceLocation;
}

// Spread element: ...expr (used in array/object literals)
export interface SpreadElement {
  type: 'SpreadElement';
  argument: Expression;
}

// Array literal: [1, 2, 3] or [1, ...arr, 2]
export interface ArrayLiteral {
  type: 'ArrayLiteral';
  elements: (Expression | SpreadElement)[];
  loc?: SourceLocation;
}

// Object property: key: value, or shorthand { key } desugared to key: key
export interface ObjectProperty {
  type: 'ObjectProperty';
  key: string;
  value: Expression;
  // True when written as shorthand ({ x } for { x: x }); value holds the
  // desugared Identifier. Source printers use this to round-trip the sugar.
  shorthand?: true;
}

// Object literal: { key: value, ... } or { ...obj, key: value }
export interface ObjectLiteral {
  type: 'ObjectLiteral';
  properties: (ObjectProperty | SpreadElement)[];
  loc?: SourceLocation;
}

// Array destructuring: let [a, b, ...rest] = expr;
export interface ArrayDestructuringPattern {
  type: 'ArrayDestructuringPattern';
  elements: string[];
  rest?: string;
  loc?: SourceLocation;
}

// Object destructuring: let { x, y: alias, ...rest } = expr;
export interface ObjectDestructuringPattern {
  type: 'ObjectDestructuringPattern';
  properties: { key: string; alias?: string }[];
  rest?: string;
  loc?: SourceLocation;
}

// Indexed assignment: obj['key'] = value; or arr[0] = value;
export interface IndexedAssignmentStatement {
  type: 'IndexedAssignmentStatement';
  object: Expression;
  index: Expression;
  value: Expression;
  loc?: SourceLocation;
}

// Index access: list[0]
export interface IndexExpression {
  type: 'IndexExpression';
  object: Expression;
  index: Expression;
}

// Method call: list.push(val) or list.map {|item| ... }
export interface MethodCallExpression {
  type: 'MethodCallExpression';
  object: Expression;
  method: string;
  args: Expression[];
  block?: BlockFunction;
  loc?: SourceLocation;
}

// Style block literal: ${ stroke: red; stroke-width: 2; }
export interface StyleBlockLiteral {
  type: 'StyleBlockLiteral';
  properties: StyleProperty[];
  // Set when a declaration is malformed (e.g. missing a required trailing `;`).
  // AST-building stays lenient (so the language service remains resilient while
  // a block is being typed); the evaluator throws this as a strict error, so
  // it surfaces at compile time and as an editor diagnostic (Phase 3 eval).
  incomplete?: { message: string; line: number; column: number };
}

// text(x, y)`content` or text(x, y) { `text` tspan()... }
// `Comment`: a comment between items, kept so the formatter can re-emit it; the text walkers ignore it.
export type TextBodyItem =
  | TspanStatement
  | TemplateLiteral
  | ForLoop
  | ForEachLoop
  | IfStatement
  | SwitchStatement
  | LetDeclaration
  | BreakStatement
  | ContinueStatement
  | Comment;

export interface TextStatement {
  type: 'TextStatement';
  x: Expression;
  y: Expression;
  rotation?: Expression;
  styles?: Expression;
  content?: TemplateLiteral; // Inline form: text(x, y)`content`
  body?: TextBodyItem[]; // Block form: text(x, y) { `text` tspan()... }
  loc?: SourceLocation;
}

// tspan()`content` — only valid inside text() block
export interface TspanStatement {
  type: 'TspanStatement';
  dx?: Expression;
  dy?: Expression;
  rotation?: Expression;
  styles?: Expression;
  content: TemplateLiteral;
  loc?: SourceLocation;
}

// Style property in a layer definition: stroke: #cc0000;
export interface StyleProperty {
  type: 'StyleProperty';
  name: string; // e.g. 'stroke', 'stroke-width'
  value: string; // raw string e.g. '#cc0000', '4 1 2 3'
  loc?: SourceLocation; // start of the declaration name (for diagnostics)
  nameEnd?: number; // offset just past the property name
  valueLoc?: SourceLocation; // start of the trimmed value
  valueEnd?: number; // offset just past the trimmed value
}

// define [default] PathLayer('name') ${ style declarations }
export interface LayerDefinition {
  type: 'LayerDefinition';
  layerType: 'PathLayer' | 'TextLayer' | 'GroupLayer';
  name: Expression;
  isDefault: boolean;
  styleExpr: Expression;
  loc?: SourceLocation;
}

// define ViewBox(originX, originY, width, height);
export interface ViewBoxDefinition {
  type: 'ViewBoxDefinition';
  originX: Expression;
  originY: Expression;
  width: Expression;
  height: Expression;
  loc?: SourceLocation;
}

// PathLayer('name') or PathLayer('name') ${ ... } as an expression
export interface LayerConstructorExpression {
  type: 'LayerConstructorExpression';
  layerType: 'PathLayer' | 'TextLayer' | 'GroupLayer';
  name: Expression;
  styleExpr?: Expression; // Optional trailing style block
  loc?: SourceLocation;
}

// expr.property = value;
export interface MemberAssignmentStatement {
  type: 'MemberAssignmentStatement';
  object: Expression;
  property: string;
  value: Expression;
  loc?: SourceLocation;
}

// expression;  (bare expression as a statement)
export interface ExpressionStatement {
  type: 'ExpressionStatement';
  expression: Expression;
  loc?: SourceLocation;
}

// layer('name').apply { statements }
export interface LayerApplyBlock {
  type: 'LayerApplyBlock';
  layerName: Expression;
  body: Statement[];
  loc?: SourceLocation;
}

// Color literal: #cc0000, #f00, #cc000080, #f008
export interface ColorLiteral {
  type: 'ColorLiteral';
  raw: string; // e.g., '#cc0000'
  loc?: SourceLocation;
}

// Path block expression: @{ relative path commands }
export interface PathBlockExpression {
  type: 'PathBlockExpression';
  body: Statement[];
  loc?: SourceLocation;
}

// Text block expression: &{ text statements }
export interface TextBlockExpression {
  type: 'TextBlockExpression';
  body: Statement[];
  loc?: SourceLocation;
}

// @font "Inter" or @font "./fonts/Custom.ttf" or @font "Inter" 700
// or @font familyVar (a top-level let bound to a string literal)
export interface FontDirective {
  type: 'FontDirective';
  source: string; // Font family name, file path, or variable name (see sourceKind)
  sourceKind?: 'literal' | 'identifier'; // absent means 'literal'
  weight?: number; // Optional specific weight (100-900)
  loc?: SourceLocation;
}

export type Expression =
  | TernaryExpression
  | SwitchExpression
  | BinaryExpression
  | UnaryExpression
  | RangeExpression
  | CalcExpression
  | FunctionCall
  | LambdaExpression
  | MemberExpression
  | NullLiteral
  | BooleanLiteral
  | ArrayLiteral
  | ObjectLiteral
  | IndexExpression
  | MethodCallExpression
  | LayerConstructorExpression
  | ColorLiteral
  | Identifier
  | NumberLiteral
  | StringLiteral
  | TemplateLiteral
  | StyleBlockLiteral
  | PathBlockExpression
  | TextBlockExpression;
