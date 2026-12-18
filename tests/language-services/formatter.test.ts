import { describe, it, expect } from 'vitest';
import { StringTextDocument } from '../../src/language-services/document';
import { formatDocument } from '../../src/language-services/formatter';
import { parse } from '../../src/parser';
import { compile } from '../../src/index';

function format(source: string, indent?: string): string {
  const edits = formatDocument(new StringTextDocument(source), indent ? { indent } : undefined);
  if (edits.length === 0) return source; // Already formatted or unparseable
  return edits[0].newText;
}

describe('formatDocument', () => {
  it('formats source with minor errors via Lezer fallback', () => {
    // Lezer error recovery allows formatting even with missing semicolons
    const edits = formatDocument(new StringTextDocument('let x = 10\nlet y = 20'));
    expect(edits.length).toBeGreaterThan(0);
    expect(edits[0].newText).toContain('let x = 10;');
  });

  describe('lambda expressions', () => {
    it('formats a lambda in a let declaration and is idempotent', () => {
      const once = format('let f = {|a, b|\nreturn a + b;\n};');
      expect(once).toBe('let f = {|a, b|\n  return a + b;\n};');
      expect(format(once)).toBe(once);
    });

    it('zero-param lambda keeps {|| — never collapses to an object literal', () => {
      const result = format('let g = {||\nreturn 1;\n};');
      expect(result).toContain('{||');
      expect(format(result)).toBe(result);
      // Round-trip: the formatted output must still parse as a lambda
      const ast = parse(result);
      expect((ast.body[0] as any).value.type).toBe('LambdaExpression');
    });
  });

  // --- Section 1: Indentation ---
  describe('indentation', () => {
    it('indents for-loop body with 2 spaces', () => {
      const result = format('for (i in 0..5) {\nM i 0\n}');
      expect(result).toBe('for (i in 0..5) {\n  M i 0\n}');
    });

    it('keeps an else-if chain flat instead of nesting it', () => {
      // `else if` parses as an alternate holding one IfStatement; the
      // formatter used to print `} else {\n  if (...) {` and lose the chain.
      const src = 'if (a > 2) {\nM 1 1\n} else if (a > 1) {\nM 2 2\n} else if (a > 0) {\nM 3 3\n} else {\nM 4 4\n}';
      const result = format(src);
      expect(result).toBe('if (a > 2) {\n  M 1 1\n} else if (a > 1) {\n  M 2 2\n} else if (a > 0) {\n  M 3 3\n} else {\n  M 4 4\n}');
      expect(format(result)).toBe(result);
      expect(() => parse(result)).not.toThrow();
    });

    it('keeps an else-if chain flat when nested inside a loop', () => {
      const result = format('for (i in 0..2) {\nif (i == 0) {\nM 0 0\n} else if (i == 1) {\nM 1 1\n}\n}');
      expect(result).toBe('for (i in 0..2) {\n  if (i == 0) {\n    M 0 0\n  } else if (i == 1) {\n    M 1 1\n  }\n}');
      expect(format(result)).toBe(result);
    });

    it('preserves the half-open range operator', () => {
      const result = format('for (i in 0..<pts.length) {\nM i 0\n}');
      expect(result).toBe('for (i in 0..<pts.length) {\n  M i 0\n}');
      expect(format(result)).toBe(result);
    });

    it('indents function body', () => {
      const result = format('fn draw() {\nM 0 0\nL 100 100\n}');
      expect(result).toBe('fn draw() {\n  M 0 0\n  L 100 100\n}');
    });

    it('indents nested blocks (3 levels)', () => {
      const result = format('for (i in 0..3) {\nif (i > 1) {\nM i 0\n}\n}');
      expect(result).toBe('for (i in 0..3) {\n  if (i > 1) {\n    M i 0\n  }\n}');
    });

    it('indents if-else', () => {
      const result = format('if (x > 0) {\nM 10 10\n} else {\nM 0 0\n}');
      expect(result).toContain('  M 10 10');
      expect(result).toContain('} else {');
      expect(result).toContain('  M 0 0');
    });

    it('uses 4-space indent when specified', () => {
      const result = format('for (i in 0..5) {\nM i 0\n}', '    ');
      expect(result).toBe('for (i in 0..5) {\n    M i 0\n}');
    });

    it('uses tab indent when specified', () => {
      const result = format('for (i in 0..5) {\nM i 0\n}', '\t');
      expect(result).toBe('for (i in 0..5) {\n\tM i 0\n}');
    });
  });

  // --- Section 2: Braces ---
  describe('braces', () => {
    it('uses same-line opening braces for fn', () => {
      const result = format('fn draw(cx, cy) {\ncircle(cx, cy, 10);\n}');
      expect(result).toContain('fn draw(cx, cy) {');
    });

    it('uses same-line opening braces for for', () => {
      const result = format('for (i in 0..5) {\nM i 0\n}');
      expect(result).toContain('for (i in 0..5) {');
    });

    it('uses same-line opening braces for if', () => {
      const result = format('if (x > 0) {\nM 10 10\n}');
      expect(result).toContain('if (x > 0) {');
    });
  });

  // --- Section 3: Semicolons ---
  describe('semicolons', () => {
    it('adds semicolon after let declaration', () => {
      expect(format('let x = 10;')).toBe('let x = 10;');
    });

    it('adds semicolon after assignment', () => {
      expect(format('x = 20;')).toBe('x = 20;');
    });

    it('adds semicolon after return', () => {
      const result = format('fn f() {\nreturn 10;\n}');
      expect(result).toContain('return 10;');
    });

    it('adds semicolon after member assignment (ExpressionStatement)', () => {
      const result = format('obj.x = 10;');
      expect(result).toContain('obj.x = 10;');
    });

    it('adds semicolon after @font directive', () => {
      const result = format('@font "Inter";');
      expect(result).toBe('@font "Inter";');
    });

    it('formats @font identifier source without quotes', () => {
      const result = format('let family = "Inter";\n@font family 700;');
      expect(result).toContain('@font family 700;');
    });

    it('adds semicolon after @font with weight', () => {
      const result = format('@font "Inter" 700;');
      expect(result).toBe('@font "Inter" 700;');
    });

    it('does not add semicolon after path commands', () => {
      const result = format('M 10 20');
      expect(result).toBe('M 10 20');
      expect(result).not.toContain(';');
    });

    it('does not add semicolon after block statements', () => {
      const result = format('for (i in 0..5) {\nM i 0\n}');
      expect(result).not.toMatch(/\};\s*$/);
    });

    it('adds semicolon after indexed assignment', () => {
      const result = format('arr[0] = 10;');
      expect(result).toContain('arr[0] = 10;');
    });

    it('adds semicolon after member assignment', () => {
      const result = format('obj.x = 10;');
      expect(result).toContain('obj.x = 10;');
    });
  });

  // --- Section 4: Operators ---
  describe('operators', () => {
    it('formats binary expressions with spaces', () => {
      const result = format('let x = calc(10 + 20);');
      expect(result).toContain('10 + 20');
    });

    it('formats unary without space', () => {
      const result = format('let x = -10;');
      expect(result).toContain('-10');
    });

    it('formats comparison operators with spaces', () => {
      const result = format('if (x > 10) {\nM 0 0\n}');
      expect(result).toContain('x > 10');
    });

    it('formats logical operators with spaces', () => {
      const result = format('if (a && b) {\nM 0 0\n}');
      expect(result).toContain('a && b');
    });

    it('formats merge operator with spaces', () => {
      const result = format('let x = a << b;');
      expect(result).toContain('a << b');
    });
  });

  // --- Section 5: Style blocks ---
  describe('style blocks', () => {
    it('formats empty style block inline', () => {
      const result = format('let x = PathLayer(\'bg\') #{};');
      expect(result).toContain('#{}');
    });

    it('formats single-property style block as multi-line', () => {
      const result = format('let x = PathLayer(\'bg\') #{ fill: #000; };');
      expect(result).toContain('#{\n');
      expect(result).toContain('  fill: #000;\n');
      expect(result).toContain('}');
    });

    it('formats multi-property style block with one per line', () => {
      const result = format('let x = PathLayer(\'bg\') #{ fill: #000; stroke: none; };');
      expect(result).toContain('  fill: #000;');
      expect(result).toContain('  stroke: none;');
    });

    it('formats style block in define statement', () => {
      const result = format("define PathLayer('main') #{ stroke: #000; fill: none; }");
      expect(result).toContain('#{\n');
      expect(result).toContain('  stroke: #000;');
      expect(result).toContain('  fill: none;');
    });

    it('keeps a font-family list with quoted names as written (note 114: it compiles now)', () => {
      const once = format(
        `define TextLayer('t') #{ font-family: Arial, "Times New Roman", serif; font-size: 12; }\n` +
          `define TextLayer('u') #{ font-family: 'Noto Sans JP', Raleway, sans-serif; }`,
      );
      expect(once).toBe(
        `define TextLayer('t') #{\n  font-family: Arial, "Times New Roman", serif;\n  font-size: 12;\n}\n` +
          `define TextLayer('u') #{\n  font-family: 'Noto Sans JP', Raleway, sans-serif;\n}`,
      );
      expect(format(once)).toBe(once);
    });
  });

  // --- Section 6: Path commands ---
  describe('path commands', () => {
    it('formats path command with spaces', () => {
      expect(format('M 10 20')).toBe('M 10 20');
    });

    it('formats Z with no args', () => {
      expect(format('M 0 0\nL 100 0\nZ')).toContain('Z');
    });

    it('preserves space between command and arguments', () => {
      const result = format('M 100 200');
      expect(result).toBe('M 100 200');
    });
  });

  // --- Path-command suffix clauses (with / as) ---
  describe('suffix clauses', () => {
    it('formats a command with both with and as clauses stably', () => {
      const src = "v 20 with fillet(5) as segment('west');";
      expect(format(src)).toBe(src);
    });

    it('is idempotent on with/as clauses', () => {
      const src = "v 20 with fillet(5) as segment('west');";
      const once = format(src);
      expect(format(once)).toBe(once);
    });

    it('formats a bare with clause on z without a poisonous semicolon', () => {
      // `z <suffix>;` fails to parse mid-document, so the formatter must not
      // add the terminator on close-path commands.
      expect(format('z with chamfer(2)')).toBe('z with chamfer(2)');
    });

    it('keeps annotated z formatting parseable inside a block (round-trip)', () => {
      const src = 'let box = @{\n  M 0 0\n  z with chamfer(2)\n};\n';
      const out = format(src);
      // The invariant that matters for a formatter: parse(format(x)) must
      // succeed whenever parse(x) does.
      expect(() => parse(out)).not.toThrow();
    });

    it('formats comma-separated labels', () => {
      const src = "h 20 as segment('lid'), endpoint('corner');";
      expect(format(src)).toBe(src);
    });

    it('formats a label on a statement function call', () => {
      expect(format("circle(5, 5, 20) as segment('c1');")).toBe("circle(5, 5, 20) as segment('c1');");
    });

    it('emits the with clause before the as clause', () => {
      const result = format("h 10 with chamfer(2) as segment('base');");
      expect(result).toBe("h 10 with chamfer(2) as segment('base');");
      expect(result.indexOf('with')).toBeLessThan(result.indexOf('as'));
    });
  });

  // --- Section 7: Ternary expressions ---
  describe('ternary expressions', () => {
    it('formats short ternary on one line', () => {
      const result = format('let x = a ? 1 : 0;');
      expect(result).toContain('a ? 1 : 0');
    });
  });

  // --- Section 8: Arrays ---
  describe('arrays', () => {
    it('formats empty array inline', () => {
      const result = format('let x = [];');
      expect(result).toContain('[]');
    });

    it('formats an array of names as multi-line, one to a line', () => {
      const result = format('let arr = [a, b, c];');
      expect(result).toBe('let arr = [\n  a,\n  b,\n  c,\n];');
    });

    it('adds trailing comma to last element', () => {
      const result = format('let arr = [a, b, c];');
      // Each element has trailing comma, including the last
      expect(result).toContain('  c,');
    });

    it('formats nested arrays: a line for each inner list, each inner list of plain values on its line', () => {
      const result = format('let arr = [[1, 2], [3, 4]];');
      expect(result).toBe('let arr = [\n  [1, 2],\n  [3, 4],\n];');
    });

    // A list of plain values (numbers, strings, true, false, null) is data, and reads
    // across: project-docs/developer-experience/formatter-short-lists/.
    describe('a list of plain values', () => {
      it('stays on one line when it is short, with no comma after the last', () => {
        expect(format('let chord = [null, 3, 2, 0, 1, 0];')).toBe('let chord = [null, 3, 2, 0, 1, 0];');
        expect(format("let names = ['C', 'G', 'D'];")).toBe("let names = ['C', 'G', 'D'];");
        expect(format('let flags = [true, false, null];')).toBe('let flags = [true, false, null];');
      });

      it('is put on one line when it was written one to a line', () => {
        expect(format('let tuning = [\n  4,\n  9,\n  2,\n  7,\n  11,\n  4,\n];')).toBe('let tuning = [4, 9, 2, 7, 11, 4];');
      });

      it('takes numbers with a sign or a unit, and a number written with a decimal point', () => {
        expect(format('let turns = [-30deg, 0deg, 45deg];')).toBe('let turns = [-30deg, 0deg, 45deg];');
        expect(format('let steps = [-1, 0.5, 2];')).toBe('let steps = [-1, 0.5, 2];');
      });

      it('one item, and two, are lists too', () => {
        expect(format('let one = [7];')).toBe('let one = [7];');
        expect(format('let pair = [0, 5];')).toBe('let pair = [0, 5];');
      });

      it('is on one line at exactly 60 characters, and packed at 61', () => {
        // The measure is the list's own text, brackets included, wherever it sits on its line.
        const items = (count: number): string => Array.from({ length: count }, () => '10').join(', ');
        const list = (text: string): string => format(`let v = ${text};`).slice('let v = '.length, -1);
        const fits = `[${items(15)}]`;
        expect(fits.length).toBe(60);
        expect(list(fits)).toBe(fits);
        const over = `[${items(14)}, 100]`;
        expect(over.length).toBe(61);
        expect(list(over)).toBe(`[\n  ${items(14)}, 100,\n]`);
      });

      it('too long for a line, it is packed several to a line when its items are short', () => {
        const source = "let notes = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];";
        // All twelve on one line would be 63 characters with the last comma: two lines, six and six.
        expect(format(source)).toBe("let notes = [\n  'C', 'Db', 'D', 'Eb', 'E', 'F',\n  'F#', 'G', 'Ab', 'A', 'Bb', 'B',\n];");
      });

      it('packed, it takes as few lines as 60 characters allow, with the items shared out evenly', () => {
        // "100," is four characters: twelve fit a line (59), thirteen don't (64). Forty items
        // need four lines, and four lines hold ten each.
        const numbers = Array.from({ length: 40 }, (_, index) => String(100 + index));
        const result = format(`let v = [${numbers.join(', ')}];`);
        const rows = result.split('\n').slice(1, -1);
        expect(rows.map((row) => row.trim().split(', ').length)).toEqual([10, 10, 10, 10]);
        for (const row of rows) {
          expect(row.startsWith('  ')).toBe(true);
          expect(row.endsWith(',')).toBe(true);
          expect(row.trim().length).toBeLessThanOrEqual(60);
        }
        expect(rows.map((row) => row.trim().replace(/,$/, '')).join(', ')).toBe(numbers.join(', '));
      });

      it('packed, a count that does not divide leaves the last line shorter', () => {
        const numbers = Array.from({ length: 27 }, (_, index) => String(100 + index));
        const rows = format(`let v = [${numbers.join(', ')}];`).split('\n').slice(1, -1);
        expect(rows.map((row) => row.trim().split(', ').length)).toEqual([9, 9, 9]);
        const odd = Array.from({ length: 25 }, (_, index) => String(100 + index));
        const oddRows = format(`let v = [${odd.join(', ')}];`).split('\n').slice(1, -1);
        expect(oddRows.map((row) => row.trim().split(', ').length)).toEqual([9, 9, 7]);
      });

      it('packed, items of very different lengths that cannot be shared out evenly fill each line', () => {
        // Ten 12-character items, then eleven 1-character ones. Filled: four long ones (51
        // characters), four more, then the last two and the eleven short ones (27 + 33 = 60):
        // three lines. Seven to a line, the even share, would overflow on the long ones.
        const long = Array.from({ length: 10 }, (_, index) => `'abcdefghi${index}'`);
        const short = Array.from({ length: 11 }, (_, index) => String(index % 10));
        const rows = format(`let v = [${[...long, ...short].join(', ')}];`).split('\n').slice(1, -1);
        for (const row of rows) expect(row.trim().length).toBeLessThanOrEqual(60);
        expect(rows.map((row) => row.trim().split(', ').length)).toEqual([4, 4, 13]);
        expect(rows[2].trim().length).toBe(60);
      });

      it('too long for a line and with a long item, it is one to a line', () => {
        const source = "let files = ['parts/fretboard.pathogen', 'data/chords.json', 'data/tunings.yaml'];";
        expect(format(source)).toBe("let files = [\n  'parts/fretboard.pathogen',\n  'data/chords.json',\n  'data/tunings.yaml',\n];");
      });

      it('a list with a name, a call, an object, a colour or a spread in it is one to a line, as before', () => {
        expect(format('let a = [1, size, 3];')).toBe('let a = [\n  1,\n  size,\n  3,\n];');
        expect(format('let b = [1, sin(2), 3];')).toBe('let b = [\n  1,\n  sin(2),\n  3,\n];');
        expect(format('let c = [#ff0000, #00ff00];')).toBe('let c = [\n  #ff0000,\n  #00ff00,\n];');
        expect(format('let d = [1, ...rest];')).toBe('let d = [\n  1,\n  ...rest,\n];');
        expect(format('let e = [`a${n}`, `b`];')).toBe('let e = [\n  `a${n}`,\n  `b`,\n];');
      });

      it('inside an object, a call and a loop head it follows the same rule', () => {
        expect(format('let chord = { frets: [null, 3, 2], root: 5 };')).toBe('let chord = {\n  frets: [null, 3, 2],\n  root: 5,\n};');
        expect(format('show([1, 2, 3]);')).toBe('show([1, 2, 3]);');
        expect(format('for (n in [1, 2, 3]) {\nlog(n);\n}')).toBe('for (n in [1, 2, 3]) {\n  log(n);\n}');
      });

      it('packed inside a block, each line is indented with the block', () => {
        const source = "fn names() {\nreturn ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];\n}";
        expect(format(source)).toBe("fn names() {\n  return [\n    'C', 'Db', 'D', 'Eb', 'E', 'F',\n    'F#', 'G', 'Ab', 'A', 'Bb', 'B',\n  ];\n}");
      });

      it('a string with a quote or a line break in it is written as any string is, and reads back the same', () => {
        const source = `let words = ['it\\'s', "say \\"hi\\"", 'a\\nb'];`;
        const once = format(source);
        expect(once).toBe(`let words = ["it's", 'say "hi"', 'a\\nb'];`);
        expect(format(once)).toBe(once);
        expect(compile(`${once}\nlog(words);`).logs[0].parts).toEqual(compile(`${source}\nlog(words);`).logs[0].parts);
      });

      it('a list with a comment inside it is left exactly as written', () => {
        // docs/syntax.md, "Formatting keeps every comment": a statement with a comment inside is never reflowed.
        for (const source of ['let a = [1, // one\n  2];', 'let a = [\n  1, /* first */\n  2,\n];', 'let a = [\n  // the low string\n  4,\n  9,\n];']) {
          expect(format(source)).toBe(source);
        }
      });

      it('a method, an index or a block after the list stays on it', () => {
        expect(format('let first = [3, 1, 2][0];')).toBe('let first = [3, 1, 2][0];');
        expect(format('let sorted = [3, 1, 2].sort();')).toBe('let sorted = [3, 1, 2].sort();');
        const mapped = format('let doubled = [1, 2, 3].map {|v|\nreturn v * 2;\n};');
        expect(mapped).toBe('let doubled = [1, 2, 3].map() {|v|\n  return v * 2;\n};');
        expect(format(mapped)).toBe(mapped);
        expect(compile(`${mapped}\nlog(doubled);`).logs[0].parts[0].value).toBe('[2, 4, 6]');
      });

      it('inside a lambda and a path block it follows the same rule', () => {
        const lambda = format('let pick = {|i|\nreturn [10, 20, 30][i];\n};');
        expect(lambda).toBe('let pick = {|i|\n  return [10, 20, 30][i];\n};');
        const block = format('let b = @{\nfor (step in [10, 20, 30]) {\nh step\n}\n};');
        expect(block).toBe('let b = @{\n  for (step in [10, 20, 30]) {\n    h step\n  }\n};');
        expect(format(block)).toBe(block);
      });

      it('a plain list spread into another list is on its line, and the outer list is one to a line', () => {
        const once = format('let all = [0, ...[1, 2, 3], 4];');
        expect(once).toBe('let all = [\n  0,\n  ...[1, 2, 3],\n  4,\n];');
        expect(format(once)).toBe(once);
      });

      it('every form is left as it is by a second pass, and reads back as the same list', () => {
        const sources = [
          'let chord = [null, 3, 2, 0, 1, 0];',
          "let notes = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];",
          `let v = [${Array.from({ length: 40 }, (_, index) => String(100 + index)).join(', ')}];`,
          "let files = ['parts/fretboard.pathogen', 'data/chords.json', 'data/tunings.yaml'];",
          'let pairs = [[0, 5], [1, 2]];',
        ];
        for (const source of sources) {
          const once = format(source);
          expect(format(once)).toBe(once);
          const name = source.slice(4, source.indexOf(' ='));
          expect(compile(`${once}\nlog(${name});`).logs[0].parts).toEqual(compile(`${source}\nlog(${name});`).logs[0].parts);
        }
      });
    });

    it('formats spread elements in arrays', () => {
      const result = format('let arr = [...a, 1];');
      expect(result).toContain('...a,');
    });
  });

  // --- Section 9: Objects ---
  describe('objects', () => {
    it('formats empty object inline', () => {
      const result = format('let x = {};');
      expect(result).toContain('{}');
    });

    it('formats object with properties as multi-line', () => {
      const result = format('let x = { a: 1, b: 2 };');
      expect(result).toBe('let x = {\n  a: 1,\n  b: 2,\n};');
    });

    it('adds trailing comma to last property', () => {
      const result = format('let x = { a: 1 };');
      expect(result).toContain('  a: 1,');
    });

    it('formats spread in objects', () => {
      const result = format('let x = { ...defaults, a: 1 };');
      expect(result).toContain('...defaults,');
    });

    it('preserves shorthand properties', () => {
      const result = format('let x = { a, b: 2 };');
      expect(result).toBe('let x = {\n  a,\n  b: 2,\n};');
    });
  });

  // --- Section 10: Function definitions ---
  describe('function definitions', () => {
    it('keeps 3 params on one line', () => {
      const result = format('fn draw(cx, cy, r) {\ncircle(cx, cy, r);\n}');
      expect(result).toContain('fn draw(cx, cy, r) {');
    });

    it('keeps 4 params on one line', () => {
      const result = format('fn draw(cx, cy, w, h) {\nrect(cx, cy, w, h);\n}');
      expect(result).toContain('fn draw(cx, cy, w, h) {');
    });

    it('wraps 5+ params after every 4th', () => {
      const result = format('fn build(a, b, c, d, e) {\nM 0 0\n}');
      expect(result).toContain('fn build(a, b, c, d,\n');
      expect(result).toContain('    e) {');
    });

    it('wraps 9 params in groups of 4', () => {
      const result = format('fn build(a, b, c, d, e, f, g, h, i) {\nM 0 0\n}');
      expect(result).toContain('fn build(a, b, c, d,\n');
      expect(result).toContain('    e, f, g, h,\n');
      expect(result).toContain('    i) {');
    });
  });

  // --- Section 11: Function calls ---
  describe('function calls', () => {
    it('adds semicolon to standalone function call', () => {
      // Standalone function calls in PathCommand context get semicolons
      // because the parser requires them at statement level
      const result = format('circle(100, 100, 50)');
      expect(result).toBe('circle(100, 100, 50);');
    });

    it('adds semicolon to rect call', () => {
      const result = format('rect(0, 0, 100, 50)');
      expect(result).toBe('rect(0, 0, 100, 50);');
    });

    it('wraps 5+ args one per line', () => {
      const result = format('fn f() {\nfoo(1, 2, 3, 4, 5);\n}');
      expect(result).toContain('foo(1,\n');
    });
  });

  // --- Section 12: Method chains ---
  describe('method chains', () => {
    it('keeps 2-step chain on one line', () => {
      const result = format('let x = base.lighten(0.2).alpha(0.5);');
      expect(result).toContain('base.lighten(0.2).alpha(0.5)');
    });

    it('wraps 3+ step chain with leading dot', () => {
      const result = format('let x = base.hueShift(180).lighten(20).alpha(0.8);');
      expect(result).toContain('base\n');
      expect(result).toContain('    .hueShift(180)');
      expect(result).toContain('    .lighten(20)');
      expect(result).toContain('    .alpha(0.8)');
    });
  });

  // --- Section 13: Enums ---
  describe('enums', () => {
    it('formats enum with indented members', () => {
      const result = format('enum Dir {\nUP,\nDOWN\n}');
      expect(result).toContain('  UP,');
      expect(result).toContain('  DOWN,');
    });

    it('adds trailing comma on last member', () => {
      const result = format('enum Dir {\nUP,\nDOWN\n}');
      // Both UP and DOWN should end with comma
      const lines = result.split('\n');
      const memberLines = lines.filter((l) => l.trim().startsWith('UP') || l.trim().startsWith('DOWN'));
      memberLines.forEach((l) => expect(l.trimEnd()).toMatch(/,$/));
    });

    it('formats enum members with values', () => {
      const result = format("enum E {\nA = 'a',\nB = 'b'\n}");
      expect(result).toContain("  A = 'a',");
      expect(result).toContain("  B = 'b',");
    });
  });

  // --- Section 14: Layer definitions ---
  describe('layer definitions', () => {
    it('formats define with multi-line style block', () => {
      const result = format("define PathLayer('main') #{ stroke: #000; fill: none; }");
      expect(result).toContain("define PathLayer('main') #{\n");
      expect(result).toContain('  stroke: #000;');
      expect(result).toContain('  fill: none;');
    });

    it('formats define default layer', () => {
      const result = format("define default PathLayer('main') #{ stroke: #000; }");
      expect(result).toContain('define default PathLayer');
    });
  });

  // --- Section 15: Layer apply ---
  describe('layer apply', () => {
    it('formats layer apply as multi-line', () => {
      // Parser requires semicolons on function calls inside apply blocks
      const result = format("layer('main').apply {\ncircle(50, 50, 25);\n}");
      expect(result).toContain("layer('main').apply {\n");
      expect(result).toContain('  circle(50, 50, 25)');
    });

    it('formats variable apply', () => {
      const result = format("bg.apply {\nrect(0, 0, 100, 100);\n}");
      expect(result).toContain('bg.apply {\n');
      expect(result).toContain('  rect(0, 0, 100, 100)');
    });
  });

  // --- Section 16: Text/tspan ---
  describe('text and tspan', () => {
    it('formats inline text with semicolon', () => {
      const result = format("text(50, 50)`Hello`;");
      expect(result).toBe("text(50, 50)`Hello`;");
    });

    it('formats text block form without a semicolon after a bare template item', () => {
      // The text-body grammar has no `;` after a bare template item; the
      // formatter used to add one and turn a valid file into a parse error.
      const result = format("text(50, 50) {\n`line one`\ntspan()`two`\n}");
      expect(result).toBe('text(50, 50) {\n  `line one`\n  tspan()`two`;\n}');
      expect(() => parse(result)).not.toThrow();
      expect(format(result)).toBe(result);
    });

    it('round-trips a switch inside a text body with bare template and tspan items', () => {
      const result = format('text(16, y) {\n`#${row}: `\nswitch (score) {\ncase ..<40 {\ntspan()`low`\n}\ndefault {\n`high`\n}\n}\n}');
      expect(result).toBe('text(16, y) {\n  `#${row}: `\n  switch(score) {\n    case ..<40 {\n      tspan()`low`;\n    }\n    default {\n      `high`\n    }\n  }\n}');
      expect(() => parse(result)).not.toThrow();
      expect(format(result)).toBe(result);
    });
  });

  // --- Section 17: Path blocks ---
  describe('path blocks', () => {
    it('formats path block as multi-line', () => {
      const result = format('let sq = @{\nh 60\nv 60\n};');
      expect(result).toContain('@{\n');
      expect(result).toContain('  h 60\n');
      expect(result).toContain('  v 60\n');
      expect(result).toContain('}');
    });
  });

  // --- Section 18: Text blocks ---
  describe('text blocks', () => {
    it('formats text block as multi-line', () => {
      const result = format("let tb = &{\ntext(0, 14)`line`\n};");
      expect(result).toContain('&{\n');
      expect(result).toContain("  text(0, 14)`line`;");
    });
  });

  // --- Section 19: Destructuring ---
  describe('destructuring', () => {
    it('formats array destructuring with spaces', () => {
      const result = format('let [a, b, c] = arr;');
      expect(result).toBe('let [a, b, c] = arr;');
    });

    it('formats array destructuring with rest', () => {
      const result = format('let [head, ...tail] = arr;');
      expect(result).toBe('let [head, ...tail] = arr;');
    });

    it('formats object destructuring with spaces', () => {
      const result = format('let { x, y } = pt;');
      expect(result).toContain('let { x, y } =');
    });

    it('formats object destructuring with alias', () => {
      const result = format('let { x, y: alias } = pt;');
      expect(result).toContain('y: alias');
    });

    it('formats for-each destructuring', () => {
      const result = format('for ([d, i] in data) {\nM 0 0\n}');
      expect(result).toContain('for ([d, i] in data) {');
    });
  });

  // --- Section 20: Comments ---
  describe('comments', () => {
    it('preserves top-level comments', () => {
      const result = format('// header\nlet x = 10;');
      expect(result).toContain('// header');
      expect(result).toContain('let x = 10;');
    });

    it('preserves comments inside function bodies', () => {
      const result = format('fn f() {\n// inside\nM 0 0\n}');
      expect(result).toContain('  // inside');
      expect(result).toContain('  M 0 0');
    });

    it('preserves comments inside for loops', () => {
      const result = format('for (i in 0..5) {\n// loop comment\nM i 0\n}');
      expect(result).toContain('  // loop comment');
    });

    it('preserves inline comments between statements', () => {
      const result = format('let x = 10;\n// separator\nlet y = 20;');
      expect(result).toContain('// separator');
    });
  });

  // --- Section 21: Trailing whitespace ---
  describe('trailing whitespace', () => {
    it('strips trailing spaces from lines', () => {
      const result = format('let x = 10;');
      const lines = result.split('\n');
      lines.forEach((line) => {
        expect(line).toBe(line.trimEnd());
      });
    });
  });

  // --- Section 22: Blank lines ---
  describe('blank lines', () => {
    it('preserves single blank line between statements', () => {
      const result = format('let x = 10;\n\nlet y = 20;');
      expect(result).toBe('let x = 10;\n\nlet y = 20;');
    });

    it('normalizes 3+ consecutive blank lines to 2', () => {
      const result = format('let x = 10;\n\n\n\nlet y = 20;');
      // Should have at most 2 blank lines
      expect(result).not.toContain('\n\n\n\n');
    });
  });

  // --- Semantic preservation (regressions: formatting must never change meaning) ---
  describe('semantic preservation', () => {
    it('keeps parentheses that precedence requires', () => {
      expect(format('let x = calc((i + 0.5) / 28);')).toContain('(i + 0.5) / 28');
      expect(format('let x = calc((a + b) * c);')).toContain('(a + b) * c');
      expect(format('let x = calc(a - (b + c));')).toContain('a - (b + c)');
      expect(format('let x = calc(a / (b * c));')).toContain('a / (b * c)');
    });

    it('drops parentheses that precedence makes redundant', () => {
      expect(format('let x = calc((a * b) + c);')).toContain('a * b + c');
      expect(format('let x = calc(a + (b - c));')).toContain('a + b - c');
    });

    it('keeps parentheses around a % right child of * (regrouping changes the value)', () => {
      // 6 * (3 % 2) is 6; 6 * 3 % 2 is 0. The associative-parent shortcut must
      // not apply to `%`, which shares the times level but is not regroupable.
      expect(format('let a = 10 + 6 * (3 % 2);')).toContain('10 + 6 * (3 % 2)');
      expect(format('let a = 2 * (3 % 2) * 5;')).toContain('2 * (3 % 2) * 5');
      expect(format('let a = 7 % (5 - 2);')).toContain('7 % (5 - 2)');
      expect(format('let a = 12 % (6 * 2);')).toContain('12 % (6 * 2)');
      // A `%` LEFT child is the natural left-assoc parse and needs no parens.
      expect(format('let a = (7 % 3) * 2;')).toContain('7 % 3 * 2');
    });

    it('parenthesizes binary arguments of unary operators', () => {
      expect(format('let x = calc(-(a + b));')).toContain('-(a + b)');
      expect(format('let x = !(a && b);')).toContain('!(a && b)');
    });

    it('re-quotes strings containing single quotes without corrupting them', () => {
      const result = format(`let font = "'Helvetica Neue', 'Helvetica', sans-serif";`);
      expect(result).toContain(`"'Helvetica Neue', 'Helvetica', sans-serif"`);
    });

    it('escapes when a string contains both quote styles', () => {
      const result = format(`let s = "it's a \\"quote\\"";`);
      expect(result).toContain(`'it\\'s a "quote"'`);
    });

    it('formatting is idempotent for precedence-heavy sources', () => {
      const src = `let x = calc((i + 0.5) / 28);\nlet font = "'Helvetica Neue', sans-serif";`;
      const once = format(src);
      const twice = format(once);
      expect(twice).toBe(once);
    });
  });

  // --- Trailing blocks ---
  describe('trailing blocks', () => {
    it('formats function call with trailing block', () => {
      const result = format("let g = LinearGradient('sky', 0, 0, 0, 1) {|g|\ng.stop(0, Color('#000'));\ng.stop(1, Color('#fff'));\n};");
      expect(result).toContain('{|g|');
      expect(result).toContain("g.stop(0");
      expect(result).toContain("g.stop(1");
      // Stops should be indented
      expect(result).toContain('  g.stop');
    });

    it('formats method trailing blocks and normalizes to parens form', () => {
      const result = format('let a = [1, 2].map {|v|\nreturn calc(v * 2);\n};');
      expect(result).toContain('.map() {|v|');
      expect(result).toContain('  return calc(v * 2);');
      expect(format(result)).toBe(result); // idempotent
    });
  });

  // --- << worker application ---
  describe('<< worker application', () => {
    it('formats a named-worker application on one line', () => {
      const src = 'let f = {|v| return calc(v * 2); };\nlet a = [1, 2].map() << f;';
      const result = format(src);
      expect(result).toContain('.map() << f;');
      expect(format(result)).toBe(result);
    });

    it('formats a literal-lambda worker with an indented multi-line body', () => {
      const src = 'let a = [1, 2].reduce(0) << {|acc, v|\nreturn calc(acc + v);\n};';
      const result = format(src);
      expect(result).toContain('.reduce(0) << {|acc, v|');
      expect(result).toContain('  return calc(acc + v);');
      expect(result).toMatch(/\n\};/); // closing brace back at statement depth
      expect(format(result)).toBe(result);
    });

    it('preserves user parens on a right-nested << (non-associative)', () => {
      // Re-grouping to the left would evaluate the bare builder call and error.
      const src = 'let mk = {|go, pb| go.stop(0, 5, CurveContinuity.G1); };\nlet spine = @{ l 100 0 };\nlet full = @{ m -10 0 } << (spine.variableOffset() << mk);';
      const result = format(src);
      expect(result).toContain('<< (spine.variableOffset() << mk)');
      expect(format(result)).toBe(result);
    });

    it('left-nested << chains stay paren-free', () => {
      const src = 'let a = b << c << d;';
      const result = format(src);
      expect(result).toContain('let a = b << c << d;');
      expect(format(result)).toBe(result);
    });
  });
});

