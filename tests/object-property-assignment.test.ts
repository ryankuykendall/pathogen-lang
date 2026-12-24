/**
 * `obj.key = value` (docs/objects.md "Writing Properties"): a dot write sets
 * a key of a plain object, as a bracket write does. What it can't set — the
 * `length` of an object, a built-in value's property, an enum's member — is
 * an error that says so (docs/syntax.md "User-Defined Enums").
 */
import { describe, expect, it } from 'vitest';

import { compile } from '../src';
import { formatDocument } from '../src/language-services/formatter';
import { StringTextDocument } from '../src/language-services/document';

const logsOf = (source: string): string[] =>
  compile(source).logs.map((entry) => entry.parts.map((part) => part.value).join(' '));

const errorOf = (source: string): string => {
  try {
    compile(source);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('expected the compile to fail');
};

describe('docs: writing properties with a dot', () => {
  it('gives a key a new value, and adds a key the object lacks', () => {
    expect(
      logsOf('let tally = { mountains: 0 };\ntally.mountains = tally.mountains + 1;\ntally.valleys = 4;\nlog(tally);'),
    ).toEqual(['{mountains: 1, valleys: 4}']);
  });

  it('writes to an object inside another, an item of an array and a loop item', () => {
    expect(
      logsOf(
        [
          'let shape = { center: { x: 100, y: 100 }, radius: 50 };',
          'shape.center.x = 120;',
          "let rows = [{ name: 'warp', count: 0 }, { name: 'weft', count: 0 }];",
          'rows[0].count = 3;',
          'for (row in rows) {',
          '  row.count = row.count + 1;',
          '}',
          'log(shape.center.x);',
          'log(rows[0].count, rows[1].count);',
        ].join('\n'),
      ),
    ).toEqual(['120', '4 1']);
  });

  it('changes the object itself: every holder sees it, and a copy does not', () => {
    expect(
      logsOf('let a = { x: 1 };\nlet b = a;\nlet mine = { ...a };\nb.x = 99;\nlog(a.x, b.x, mine.x);'),
    ).toEqual(['99 99 1']);
  });

  it('a function can write to the object it is handed', () => {
    expect(
      logsOf('fn tick(row) {\n  row.count = row.count + 1;\n}\nlet row = { count: 1 };\ntick(row);\ntick(row);\nlog(row.count);'),
    ).toEqual(['3']);
  });
});

describe('a dot write is the bracket write of the same key', () => {
  const SETUPS: Array<[string, string, string]> = [
    ['a new key', 'let o = {};', 'log(o.a, o.length);'],
    ['a key the object has', 'let o = { a: 1, b: 2 };', 'log(o.a, o.b, o.length);'],
    ['a const object', 'const o = { a: 1 };', 'log(o.a);'],
    ['a rest of a destructure', 'let { x, ...o } = { x: 1, a: 2 };', 'log(o.a, o.length);'],
    ['an object a function returned', 'fn make() {\n  return { a: 1 };\n}\nlet o = make();', 'log(o.a);'],
  ];

  it.each(SETUPS)('%s', (_name, setup, read) => {
    const byDot = logsOf(`${setup}\no.a = 7;\n${read}`);
    const byBracket = logsOf(`${setup}\no['a'] = 7;\n${read}`);
    expect(byDot).toEqual(byBracket);
    expect(byDot[0].startsWith('7')).toBe(true);
  });

  it('the value can be anything a key can hold', () => {
    expect(
      logsOf(
        "let o = {};\no.point = Point(1, 2);\no.list = [1, 2];\no.inner = { deep: true };\no.none = null;\no.angle = 90deg;\nlog(o.point.x, o.list.length, o.inner.deep, o.none, o.angle);",
      ),
    ).toEqual(['1 2 true null 90deg']);
  });

  // `let turn = arcFromPolarOffset(…)` draws the arc and keeps where it ended.
  // A write to a key, or to an item of a list, does the same.
  it.each([
    ['let', 'let kept = arcFromPolarOffset(0deg, 10, 90deg);', 'kept'],
    ['a dot write', 'let o = {};\no.kept = arcFromPolarOffset(0deg, 10, 90deg);', 'o.kept'],
    ['a bracket write', "let o = {};\no['kept'] = arcFromPolarOffset(0deg, 10, 90deg);", "o['kept']"],
    ['a write to an item of a list', 'let list = [0];\nlist[0] = arcFromPolarOffset(0deg, 10, 90deg);', 'list[0]'],
  ])('a path function that gives a result draws its path and its result is kept: %s', (_name, write, read) => {
    const viaLet = compile('M 0 0\nlet kept = arcFromPolarOffset(0deg, 10, 90deg);\nlog(kept.point.x, kept.point.y);');
    const result = compile(`M 0 0\n${write}\nlog(${read}.point.x, ${read}.point.y);`);
    const pathOf = (r: ReturnType<typeof compile>): string => r.layers.map((layer) => ('data' in layer ? layer.data : '')).join('');
    expect(pathOf(viaLet)).toMatch(/^M 0 0 .*A 10 10 /);
    expect(pathOf(result)).toBe(pathOf(viaLet));
    expect(result.logs[0].parts.map((part) => part.value)).toEqual(viaLet.logs[0].parts.map((part) => part.value));
  });

  it('a key whose name is a method of objects is still only a key', () => {
    expect(logsOf("let o = {};\no.has = 5;\nlog(o['has'], o.has('has'), o.has('other'));")).toEqual(['5 true false']);
  });
});

describe('where a dot write happens', () => {
  it('inside a text block, a path block and a block of .map', () => {
    expect(
      logsOf('let o = { a: 1 };\nlet t = &{\n  o.a = 7;\n  text(0, 0)`a`;\n};\nlog(o.a);'),
    ).toEqual(['7']);
    expect(logsOf('let o = { a: 1 };\nlet p = @{\n  o.a = 8;\n  h 10\n};\nlog(o.a);')).toEqual(['8']);
    expect(
      logsOf('let rows = [{ n: 0 }, { n: 5 }];\nlet seen = rows.map {|row|\n  row.n = row.n + 1;\n  return row.n;\n};\nlog(seen, rows[1].n);'),
    ).toEqual(['[1, 6] 6']);
  });

  it('an object is not locked while a loop goes through its keys', () => {
    expect(
      logsOf('let o = { a: 1, b: 2 };\nfor (key in o) {\n  o.seen = key;\n}\nlog(o.seen, o.length);'),
    ).toEqual(['b 3']);
  });
});

describe('what a dot write refuses', () => {
  it('length, which is the number of keys', () => {
    expect(errorOf('let tally = { a: 1 };\ntally.length = 5;')).toBe(
      "Line 2, col 1: Cannot assign to tally.length — length is the number of keys an object has. For a key named length, write tally['length']",
    );
    // …and the bracket write the message names sets a key that brackets read.
    expect(logsOf("let tally = { a: 1 };\ntally['length'] = 5;\nlog(tally.length, tally['length']);")).toEqual(['2 5']);
  });

  it('length of an object the message cannot spell', () => {
    expect(errorOf('fn make() {\n  return {};\n}\nmake().length = 5;')).toBe(
      "Line 4, col 1: Cannot assign to length — length is the number of keys an object has. For a key named length, write it in brackets: ['length']",
    );
  });

  it.each([
    ['a Point', 'let held = Point(1, 2);', 'held.x = 5;', 'x'],
    ['an array', 'let held = [1];', 'held.length = 5;', 'length'],
    ['a string', "let held = 'abc';", 'held.length = 5;', 'length'],
    ['a number', 'let held = 4;', 'held.x = 5;', 'x'],
    ['null', 'let held = null;', 'held.x = 5;', 'x'],
    ['a style block', 'let held = #{ fill: red; };', 'held.fill = 5;', 'fill'],
    ['the viewbox', 'define ViewBox(0, 0, 100, 50);', 'viewbox.width = 5;', 'width'],
  ])('a property of %s', (_name, setup, change, property) => {
    expect(errorOf(`${setup}\n${change}`)).toBe(`Line 2: Cannot assign to property '${property}'`);
  });
});

describe('docs: an enum’s members are fixed', () => {
  const MESSAGE =
    "Cannot change Season — it is an enum, and an enum's members are fixed. For values that change, copy it into an object: { ...Season }";
  const SEASON = "enum Season { Spring = 'vernal', Summer = 'estival' }";

  it.each([
    ['a dot write', "Season.Spring = 'early';"],
    ['a bracket write', "Season['Spring'] = 'early';"],
    ['a new member by dot', "Season.Autumn = 'late';"],
    ['a new member by bracket', "Season['Autumn'] = 'late';"],
    ['Object.delete', "Object.delete(Season, 'Spring');"],
  ])('%s', (_name, change) => {
    expect(errorOf(`${SEASON}\n${change}`)).toBe(`Line 2, col 1: ${MESSAGE}`);
  });

  it('through another name for the enum', () => {
    expect(errorOf(`${SEASON}\nlet other = Season;\nother.Spring = 'early';`)).toBe(`Line 3, col 1: ${MESSAGE}`);
  });

  it('…and the copy the message suggests can change, leaving the enum alone', () => {
    expect(
      logsOf(`${SEASON}\nlet own = { ...Season };\nown.Spring = 'early';\nown.Autumn = 'late';\nlog(own.Spring, own.length, Season.Spring, Season.length);`),
    ).toEqual(['early 3 vernal 2']);
  });

  it.each([
    ['a dot write', "Interpolation.SRGB = 'x';"],
    ['a bracket write', "Interpolation['SRGB'] = 'x';"],
    ['Object.delete', "Object.delete(Interpolation, 'SRGB');"],
  ])('a built-in enum is fixed too: %s', (_name, change) => {
    expect(errorOf(change)).toBe(
      "Line 1, col 1: Cannot change Interpolation — it is an enum, and an enum's members are fixed. For values that change, copy it into an object: { ...Interpolation }",
    );
  });

  it('…and a copy of a built-in enum can change', () => {
    expect(logsOf("let own = { ...Interpolation };\nown.SRGB = 'x';\nlog(own.SRGB, Interpolation.SRGB);")).toEqual(['x srgb']);
  });

  it('reading an enum is as it was: members, keys, a loop, a merge', () => {
    expect(
      logsOf(`${SEASON}\nlog(Season.Spring, Object.keys(Season));\nfor ([name, value] in Season) {\n  log(name, value);\n}\nlet more = Season << { Autumn: 'late' };\nmore.Winter = 'cold';\nlog(more.length, Season.length);`),
    ).toEqual(['vernal [Spring, Summer]', 'Spring vernal', 'Summer estival', '4 2']);
  });
});

describe('Format Document', () => {
  it('keeps a dot write as written', () => {
    const source = 'let o = {\n  a: 1,\n};\no.a = o.a + 1;\no.b.c = 2;\nrows[0].count = o.a;\n';
    const edits = formatDocument(new StringTextDocument(source));
    expect(edits).toEqual([]);
  });
});
