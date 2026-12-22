// The program in the user's screenshot of 2026-12-21 (production showed "Line 1: Operator
// << requires matching operand types…" for the `calc(2 << 3)` on line 15, and accepted the
// `calc(start << across << …)` on line 12). What the working tree says of it now: as it
// is, and with line 12 written without calc().
//   npx tsx project-docs/calc-strictness/probe-screenshot.ts
import { compile } from '../../src/index';
import { getDiagnostics } from '../../src/language-services/diagnostics';
import { StringTextDocument } from '../../src/language-services/document';

const program = (line12: string, line15: string): string =>
  [
    'define ViewBox(0, 0, 200, 200);',
    "define default PathLayer('main-path-layer') #{",
    '  fill: #bbb;',
    '  stroke: #222;',
    '  stroke-width: 1;',
    '};',
    '',
    'let start = @{};',
    'let across = @{};',
    'let down = @{};',
    '',
    line12,
    'let lower = start << across << down.rotate(90deg);',
    '',
    line15,
    '',
    'log(upper, lower);',
  ].join('\n');

const cases: [string, string][] = [
  ['as in the screenshot', program('let upper = calc(start << across << down.rotate(90deg));', 'let foo = calc(2 << 3);')],
  ['line 12 written without calc()', program('let upper = start << across << down.rotate(90deg);', 'let foo = calc(2 << 3);')],
  ['line 12 without calc(), line 15 as a bare 2 << 3', program('let upper = start << across << down.rotate(90deg);', 'let foo = 2 << 3;')],
  ['both written as they should be', program('let upper = start << across << down.rotate(90deg);', 'let foo = calc(2 * 3);')],
];
for (const [label, source] of cases) {
  let said: string;
  try {
    const result = compile(source);
    said = `compiles; log: ${result.logs.map((entry) => entry.parts.map((part) => part.value).join(' ')).join(' | ')}`;
  } catch (error) {
    said = (error as Error).message.split('\n')[0];
  }
  const marks = getDiagnostics(new StringTextDocument(source)).map((d) => `line ${d.range.start.line + 1}, column ${d.range.start.character + 1}`);
  console.log(`${label}\n    ${said}\n    the editor underlines: ${marks.length ? marks.join('; ') : 'nothing'}`);
}