describe('expression-bodied lambdas', () => {
  it('preserves the expression-body form (no synthesized return printed)', () => {
    const source = "let isDash = {|piece| piece.kind == 'dash'};\n";
    expect(format(source)).toBe(source);
  });

  it('keeps the statement form as statements', () => {
    const source = 'let dbl = {|v|\n  return calc(v * 2);\n};\n';
    expect(format(source)).toBe(source);
  });
});

// --- Switch statements ---
describe('formatDocument switch statements', () => {
  const canonical = [
    'switch(kind) {',
    "  case 'circle' {",
    '    circle(0, 0, 5);',
    '  }',
    "  case 'square', 'rect' {",
    '    rect(0, 0, 5, 5);',
    '  }',
    '  case 0..10 {',
    '    M 0 0',
    '  }',
    '  case 0..<0.25 {',
    '    M 1 1',
    '  }',
    '  case ..<0 {',
    '    M 2 2',
    '  }',
    '  case 100.. {',
    '    M 3 3',
    '  }',
    '  case { x, y } where x > y {',
    '    M x y',
    '  }',
    '  case { x: px, ...rest } {',
    '    M px 0',
    '  }',
    '  case [first, second] {',
    '    M first second',
    '  }',
    '  case [first, ...others] {',
    '    M first 0',
    '  }',
    '  default {',
    '    M 9 9',
    '  }',
    '}',
  ].join('\n');

  it('prints value, range, destructuring, where, and default clauses', () => {
    const messy = [
      'switch (kind) {',
      'case "circle" { circle(0, 0, 5); }',
      'case "square", "rect" { rect(0, 0, 5, 5); }',
      'case 0..10 { M 0 0 } case 0..<0.25 { M 1 1 } case ..<0 { M 2 2 } case 100.. { M 3 3 }',
      'case {x, y} where x > y { M x y }',
      'case {x: px, ...rest} { M px 0 }',
      'case [first, second] { M first second } case [first, ...others] { M first 0 }',
      'default { M 9 9 }',
      '}',
    ].join('\n');
    expect(format(messy)).toBe(canonical);
  });

  it('is idempotent on the canonical form', () => {
    expect(format(canonical)).toBe(canonical);
  });

  it('indents a switch nested in a for loop', () => {
    const src = 'for (i in 0..3) {\nswitch (i) {\ncase 0 { M 0 0 }\ndefault { M i i }\n}\n}';
    const expected = [
      'for (i in 0..3) {',
      '  switch(i) {',
      '    case 0 {',
      '      M 0 0',
      '    }',
      '    default {',
      '      M i i',
      '    }',
      '  }',
      '}',
    ].join('\n');
    expect(format(src)).toBe(expected);
    expect(format(expected)).toBe(expected);
  });

  it('text-form switch keeps tspan and template-literal bodies', () => {
    const src = 'text(10, 30) {\nswitch (level) {\ncase 1, 2 { `Low` }\ncase 3..<7 { tspan()`Medium` }\ndefault { `High` }\n}\n}';
    const expected = [
      'text(10, 30) {',
      '  switch(level) {',
      '    case 1, 2 {',
      '      `Low`',
      '    }',
      '    case 3..<7 {',
      '      tspan()`Medium`;',
      '    }',
      '    default {',
      '      `High`',
      '    }',
      '  }',
      '}',
    ].join('\n');
    expect(format(src)).toBe(expected);
    expect(format(expected)).toBe(expected);
  });

  it('text-form if keeps a nested tspan body (regression: the tspan used to be dropped)', () => {
    const src = 'text(10, 30) {\nif (level > 1) { tspan()`Medium` } else { `Low` }\n}';
    const expected = [
      'text(10, 30) {',
      '  if (level > 1) {',
      '    tspan()`Medium`;',
      '  } else {',
      '    `Low`',
      '  }',
      '}',
    ].join('\n');
    expect(format(src)).toBe(expected);
  });

  it('let destructuring printers still work through the shared pattern formatter', () => {
    expect(format('let [a, b] = arr;')).toBe('let [a, b] = arr;');
    expect(format('let [head, ...tail] = arr;')).toBe('let [head, ...tail] = arr;');
    expect(format('let {x, y: py} = p;')).toBe('let { x, y: py } = p;');
    expect(format('let {x, ...rest} = p;')).toBe('let { x, ...rest } = p;');
  });
});

