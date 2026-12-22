// The second code review's items 3 and 4: a statement that starts with `(` after a path
// command, and a number in parentheses as a receiver.
//   npx tsx project-docs/calc-strictness/probe-format-2.ts
import { compile } from '../../src/index';
import { StringTextDocument } from '../../src/language-services/document';
import { formatDocument } from '../../src/language-services/formatter';

function format(source: string): string {
  const edits = formatDocument(new StringTextDocument(source));
  return edits.length === 0 ? source : edits[0].newText;
}
function drawn(source: string): string {
  try {
    return JSON.stringify(compile(source).layers.map((layer) => layer.data).join(' | '));
  } catch (error) {
    return `ERROR ${(error as Error).message.slice(0, 110)}`;
  }
}
const head = 'let a = @{\n  h 50\n};\nlet b = @{\n  v 30\n};\n';
const cases: [string, string][] = [
  ['path command with ;, then a statement starting with (', `${head}M 10 10\nh 5;\n(a << b).draw();\n`],
  ['path command with ;, then a call on a call', `${head}fn both() {\n  return a << b;\n}\nM 10 10\nh 5;\nboth().draw();\n`],
  ['path command with ;, then a method on a name', `${head}M 10 10\nh 5;\na.draw();\n`],
  ['path command, no ;, then a method on a name', `${head}M 10 10\nh 5\na.draw();\n`],
  ['a number in parentheses as a receiver', 'let words = (5).toString();\nlog(words);\n'],
  ['a negated name as a receiver', 'let at = Point(3, 4);\nlet n = (-at.x).toString();\nlog(n);\n'],
  ['three methods on a merge', `${head}let c = (a << b).reverse().reverse().reverse();\nM 10 10\nc.draw();\n`],
  ['member assignment through a ternary', 'let one = { size: 1 };\nlet two = { size: 2 };\n(true ? one : two)["size"] = 5;\nlog(one.size);\n'],
];
for (const [label, source] of cases) {
  const out = format(source);
  console.log(`${label}\n    before: ${drawn(source)}\n    after:  ${drawn(out)}${out === source ? '   (text unchanged)' : `   TEXT CHANGED →\n${out.split('\n').slice(-5).map((line) => `        | ${line}`).join('\n')}`}`);
}
