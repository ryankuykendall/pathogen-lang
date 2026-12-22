// `<<` is never an operator of calc() (docs/syntax.md "Expressions with calc()").
//
// calc() is arithmetic. `<<` merges objects and styles, joins path blocks and text
// blocks, and applies a worker: none of that works a number out, so a `<<` that calc()
// would have to work with is refused as the program is read, wherever the calc() is
// written: as calc()'s whole value, or as an operand of its arithmetic. Parentheses
// alone change nothing. What is allowed is a number read from a merge: a member, an
// index, a call that takes it.
import { describe, expect, it } from 'vitest';

import { compile } from '../src';
import { getDiagnostics } from '../src/language-services/diagnostics';
import { StringTextDocument } from '../src/language-services/document';
import { formatDocument } from '../src/language-services/formatter';
import { analyzeScopes } from '../src/language-services/scope-analysis';
import { DiagnosticSeverity } from '../src/language-services/types';
import { parse, parseLezer } from '../src/parser';
import { MERGE_IN_CALC_MESSAGE } from '../src/parser/ast-builder';
import { compilePath } from './helpers';

const HEAD = 'let a = @{ h 50 };\nlet b = @{ v 30 };\n';

/** The error for a program, as `line:column message`, or null when it compiles. */
function refusal(source: string): string | null {
  try {
    compile(source);
    return null;
  } catch (error) {
    const match = /^Parse error at line (\d+), column (\d+): (.*)$/s.exec((error as Error).message);
    return match ? `${match[1]}:${match[2]} ${match[3]}` : `unpositioned: ${(error as Error).message}`;
  }
}
const at = (line: number, column: number): string => `${line}:${column} ${MERGE_IN_CALC_MESSAGE}`;

describe('the message', () => {
  it('names the operator, says what to write, and shows how to read a number from the result', () => {
    expect(MERGE_IN_CALC_MESSAGE).toBe(
      "'<<' can't be an operator in calc(). Write it on its own first, as in `let joined = first << second;`, then use a number in calc(): the name itself if it is a number, or one read from it, as in calc(joined.length)",
    );
  });
});

describe('calc() refuses `<<` as one of its operators, whatever `<<` would do', () => {
  // [what, source, line, column]: the position is where the merge starts.
  const kinds: [string, string, number, number][] = [
    ['two path blocks joined', `${HEAD}let c = calc(a << b);`, 3, 14],
    ['a chain of three, the last a method call', `${HEAD}let c = calc(a << b << a.rotate(90deg));`, 3, 14],
    ['two style blocks merged', 'let one = #{ fill: red; };\nlet two = #{ stroke: blue; };\nlet both = calc(one << two);', 3, 17],
    ['two objects merged', 'let one = { size: 1 };\nlet two = { depth: 2 };\nlet both = calc(one << two);', 3, 17],
    ['two text blocks joined', 'let one = &{ text(0, 0)`a`; };\nlet two = &{ text(0, 9)`b`; };\nlet both = calc(one << two);', 3, 17],
    ['a worker applied', 'let double = {|v| return v * 2; };\nlet twice = calc([1, 2].map() << double);', 2, 18],
  ];
  it.each(kinds)('%s', (_what, source, line, column) => {
    expect(refusal(source)).toBe(at(line, column));
  });
});