describe('switch expressions', () => {
  it('prints one arm per line and round-trips patterns, guards, and destructuring', () => {
    const result = format('let r = switch (level) { case 1, 2 { 4 } case 3..<7 where level > 0 { 8 } case {x, y} { x } default { 12 } };');
    expect(result).toBe('let r = switch(level) {\n  case 1, 2 { 4 }\n  case 3..<7 where level > 0 { 8 }\n  case { x, y } { x }\n  default { 12 }\n};');
    expect(format(result)).toBe(result);
  });

  it('normalizes `switch (` to `switch(` and drops the optional arm semicolons', () => {
    const result = format('let r = switch (level) {\n  case 1, 2 { 4; }\n  default { 12; }\n};');
    expect(result).toBe('let r = switch(level) {\n  case 1, 2 { 4 }\n  default { 12 }\n};');
  });

  it('keeps a switch expression inside calc() in a path argument', () => {
    const result = format('M 0 0\nL calc(switch (k) { case 1 { 5 } default { 7 } }) 9');
    expect(result).toBe('M 0 0\nL calc(switch(k) {\n  case 1 { 5 }\n  default { 7 }\n}) 9');
    expect(format(result)).toBe(result);
  });
});

describe('formatDocument never drops code', () => {
  it('refuses to format a document whose recovered parse would lose an unparseable region', () => {
    // A doubled `#{{ ... }}` parses (with recovery) as an empty style block; writing that
    // back would delete the three declarations.
    const src = "define ViewBox(0, 0, 100, 100);\nlet a1 = PathLayer('a') #{{\n  stroke: red;\n  fill: none;\n}};\na1.apply {\n  M 10 10\n  L 90 90\n}\n";
    const doc = new StringTextDocument(src);
    expect(formatDocument(doc)).toEqual([]);
  });

  it('keeps every word of a block whose arguments are members of a command-named variable', () => {
    // `a.x` used to recover as the arc command and the block came back as `return null`;
    // it parses as a member access now, and the word guard would refuse the edit otherwise.
    const src = "define ViewBox(0, 0, 100, 100);\nfn make() {\n  let a = Point(10, 0);\n  return @{\n    l a.x a.y as segment('a'), endpoint('p');\n    z as segment('c'), endpoint('r');\n  };\n}\n";
    const edits = formatDocument(new StringTextDocument(src));
    const out = edits.length === 0 ? src : edits[0].newText;
    expect(out).toContain("l a.x a.y as segment('a'), endpoint('p');");
    expect(out).toContain("z as segment('c'), endpoint('r')");
    expect(out).not.toContain('return null');
  });

  it('does not invent blank lines inside a block returned from a function', () => {
    // Block commands used to carry offsets relative to the `let _ = ` wrapper the
    // expression sub-parser adds, so the blank-line count between them was read
    // from the wrong stretch of the file.
    const src = "define ViewBox(0, 0, 100, 100);\n\n\nlet a1 = 1;\nfn make() {\n  let toA = Point(10, 0);\n  return @{\n    l toA.x toA.y as segment('a'), endpoint('p');\n    l 0 10 as segment('b'), endpoint('q');\n\n    z as segment('c'), endpoint('r')\n  };\n}\n";
    const edits = formatDocument(new StringTextDocument(src));
    const out = edits.length === 0 ? src : edits[0].newText;
    expect(out).toContain("endpoint('p');\n    l 0 10");
    expect(out).toContain("endpoint('q');\n\n    z as");
  });

  it('still adds a missing semicolon, which is not a loss', () => {
    const doc = new StringTextDocument('let x = 5\nlet y = 6;\n');
    const edits = formatDocument(doc);
    expect(edits).toHaveLength(1);
    expect(edits[0].newText).toBe('let x = 5;\nlet y = 6;\n');
  });
});

