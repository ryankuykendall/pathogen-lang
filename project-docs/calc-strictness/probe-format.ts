// Does the formatter keep the parentheses that the calc rule depends on?
//   npx tsx project-docs/calc-strictness/probe-format.ts
// For each program: what Format Document writes, and whether the result still compiles.
import { compile } from '../../src/index';
import { StringTextDocument } from '../../src/language-services/document';
import { formatDocument } from '../../src/language-services/formatter';

function format(source: string): string {
  const edits = formatDocument(new StringTextDocument(source));
  return edits.length === 0 ? source : edits[0].newText;
}
function compiles(source: string): string {
  try {
    compile(source);
    return 'compiles';
  } catch (error) {
    return `ERROR ${(error as Error).message.slice(0, 90)}`;
  }
}

const head = 'let a = @{ h 50 };\nlet b = @{ v 30 };\nlet c = @{ h 5 };\n';
const cases: [string, string][] = [
  ['path argument, member of a bracketed merge', `${head}M 10 10\nh calc((a << b).length)\n`],
  ['value, member of a bracketed merge', `${head}let n = calc((a << b).length);\n`],
  ['value, member of a bracketed merge, no calc', `${head}let n = (a << b).length;\n`],
  ['method on a bracketed merge, no calc', `${head}let r = (a << b).reverse();\n`],
  ['index on a bracketed list merge, no calc', 'let one = [1];\nlet two = [2];\nlet n = (one << two)[0];\n'],
  ['calc of a bracketed merge alone', `${head}let n = calc((a << b));\n`],
  ['bracketed merge compared', `${head}let same = calc((a << b) == c);\n`],
  ['bracketed merge compared, no calc', `${head}let same = (a << b) == c;\n`],
  ['bracketed merge as a ternary test', `${head}let n = calc((a << b) ? 1 : 2);\n`],
  ['bracketed sum, member', 'let n = (1 + 2).toString;\n'],
  ['bracketed ternary, member, no calc', `${head}let n = (true ? a : b).length;\n`],
  ['arithmetic brackets', 'let n = (1 + 2) * 3;\n'],
];
for (const [label, source] of cases) {
  const out = format(source);
  const tail = (text: string): string => text.trim().split('\n').slice(-2).join(' ⏎ ');
  console.log(`${label}\n    before: ${tail(source)}   [${compiles(source)}]\n    after:  ${tail(out)}   [${compiles(out)}]${out === source ? '   (unchanged)' : '   CHANGED'}`);
}
