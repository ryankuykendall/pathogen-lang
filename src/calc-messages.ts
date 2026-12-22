/**
 * What calc() says when it is handed something that is not arithmetic
 * (docs/syntax.md "What calc() gives back" and "calc() and the merge
 * operator"). One home for the words, because two places say them: the AST
 * builder, for what can be told by reading the program, and the evaluator, for
 * what can only be told by running it. The docs and the tests quote these to
 * the letter.
 */

/** `<<` as an operator of a calc() expression. */
export const MERGE_IN_CALC_MESSAGE =
  "'<<' can't be an operator in calc(). Write it on its own first, as in `let joined = first << second;`, then use a number in calc(): the name itself if it is a number, or one read from it, as in calc(joined.length)";

/**
 * A calc() whose value is not a number or an angle. `what` finishes the
 * sentence "this gives …": "true or false", "text", "a list".
 */
export function calcNotANumberMessage(what: string): string {
  return `calc() works out a number or an angle, and this gives ${what}. If that is the value you want, leave out calc(); if you want a number, give calc() one`;
}

/** The kinds a program's text shows without running it, by the AST node that makes them. */
export const CALC_WHAT_BY_NODE: Readonly<Record<string, string>> = {
  StringLiteral: 'text',
  TemplateLiteral: 'text',
  BooleanLiteral: 'true or false',
  NullLiteral: 'null',
  ArrayLiteral: 'a list',
  RangeExpression: 'a list',
  ObjectLiteral: 'an object',
  StyleBlockLiteral: 'a style block',
  PathBlockExpression: 'a path block',
  TextBlockExpression: 'a text block',
  LambdaExpression: 'a function',
  ColorLiteral: 'a color',
};

/** The same words for a value met while running, by its `type` tag. */
export const CALC_WHAT_BY_VALUE: Readonly<Record<string, string>> = {
  BooleanValue: 'true or false',
  ArrayValue: 'a list',
  ObjectValue: 'an object',
  StyleBlockValue: 'a style block',
  PathBlockValue: 'a path block',
  ProjectedPathValue: 'a path',
  TextBlockValue: 'a text block',
  ProjectedTextValue: 'a text block',
  PointValue: 'a point',
  PolarVectorValue: 'a polar vector',
  ColorValue: 'a color',
  CSSVarValue: 'a CSS variable',
  GridValue: 'a grid',
  GradientValue: 'a gradient',
  PatternValue: 'a pattern',
  MaskValue: 'a mask',
  ClipPathValue: 'a clip path',
  MarkerValue: 'a marker',
  FilterValue: 'a filter',
  PathSegment: 'a path',
  UserFunction: 'a function',
};

/** What a value met while running is, in the words the message uses. */
export function calcWhatOf(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') return 'text';
  if (typeof value === 'function') return 'a function';
  if (typeof value === 'object' && 'type' in value && typeof value.type === 'string') {
    return CALC_WHAT_BY_VALUE[value.type] ?? 'a value that is not a number';
  }
  return 'a value that is not a number';
}
