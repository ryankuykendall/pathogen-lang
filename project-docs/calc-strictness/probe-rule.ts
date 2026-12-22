// The new rule: `<<` is never an operator of calc().
//   npx tsx project-docs/calc-strictness/probe-rule.ts
import { compile } from '../../src/index';
import { getDiagnostics } from '../../src/language-services/diagnostics';
import { StringTextDocument } from '../../src/language-services/document';

const head = 'let a = @{ h 50 };\nlet b = @{ v 30 };\n';
const cases: [string, string][] = [
  ['let, calc around the chain', `${head}let c = calc(a << b);`],
  ['return calc(chain), in a function nothing calls', `${head}fn both() {\n  return calc(a << b);\n}`],
  ['three in a chain with a method call', `${head}let c = calc(a << b << a.rotate(90deg));`],
  ['a style merge', 'let one = #{ fill: red; };\nlet two = #{ stroke: blue; };\nlet both = calc(one << two);'],
  ['a worker applied', 'let double = {|v| return v * 2; };\nlet twice = calc([1, 2].map() << double);'],
  ['in a ternary branch', `${head}let c = calc(true ? a << b : a);`],
  ['in arithmetic', `${head}let c = calc(1 + a << b);`],
  ['path argument', `${head}M 10 10\nh calc(a << b)`],
  ['style value', `${head}let lines = PathLayer('lines') #{ stroke-width: calc(a << b); };`],
  ['return, called', `${head}fn both() {\n  return calc(a << b);\n}\nlet c = both();`],
  ['return of a block that holds one', `${head}fn both() {\n  return [1].map {|v|\n    let joined = calc(a << b);\n    return v;\n  };\n}`],
  ['if condition', `${head}if (calc(a << b)) {\n  M 0 0\n}`],
  ['for iterable', `${head}for (item in calc([1] << [2])) {\n  M 0 0\n}`],
  ['template interpolation', `${head}let words = \`n \${calc(a << b)}\`;`],
  ['path argument, second line of a path block', `${head}let c = @{\n  h 5\n  v calc(a << b)\n};`],
  ['text block if', `${head}let names = TextLayer('names') #{};\nnames.apply {\n  text(0, 0) {\n    if (calc(a << b)) { \`x\` }\n  }\n}`],
  ['OK: no calc',`${head}let c = a << b;\nM 10 10\nc.draw();`],
  ['OK: a number read from a parenthesised merge, path argument', `${head}M 10 10\nh calc((a << b).length)`],
  ['OK: a number read from a parenthesised merge, value', `${head}let n = calc((a << b).length + 1);\nM 10 10\nh n`],
  ['OK: a merge as a call argument inside calc', `fn lengthOf(shape) { return shape.length; }\n${head}M 10 10\nh calc(lengthOf(a << b) * 2)`],
  ['OK: a merge inside a list index', `${head}M 10 10\nh calc([a << b][0].length)`],
  ['allowed by this rule alone: calc((a << b))', `${head}let c = calc((a << b));\nM 10 10\nc.draw();`],
];

for (const [label, source] of cases) {
  let said: string;
  try {
    const result = compile(source);
    said = `ok    ${JSON.stringify(result.layers.map((layer) => layer.data).join(' | '))}`;
  } catch (error) {
    said = `ERROR ${(error as Error).message.split('\n')[0]}`;
  }
  const diagnostics = getDiagnostics(new StringTextDocument(source)).map(
    (d) => `${d.range.start.line + 1}:${d.range.start.character + 1} ${d.message.slice(0, 60)}`,
  );
  console.log(`${label}\n    ${said}\n    editor: ${diagnostics.length ? diagnostics.join(' ; ') : '(nothing)'}`);
}
