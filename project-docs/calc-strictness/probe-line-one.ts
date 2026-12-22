// The user's report (2026-12-21): in production, `2 << 3` inside calc() on line 15 gives
// an error that names line 1. Which placement does that?
//   npx tsx project-docs/calc-strictness/probe-line-one.ts
//
// "As in production" here is the lenient parse (which skips the new rules) followed by the
// evaluator, so the `<<` is carried out and fails where it always did. "Now" is compile().
import { compile } from '../../src/index';
import { evaluate } from '../../src/evaluator';
import { parseLezer } from '../../src/parser';

const pad = (lines: string[], to: number): string => [...lines, ...Array.from({ length: Math.max(0, to - 1 - lines.length) }, (_, i) => `// line ${lines.length + i + 1}`)].join('\n');
const at15 = (line15: string, head: string[] = []): string => `${pad(head, 15)}\n${line15}\n`;

const cases: [string, string][] = [
  ['a let', at15('let n = calc(2 << 3);')],
  ['a path argument', at15('h calc(2 << 3)', ['M 0 0'])],
  ['a call argument', at15('log(calc(2 << 3));')],
  ['a return', `${pad(['fn shift() {'], 15)}\n  return calc(2 << 3);\n}\nlet n = shift();\n`],
  ['a template', at15('let words = `n ${calc(2 << 3)}`;')],
  ['an if condition', at15('if (calc(2 << 3) > 1) { M 0 0 }')],
  ['a for range', at15('for (i in 0..calc(2 << 3)) { M 0 0 }')],
  ['a style value', `${pad(["let lines = PathLayer('lines') #{", '  fill: none;'], 15)}\n  stroke-width: calc(2 << 3);\n};\n`],
  ['inside an apply block', `${pad(["let lines = PathLayer('lines') #{};", 'lines.apply {', '  M 0 0'], 15)}\n  h calc(2 << 3)\n}\n`],
  ['inside a path block', `${pad(['let shape = @{', '  h 5'], 15)}\n  v calc(2 << 3)\n};\n`],
  ['a function argument in a path argument', at15('h max(1, calc(2 << 3))', ['M 0 0'])],
  ['a circle call', at15('circle(calc(2 << 3), 50, 5);')],
  ['inside a lambda', `${pad(['let twice = {|v|'], 15)}\n  return calc(v << 3);\n};\nlet n = twice(2);\n`],
  ['inside a text layer', `${pad(["let names = TextLayer('names') #{};", 'names.apply {'], 15)}\n  text(calc(2 << 3), 5)\`x\`;\n}\n`],
];

const first = (run: () => unknown): string => {
  try {
    run();
    return 'compiled';
  } catch (error) {
    return (error as Error).message.split('\n')[0].slice(0, 150);
  }
};
for (const [label, source] of cases) {
  const asInProduction = first(() => evaluate(parseLezer(source).ast));
  const now = first(() => compile(source));
  console.log(`${label}\n    as in production: ${asInProduction}\n    now:              ${now}`);
}
