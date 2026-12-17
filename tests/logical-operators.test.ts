/**
 * `&&`, `||` and `!` (docs/syntax.md "Logical Operators").
 *
 * Two contracts, both new on 2026-12-16:
 *   1. they decide the way `if` does (null, 0, false and "" count as false; everything
 *      else counts as true), where they used to refuse anything but a number;
 *   2. `&&` and `||` work out their right side only when it is needed, where they used
 *      to work out both sides always, so `x != null && x > 0` was an error on a null.
 * The result is always true or false.
 */
import { describe, it, expect } from 'vitest';

import { compile } from '../src/index';

/** What each `log(…)` of a program printed, in order. */
function logged(source: string): string[] {
  return compile(source).logs.map((entry) => entry.parts.map((part) => part.value).join(' '));
}
/** The value of one expression, as `log` shows it. */
const valueOf = (expression: string, setup = ''): string => logged(`${setup}\nlog(${expression});`)[0];

// Every value the docs name, with whether it counts as true. `if` is the reference.
const VALUES: [label: string, setup: string, expression: string, truthy: boolean][] = [
  ['true', '', 'true', true],
  ['false', '', 'false', false],
  ['null', 'let v = null;', 'v', false],
  ['0', '', '0', false],
  ['a number', '', '7', true],
  ['a negative number', '', '-2', true],
  ['the empty string', "let v = '';", 'v', false],
  ['a string', "let v = 'a';", 'v', true],
  ['an empty array', 'let v = [];', 'v', true],
  ['an array', 'let v = [0];', 'v', true],
  ['an object', 'let v = { size: 0 };', 'v', true],
  ['an empty object', 'let v = {};', 'v', true],
  ['a point', 'let v = Point(0, 0);', 'v', true],
  ['an angle', 'let v = 30deg;', 'v', true],
  ['an angle of zero', 'let v = 0deg;', 'v', false],
  ['a percent', 'let v = 5%;', 'v', true],
  ['a percent of zero', 'let v = 0%;', 'v', false],
  ['a comparison', '', '(3 > 2)', true],
  ['a layer', "let v = PathLayer('marks');", 'v', true],
  ['a style block', 'let v = #{ fill: none; };', 'v', true],
  ['a text block', 'let v = &{ text(0, 0)`a`; };', 'v', true],
  ['a path block', 'let v = @{ h 10 };', 'v', true],
  ['a lambda', 'let v = {|x| x};', 'v', true],
  ['a function of the program, by its name', 'fn v() { return 0; }', 'v', true],
  ['a built-in function held in a variable', 'let v = sin;', 'v', true],
  ['a key the object does not have', 'let row = { size: 1 };', 'row.weight', false],
];