describe('wherever the calc() is written', () => {
  const places: [string, string, number, number][] = [
    ['a let', `${HEAD}let c = calc(a << b);`, 3, 14],
    ['a const', `${HEAD}const c = calc(a << b);`, 3, 16],
    ['an assignment', `${HEAD}let c = a;\nc = calc(a << b);`, 4, 10],
    ['a return, in a function that is called', `${HEAD}fn both() {\n  return calc(a << b);\n}\nlet c = both();`, 4, 15],
    ['a return, in a function nothing calls', `${HEAD}fn both() {\n  return calc(a << b);\n}`, 4, 15],
    ['a lambda', `${HEAD}let both = {|| return calc(a << b); };`, 3, 28],
    ['a let inside a block that a return holds', `${HEAD}fn both() {\n  return [1].map {|v|\n    let joined = calc(a << b);\n    return v;\n  };\n}`, 5, 23],
    ['a call argument', `fn same(shape) { return shape; }\n${HEAD}let c = same(calc(a << b));`, 4, 19],
    ['a method argument', `${HEAD}let list = [];\nlist.push(calc(a << b));`, 4, 16],
    ['a list', `${HEAD}let list = [calc(a << b)];`, 3, 18],
    ['an object value', `${HEAD}let parts = { both: calc(a << b) };`, 3, 26],
    ['an if condition', `${HEAD}if (calc(a << b)) {\n  M 0 0\n}`, 3, 10],
    ['a for loop', `${HEAD}for (item in calc([1] << [2])) {\n  M 0 0\n}`, 3, 19],
    ['a path command argument', `${HEAD}M 10 10\nh calc(a << b)`, 4, 8],
    ['a path command argument in a path block', `${HEAD}let c = @{\n  h 5\n  v calc(a << b)\n};`, 5, 10],
    ['a template', `${HEAD}let words = \`n \${calc(a << b)}\`;`, 3, 23],
    ['a return whose value runs over lines', `${HEAD}fn both() {\n  return [\n    1,\n    calc(a << b),\n  ];\n}`, 6, 10],
    ["a call's argument in a path argument", `${HEAD}fn pick(first, second) { return second; }\nM pick(1,   calc(a << b)) 0`, 4, 18],
    ["a switch expression's arm", `${HEAD}let c = switch (1) { case 1 { calc(a << b) } default { a } };`, 3, 36],
  ];
  it.each(places)('%s', (_where, source, line, column) => {
    expect(refusal(source)).toBe(at(line, column));
  });

  it('an if inside a text block: reported at the if', () => {
    const source = `${HEAD}let names = TextLayer('names') #{};\nnames.apply {\n  text(0, 0) {\n    if (calc(a << b)) { \`x\` }\n  }\n}`;
    expect(refusal(source)).toBe(at(6, 5));
  });
});

describe('with other operators around it, and no brackets between', () => {
  const shapes: [string, string, number, number][] = [
    ['in a sum', `${HEAD}let c = calc(1 + a << b);`, 3, 14],
    ['after a sign', `${HEAD}let c = calc(-a << b);`, 3, 14],
    ["a ternary's first choice", `${HEAD}let c = calc(true ? a << b : a);`, 3, 21],
    ["a ternary's second choice", `${HEAD}let c = calc(true ? a : a << b);`, 3, 25],
    ["a ternary's test", `${HEAD}let c = calc(a << b ? 1 : 2);`, 3, 14],
    ['a comparison', `${HEAD}let c = calc(a << b == a);`, 3, 14],
  ];
  it.each(shapes)('%s', (_shape, source, line, column) => {
    expect(refusal(source)).toBe(at(line, column));
  });
});

describe('parentheses alone change nothing: the result is still not a number', () => {
  const shapes: [string, string, number, number][] = [
    ['the whole value', `${HEAD}let c = calc((a << b));`, 3, 15],
    ['the whole value, in a path argument', `${HEAD}M 10 10\nh calc((a << b))`, 4, 9],
    ['an operand of a comparison', `${HEAD}let c = calc((a << b) == a);`, 3, 15],
    ['an operand of a sum', `${HEAD}let c = calc(1 + (a << b));`, 3, 19],
    ["a ternary's test", `${HEAD}let c = calc((a << b) ? 1 : 2);`, 3, 15],
    ["a ternary's choice", `${HEAD}let c = calc(true ? (a << b) : a);`, 3, 22],
    ['twice over', `${HEAD}let c = calc(((a << b)));`, 3, 16],
    ["a switch arm's value", `${HEAD}let c = calc(switch (1) { case 1 { a << b } default { a } });`, 3, 36],
    ["a switch's default", `${HEAD}let c = calc(switch (1) { case 1 { a } default { a << b } });`, 3, 50],
  ];
  it.each(shapes)('%s', (_shape, source, line, column) => {
    expect(refusal(source)).toBe(at(line, column));
  });
});

