// calc() works out a number or an angle, wherever it is written
// (docs/syntax.md "What calc() gives back").
//
// What a reader can tell (a comparison, a logical operator, `!`, text, a list, an object,
// a block, true, false, null, as calc()'s whole value or as a choice of a ternary or a
// switch) the builder refuses as the program is read. The rest (a name, a member, a call)
// the evaluator refuses when the value turns up. A path command's argument is held to the
// same thing: `true` is not 1 there.
import { describe, expect, it } from 'vitest';

import { compile, resolveModules } from '../src';
import { calcNotANumberMessage } from '../src/calc-messages';
import { getDiagnostics } from '../src/language-services/diagnostics';
import { StringTextDocument } from '../src/language-services/document';
import { formatDocument } from '../src/language-services/formatter';
import { analyzeScopes } from '../src/language-services/scope-analysis';
import { compilePath } from './helpers';

import type { ProjectFileHost } from '../src';

/** `kind line:column message` for the error a program stops with, or null when it compiles. */
function refusal(source: string): string | null {
  try {
    compile(source);
    return null;
  } catch (error) {
    const message = (error as Error).message.split('\n')[0];
    const read = /^Parse error at line (\d+), column (\d+): (.*)$/.exec(message);
    if (read) return `read ${read[1]}:${read[2]} ${read[3]}`;
    const run = /^Line (\d+), col (\d+): (.*)$/.exec(message);
    return run ? `run ${run[1]}:${run[2]} ${run[3]}` : `unpositioned: ${message}`;
  }
}
const read = (line: number, column: number, what: string): string => `read ${line}:${column} ${calcNotANumberMessage(what)}`;
const run = (line: number, column: number, what: string): string => `run ${line}:${column} ${calcNotANumberMessage(what)}`;

describe('the message', () => {
  it('says what calc() is for, what it was handed, and what to write', () => {
    expect(calcNotANumberMessage('true or false')).toBe(
      'calc() works out a number or an angle, and this gives true or false. If that is the value you want, leave out calc(); if you want a number, give calc() one',
    );
  });
});

describe('a boolean counts as 1 or 0 in arithmetic, but can’t be what calc() gives back', () => {
  const head = 'let wide = 120;\nlet isWide = wide > 100;\n';

  it('calc(isWide + 1) is a number (the docs’ Numeric Equivalence), and so is a sign on one', () => {
    expect(compilePath(`${head}M 0 0\nh calc(isWide + 1)\nv calc(-isWide)`)).toBe('M 0 0 h 2 v -1');
  });

  it('a bare boolean is still a path argument, as an arc flag is (unchanged, outside calc())', () => {
    expect(compilePath(`${head}M 0 0\nh isWide\nA 50 50 0 isWide 0 100 0`)).toBe('M 0 0 h 1 A 50 50 0 1 0 100 0');
  });

  it('the docs’ fix: a ternary says which number', () => {
    expect(compilePath(`${head}M 0 0\nh calc(isWide ? 80 : 40)`)).toBe('M 0 0 h 80');
  });

  it('the docs’ other fix: a number read from the list', () => {
    expect(compilePath('let sizes = [10, 20];\nlet half = calc(sizes[0] / 2);\nM 0 0\nh half')).toBe('M 0 0 h 5');
  });
});

describe('in a style value', () => {
  const layer = (value: string, before = ''): string => `${before}let lines = PathLayer('lines') #{\n  stroke-width: ${value};\n};\nlines.apply {\n  M 0 0\n  h 5\n}`;
  const widthOf = (source: string): string | undefined => compile(source).layers.find((one) => one.name === 'lines')?.styles['stroke-width'];
  const said = (source: string): string => {
    try {
      compile(source);
      return 'compiled';
    } catch (error) {
      return (error as Error).message.split('\n')[0];
    }
  };

  it('a calc() that gives a number is that number, bare or in ${}', () => {
    expect(widthOf(layer('calc(size * 2)', 'let size = 3;\n'))).toBe('6');
    expect(widthOf(layer('${calc(size * 2)}', 'let size = 3;\n'))).toBe('6');
  });

  it('one that gives text, a list or true or false is this error, at the value, and not raw CSS kept', () => {
    expect(said(layer('calc(size)', "let size = 'thick';\n"))).toBe(`Line 3, col 17: Style value for "stroke-width": ${calcNotANumberMessage('text')}`);
    expect(said(layer('calc(size)', 'let size = [1, 2];\n'))).toBe(`Line 3, col 17: Style value for "stroke-width": ${calcNotANumberMessage('a list')}`);
    expect(said(layer('calc(size > 2)', 'let size = 3;\n'))).toBe(`Line 3, col 17: Style value for "stroke-width": ${calcNotANumberMessage('true or false')}`);
    expect(said(layer('${calc(size)}', "let size = 'thick';\n"))).toBe(`Line 3, col 17: Style value for "stroke-width": ${calcNotANumberMessage('text')}`);
  });

  it('a CSS calc() the language can’t read keeps the style checker’s own message', () => {
    expect(said(layer('calc(100% - 4px)'))).toMatch(/Style value for "stroke-width" contains calc\(\)/);
  });
});

