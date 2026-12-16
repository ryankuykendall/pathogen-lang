// Type tests: isNumber, isInteger, isString, isBoolean, isArray, isObject,
// isAngle, isNull (docs/stdlib.md "Type Tests").
//
// Each takes one value of ANY type and answers true or false, never an error.
// Every value has one type: a boolean and an angle take part in arithmetic,
// but neither is a number here.
//
// These are not called the way the rest of the stdlib is. That route turns an
// Angle into its radians before the function sees it and refuses a function
// value as an argument; a type test must be handed the value as it is, so the
// evaluator asks `asTypeTest` first (evaluateFunctionCall) and wraps
// the JavaScript boolean returned here as the language's boolean.
//
// The value shapes are read by their `type` tag, not through the evaluator's
// guards: the evaluator imports the stdlib, so the stdlib can't import it.

/** The `type` tag of an evaluator value object, or undefined for a number, string, null or function. */
function tagOf(value: unknown): unknown {
  return typeof value === 'object' && value !== null && 'type' in value ? value.type : undefined;
}

function isNumber(value: unknown): boolean {
  return typeof value === 'number';
}

/** `2.0` is `2`. NaN and Infinity are numbers but not integers. */
function isInteger(value: unknown): boolean {
  return typeof value === 'number' && Number.isInteger(value);
}

function isString(value: unknown): boolean {
  return typeof value === 'string';
}

function isBoolean(value: unknown): boolean {
  return tagOf(value) === 'BooleanValue';
}

/** A range written as a value, `(1..3)`, is an array. */
function isArray(value: unknown): boolean {
  return tagOf(value) === 'ArrayValue';
}

/** A plain object of keys and values only: not a Point, a color, a layer or a built-in enum's namespace. */
function isObject(value: unknown): boolean {
  return tagOf(value) === 'ObjectValue';
}

function isAngle(value: unknown): boolean {
  return tagOf(value) === 'AngleValue';
}

function isNull(value: unknown): boolean {
  return value === null;
}

export const typeTestFunctions = {
  isNumber,
  isInteger,
  isString,
  isBoolean,
  isArray,
  isObject,
  isAngle,
  isNull,
};

const TYPE_TESTS: ReadonlySet<unknown> = new Set(Object.values(typeTestFunctions));

/**
 * The type test a function value is, or undefined when it is another function.
 * By the function itself, not its name, so a variable that holds one
 * (`let test = isAngle;`) is called the same way.
 */
export function asTypeTest(fn: unknown): ((value: unknown) => boolean) | undefined {
  return TYPE_TESTS.has(fn) ? (fn as (value: unknown) => boolean) : undefined;
}