describe('a `<<` that does make a number: a worker applied to reduce', () => {
  const HEAD_SUM = 'let add = {|total, size| return total + size; };\nlet sizes = [10, 20, 30];\n';

  it('is refused in calc() like every other `<<`', () => {
    expect(refusal(`${HEAD_SUM}M 10 10\nh calc(sizes.reduce(0) << add)`)).toBe(at(4, 8));
    expect(refusal(`${HEAD_SUM}let half = calc((sizes.reduce(0) << add) / 2);`)).toBe(at(3, 18));
  });

  it('and goes in a let, whose name calc() takes (the docs’ example)', () => {
    expect(compilePath(`${HEAD_SUM}let whole = sizes.reduce(0) << add;\nM 10 10\nh calc(whole / 2)`)).toBe('M 10 10 h 30');
  });
});

describe('the formatter keeps the parentheses a read from a merge needs', () => {
  const format = (source: string): string => {
    const edits = formatDocument(new StringTextDocument(source));
    return edits.length === 0 ? source : edits[0].newText;
  };
  // Each is already as the formatter writes it, so formatting must leave it alone,
  // and it must compile after as before.
  const kept: [string, string][] = [
    ['a member, in a path argument', 'let a = @{\n  h 50\n};\nlet b = @{\n  v 30\n};\nM 10 10\nh calc((a << b).length)\n'],
    ['a member, as a value', 'let a = @{\n  h 50\n};\nlet b = @{\n  v 30\n};\nlet n = (a << b).length;\n'],
    ['a member, in calc() as a value', 'let a = @{\n  h 50\n};\nlet b = @{\n  v 30\n};\nlet n = calc((a << b).length + 1);\n'],
    ['a method', 'let a = @{\n  h 50\n};\nlet b = @{\n  v 30\n};\nlet back = (a << b).reverse();\n'],
    ['a member of a ternary', 'let a = @{\n  h 50\n};\nlet b = @{\n  v 30\n};\nlet n = (true ? a : b).length;\n'],
    ['an index into a ternary', 'let one = [1];\nlet two = [2];\nlet n = (true ? one : two)[0];\n'],
    ['a method on a sum', 'let half = (90deg + 90deg).toTurns();\n'],
    ['a ternary as a ternary’s test', 'let n = (true ? false : true) ? 1 : 2;\n'],
  ];
  it.each(kept)('%s', (_what, source) => {
    expect(() => compile(source)).not.toThrow();
    expect(format(source)).toBe(source);
  });

  it('a method on a merge still means the merge: the drawing is the same before and after', () => {
    const source = 'let a = @{\n  h 50\n};\nlet b = @{\n  v 30\n};\nlet back = (a << b).reverse();\nM 10 10\nback.draw();\n';
    expect(compilePath(format(source))).toBe(compilePath(source));
    expect(compilePath(source)).toBe('M 10 10 v -30 h -50');
  });

  it('a file that breaks the rule is left as written, not half-formatted', () => {
    const source = 'let a = @{ h 50 };\nlet b = @{ v 30 };\nlet c = calc(a << b);\n';
    expect(format(source)).toContain('let c = calc(a << b);');
  });

  const HEAD_BLOCKS = 'let a = @{\n  h 50\n};\nlet b = @{\n  v 30\n};\n';

  it('three methods on a merge: the chain starts from the merge in parentheses', () => {
    const source = `${HEAD_BLOCKS}let c = (a << b).reverse().reverse().reverse();\nM 10 10\nc.draw();\n`;
    const out = format(source);
    expect(out).toContain('let c = (a << b)\n    .reverse()\n    .reverse()\n    .reverse();');
    expect(compilePath(out)).toBe(compilePath(source));
  });

  it('an index assignment through a ternary', () => {
    const source = "let one = {\n  size: 1,\n};\nlet two = {\n  size: 2,\n};\n(true ? one : two)['size'] = 5;\nlog(one.size);\n";
    expect(format(source)).toBe(source);
    expect(compile(source).logs[0].parts[0].value).toBe('5');
  });

  it('a statement that starts with `(` after a path command keeps the `;` that separates them', () => {
    const source = `${HEAD_BLOCKS}M 10 10\nh 5;\n(a << b).draw();\n`;
    expect(compilePath(source)).toBe('M 10 10 h 5 h 50 v 30');
    const out = format(source);
    expect(out).toBe(source);
    expect(compilePath(out)).toBe('M 10 10 h 5 h 50 v 30');
  });

  it('with a comment and a blank line between them too', () => {
    const source = `${HEAD_BLOCKS}M 10 10\nh 5;\n\n// the joined path\n(a << b).draw();\n`;
    expect(format(source)).toBe(source);
    expect(compilePath(format(source))).toBe('M 10 10 h 5 h 50 v 30');
  });

  it('and a path command followed by anything else still has no `;`', () => {
    const source = `${HEAD_BLOCKS}M 10 10\nh 5;\na.draw();\n`;
    expect(format(source)).toBe(`${HEAD_BLOCKS}M 10 10\nh 5\na.draw();\n`);
  });
});

