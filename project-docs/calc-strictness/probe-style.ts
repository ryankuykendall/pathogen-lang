// A `<<` in calc() inside a style value, and the column of a calc() inside a call in a
// path argument (the code review's items 3 and 4).
//   npx tsx project-docs/calc-strictness/probe-style.ts
import { compile } from '../../src/index';

const cases: [string, string][] = [
  ['style value: calc(1 << 2)', "let lines = PathLayer('lines') #{ stroke-width: calc(1 << 2); };\nlines.apply {\n  M 0 0\n  h 5\n}"],
  ['style value: ${calc(a << b)}', "let a = { w: 1 };\nlet b = { w: 2 };\nlet lines = PathLayer('lines') #{ stroke-width: ${calc(a << b)}; };\nlines.apply {\n  M 0 0\n  h 5\n}"],
  ['style value: ${(a << b).w}', "let a = { w: 1 };\nlet b = { w: 2 };\nlet lines = PathLayer('lines') #{ stroke-width: ${(a << b).w}; };\nlines.apply {\n  M 0 0\n  h 5\n}"],
  ['call in a path argument', 'let a = @{ h 50 };\nlet b = @{ v 30 };\nfn pick(first, second) { return second; }\nM pick(1,   calc(a << b)) 0'],
];
for (const [label, source] of cases) {
  try {
    const result = compile(source);
    console.log(`${label}\n    ok  ${JSON.stringify(result.layers.map((layer) => [layer.name, layer.styles, layer.data]))}`);
  } catch (error) {
    console.log(`${label}\n    ERROR ${(error as Error).message.slice(0, 200)}`);
  }
}