// `module;` (docs/modules.md "Exporting"): a statement with no expression in
// it, so a formatter without its case would print nothing for it and turn the
// library into a program that can't export.
describe('formatDocument: the module; header', () => {
  it('keeps the header, its leading comment and the blank line after it', () => {
    const src = '// c\nmodule;\n\nexport const a = 1;\n';
    expect(format(src)).toBe(src);
  });

  it('normalizes the spacing inside it and keeps it first', () => {
    const out = format('module ;\nexport   const a=1;\nexport fn f(x){\nreturn x;\n}\n');
    expect(out).toBe('module;\nexport const a = 1;\nexport fn f(x) {\n  return x;\n}\n');
    expect(parse(out).body[0].type).toBe('ModuleHeader');
  });

  it('a variable named module is still formatted as one', () => {
    expect(format('let module=3;\nlog(module);\n')).toBe('let module = 3;\nlog(module);\n');
  });
});

// Range values `(a..b)`: the parentheses are part of the literal, so the
// range prints its own. Without a formatter case the node fell to the
// `default: return ''` branch and `let items = (1..100).map …` formatted to
// `let items = .map …` — silent data loss.
describe('formatDocument: range values', () => {
  it.each([
    ['a plain range', 'let steps = (1..5);'],
    ['a half-open range', 'let steps = (0..<count);'],
    ['expression bounds', 'let steps = (low + 1..<high * 2);'],
    ['member and index bounds', 'let steps = (first[0]..limits.max);'],
    ['a member on the range', 'let count = (1..5).length;'],
    ['a range as a call argument', 'log((1..5));'],
    ['a range in a for-each header', 'for (step in (1..5)) {\n  log(step);\n}'],
  ])('%s round-trips unchanged and is idempotent', (_label, source) => {
    const once = format(source);
    expect(once.trim()).toBe(source);
    expect(format(once)).toBe(once);
  });

  it('a range spread inside an array literal survives (arrays with non-literal elements wrap)', () => {
    const once = format('let padded = [0, ...(1..3), 10];');
    expect(once).toBe(format('let padded = [0, ...inner, 10];').replace('...inner', '...(1..3)'));
    expect(format(once)).toBe(once);
  });

  it('never drops the receiver of a method call on a range', () => {
    // Canonical call form prints the (empty) argument list: .map() {|…|
    const once = format('let doubled = (1..100).map {|index|\nreturn index * 2;\n};');
    expect(once.trim()).toBe('let doubled = (1..100).map() {|index|\n  return index * 2;\n};');
    expect(format(once)).toBe(once);
    const value = (parse(once).body[0] as any).value;
    expect(value).toMatchObject({ type: 'MethodCallExpression', method: 'map', object: { type: 'RangeExpression' } });
  });

  it('removes spaces around the operator, like for headers and case arms', () => {
    expect(format('let steps = ( 1 .. 5 );').trim()).toBe('let steps = (1..5);');
    expect(format('let steps = ( 0 ..< 4 );').trim()).toBe('let steps = (0..<4);');
  });

  it('prints case (a..b) in its canonical bare form — it is the same pattern', () => {
    const once = format('switch (t) {\ncase (1..5) {\nM 1 1\n}\n}');
    expect(once).toContain('case 1..5 {');
    expect(format(once)).toBe(once);
  });
});