describe('logical operators decide the way if does', () => {
  it.each(VALUES)('%s: if, !, && and || agree', (_label, setup, expression, truthy) => {
    const viaIf = logged(`${setup}\nif (${expression}) { log('yes'); } else { log('no'); }`)[0];
    expect(viaIf).toBe(truthy ? 'yes' : 'no');
    expect(valueOf(`!${expression}`, setup)).toBe(String(!truthy));
    expect(valueOf(`!!${expression}`, setup)).toBe(String(truthy));
    expect(valueOf(`${expression} && true`, setup)).toBe(String(truthy));
    expect(valueOf(`true && ${expression}`, setup)).toBe(String(truthy));
    expect(valueOf(`${expression} || false`, setup)).toBe(String(truthy));
    expect(valueOf(`false || ${expression}`, setup)).toBe(String(truthy));
  });

  // The one value a test refuses (docs/syntax.md "Logical Operators"): a built-in
  // function written by its own name with no parentheses. It is always there, so asking
  // whether it counts as true can only be a forgotten `()`. The operators first; `if`,
  // `? :` and `assert` below.
  it.each([
    ['!PI', '`PI` is a built-in function, so it always counts as true — call it: `PI()`'],
    ['PI && true', '`PI` is a built-in function, so it always counts as true — call it: `PI()`'],
    ['true && PI', '`PI` is a built-in function, so it always counts as true — call it: `PI()`'],
    ['PI || false', '`PI` is a built-in function, so it always counts as true — call it: `PI()`'],
    ['false || PI', '`PI` is a built-in function, so it always counts as true — call it: `PI()`'],
    ['!random', '`random` is a built-in function, so it always counts as true — call it: `random()`'],
    ['!sin', '`sin` is a built-in function, so it always counts as true — call it: `sin(…)`'],
    ['!isNumber', '`isNumber` is a built-in function, so it always counts as true — call it: `isNumber(…)`'],
    ['!!PI', '`PI` is a built-in function, so it always counts as true — call it: `PI()`'],
  ])('%s is an error that names the function and shows the call', (expression, message) => {
    expect(() => compile(`let ok = true;\nlog(${expression});`)).toThrow(`Line 2: ${message}`);
  });

  it('called, a built-in function is a value like any other', () => {
    expect(valueOf('!PI()')).toBe('false');
    expect(valueOf('PI() && true')).toBe('true');
    expect(valueOf('!sin(0)')).toBe('true');
    expect(valueOf('!isNumber(3)')).toBe('false');
  });

  it('a built-in function on a side that is skipped is never looked at', () => {
    expect(valueOf('false && PI')).toBe('false');
    expect(valueOf('true || PI')).toBe('true');
  });

  it('a variable that holds a function may be tested: it could have been null', () => {
    const optional = 'fn run(after) { if (after && after() == 1) { return 1; } return 0; }';
    expect(logged(`${optional}\nlog(run({|| 1}), run(null), run(PI));`)).toEqual(['1 0 0']);
    expect(logged('fn has(after) { return !after ? 0 : 1; }\nlog(has(null), has(sin), has({|| 1}));')).toEqual(['0 1 1']);
  });

  // The same refusal wherever a test is asked for (2026-12-16; `if` and `? :` took the
  // function as true until then, and `assert(PI)` could never fail).
  const PI_REFUSED = '`PI` is a built-in function, so it always counts as true — call it: `PI()`';
  const SIN_REFUSED = '`sin` is a built-in function, so it always counts as true — call it: `sin(…)`';
  it.each([
    ['if', "let ok = true;\nif (PI) { log('yes'); }", `Line 2: ${PI_REFUSED}`],
    ['else if', "let ok = false;\nif (ok) { log('a'); }\nelse if (sin) { log('b'); }", `Line 3: ${SIN_REFUSED}`],
    ['if inside a function', "fn run() {\n  if (PI) { return 1; }\n  return 0;\n}\nlog(run());", `Line 2: ${PI_REFUSED}`],
    ['if inside a loop', 'for (step in 0..2) {\n  if (sin) { log(step); }\n}', `Line 2: ${SIN_REFUSED}`],
    ['if inside a path block', 'let block = @{\n  if (PI) { h 10 }\n};', `Line 2: ${PI_REFUSED}`],
    ['if inside a text block', 'let block = &{\n  if (PI) { text(0, 0)`a`; }\n};', `Line 2: ${PI_REFUSED}`],
    // No line pinned here: every error inside a `text() { }` body counts its lines from
    // the body's first line, so this one says "Line 1" (project-docs/modules/backlog.md, Bugs).
    ['if inside a text', 'let label = &{\n  text(0, 0) {\n    if (PI) { tspan()`a`; }\n  }\n};', PI_REFUSED],
    ['the conditional expression', 'let ok = true;\nlog(PI ? 1 : 2);', `Line 2: ${PI_REFUSED}`],
    ['assert', 'let ok = true;\nassert(PI);', `Line 2: ${PI_REFUSED}`],
    ['assert with a message', "let ok = true;\nassert(sin, 'never fails');", `Line 2: ${SIN_REFUSED}`],
    // A switch's errors carry the switch's line.
    ['a case guard', "let size = 3;\nswitch (size) {\n  case 3 where PI { log('three'); }\n}", `Line 2: ${PI_REFUSED}`],
    ['a case guard in a switch expression', 'let size = 3;\nlet word = switch (size) {\n  case 3 where sin { 1 }\n  default { 0 }\n};', `Line 2: ${SIN_REFUSED}`],
  ])('%s refuses a built-in function named without its parentheses', (_label, source, message) => {
    expect(() => compile(source)).toThrow(message);
  });

  it('called, a built-in function is a test like any other in if, ? : and assert', () => {
    expect(logged("if (PI()) { log('yes'); } else { log('no'); }")).toEqual(['yes']);
    expect(logged("if (sin(0)) { log('yes'); } else { log('no'); }")).toEqual(['no']);
    expect(valueOf('PI() ? 1 : 2')).toBe('1');
    expect(() => compile('assert(PI());')).not.toThrow();
    expect(() => compile('assert(sin(0));')).toThrow('assertion failed');
  });

  it('a variable that holds a function is still a test in if, ? : and assert', () => {
    expect(logged("let after = sin;\nif (after) { log('yes'); } else { log('no'); }")).toEqual(['yes']);
    expect(valueOf('after ? 1 : 2', 'let after = PI;')).toBe('1');
    expect(valueOf('after ? 1 : 2', 'let after = null;')).toBe('2');
    expect(() => compile('let after = sin;\nassert(after);')).not.toThrow();
    // A function of the program by its own name is not a built-in: it stays a value that counts as true.
    expect(logged("fn ready() { return 0; }\nif (ready) { log('yes'); }")).toEqual(['yes']);
    expect(logged("let after = sin;\nswitch (3) {\n  case 3 where after { log('three'); }\n}")).toEqual(['three']);
    expect(logged("switch (3) {\n  case 3 where PI() > 3 { log('three'); }\n}")).toEqual(['three']);
  });

  it('a value a block returns is a value, not a test: filter keeps its old rule', () => {
    // `return sin;` hands back a function, as a variable that holds one would. The refusal
    // is for a built-in's name written where the test itself is (code review, 2026-12-16).
    expect(logged('let kept = [1, 2, 3].filter {|n| return sin; };\nlog(kept.length);')).toEqual(['3']);
  });

  it('a branch that is never reached is never looked at', () => {
    expect(valueOf('false ? (PI ? 1 : 2) : 3')).toBe('3');
    expect(logged("if (false) { if (PI) { log('in'); } } else { log('out'); }")).toEqual(['out']);
    // A guard is asked only once its pattern has matched.
    expect(logged("switch (3) {\n  case 4 where PI { log('four'); }\n  default { log('other'); }\n}")).toEqual(['other']);
  });

  it('the four cases of && and of ||', () => {
    expect([valueOf('true && true'), valueOf('true && false'), valueOf('false && true'), valueOf('false && false')]).toEqual(['true', 'false', 'false', 'false']);
    expect([valueOf('true || true'), valueOf('true || false'), valueOf('false || true'), valueOf('false || false')]).toEqual(['true', 'true', 'true', 'false']);
  });

  it('the result is true or false, never one of the two values', () => {
    expect(valueOf("5 && 'yes'")).toBe('true');
    expect(valueOf("'no' || 5")).toBe('true');
    expect(valueOf('null || 0', '')).toBe('false');
    expect(valueOf('7 && 3')).toBe('true');
    // A boolean is a number: it adds as 1 or 0.
    expect(valueOf('(7 && 3) + 1')).toBe('2');
  });

  it('a fallback is a conditional, not ||: the docs’ two ways', () => {
    // docs/syntax.md: `name || 'untitled'` is true, not a fallback.
    expect(valueOf("name || 'untitled'", 'let name = null;')).toBe('true');
    expect(valueOf("name != null ? name : 'untitled'", 'let name = null;')).toBe('untitled');
    expect(valueOf("name != null ? name : 'untitled'", "let name = '';")).toBe('');
    expect(valueOf('size != null ? size : 10', 'let size = 0;')).toBe('0');
    expect(valueOf("name ? name : 'untitled'", "let name = '';")).toBe('untitled');
    expect(valueOf('size ? size : 10', 'let size = 0;')).toBe('10');
  });

  it('the docs’ row with no fret', () => {
    const row = 'let row = { string: 6 };';
    expect(valueOf('row.fret != null && row.fret > 0', row)).toBe('false');
    expect(valueOf('row.fret == null || row.fret > 12', row)).toBe('true');
    expect(() => compile(`${row}\nlog(row.fret > 0 && row.fret != null);`)).toThrow(/Cannot use null in arithmetic expression/);
    // The value itself as the guard also stops at 0, a real fret (an open string).
    expect(valueOf('open.fret && open.fret >= 0', 'let open = { fret: 0 };')).toBe('false');
    expect(valueOf('open.fret != null && open.fret >= 0', 'let open = { fret: 0 };')).toBe('true');
  });

  it('&& binds tighter than ||, and both read left to right', () => {
    // The docs' own example: a || b && c is a || (b && c).
    expect(valueOf('true || false && false')).toBe(valueOf('true || (false && false)'));
    expect(valueOf('true || false && false')).not.toBe(valueOf('(true || false) && false'));
    expect(valueOf('false && false || true')).toBe('true');
    expect(valueOf('true || false && false')).toBe('true');
    expect(valueOf('(true || false) && false')).toBe('false');
  });
});

