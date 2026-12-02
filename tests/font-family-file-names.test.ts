/**
 * A font file whose name has a dot in it or starts with a digit
 * (docs/workspace-files.md "Font files"; docs/path-blocks.md "@font";
 * docs/security.md; note 110, the code review's Question 2). Styles name a
 * font file by its file's name, and CSS reads `Inter.var` or `3D-Font` only
 * in quotes. Written as a string, such a name goes into the SVG in quotes;
 * written bare, it's an error that says how to write it. Every value that
 * compiled before compiles to the same text.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { addFont, buildSvgTree, compile, createFontRegistry, toSvgString } from '../src';
import { familyNameInStyle, needsFamilyQuotes } from '../src/font-family-names';
import { applyFontEdits, fontEditsForMoves } from '../src/host/move-fonts';

import type { FontRegistry } from '../src/evaluator/types';

const raleway = readFileSync(join(__dirname, '..', 'fonts', 'Raleway', 'Raleway-Bold.ttf'));
const buffer = (): ArrayBuffer => raleway.buffer.slice(raleway.byteOffset, raleway.byteOffset + raleway.byteLength);

/** Fonts as the CLI's loader registers font files: by the file's name, all from Raleway-Bold.ttf's bytes. */
function registry(...families: string[]): FontRegistry {
  const r = createFontRegistry();
  for (const family of families) addFont(r, family, 700, 'normal', buffer());
  return r;
}

/** A text layer's program, with `before` ahead of it. */
const program = (declaration: string, before = ''): string =>
  `${before}define TextLayer('t') #{ ${declaration} font-size: 20; }\nlayer('t').apply {\n  text(10, 40)\`Hi\`\n}\n`;

/** The text layer's font-family, as the compile gives it. */
function familyOf(declaration: string, before = ''): string | undefined {
  return compile(program(declaration, before)).layers.find((l) => l.name === 't')?.styles?.['font-family'];
}