// A blank line INSIDE a statement is not a blank line after it. The count
// used to run from the start of the previous statement, so a body holding a
// blank line gained one after its closing brace on each format, up to two.
describe('formatDocument: blank lines between statements', () => {
  it.each([
    ['a function body', 'fn f() {\n  M 0 0\n\n  L 1 1\n}\nlet x = 1;\n'],
    ['a loop body', 'for (i in 0..3) {\n  M i 0\n\n  L 1 1\n}\nlet x = 1;\n'],
    ['two blank lines in a body', 'fn f() {\n  M 0 0\n\n\n  L 1 1\n}\nlet x = 1;\n'],
    ['a list with a comment in it', 'let rows = [\n  1, // one\n\n  2,\n];\nlet x = 1;\n'],
  ])('a blank line inside %s adds none after it', (_label, source) => {
    expect(format(source)).toBe(source);
  });

  it('keeps the blank lines that are between two statements, at most two', () => {
    expect(format('fn f() {\n  M 0 0\n\n  L 1 1\n}\n\nlet x = 1;\n')).toBe('fn f() {\n  M 0 0\n\n  L 1 1\n}\n\nlet x = 1;\n');
    expect(format('let a = 1;\n\n\n\n\nlet b = 2;\n')).toBe('let a = 1;\n\n\nlet b = 2;\n');
  });

  it('counts the blank lines above a comment, and above the statement after it', () => {
    const source = 'let a = 1;\n\n// note\n\nlet b = 2;\n';
    expect(format(source)).toBe(source);
  });

  // The statements of a block in a return's value once carried positions
  // counted from the `return` (tests/errors.test.ts "positions inside a value
  // written over several lines"), so their blank lines were read from the top
  // of the file: here, from among the three lets.
  it('reads the blank lines of a block in a return from the block, not from the top of the file', () => {
    const top = 'let a = 1;\n\nlet b = 2;\n\nlet c = 3;\n';
    const block = 'fn f(list) {\n  return list.map() {|value|\n    let twice = value * 2;\n    let thrice = value * 3;\n\n    return twice + thrice;\n  };\n}\n';
    expect(format(top + block)).toBe(top + block);
  });
});

