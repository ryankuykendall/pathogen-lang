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

  // The one value the operators refuse (docs/syntax.md "Logical Operators"): a built-in
  // function written by its own name with no parentheses. It is always there, so asking
  // whether it counts as true can only be a forgotten `()`.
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

  it('if and the conditional expression take a built-in function as true, as they always have', () => {
    expect(logged("if (PI) { log('yes'); } else { log('no'); }")).toEqual(['yes']);
    expect(valueOf('PI ? 1 : 2')).toBe('1');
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