describe('&& and || work out the right side only when it is needed', () => {
  // `seen` records each call, so a test can tell which side ran.
  const SETUP = `
    let seen = [];
    fn yes(name) { seen.push(name); return true; }
    fn no(name) { seen.push(name); return false; }
  `;
  const ran = (expression: string): string[] => logged(`${SETUP}\nlet result = ${expression};\nlog(result);\nlog(seen.length);\nfor (name in seen) { log(name); }`);

  it('a false left side of && skips the right', () => {
    expect(ran("no('left') && yes('right')")).toEqual(['false', '1', 'left']);
  });

  it('a true left side of && runs the right, and the right decides', () => {
    expect(ran("yes('left') && no('right')")).toEqual(['false', '2', 'left', 'right']);
    expect(ran("yes('left') && yes('right')")).toEqual(['true', '2', 'left', 'right']);
  });

  it('a true left side of || skips the right', () => {
    expect(ran("yes('left') || no('right')")).toEqual(['true', '1', 'left']);
  });

  it('a false left side of || runs the right, and the right decides', () => {
    expect(ran("no('left') || yes('right')")).toEqual(['true', '2', 'left', 'right']);
    expect(ran("no('left') || no('right')")).toEqual(['false', '2', 'left', 'right']);
  });

  it('a chain stops at the first side that decides it', () => {
    expect(ran("yes('a') && no('b') && yes('c')")).toEqual(['false', '2', 'a', 'b']);
    expect(ran("no('a') || yes('b') || yes('c')")).toEqual(['true', '2', 'a', 'b']);
    expect(ran("no('a') && yes('b') || yes('c')")).toEqual(['true', '2', 'a', 'c']);
  });

  it('each side is worked out once', () => {
    expect(ran("yes('a') && yes('b')")).toEqual(['true', '2', 'a', 'b']);
  });

  it('a skipped side draws nothing and logs nothing', () => {
    const source = `
      fn mark() {
        M 10 10
        h 5
        log('drawn');
        return true;
      }
      let a = false && mark();
      let b = true || mark();
      log(a, b);
    `;
    const result = compile(source);
    expect(result.logs.map((entry) => entry.parts.map((part) => part.value).join(' '))).toEqual(['false true']);
    expect(result.layers.map((layer) => ('data' in layer ? layer.data : '')).join('')).toBe('');
  });
});

