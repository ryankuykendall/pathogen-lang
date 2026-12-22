// calc() inside a style block's value, under the number rule: a CSS calc() the language
// can't work out must still be kept as written, and one it can work out must still give
// its number.
//   npx tsx project-docs/calc-strictness/probe-style-values.ts
import { compile } from '../../src/index';

const lines = (value: string, before = ''): string => `${before}let lines = PathLayer('lines') #{\n  stroke-width: ${value};\n};\nlines.apply {\n  M 0 0\n  h 5\n}`;
const cases: [string, string][] = [
  ['a CSS calc() with units', lines('calc(100% - 4px)')],
  ['a CSS calc() with a var()', lines('calc(var(--gap) * 2)')],
  ['arithmetic on a number', lines('calc(size * 2)', 'let size = 3;\n')],
  ['a name that holds a number', lines('calc(size)', 'let size = 3;\n')],
  ['a name that holds text', lines('calc(size)', "let size = 'thick';\n")],
  ['a name that holds a list', lines('calc(size)', 'let size = [1, 2];\n')],
  ['a comparison', lines('calc(size > 2)', 'let size = 3;\n')],
  ['interpolated', lines('${calc(size * 2)}', 'let size = 3;\n')],
  ['interpolated, text', lines('${calc(size)}', "let size = 'thick';\n")],
];
for (const [label, source] of cases) {
  try {
    const result = compile(source);
    const layer = result.layers.find((one) => one.name === 'lines');
    console.log(`${label}\n    ok  stroke-width: ${JSON.stringify(layer?.styles['stroke-width'])}`);
  } catch (error) {
    console.log(`${label}\n    ERROR ${(error as Error).message.split('\n')[0]}`);
  }
}
