// The text layer picker's writes (playground/utils/style-block-edits.ts):
// each property it changes in its own declaration, and nothing else. Until
// this fix the picker wrote nothing at all: it looked for the block between
// `${` and `}`, and the style opener has been `#{` since 2026-11-08. Before
// that, it rewrote the whole block, adding defaults never written and
// cutting a value at its first `}` (`fill: ${color};` became `${color`).
// Each case runs the picker's own steps: find the block, read it with the
// engine, compute the edits, apply them.

import { describe, expect, it } from 'vitest';

import { findFontTargets } from '../playground/utils/cm-textlayer-editor.js';
import { styleBlockEdits, withEdits } from '../playground/utils/style-block-edits.js';
import { parseLezer, styleDeclarationsIn } from '../src';

/** The program after the picker sets `wanted` on its first text layer. */
function pick(source: string, wanted: [string, string][]): string {
  const target = findFontTargets(parseLezer(source).tree, source).find((t) => t.kind === 'textlayer');
  if (target?.kind !== 'textlayer') throw new Error('no text layer');
  const { declarations, complete } = styleDeclarationsIn(source, target.blockFrom, target.blockTo);
  expect(complete).toBe(true);
  return withEdits(source, styleBlockEdits(source, target.blockFrom, target.blockTo, declarations, wanted));
}

describe('styleDeclarationsIn (the engine)', () => {
  it('lists each declaration with its name, value and spans; an interpolation whole', () => {
    const source = "define TextLayer('t') #{ font-family: Raleway-Bold; fill: ${ink}; }";
    const from = source.indexOf('#{') + 2;
    const to = source.lastIndexOf('}');
    const { declarations, complete } = styleDeclarationsIn(source, from, to);
    expect(complete).toBe(true);
    expect(
      declarations.map((d) => [d.name, d.value, source.slice(d.from, d.to), source.slice(d.valueFrom, d.valueTo)]),
    ).toEqual([
      ['font-family', 'Raleway-Bold', 'font-family: Raleway-Bold;', 'Raleway-Bold'],
      ['fill', '${ink}', 'fill: ${ink};', '${ink}'],
    ]);
  });

  it('a block it can’t read to the end is not complete; the declarations before the mistake are listed', () => {
    const source = "define TextLayer('t') #{ font-size: 34; fill #000; }";
    const { declarations, complete } = styleDeclarationsIn(source, source.indexOf('#{') + 2, source.lastIndexOf('}'));
    expect([declarations.map((d) => d.name), complete]).toEqual([['font-size'], false]);
  });
});

describe('the text layer picker’s writes', () => {
  it('changes the one value, in a one-line block: nothing else moves', () => {
    expect(pick("define TextLayer('title') #{ font-family: sans-serif; font-size: 34; }", [['font-size', '40']])).toBe(
      "define TextLayer('title') #{ font-family: sans-serif; font-size: 40; }",
    );
  });

  it('adds a declaration after the last, on its line; an interpolation and the other values untouched', () => {
    expect(
      pick("define TextLayer('title') #{ font-family: sans-serif; fill: ${ink}; }", [
        ['font-family', 'Raleway-Bold'],
        ['font-weight', '700'],
      ]),
    ).toBe("define TextLayer('title') #{ font-family: Raleway-Bold; fill: ${ink}; font-weight: 700; }");
  });

  it('in a block of several lines: a line of its own, indented as the others, after a comment that ends the line', () => {
    const before = [
      "define TextLayer('title') #{",
      '    font-family: sans-serif; // the title',
      '    font-size: 34; // big',
      '}',
    ].join('\n');
    expect(
      pick(before, [
        ['font-family', 'Raleway-Bold'],
        ['font-weight', '700'],
      ]),
    ).toBe(
      [
        "define TextLayer('title') #{",
        '    font-family: Raleway-Bold; // the title',
        '    font-size: 34; // big',
        '    font-weight: 700;',
        '}',
      ].join('\n'),
    );
  });

  it('an empty block, on one line or several', () => {
    expect(pick("let t = TextLayer('t') #{ };", [['font-weight', '700']])).toBe(
      "let t = TextLayer('t') #{ font-weight: 700; };",
    );
    expect(pick("let t = TextLayer('t') #{\n};", [['font-weight', '700']])).toBe(
      "let t = TextLayer('t') #{\n  font-weight: 700;\n};",
    );
  });

  it('a name written twice: the last, the one that counts, is changed', () => {
    expect(pick("let t = TextLayer('t') #{ font-size: 10; font-size: 20; };", [['font-size', '40']])).toBe(
      "let t = TextLayer('t') #{ font-size: 10; font-size: 40; };",
    );
  });

  it('a value already that, or empty (a field being typed in), is no edit', () => {
    const source = "let t = TextLayer('t') #{ font-size: 34; };";
    expect(
      pick(source, [
        ['font-size', '34'],
        ['fill', ''],
      ]),
    ).toBe(source);
  });
});
