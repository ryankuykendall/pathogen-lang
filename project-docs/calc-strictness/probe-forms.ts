// What does `<<` on path blocks accept today, with and without calc()?
//   npx tsx project-docs/calc-strictness/probe-forms.ts
import { compile } from '../../src/index';

const head = 'let a = @{ h 50 };\nlet b = @{ v 30 };\n';
const cases: [string, string][] = [
  ['let, calc around the chain', `${head}let c = calc(a << b);\nM 10 10\nc.draw();`],
  ['let, no calc', `${head}let c = a << b;\nM 10 10\nc.draw();`],
  ['let, no calc, three with a method call', `${head}let c = a << b << a.rotate(90deg);\nM 10 10\nc.draw();`],
  ['let, plain parentheses', `${head}let c = (a << b);\nM 10 10\nc.draw();`],
  ['return, no calc', `${head}fn both() { return a << b; }\nlet c = both();\nM 10 10\nc.draw();`],
  ['return, calc', `${head}fn both() { return calc(a << b); }\nlet c = both();\nM 10 10\nc.draw();`],
  ['call argument, no calc', `${head}fn same(shape) { return shape; }\nlet c = same(a << b);\nM 10 10\nc.draw();`],
  ['member of a parenthesised chain, no calc', `${head}let n = (a << b).length;\nM 10 10\nh n`],
  ['calc with a member of a parenthesised chain', `${head}M 10 10\nh calc((a << b).length)`],
  ['path argument: calc around a chain (a path block as a coordinate)', `${head}M 10 10\nh calc(a << b)`],
  ['calc of a string', "let word = calc('a');\nlog(word);"],
  ['calc of a list', 'let list = calc([1, 2]);\nlog(list);'],
  ['calc of an object', 'let thing = calc({ size: 1 });\nlog(thing);'],
  ['calc of a boolean', 'let yes = calc(1 < 2);\nlog(yes);'],
  ['calc of a point', 'let at = calc(Point(1, 2));\nlog(at);'],
  ['calc of a style merge', 'let one = #{ fill: red; };\nlet two = #{ stroke: blue; };\nlet both = calc(one << two);\nlog(both);'],
  ['path argument: calc of a string', "M 10 10\nh calc('a')"],
  ['path argument: calc of a list', 'M 10 10\nh calc([1, 2])'],
  ['path argument: calc of a point', 'M 10 10\nh calc(Point(1, 2))'],
];

for (const [label, source] of cases) {
  let said: string;
  try {
    const result = compile(source);
    const logs = (result.logs ?? []).map((entry) => JSON.stringify(entry.parts ?? entry)).join(' ');
    said = `ok    ${JSON.stringify(result.path)}${logs ? `  logs: ${logs.slice(0, 160)}` : ''}`;
  } catch (error) {
    said = `ERROR ${(error as Error).message.split('\n')[0]}`;
  }
  console.log(`${label}\n    ${said}`);
}