describe('a font file’s name in a font-family', () => {
  it('every value that compiled before gives the same text', () => {
    const rows: [string, string][] = [
      ['font-family: Raleway-Bold;', 'Raleway-Bold'],
      ['font-family: sans-serif;', 'sans-serif'],
      ['font-family: "Inter, sans-serif";', 'Inter, sans-serif'],
      ['font-family: "Noto Sans JP";', 'Noto Sans JP'],
      ['font-family: "Raleway.Bold", sans-serif;', '"Raleway.Bold", sans-serif'],
      ["font-family: 'Raleway.Bold', sans-serif;", "'Raleway.Bold', sans-serif"],
      [`font-family: "'Raleway.Bold'";`, "'Raleway.Bold'"],
    ];
    expect(rows.map(([declaration]) => [declaration, familyOf(declaration)])).toEqual(rows);
  });

  it('written as a string, in quotes, a variable or a template, a name with a dot or a leading digit keeps its quotes', () => {
    expect(familyOf("font-family: 'Raleway.Bold';")).toBe("'Raleway.Bold'");
    expect(familyOf('font-family: "3D-Font";')).toBe("'3D-Font'");
    expect(familyOf('font-family: "Inter.var";')).toBe("'Inter.var'");
    expect(familyOf('font-family: family;', 'const family = "Inter.var";\n')).toBe("'Inter.var'");
    expect(familyOf('font-family: `${base}.var`;', 'const base = "Inter";\n')).toBe("'Inter.var'");
    // A name of digits alone is a font file's name too: it compiled bare before, which CSS doesn't read.
    expect(familyOf('font-family: "1942";')).toBe("'1942'");
  });

  it('the SVG has the quotes, inside its attribute', () => {
    const svg = toSvgString(buildSvgTree(compile(program('font-family: "3D-Font";'))));
    expect(svg).toContain(`font-family="'3D-Font'"`);
  });

  it('written bare, it’s an error that says how to write it', () => {
    expect(() => compile(program('font-family: Raleway.Bold;'))).toThrow(
      `Style value for "font-family": Raleway.Bold has a dot in it, so it goes in quotes. Write font-family: 'Raleway.Bold';`,
    );
    expect(() => compile(program('font-family: 3D-Font, sans-serif;'))).toThrow(
      `Style value for "font-family": 3D-Font starts with a digit, so it goes in quotes. Write font-family: '3D-Font', sans-serif;`,
    );
    // One string holding a list is CSS text: each name in it is written as CSS writes it.
    expect(() => compile(program('font-family: "Inter.var, serif";'))).toThrow(
      `Style value for "font-family": Inter.var has a dot in it, so it goes in quotes. Write font-family: 'Inter.var', serif;`,
    );
  });

  it('only a name made of the characters file names use gets the quotes', () => {
    expect(familyOf('font-family: "Raleway Bold";')).toBe('Raleway Bold');
    for (const declaration of ['font-family: "a;b";', 'font-family: ".hidden";', 'font-family: "a:b";']) {
      expect(() => compile(program(declaration)), declaration).toThrow('contains a disallowed token');
    }
    const rows: [string, boolean][] = [
      ['Inter.var', true],
      ['3D-Font', true],
      ['1942', true],
      ['Raleway-Bold', false],
      ['sans-serif', false],
      ['-apple-system', false],
      ['.hidden', false],
      ['Raleway Bold', false],
      ["it's", false],
      ['a"b', false],
    ];
    expect(rows.map(([name]) => [name, needsFamilyQuotes(name)])).toEqual(rows);
    expect(['Inter.var', 'Raleway-Bold'].map(familyNameInStyle)).toEqual(["'Inter.var'", 'Raleway-Bold']);
  });

  it('a font is found by its name in quotes: glyphs and Font functions', () => {
    const fonts = registry('Raleway.Bold', '3D-Font');
    for (const family of ["'Raleway.Bold'", '"3D-Font"']) {
      const source =
        `let style = #{ font-family: ${family}; font-weight: 700; font-size: 20; };\n` +
        'let glyphs = PathBlock.fromGlyph("Hi", style);\n' +
        'log(Font.info(style).family);\n';
      const result = compile(source, { fonts });
      expect(
        result.logs.map((l) => l.parts.map((p) => p.value).join(' ')),
        family,
      ).toEqual(['Raleway']);
    }
    // Not loaded: the lookup names the family without its quotes.
    expect(() => compile(`let g = PathBlock.fromGlyph("Hi", #{ font-family: 'Inter.var'; });`, { fonts })).toThrow(
      "Font 'Inter.var' not found in font registry",
    );
  });

  it('the font-name warning’s fix writes the file’s name in quotes, and a style that names it so gets none', () => {
    const fonts = registry('Inter.var');
    const warnings = (style: string): string[] =>
      compile(`@font "./fonts/Inter.var.ttf" 700;\nlet s = #{ font-family: ${style}; font-weight: 700; };`, { fonts })
        .warnings.filter((w) => w.code === 'font-name')
        .map((w) => w.message);
    expect(warnings('Raleway')).toEqual([
      "font-family: Raleway names the font inside ./fonts/Inter.var.ttf, which styles call Inter.var. Write font-family: 'Inter.var' to use the file.",
    ]);
    expect(warnings("'Inter.var'")).toEqual([]);
  });

  it('a rename writes the quotes a new name needs, keeps the quotes a name had, and each style still compiles', () => {
    const source =
      '@font "./fonts/Raleway-Bold.ttf" 700;\n' +
      'let whole = #{ font-family: Raleway-Bold; font-weight: 700; };\n' +
      'let listed = #{ font-family: Raleway-Bold, serif; };\n' +
      'let quoted = #{ font-family: "Raleway-Bold", sans-serif; };\n' +
      "let mixed = #{ font-family: serif, 'Raleway-Bold'; };\n";
    const files = { '/main.pathogen': source };
    const toDotted = fontEditsForMoves(
      files,
      [{ from: '/fonts/Raleway-Bold.ttf', to: '/fonts/Raleway.Bold.ttf' }],
      ['/fonts/Raleway-Bold.ttf'],
    );
    const dotted = applyFontEdits(source, toDotted[0].edits);
    expect(dotted).toBe(
      '@font "./fonts/Raleway.Bold.ttf" 700;\n' +
        "let whole = #{ font-family: 'Raleway.Bold'; font-weight: 700; };\n" +
        "let listed = #{ font-family: 'Raleway.Bold', serif; };\n" +
        'let quoted = #{ font-family: "Raleway.Bold", sans-serif; };\n' +
        "let mixed = #{ font-family: serif, 'Raleway.Bold'; };\n",
    );
    expect(compile(dotted, { fonts: registry('Raleway.Bold') }).warnings).toEqual([]);
    // And back: the quotes stay, which CSS reads the same.
    const back = fontEditsForMoves(
      { '/main.pathogen': dotted },
      [{ from: '/fonts/Raleway.Bold.ttf', to: '/fonts/Raleway-Bold.ttf' }],
      ['/fonts/Raleway.Bold.ttf'],
    );
    const undotted = applyFontEdits(dotted, back[0].edits);
    expect(undotted).toBe(dotted.replaceAll('Raleway.Bold', 'Raleway-Bold'));
    expect(compile(undotted, { fonts: registry('Raleway-Bold') }).warnings).toEqual([]);
  });
});
