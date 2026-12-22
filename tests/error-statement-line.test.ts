// An evaluator error with no position of its own is placed on the line of the statement
// that was running (placedAtStatement in src/evaluator/index.ts).
//
// Reported 2026-12-21 from production: `2 << 3` inside calc() on line 15 failed with
// "Operator << requires matching operand types…" and no line, and the editor showed it on
// line 1, since a diagnostic with no place goes to the top of the file. That program is
// now refused as it is read (tests/calc-merge.test.ts); these hold the wider fault, for
// errors that still come from running.
import { describe, expect, it } from 'vitest';

import { compile } from '../src';
import { getDiagnostics } from '../src/language-services/diagnostics';
import { StringTextDocument } from '../src/language-services/document';

/** `count` comment lines, so the statement after them is on line `count + 1`. */
const filler = (count: number): string => Array.from({ length: count }, (_, i) => `// line ${i + 1}`).join('\n');
const said = (source: string): string => {
  try {
    compile(source);
    return 'compiled';
  } catch (error) {
    return (error as Error).message.split('\n')[0];
  }
};
const MISMATCH = 'Operator << requires matching operand types (both objects, both style blocks, both path blocks, or text block << style block)';

describe('`<<` between two things that don’t merge names its line', () => {
  const head = `${filler(12)}\nlet shape = @{ h 5 };\nlet size = 3;\n`;

  it.each([
    ['a let', `${head}let both = shape << size;`],
    ['a call argument', `${head}log(shape << size);`],
    ['an if condition', `${head}if (shape << size) { M 0 0 }`],
    ['a template', `${head}let words = \`\${shape << size}\`;`],
  ])('%s, on line 15', (_where, source) => {
    expect(said(source)).toBe(`Line 15: ${MISMATCH}`);
  });

  it('inside a function: the line in the body, not the call’s', () => {
    const source = `${filler(10)}\nlet shape = @{ h 5 };\nfn both(size) {\n  return shape << size;\n}\nlet joined = both(3);`;
    expect(said(source)).toBe(`Line 13: ${MISMATCH}`);
  });

  it('the editor marks that line, not the top of the file', () => {
    const diagnostics = getDiagnostics(new StringTextDocument(`${head}let both = shape << size;`));
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0].message).toBe(MISMATCH);
    expect(diagnostics[0].range.start.line).toBe(14);
  });
});

describe('any error with no position of its own takes the running statement’s line', () => {
  it('on a statement that is not the first', () => {
    expect(said(`${filler(6)}\nlog(Integer.name);`)).toBe("Line 7: Property 'name' does not exist on Integer: a column type has no properties");
  });

  it('after a call has returned, the line is the caller’s again, not the callee’s last', () => {
    const source = `fn three() {\n  let n = 3;\n  return n;\n}\n${filler(3).replaceAll('line', 'spacer')}\nlet size = three();\nlog(Integer.name, three());`;
    expect(said(source)).toBe("Line 9: Property 'name' does not exist on Integer: a column type has no properties");
  });

  it('an error that names its place keeps it', () => {
    expect(said(`${filler(4)}\nlet n = missing + 1;`)).toMatch(/^Line 5, col \d+: Undefined variable: missing/);
  });
});