// docs/syntax.md "Keeping code as you wrote it: // format-ignore".
describe('formatDocument: // format-ignore', () => {
  const heart = "let heart = [\n  '.X.X.',\n  'XXXXX',\n  '.XXX.',\n  '..X..',\n];";

  describe('the next statement', () => {
    it('keeps the list of the docs as written, which the formatter otherwise puts on one line', () => {
      expect(format(`${heart}\n`)).toBe("let heart = ['.X.X.', 'XXXXX', '.XXX.', '..X..'];\n");
      const kept = `// format-ignore\n${heart}\n`;
      expect(format(kept)).toBe(kept);
    });

    it('formats the statement after the kept one', () => {
      expect(format(`// format-ignore\n${heart}\nlet after   =   [\n  1,\n  2,\n];\n`)).toBe(
        `// format-ignore\n${heart}\nlet after = [1, 2];\n`,
      );
    });

    it('formats the statement before the comment', () => {
      expect(format(`let before   = 1;\n// format-ignore\n${heart}\n`)).toBe(`let before = 1;\n// format-ignore\n${heart}\n`);
    });

    it('reaches over other comments to the next statement', () => {
      const source = `// format-ignore\n// a heart, one row of squares to a line\n${heart}\n`;
      expect(format(source)).toBe(source);
    });

    it('keeps a comment at the end of the kept statement on its line', () => {
      const source = `// format-ignore\n${heart} // five squares wide\nlet after = 1;\n`;
      expect(format(source)).toBe(source);
    });

    it('is the same after a second format', () => {
      const once = format(`fn f() {\n// format-ignore\nlet m = [\n  1,   0,\n  0,   1,\n];\nlet y   = 2;\n}\n`);
      expect(format(once)).toBe(once);
    });

    it('moves the kept statement with its block: the first line takes the new indent, the rest shift with it', () => {
      const source = 'fn f() {\n      // format-ignore\n      let m = [\n        1,   0,\n        0,   1,\n      ];\n    let y   = 2;\n}\n';
      expect(format(source)).toBe('fn f() {\n  // format-ignore\n  let m = [\n    1,   0,\n    0,   1,\n  ];\n  let y = 2;\n}\n');
    });

    it('never re-indents the inside of a template that runs over lines', () => {
      const source = 'fn f() {\n    // format-ignore\n    let words = `one\n    two`;\n}\n';
      expect(format(source)).toBe('fn f() {\n  // format-ignore\n  let words = `one\n    two`;\n}\n');
    });

    it('keeps a whole function, body and all', () => {
      const source = '// format-ignore\nfn corner( x,y ) {\n    M x y   h 10\n      v 10\n}\nlet after   = 1;\n';
      expect(format(source)).toBe('// format-ignore\nfn corner( x,y ) {\n    M x y   h 10\n      v 10\n}\nlet after = 1;\n');
    });

    it('keeps one path command: a command is a statement of its own', () => {
      expect(format('// format-ignore\nM   0   0 L   10   10\n')).toBe('// format-ignore\nM   0   0\nL 10 10\n');
    });

    it('removes spaces at the end of a kept line', () => {
      expect(format('// format-ignore\nlet m = [   \n  1,   0,  \n];\n')).toBe('// format-ignore\nlet m = [\n  1,   0,\n];\n');
    });

    // Every kind of statement, written as the formatter would not write it.
    // Each case is also formatted without the comment, to show the comment is
    // what keeps it.
    const kinds: [string, string, { before?: string; after?: string }?][] = [
      ['let', 'let x   =   1;'],
      ['const', 'const y   =   2;'],
      ['an export', 'export const z   =   1;', { before: 'module;\n' }],
      ['an import', 'import { a,b } from "./a.pathogen";'],
      ['an assignment', 'x   =   3;'],
      ['an assignment to an item', 'list[0]   =   2;'],
      ['an assignment to a member', 'spot.x   =   2;'],
      ['a function', 'fn f( a,b ) { return a+b; }'],
      ['an enum', 'enum Kind { A, B }'],
      ['a for loop', 'for (i in 0..3) { M i 0 }'],
      ['a for-each loop', 'for (v in [1,2]) { M v 0 }'],
      ['an if', 'if (1>0) { M 0 0 } else { M 1 1 }'],
      ['a switch', 'switch (x) { case 1 { M 0 0 } default { M 1 1 } }'],
      ['a path command', 'M   0   0'],
      ['a call', 'circle( 1,1,1 );'],
      ['a return', 'return   a+b;', { before: 'fn f(a, b) {\n', after: '}\n' }],
      ['a layer definition', "define PathLayer('p') #{ stroke:red; }"],
      ['a viewBox', 'define ViewBox( 0,0,10,10 );'],
      ['an apply block', 'lines.apply { M 0 0 }'],
      ['a text statement', 'text( 1,2 )`a`;'],
      ['a text statement with a body', 'text( 1,2 ) { `a` }'],
      ['a path block in a let', 'let block = @{ h 10   v 10 };'],
      ['a method chain', 'let sorted = scores.sort {|a, b| return a-b; }.reverse();'],
    ];
    it.each(kinds)('keeps %s as written', (_label, statement, around) => {
      const before = around?.before ?? '';
      const after = around?.after ?? '';
      const pad = around?.after ? '  ' : '';
      const plain = `${before}${pad}${statement}\n${after}`;
      expect(format(plain), 'the formatter rewrites it without the comment').not.toBe(plain);
      const kept = `${before}${pad}// format-ignore\n${pad}${statement}\n${after}`;
      expect(format(kept)).toBe(kept);
    });

    it('keeps an item of a text body', () => {
      const source = 'text(10, 20) {\n  // format-ignore\n  tspan( 0,16 )`second`\n  tspan( 0,16 )`third`\n}\n';
      expect(format(source)).toBe('text(10, 20) {\n  // format-ignore\n  tspan( 0,16 )`second`\n  tspan(0, 16)`third`;\n}\n');
    });

    it('keeps a statement of a block in a return', () => {
      const source = 'fn f(list) {\n  return list.map() {|value|\n    // format-ignore\n    let twice   = value * 2;\n    return twice   + 1;\n  };\n}\n';
      expect(format(source)).toBe('fn f(list) {\n  return list.map() {|value|\n    // format-ignore\n    let twice   = value * 2;\n    return twice + 1;\n  };\n}\n');
    });

    it('keeps a command inside a path block', () => {
      const source = 'let block = @{\n  // format-ignore\n  h   10\n  v   10\n};\n';
      expect(format(source)).toBe('let block = @{\n  // format-ignore\n  h   10\n  v 10\n};\n');
    });
  });

  describe('an ordinary comment', () => {
    it('at the end of a line of code', () => {
      expect(format('let a   = 1; // format-ignore\nlet b   = 2;\n')).toBe('let a = 1; // format-ignore\nlet b = 2;\n');
    });

    it.each([
      ['words after it', '// format-ignore the next list'],
      ['a colon and a reason', '// format-ignore: a picture'],
      ['another spelling', '// format ignore'],
      ['capitals', '// Format-Ignore'],
      ['an end with no start', '// format-ignore-end'],
    ])('with %s', (_label, comment) => {
      expect(format(`${comment}\nlet a   = 1;\n`)).toBe(`${comment}\nlet a = 1;\n`);
    });

    it('with nothing after it in its block', () => {
      const source = 'fn f() {\n  M 0 0\n  // format-ignore\n}\nlet a   = 1;\n';
      expect(format(source)).toBe('fn f() {\n  M 0 0\n  // format-ignore\n}\nlet a = 1;\n');
    });

    it('between the cases of a switch', () => {
      const source = 'switch (x) {\n  // format-ignore\n  case 1 { M   0 0 }\n  default {\n    M 1 1\n  }\n}\n';
      expect(format(source)).toBe('switch(x) {\n  // format-ignore\n  case 1 {\n    M 0 0\n  }\n  default {\n    M 1 1\n  }\n}\n');
    });
  });

  it.each([
    ['no space after the slashes', '//format-ignore'],
    ['more spaces', '//   format-ignore   '],
  ])('reads the comment with %s', (_label, comment) => {
    const once = format(`${comment}\nlet a   = 1;\nlet b   = 2;\n`);
    expect(once).toBe(`${comment.trimEnd()}\nlet a   = 1;\nlet b = 2;\n`);
  });

  describe('the pair', () => {
    const rects = 'M 10 10   h 80   v 60   h -80   z\nM 30 30   h 40   v 20   h -40   z';

    it('keeps the commands of the docs on their two lines, which the formatter otherwise writes on ten', () => {
      expect(format(`${rects}\n`).trimEnd().split('\n')).toHaveLength(10);
      const kept = `// format-ignore-start\n${rects}\n// format-ignore-end\n`;
      expect(format(kept)).toBe(kept);
    });

    it('formats what is before the start and after the end', () => {
      expect(format(`let a   = 1;\n// format-ignore-start\n${rects}\n// format-ignore-end\nlet b   = 2;\n`)).toBe(
        `let a = 1;\n// format-ignore-start\n${rects}\n// format-ignore-end\nlet b = 2;\n`,
      );
    });

    it('keeps columns, blank lines and comments between the two', () => {
      const source = '// format-ignore-start\nlet a   = 1;\nlet bcd = 2;\n\n\n\n// widths\nlet e   = [1,2];   // two\n// format-ignore-end\n';
      expect(format(source)).toBe(source);
    });

    it('with no end, reaches the end of its block and no further', () => {
      const source = 'fn f() {\n  // format-ignore-start\n  M 0 0   h 10\n  v 10   z\n}\nlet a   = 1;\n';
      expect(format(source)).toBe('fn f() {\n  // format-ignore-start\n  M 0 0   h 10\n  v 10   z\n}\nlet a = 1;\n');
    });

    it('with no end at the top of a file, reaches the end of the file', () => {
      const source = 'let a   = 1;\n// format-ignore-start\nlet b   = 2;\nfn f() { M 0 0 }\n';
      expect(format(source)).toBe('let a = 1;\n// format-ignore-start\nlet b   = 2;\nfn f() { M 0 0 }\n');
    });

    it('is not ended by an end comment in a deeper block', () => {
      const source = '// format-ignore-start\nfn f() {\n  // format-ignore-end\n  M 0 0   h 10\n}\nlet a   = 1;\n';
      expect(format(source)).toBe(source);
    });

    it('is not ended by an end comment in an outer block', () => {
      const source = 'fn f() {\n  // format-ignore-start\n  M 0 0   h 10\n}\n// format-ignore-end\nlet a   = 1;\n';
      expect(format(source)).toBe('fn f() {\n  // format-ignore-start\n  M 0 0   h 10\n}\n// format-ignore-end\nlet a = 1;\n');
    });

    it('moves with its block as one piece', () => {
      const source = 'fn f() {\n      // format-ignore-start\n      M 0 0   h 10\n        v 10   z\n      // format-ignore-end\n    L   1 1\n}\n';
      expect(format(source)).toBe('fn f() {\n  // format-ignore-start\n  M 0 0   h 10\n    v 10   z\n  // format-ignore-end\n  L 1 1\n}\n');
    });

    it('can be used twice in one block', () => {
      const source = '// format-ignore-start\nlet a   = 1;\n// format-ignore-end\nlet b   = 2;\n// format-ignore-start\nlet c   = 3;\n// format-ignore-end\nlet d   = 4;\n';
      expect(format(source)).toBe('// format-ignore-start\nlet a   = 1;\n// format-ignore-end\nlet b = 2;\n// format-ignore-start\nlet c   = 3;\n// format-ignore-end\nlet d = 4;\n');
    });

    it('works between the items of a text body', () => {
      const source = 'text(10, 20) {\n  // format-ignore-start\n  tspan( 0,16 )`second`\n  tspan( 0,16 )`third`\n  // format-ignore-end\n  tspan( 0,16 )`fourth`\n}\n';
      expect(format(source)).toBe('text(10, 20) {\n  // format-ignore-start\n  tspan( 0,16 )`second`\n  tspan( 0,16 )`third`\n  // format-ignore-end\n  tspan(0, 16)`fourth`;\n}\n');
    });

    it('a start at the end of a line of code is an ordinary comment', () => {
      expect(format('let a   = 1; // format-ignore-start\nlet b   = 2;\n')).toBe('let a = 1; // format-ignore-start\nlet b = 2;\n');
    });

    it('is the same after a second format', () => {
      const once = format('fn f() {\n// format-ignore-start\nM 0 0   h 10\n\n\n\nv 10   z\n// format-ignore-end\nL   1 1\n}\n');
      expect(format(once)).toBe(once);
    });

    it('takes a // format-ignore inside it as part of the kept text', () => {
      const source = '// format-ignore-start\n// format-ignore\nlet a   = 1;\nlet b   = 2;\n// format-ignore-end\nlet c   = 3;\n';
      expect(format(source)).toBe('// format-ignore-start\n// format-ignore\nlet a   = 1;\nlet b   = 2;\n// format-ignore-end\nlet c = 3;\n');
    });

    it('takes a second start inside it as part of the kept text, and ends at the first end', () => {
      const source = '// format-ignore-start\nlet a   = 1;\n// format-ignore-start\nlet b   = 2;\n// format-ignore-end\nlet c   = 3;\n// format-ignore-end\nlet d   = 4;\n';
      expect(format(source)).toBe('// format-ignore-start\nlet a   = 1;\n// format-ignore-start\nlet b   = 2;\n// format-ignore-end\nlet c = 3;\n// format-ignore-end\nlet d = 4;\n');
    });

    it('wins over a // format-ignore on the line before it, and nothing is printed twice', () => {
      const source = '// format-ignore\n// format-ignore-start\nlet a   = 1;\nlet b   = 2;\n// format-ignore-end\nlet c   = 3;\n';
      expect(format(source)).toBe('// format-ignore\n// format-ignore-start\nlet a   = 1;\nlet b   = 2;\n// format-ignore-end\nlet c = 3;\n');
    });
  });

  describe('in the body of a loop or an if inside a text body', () => {
    it('keeps the next item', () => {
      const source = 'text(10, 20) {\n  for (i in 0..2) {\n    // format-ignore\n    tspan( 0,16 )`a`\n    tspan( 0,16 )`b`\n  }\n}\n';
      expect(format(source)).toBe('text(10, 20) {\n  for (i in 0..2) {\n    // format-ignore\n    tspan( 0,16 )`a`\n    tspan(0, 16)`b`;\n  }\n}\n');
    });

    it('keeps a pair, and formats the item after it', () => {
      const source = 'text(10, 20) {\n  if (wide) {\n    // format-ignore-start\n    tspan( 0,16 )`a`\n    tspan( 0,16 )`b`\n    // format-ignore-end\n    tspan( 0,16 )`c`\n  }\n}\n';
      expect(format(source)).toBe('text(10, 20) {\n  if (wide) {\n    // format-ignore-start\n    tspan( 0,16 )`a`\n    tspan( 0,16 )`b`\n    // format-ignore-end\n    tspan(0, 16)`c`;\n  }\n}\n');
    });

    it('a comment in the loop’s own header is an ordinary comment', () => {
      const source = 'text(10, 20) {\n  for (i in 0..2 // format-ignore\n  ) {\n    tspan( 0,16 )`a`\n  }\n}\n';
      const once = format(source);
      expect(once).toContain('// format-ignore');
      expect(format(once)).toBe(once);
    });
  });

  describe('line endings and indentation', () => {
    it('writes a kept statement with the line endings of the rest of the file (CRLF comes out LF, as everywhere)', () => {
      const source = "let a   = 1;\r\n// format-ignore\r\nlet heart = [\r\n  '.X.',\r\n  'XXX',\r\n];\r\nlet b   = 2;\r\n";
      expect(format(source)).toBe("let a = 1;\n// format-ignore\nlet heart = [\n  '.X.',\n  'XXX',\n];\nlet b = 2;\n");
    });

    it('writes a kept pair the same way', () => {
      const source = '// format-ignore-start\r\nM 0 0   h 10\r\nv 10   z\r\n// format-ignore-end\r\nL   1 1\r\n';
      expect(format(source)).toBe('// format-ignore-start\nM 0 0   h 10\nv 10   z\n// format-ignore-end\nL 1 1\n');
    });

    it('moves a kept statement by tabs when the file is indented with tabs', () => {
      const source = "fn f() {\n\t\t// format-ignore\n\t\tlet m = [\n\t\t\t1,   0,\n\t\t];\n\tlet y   = 2;\n}\n";
      expect(format(source, '\t')).toBe("fn f() {\n\t// format-ignore\n\tlet m = [\n\t\t1,   0,\n\t];\n\tlet y = 2;\n}\n");
    });
  });

  // A kept statement is never reprinted, so one that is half typed comes
  // back as it was, to the letter, while the lines around it are formatted.
  it('keeps a statement that does not parse yet exactly as typed, and loses nothing', () => {
    const source = '// format-ignore\nlet a   = (1 + ;\nlet b   = 2;\n';
    const once = format(source);
    expect(once).toBe('// format-ignore\nlet a   = (1 + ;\nlet b = 2;\n');
    expect(format(once)).toBe(once);
  });

  it('draws the same program, kept or formatted', () => {
    const kept = `// format-ignore-start\nM 10 10   h 80   v 60   h -80   z\n// format-ignore-end\n// format-ignore\nfor (i in 0..3) { M calc(i * 10) 0   v 5 }\n`;
    const plain = kept.replace(/\/\/ format-ignore[^\n]*\n/g, '');
    expect(format(kept)).toBe(kept);
    expect(format(plain)).not.toBe(plain);
    expect(compile(format(kept)).layers[0].data).toBe(compile(format(plain)).layers[0].data);
  });

  it('still works in a file with a missing semicolon, which the formatter repairs', () => {
    expect(format(`let a = 1\nlet b   = 2;\n// format-ignore\n${heart}\n`)).toBe(
      `let a = 1;\nlet b = 2;\n// format-ignore\n${heart}\n`,
    );
  });

  // The recovering parser reads a comment straight after an unfinished
  // statement as part of that statement, which is then printed as written:
  // the comment is not a statement of the list, so it asks for nothing.
  it('straight after a statement with no semicolon it is part of that statement, and nothing is lost', () => {
    const once = format(`let a = 1\n// format-ignore\n${heart}\n`);
    expect(once).toBe("let a = 1\n// format-ignore\nlet heart = ['.X.X.', 'XXXXX', '.XXX.', '..X..'];\n");
    expect(format(once)).toBe(once);
  });
});
