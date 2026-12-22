// Why does `return calc(a << b);` get past the rule?
//   npx tsx project-docs/calc-strictness/probe-return.ts
import { lezerParser, parse } from '../../src/parser';

const source = 'let a = @{ h 50 };\nlet b = @{ v 30 };\nfn both() {\n  return calc(a << b);\n}\nlet c = calc(a << b).length;\n';
const tree = lezerParser.parse(source);
const cursor = tree.cursor();
let depth = 0;
const lines: string[] = [];
do {
  if (cursor.from >= source.indexOf('fn both')) lines.push(`${'  '.repeat(depth)}${cursor.name} ${JSON.stringify(source.slice(cursor.from, cursor.to).slice(0, 40))}`);
  if (cursor.firstChild()) {
    depth++;
    continue;
  }
  while (!cursor.nextSibling()) {
    if (!cursor.parent()) {
      depth = -1;
      break;
    }
    depth--;
  }
} while (depth >= 0);
console.log(lines.join('\n'));
try {
  const ast = parse(source);
  console.log(JSON.stringify(ast.body[2], null, 1).slice(0, 1500));
} catch (error) {
  console.log('ERROR', (error as Error).message);
}