describe('in an imported file’s function', () => {
  // The pre-commit review's finding: the error had a class name of its own, the tracer
  // across files passes such errors through untouched, and it came out as "Line 4, col
  // 10" with no file and no call: the module's line, read as the program's.
  const KIT = 'module;\n\nexport fn sized(size) {\n  return calc(size);\n}\n';
  const host = (files: Record<string, string>): ProjectFileHost => ({
    projectLabel: '/Users/you/cartons',
    readFile: async (path) => (path in files ? { ok: true, bytes: new TextEncoder().encode(files[path]) } : { ok: false, code: 'not-found', osPath: `/Users/you/cartons${path}` }),
  });
  const failure = async (main: string): Promise<string> => {
    const { graph, errors } = await resolveModules(main, { host: host({ '/parts/kit.pathogen': KIT }), entry: '/main.pathogen' });
    expect(errors).toEqual([]);
    try {
      compile(main, { modules: graph });
    } catch (error) {
      return (error as Error).message;
    }
    throw new Error('expected the compile to fail');
  };

  it('names the file it happened in, then the call', async () => {
    const main = 'import * as kit from "./parts/kit.pathogen";\n\nlet n = kit.sized(\'a\');\n';
    expect(await failure(main)).toBe(`parts/kit.pathogen line 4, col 10: ${calcNotANumberMessage('text')}\n  called from main.pathogen line 3`);
  });

  it('and is not kept as raw text when the call is a style value', async () => {
    const main = "import * as kit from \"./parts/kit.pathogen\";\n\nlet lines = PathLayer('lines') #{\n  stroke-width: kit.sized('a');\n};\n";
    expect(await failure(main)).toBe(`parts/kit.pathogen line 4, col 10: ${calcNotANumberMessage('text')}\n  called from main.pathogen line 4`);
  });

  it('a number comes back as a number', async () => {
    const main = 'import * as kit from "./parts/kit.pathogen";\n\nM 0 0\nh kit.sized(7)\n';
    const { graph } = await resolveModules(main, { host: host({ '/parts/kit.pathogen': KIT }), entry: '/main.pathogen' });
    expect(compile(main, { modules: graph }).layers[0]?.data).toBe('M 0 0 h 7');
  });
});

describe('numbers that are not finite are still numbers', () => {
  it('calc(1 / 0) is handed on, for the non-finite warning to report where it is used', () => {
    expect(() => compile('let big = calc(1 / 0);\nlog(big);')).not.toThrow();
  });
});

describe('a number or an angle is what calc() gives', () => {
  it('arithmetic, as a value and in a path argument (the docs’ examples)', () => {
    const source = 'let wide = 120;\nlet half = calc(wide / 2);\nlet gap = calc(wide > 100 ? 8 : 4);\nM 0 0\nh half\nv gap\nh calc(wide / 4)';
    expect(compilePath(source)).toBe('M 0 0 h 60 v 8 h 30');
  });

  it('an angle stays an angle', () => {
    const result = compile('let quarter = calc(2 * 45deg);\nlog(isAngle(quarter));');
    expect(result.logs[0].parts[0].value).toBe('true');
  });

  it('a name, a member, an index and a call that each hold a number', () => {
    const source = 'let size = 5;\nlet at = Point(3, 4);\nlet list = [7, 8];\nM 0 0\nh calc(size)\nh calc(at.x)\nh calc(list[1])\nh calc(max(1, 2))';
    expect(compilePath(source)).toBe('M 0 0 h 5 h 3 h 8 h 2');
  });

  it('a comparison OF a calc(), and one inside a ternary’s test or a call, are not calc()’s value', () => {
    const source = 'fn one(test) { return test ? 1 : 0; }\nlet odd = calc(3 % 2) == 1;\nM 0 0\nh calc(odd ? 5 : 6)\nh calc(one(3 > 2) + 1)';
    expect(compilePath(source)).toBe('M 0 0 h 5 h 2');
  });
});