describe('the editors still read a file that breaks the rule', () => {
  it('names declared around the refused line are still found', () => {
    const scopes = analyzeScopes(new StringTextDocument(`${HEAD}let c = calc(a << b);\nlet after = 1;`));
    expect(scopes.declarations.map((d) => d.name)).toEqual(['a', 'b', 'c', 'after']);
  });

  it('and a half-typed one does not throw', () => {
    const source = `${HEAD}let c = calc(a << `;
    expect(() => analyzeScopes(new StringTextDocument(source))).not.toThrow();
    expect(() => getDiagnostics(new StringTextDocument(source))).not.toThrow();
  });

  it('the lenient parse builds the refused calc(), and the strict one stops at it', () => {
    const source = `${HEAD}let c = calc(a << b);\nlet after = 1;`;
    const { ast } = parseLezer(source);
    expect(ast.body.map((statement) => statement.type)).toEqual(['LetDeclaration', 'LetDeclaration', 'LetDeclaration', 'LetDeclaration']);
    expect(() => parse(source)).toThrow(MERGE_IN_CALC_MESSAGE);
    // The lenient build leaves nothing switched on behind it.
    expect(() => parse(source)).toThrow(MERGE_IN_CALC_MESSAGE);
  });
});

describe('a `<<` that something reads from, or encloses, is not calc()’s operator', () => {
  it('the join named first, then a number read from the name (the docs’ first example)', () => {
    const source = 'let top = @{ h 50 };\nlet side = @{ v 30 };\nlet corner = top << side;\nM 10 10\nh calc(corner.length / 2)';
    expect(compilePath(source)).toBe('M 10 10 h 40');
  });

  it("a join passed to the reader's own function (the docs’ lengthOf)", () => {
    const source = 'fn lengthOf(shape) { return shape.length; }\nlet top = @{ h 50 };\nlet side = @{ v 30 };\nM 10 10\nh calc(lengthOf(top << side) * 2)';
    expect(compilePath(source)).toBe('M 10 10 h 160');
  });

  it('a worker’s result named first (the docs’ Applying workers example)', () => {
    const source = 'let sum = {|acc, v| return calc(acc + v); };\nlet total = [1, 2, 3].reduce(0) << sum;\nM 10 10\nh calc(total / 2)';
    expect(compilePath(source)).toBe('M 10 10 h 3');
    expect(refusal('let sum = {|acc, v| return calc(acc + v); };\nM 10 10\nh calc([1, 2, 3].reduce(0) << sum)')).toBe(at(3, 8));
  });

  it('a number read from a joined path, in a path command (the docs’ example)', () => {
    const source = 'let top = @{ h 50 };\nlet side = @{ v 30 };\nM 10 10\nh calc((top << side).length)';
    expect(compilePath(source)).toBe('M 10 10 h 80');
  });

  it('the same in arithmetic, as a value', () => {
    expect(compilePath(`${HEAD}let n = calc((a << b).length + 1);\nM 10 10\nh n`)).toBe('M 10 10 h 81');
  });

  it("in a call's arguments", () => {
    const source = `fn lengthOf(shape) { return shape.length; }\n${HEAD}M 10 10\nh calc(lengthOf(a << b) * 2)`;
    expect(compilePath(source)).toBe('M 10 10 h 160');
  });

  it("in a method call's arguments", () => {
    const source = `${HEAD}let list = [];\nlist.push(a << b);\nM 10 10\nh calc(list[0].length)`;
    expect(compilePath(source)).toBe('M 10 10 h 80');
  });

  it('in a list, read by an index', () => {
    expect(compilePath(`${HEAD}M 10 10\nh calc([a << b][0].length)`)).toBe('M 10 10 h 80');
  });

  it('in an object', () => {
    expect(compilePath(`${HEAD}M 10 10\nh calc({ both: a << b }.both.length)`)).toBe('M 10 10 h 80');
  });

  it("inside a block's own statements", () => {
    const source = `${HEAD}let sizes = calc([1, 2].map {|v|\n  let joined = a << b;\n  return joined.length * v;\n}[1]);\nM 10 10\nh sizes`;
    expect(compilePath(source)).toBe('M 10 10 h 160');
  });
});

