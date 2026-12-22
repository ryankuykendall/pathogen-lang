// The second rule: calc() works out a number or an angle, wherever it is written.
//   npx tsx project-docs/calc-strictness/probe-number-rule.ts
import { compile } from '../../src/index';
import { getDiagnostics } from '../../src/language-services/diagnostics';
import { StringTextDocument } from '../../src/language-services/document';

const cases: [string, string][] = [
  ['OK: arithmetic', 'let n = calc(2 * 3 + 1);\nM 0 0\nh n'],
  ['OK: an angle', 'let turn = calc(2 * 45deg);\nlog(turn);'],
  ['OK: a ternary of numbers', 'let n = calc(1 > 0 ? 40 : 10);\nM 0 0\nh n'],
  ['OK: a comparison OF a calc', 'let odd = calc(3 % 2) == 1;\nlog(odd);'],
  ['OK: a name that holds a number', 'let size = 5;\nlet n = calc(size);\nM 0 0\nh n'],
  ['OK: a member that is a number', 'let at = Point(3, 4);\nM 0 0\nh calc(at.x)'],
  ['OK: a call that gives a number', 'let n = calc(max(1, 2));\nM 0 0\nh n'],
  ['read: a comparison', 'let wide = calc(3 > 2);'],
  ['read: a comparison in a function nothing calls', 'fn test() {\n  return calc(3 > 2);\n}'],
  ['read: and / or', 'let both = calc(1 > 0 && 2 > 1);'],
  ['read: not', 'let no = calc(!true);'],
  ['read: text', "let word = calc('a');"],
  ['read: a template', 'let word = calc(`a`);'],
  ['read: a list', 'let list = calc([1, 2]);'],
  ['read: a range', 'let list = calc((1..3));'],
  ['read: an object', 'let thing = calc({ size: 1 });'],
  ['read: true', 'let yes = calc(true);'],
  ['read: null', 'let nothing = calc(null);'],
  ['read: a path block', 'let shape = calc(@{ h 5 });'],
  ['read: a ternary whose choice is text', "let word = calc(1 > 0 ? 'a' : 2);"],
  ['read: a comparison in a path argument', 'M 0 0\nh calc(3 > 2)'],
  ['read: text in a path argument', "M 0 0\nh calc('a')"],
  ['run: a name that holds text', "let word = 'a';\nlet n = calc(word);"],
  ['run: a name that holds a list', 'let list = [1, 2];\nlet n = calc(list);'],
  ['run: a name that holds true', 'let yes = 1 > 0;\nlet n = calc(yes);'],
  ['run: a point', 'let at = calc(Point(1, 2));'],
  ['run: a call that gives text', "fn word() { return 'a'; }\nlet n = calc(word());"],
  ['run: null from a missing key', 'let thing = { size: 1 };\nlet n = calc(thing.depth);'],
  ['run: a boolean in a path argument', 'let yes = 1 > 0;\nM 0 0\nh calc(yes)'],
  ['run: a list in a path argument', 'let list = [1, 2];\nM 0 0\nh calc(list)'],
  ['run: never run, never refused', "let word = 'a';\nfn unused() {\n  return calc(word);\n}"],
];
for (const [label, source] of cases) {
  let said: string;
  try {
    const result = compile(source);
    const logs = (result.logs ?? []).map((entry) => entry.parts.map((part) => part.value).join(' ')).join(' | ');
    said = `ok    ${JSON.stringify(result.layers.map((layer) => layer.data).join(' | '))}${logs ? `  logs: ${logs}` : ''}`;
  } catch (error) {
    said = `ERROR ${(error as Error).message.split('\n')[0]}`;
  }
  const marks = getDiagnostics(new StringTextDocument(source)).map((d) => `${d.range.start.line + 1}:${d.range.start.character + 1}`);
  console.log(`${label}\n    ${said}\n    editor: ${marks.length ? marks.join(', ') : '(nothing)'}`);
}