describe('what a reader can tell is refused as the program is read', () => {
  const cases: [string, string, number, number, string][] = [
    ['a comparison (the docs’ example)', 'let wide = 120;\nlet fits = calc(wide > 100);', 2, 17, 'true or false'],
    ['an equality', 'let same = calc(1 == 1);', 1, 17, 'true or false'],
    ['and', 'let both = calc(1 > 0 && 2 > 1);', 1, 17, 'true or false'],
    ['or', 'let either = calc(1 > 0 || 2 > 1);', 1, 19, 'true or false'],
    ['not', 'let no = calc(!true);', 1, 15, 'true or false'],
    ['true', 'let yes = calc(true);', 1, 16, 'true or false'],
    ['null', 'let nothing = calc(null);', 1, 20, 'null'],
    ['text', "let word = calc('a');", 1, 17, 'text'],
    ['a template', 'let word = calc(`a`);', 1, 17, 'text'],
    ['a list', 'let list = calc([1, 2]);', 1, 17, 'a list'],
    ['a range', 'let list = calc((1..3));', 1, 17, 'a list'],
    ['an object', 'let thing = calc({ size: 1 });', 1, 18, 'an object'],
    ['a path block', 'let shape = calc(@{ h 5 });', 1, 18, 'a path block'],
    // A style block literal carries no position of its own: the calc()'s is used.
    ['a style block', 'let look = calc(#{ fill: red; });', 1, 12, 'a style block'],
    ['a ternary whose first choice is text', "let word = calc(1 > 0 ? 'a' : 2);", 1, 25, 'text'],
    ['a ternary whose second choice is a comparison', 'let word = calc(1 > 0 ? 2 : 3 > 1);', 1, 29, 'true or false'],
    ['a switch arm', "let word = calc(switch (1) { case 1 { 'a' } default { 2 } });", 1, 39, 'text'],
    ['in a function nothing calls', 'fn test() {\n  return calc(3 > 2);\n}', 2, 15, 'true or false'],
    ['in a call’s argument', 'log(calc(3 > 2));', 1, 10, 'true or false'],
    ['a comparison in a path argument', 'M 0 0\nh calc(3 > 2)', 2, 8, 'true or false'],
    ['text in a path argument', "M 0 0\nh calc('a')", 2, 8, 'text'],
  ];
  it.each(cases)('%s', (_what, source, line, column, what) => {
    expect(refusal(source)).toBe(read(line, column, what));
  });

  it('the editor underlines it at the same place', () => {
    const diagnostics = getDiagnostics(new StringTextDocument('let wide = 120;\nlet fits = calc(wide > 100);'));
    expect(diagnostics.map((d) => d.message)).toEqual([calcNotANumberMessage('true or false')]);
    expect(diagnostics[0].range.start).toEqual({ line: 1, character: 16 });
  });

  it('a file that breaks the rule still gives the editors its names, and Format Document leaves the line as written', () => {
    const source = 'let wide = 120;\nlet fits = calc(wide > 100);\nlet after = 1;\n';
    expect(analyzeScopes(new StringTextDocument(source)).declarations.map((d) => d.name)).toEqual(['wide', 'fits', 'after']);
    const edits = formatDocument(new StringTextDocument(source));
    expect(edits.length === 0 ? source : edits[0].newText).toContain('let fits = calc(wide > 100);');
  });
});

describe('the rest is refused when the value turns up', () => {
  const cases: [string, string, number, number, string][] = [
    ['a name that holds a list (the docs’ example)', 'let sizes = [10, 20];\nlet half = calc(sizes);', 2, 12, 'a list'],
    ['a name that holds text', "let word = 'a';\nlet n = calc(word);", 2, 9, 'text'],
    ['a name that holds true', 'let yes = 1 > 0;\nlet n = calc(yes);', 2, 9, 'true or false'],
    ['a call that gives text', "fn word() { return 'a'; }\nlet n = calc(word());", 2, 9, 'text'],
    ['a call that gives a point', 'let at = calc(Point(1, 2));', 1, 10, 'a point'],
    ['a key the object doesn’t have', 'let thing = { size: 1 };\nlet n = calc(thing.depth);', 2, 9, 'null'],
    ['a path block by name', 'let shape = @{ h 5 };\nlet n = calc(shape);', 2, 9, 'a path block'],
    ['a function by name', 'let double = {|v| return v * 2; };\nlet n = calc(double);', 2, 9, 'a function'],
  ];
  it.each(cases)('%s', (_what, source, line, column, what) => {
    expect(refusal(source)).toBe(run(line, column, what));
  });

  it('a calc() that never runs is never asked', () => {
    expect(refusal("let word = 'a';\nfn unused() {\n  return calc(word);\n}")).toBeNull();
  });
});

describe('a path command’s argument is held to the same thing', () => {
  it('true is not 1 (the docs’ example), and the ternary says which number', () => {
    const head = 'let wide = 120;\nlet isWide = wide > 100;\nM 0 0\n';
    expect(refusal(`${head}h calc(isWide)`)).toBe(run(4, 3, 'true or false'));
    expect(compilePath(`${head}h calc(isWide ? 1 : 0)`)).toBe('M 0 0 h 1');
  });

  it('a list, text and a point by name', () => {
    expect(refusal('let list = [1, 2];\nM 0 0\nh calc(list)')).toBe(run(3, 3, 'a list'));
    expect(refusal("let word = 'a';\nM 0 0\nh calc(word)")).toBe(run(3, 3, 'text'));
    expect(refusal('let at = Point(1, 2);\nM 0 0\nh calc(at)')).toBe(run(3, 3, 'a point'));
  });

  it('null keeps its own message', () => {
    expect(() => compile('let thing = { size: 1 };\nM 0 0\nh calc(thing.depth)')).toThrow('Cannot use null as a path argument');
  });

  it('an angle in a slot that takes degrees still reads as degrees', () => {
    expect(compilePath('M 0 0\na 5 5 calc(2 * 45deg) 0 1 10 0')).toBe('M 0 0 a 5 5 90 0 1 10 0');
  });
});