describe('`<<` with no calc() is unchanged', () => {
  it('joins in a let, a return and an argument', () => {
    const source = `${HEAD}fn both() {\n  return a << b;\n}\nfn same(shape) { return shape; }\nlet returned = both();\nlet passed = same(a << b);\nlet joined = a << b << a.rotate(90deg);\nM 10 10\nreturned.draw();\npassed.draw();\njoined.draw();`;
    expect(compilePath(source)).toBe('M 10 10 h 50 v 30 h 50 v 30 h 50 v 30 l 0 50');
  });

  it('a layer takes its style with `<<`', () => {
    const result = compile("const look = #{ stroke: red; };\nlet lines = PathLayer('lines') << look;\nlines.apply {\n  M 0 0\n  h 5\n}");
    expect(result.layers.find((layer) => layer.name === 'lines')?.styles.stroke).toBe('red');
  });
});

describe('the editor shows the same message at the same place', () => {
  it('for a let', () => {
    const diagnostics = getDiagnostics(new StringTextDocument(`${HEAD}let c = calc(a << b);`));
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].message).toBe(MERGE_IN_CALC_MESSAGE);
    expect(diagnostics[0].severity).toBe(DiagnosticSeverity.Error);
    expect(diagnostics[0].range.start).toEqual({ line: 2, character: 13 });
  });

  it('for a return in a function nothing calls', () => {
    const diagnostics = getDiagnostics(new StringTextDocument(`${HEAD}fn both() {\n  return calc(a << b);\n}`));
    expect(diagnostics.map((d) => d.message)).toEqual([MERGE_IN_CALC_MESSAGE]);
    expect(diagnostics[0].range.start).toEqual({ line: 3, character: 14 });
  });

  it('and nothing for a merge in parentheses of its own', () => {
    expect(getDiagnostics(new StringTextDocument(`${HEAD}M 10 10\nh calc((a << b).length)`))).toEqual([]);
  });
});