describe('a test guards the one after it', () => {
  it('x != null && x > 0 is false on a null, with no error (it was "Cannot use null in arithmetic expression")', () => {
    expect(valueOf('fret != null && fret > 0', 'let fret = null;')).toBe('false');
    expect(valueOf('fret != null && fret > 0', 'let fret = 3;')).toBe('true');
    expect(valueOf('fret != null && fret > 0', 'let fret = 0;')).toBe('false');
  });

  it('x == null || x > 12 is true on a null, with no error', () => {
    expect(valueOf('fret == null || fret > 12', 'let fret = null;')).toBe('true');
    expect(valueOf('fret == null || fret > 12', 'let fret = 3;')).toBe('false');
  });

  it('the value itself can be the guard: x && x > 0', () => {
    expect(valueOf('fret && fret > 0', 'let fret = null;')).toBe('false');
    expect(valueOf('fret && fret > 0', 'let fret = 2;')).toBe('true');
  });

  it('a row of a table with a key missing', () => {
    const rows = "let rows = [{ name: 'a', size: 4 }, { name: 'b' }, { name: 'c', size: 0 }];";
    expect(logged(`${rows}\nfor (row in rows) { if (row.size != null && row.size > 2) { log(row.name); } }`)).toEqual(['a']);
    expect(logged(`${rows}\nfor (row in rows) { if (row.size == null || row.size == 0) { log(row.name); } }`)).toEqual(['b', 'c']);
  });

  it('works wherever an expression goes: a ternary, a filter block, a case guard, calc()', () => {
    expect(valueOf("fret != null && fret > 0 ? 'dot' : 'none'", 'let fret = null;')).toBe('none');
    expect(logged('let frets = [null, 3, 0, 2];\nlet pressed = frets.filter() {|fret| return fret != null && fret > 0; };\nlog(pressed.length);')).toEqual(['2']);
    expect(logged("let fret = null;\nswitch (1) { case 1 where fret != null && fret > 0 { log('pressed'); } default { log('open'); } }")).toEqual(['open']);
    expect(compile('let w = null;\nM calc(w != null && w > 0 ? w : 5) 0').layers[0]).toMatchObject({ data: 'M 5 0' });
  });

  it('in a loop, with continue and break', () => {
    const source = `
      let frets = [null, 3, 0, 2, null, 9];
      let seen = [];
      for (fret in frets) {
        if (fret == null || fret == 0) {
          continue;
        }
        if (fret != null && fret > 8) {
          break;
        }
        seen.push(fret);
      }
      log(seen.length, seen[0], seen[1]);
    `;
    expect(logged(source)).toEqual(['2 3 2']);
  });

  it('inside a path block and a text block', () => {
    const path = compile('let fret = null;\nlet b = @{\n  if (fret != null && fret > 0) {\n    h 10\n  }\n  v 5\n};\nb.drawTo(1, 2);');
    expect(path.layers[0]).toMatchObject({ data: 'M 1 2 v 5' });
    const text = compile("define TextLayer('t') #{}\nlet fret = null;\nlet b = &{\n  if (fret == null || fret > 0) {\n    text(0, 0)`open`;\n  }\n};\nlayer('t').apply {\n  b.drawTo(3, 4);\n}");
    const layer = text.layers.find((candidate) => candidate.name === 't') as { textElements?: { x: number; y: number }[] };
    expect(layer.textElements).toHaveLength(1);
    expect(layer.textElements?.[0]).toMatchObject({ x: 3, y: 4 });
  });

  it('a skipped right side is not applied either: `false && list.map() << worker` never runs the worker', () => {
    const source = `
      let calls = [];
      let double = {|v| calls.push(v); return v * 2; };
      let a = false && [1, 2].map() << double;
      let b = true || [1, 2].map() << double;
      log(a, b, calls.length);
      let c = true && [1, 2].map() << double;
      log(c, calls.length);
    `;
    expect(logged(source)).toEqual(['false true 0', 'true 2']);
  });

  it('the side that is reached still fails as it did: a null in a comparison is an error', () => {
    expect(() => compile('let fret = null;\nlog(true && fret > 0);')).toThrow(/Cannot use null in arithmetic expression/);
    expect(() => compile('let fret = null;\nlog(false || fret > 0);')).toThrow(/Cannot use null in arithmetic expression/);
    expect(() => compile('let fret = null;\nlog(fret > 0 && fret != null);')).toThrow(/Cannot use null in arithmetic expression/);
  });
});

describe('what did not change', () => {
  it('unary minus still needs a number', () => {
    expect(() => compile('let v = null;\nlog(-v);')).toThrow(/Cannot use null in arithmetic expression/);
    expect(() => compile("let v = 'a';\nlog(-v);")).toThrow(/Unary operator - requires numeric operand/);
  });

  it('arithmetic and comparison on a null are still errors', () => {
    expect(() => compile('let v = null;\nlog(v + 1);')).toThrow(/Cannot use null in arithmetic expression/);
    expect(() => compile('let v = null;\nlog(v > 0);')).toThrow(/Cannot use null in arithmetic expression/);
  });

  it('== and != compare a null without an error', () => {
    expect(valueOf('v == null', 'let v = null;')).toBe('true');
    expect(valueOf('v != 0', 'let v = null;')).toBe('true');
  });
});
