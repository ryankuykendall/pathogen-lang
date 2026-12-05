// declarationFinder (src/language-services/type-inference-ast.ts) answers as
// findDeclaration does, from an index of the declarations by name. The
// diagnostics that look a name up for every key read use it (note 131): a
// program of 20,000 declarations and as many key reads took 1.6 s to check
// with a search through every declaration for each.
import { describe, expect, it } from 'vitest';

import { StringTextDocument } from '../../src/language-services/document';
import { analyzeScopes } from '../../src/language-services/scope-analysis';
import { declarationFinder, findDeclaration } from '../../src/language-services/type-inference-ast';

const SOURCE = `import gears from "./data/gears.json";
let size = 4;
fn draw(size, gear) {
  let inner = size * 2;
  for (gear in gears) {
    let size = gear.radius;
    circle(gear.x, gear.y, size);
  }
  return inner;
}
let late = size + after;
let after = 2;
let size = 9;
draw(size, gears[0]);
`;

describe('declarationFinder', () => {
  const document = new StringTextDocument(SOURCE);
  const info = analyzeScopes(document);
  const find = declarationFinder(info);
  const names = ['gears', 'size', 'draw', 'gear', 'inner', 'late', 'after', 'missing'];

  it('the source has what the cases need: a name declared several times, and one used before it’s declared', () => {
    expect(info.declarations.filter((d) => d.name === 'size').length).toBeGreaterThan(2);
    expect(findDeclaration(info, 'after', { line: 10, character: 18 })?.range.start.line).toBe(11);
  });

  it('gives findDeclaration’s answer for every name at every line’s start and end, and with no position', () => {
    const lines = SOURCE.split('\n');
    let compared = 0;
    for (const name of names) {
      expect(find(name)).toBe(findDeclaration(info, name));
      for (let line = 0; line < lines.length; line++) {
        for (const character of [0, lines[line].length]) {
          expect(find(name, { line, character })).toBe(findDeclaration(info, name, { line, character }));
          compared += 1;
        }
      }
    }
    expect(compared).toBe(names.length * lines.length * 2);
    expect(find('missing')).toBeNull();
  });

  it('a name declared later in the file than the position is still found, as the first of its name', () => {
    const before = { line: 0, character: 0 };
    expect(find('late', before)).toBe(findDeclaration(info, 'late', before));
    expect(find('late', before)?.name).toBe('late');
  });
});
