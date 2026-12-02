/**
 * Font paths and font names when files move (src/host/move-fonts.ts;
 * docs/workspace-files.md "Font files" and "Renaming, moving and deleting";
 * note 103, answer 2). Renaming or moving a font file updates the `@font`
 * paths that name it, a `const` that holds one included; moving a program
 * updates its own `./` and `../` font paths; renaming a font file updates the
 * `font-family` names a style writes out, unless another font file has the
 * same name. Each edit says which kind it is.
 */
import { describe, expect, it } from 'vitest';

import { applyFontEdits, fontEditsForMoves, fontRefsIn } from '../../src/host/move-fonts';

import type { FileFontEdits } from '../../src/host/move-fonts';

const FONTS = ['/fonts/Raleway-Bold.ttf', '/fonts/Inter-Regular.ttf'];
const RENAME = [{ from: '/fonts/Raleway-Bold.ttf', to: '/fonts/Raleway-Heavy.ttf' }];

/** Every file's text after its edits. */
function after(files: Record<string, string>, edits: FileFontEdits[]): Record<string, string> {
  const out = { ...files };
  for (const { file, edits: list } of edits) out[file] = applyFontEdits(files[file], list);
  return out;
}

describe('fontEditsForMoves', () => {
  it('a rename updates the @font paths that name the file, and the font-family names styles write out', () => {
    const files = {
      '/main.pathogen':
        '@font "./fonts/Raleway-Bold.ttf" 700;\n' +
        "define TextLayer('title') #{ font-family: Raleway-Bold; font-weight: 700; }\n" +
        'let quoted = #{ font-family: "Raleway-Bold", sans-serif; };\n' +
        'let other = #{ font-family: Inter-Regular; };\n',
      '/posters/a.pathogen': '@font "../fonts/Raleway-Bold.ttf" 700;\nlet s = #{ font-family: Raleway-Bold; };\n',
    };
    const edits = fontEditsForMoves(files, RENAME, FONTS);
    expect(edits.map(({ file, edits: list }) => [file, list.map((e) => [e.kind, e.written, e.text, e.line])])).toEqual([
      [
        '/main.pathogen',
        [
          ['font-path', './fonts/Raleway-Bold.ttf', './fonts/Raleway-Heavy.ttf', 1],
          ['font-family', 'Raleway-Bold', 'Raleway-Heavy', 2],
          // A name in quotes is replaced with its quotes, so a rename can add them and its Undo take them away.
          ['font-family', '"Raleway-Bold"', '"Raleway-Heavy"', 3],
        ],
      ],
      [
        '/posters/a.pathogen',
        [
          ['font-path', '../fonts/Raleway-Bold.ttf', '../fonts/Raleway-Heavy.ttf', 1],
          ['font-family', 'Raleway-Bold', 'Raleway-Heavy', 2],
        ],
      ],
    ]);
    expect(after(files, edits)['/main.pathogen']).toBe(
      '@font "./fonts/Raleway-Heavy.ttf" 700;\n' +
        "define TextLayer('title') #{ font-family: Raleway-Heavy; font-weight: 700; }\n" +
        'let quoted = #{ font-family: "Raleway-Heavy", sans-serif; };\n' +
        'let other = #{ font-family: Inter-Regular; };\n',
    );
  });

  it('updates the path a top-level const holds for an @font line, once', () => {
    const files = {
      '/main.pathogen': 'const bold = "./fonts/Raleway-Bold.ttf";\n@font bold 700;\n@font bold 700;\nlog(bold);\n',
    };
    expect(after(files, fontEditsForMoves(files, RENAME, FONTS))['/main.pathogen']).toBe(
      'const bold = "./fonts/Raleway-Heavy.ttf";\n@font bold 700;\n@font bold 700;\nlog(bold);\n',
    );
  });

  it('moving a font file to another folder updates paths and keeps the names', () => {
    const files = {
      '/main.pathogen': '@font "./fonts/Raleway-Bold.ttf" 700;\nlet s = #{ font-family: Raleway-Bold; };\n',
    };
    const edits = fontEditsForMoves(files, [{ from: '/fonts', to: '/type' }], FONTS);
    expect(after(files, edits)['/main.pathogen']).toBe(
      '@font "./type/Raleway-Bold.ttf" 700;\nlet s = #{ font-family: Raleway-Bold; };\n',
    );
  });

  it('moving a program updates its own ./ and ../ font paths; a / path still reaches the file', () => {
    const files = {
      '/main.pathogen': '@font "./fonts/Raleway-Bold.ttf" 700;\n@font "/fonts/Inter-Regular.ttf";\n',
    };
    const edits = fontEditsForMoves(files, [{ from: '/main.pathogen', to: '/posters/main.pathogen' }], FONTS);
    expect(after(files, edits)['/main.pathogen']).toBe(
      '@font "../fonts/Raleway-Bold.ttf" 700;\n@font "/fonts/Inter-Regular.ttf";\n',
    );
  });

  it('a rename updates a / path with the new name', () => {
    const files = { '/main.pathogen': '@font "/fonts/Raleway-Bold.ttf" 700;\n' };
    expect(after(files, fontEditsForMoves(files, RENAME, FONTS))['/main.pathogen']).toBe(
      '@font "/fonts/Raleway-Heavy.ttf" 700;\n',
    );
  });

  it('a name a program builds some other way is the program’s to change', () => {
    const files = {
      '/main.pathogen':
        '@font "./fonts/Raleway-Bold.ttf" 700;\nlet family = "Raleway-Bold";\nlet s = #{ font-family: ${family}; };\n',
    };
    const edits = fontEditsForMoves(files, RENAME, FONTS);
    expect(edits[0].edits.map((e) => e.kind)).toEqual(['font-path']);
  });

  it('another font file with the same name: names stay, since a style may mean that one', () => {
    const files = {
      '/main.pathogen': '@font "./a/X.ttf";\n@font "./b/X.ttf";\nlet s = #{ font-family: X; };\n',
    };
    const edits = fontEditsForMoves(files, [{ from: '/a/X.ttf', to: '/a/Y.ttf' }], ['/a/X.ttf', '/b/X.ttf']);
    expect(edits[0].edits.map((e) => [e.kind, e.text])).toEqual([['font-path', './a/Y.ttf']]);
  });

  it('a style inside a fn’s return, an array or a call is found at its place in the file', () => {
    const files = {
      '/main.pathogen':
        '@font "./fonts/Raleway-Bold.ttf" 700;\nfn titled() {\n  return #{ font-family: Raleway-Bold; };\n}\n' +
        'let list = [#{ font-family: Raleway-Bold; }, 2];\nlog(#{ font-family: Raleway-Bold; });\n',
    };
    expect(after(files, fontEditsForMoves(files, RENAME, FONTS))['/main.pathogen']).toBe(
      '@font "./fonts/Raleway-Heavy.ttf" 700;\nfn titled() {\n  return #{ font-family: Raleway-Heavy; };\n}\n' +
        'let list = [#{ font-family: Raleway-Heavy; }, 2];\nlog(#{ font-family: Raleway-Heavy; });\n',
    );
  });

  it('names change only in programs that compile with the font file: joined by imports to one that loads it', () => {
    const files = {
      '/main.pathogen':
        'import { titleStyle } from "./parts/style.pathogen";\nlet s = #{ font-family: Raleway-Bold; };\n',
      '/parts/style.pathogen':
        'module;\n@font "../fonts/Raleway-Bold.ttf" 700;\nexport const titleStyle = #{ font-family: Raleway-Bold; };\n',
      '/other.pathogen': 'let s = #{ font-family: Raleway-Bold; };\n',
    };
    const edits = fontEditsForMoves(files, RENAME, FONTS);
    expect(edits.map(({ file, edits: list }) => [file, list.map((e) => e.kind)])).toEqual([
      ['/main.pathogen', ['font-family']],
      ['/parts/style.pathogen', ['font-path', 'font-family']],
    ]);
  });

  it('an unrelated program with a family of the same name, loaded by name, is left alone', () => {
    const files = {
      '/main.pathogen': '@font "./fonts/Raleway.ttf" 700;\nlet s = #{ font-family: Raleway; };\n',
      '/google.pathogen': '@font "Raleway" 700;\nlet s = #{ font-family: Raleway; };\n',
    };
    const edits = fontEditsForMoves(
      files,
      [{ from: '/fonts/Raleway.ttf', to: '/fonts/Raleway-Bold.ttf' }],
      ['/fonts/Raleway.ttf'],
    );
    expect(after(files, edits)).toEqual({
      '/main.pathogen': '@font "./fonts/Raleway-Bold.ttf" 700;\nlet s = #{ font-family: Raleway-Bold; };\n',
      '/google.pathogen': '@font "Raleway" 700;\nlet s = #{ font-family: Raleway; };\n',
    });
  });

  it('a program that also loads the old name by name keeps its styles: they may mean that font', () => {
    const files = {
      '/main.pathogen': '@font "./fonts/Raleway.ttf" 700;\n@font "Raleway" 400;\nlet s = #{ font-family: Raleway; };\n',
    };
    const edits = fontEditsForMoves(
      files,
      [{ from: '/fonts/Raleway.ttf', to: '/fonts/Raleway-Bold.ttf' }],
      ['/fonts/Raleway.ttf'],
    );
    expect(edits[0].edits.map((e) => e.kind)).toEqual(['font-path']);
  });

  it('updates the path an exported const holds', () => {
    const files = {
      '/parts/fonts.pathogen': 'module;\nexport const bold = "../fonts/Raleway-Bold.ttf";\n@font bold 700;\n',
    };
    expect(after(files, fontEditsForMoves(files, RENAME, FONTS))['/parts/fonts.pathogen']).toBe(
      'module;\nexport const bold = "../fonts/Raleway-Heavy.ttf";\n@font bold 700;\n',
    );
  });

  it('family names, paths that leave the project, strings not closed, and other files are left alone', () => {
    const files = {
      '/main.pathogen': '@font "Raleway" 700;\n@font "../../outside.ttf";\nM 0 0\n',
      '/typing.pathogen': '@font "./fonts/Raleway-Bo',
      '/data.json': '{"font": "./fonts/Raleway-Bold.ttf"}',
    };
    expect(fontEditsForMoves(files, RENAME, FONTS)).toEqual([]);
  });

  it('a file renamed in letter case only changes the name styles use', () => {
    const files = { '/main.pathogen': '@font "./fonts/Raleway-Bold.ttf";\nlet s = #{ font-family: raleway-bold; };\n' };
    const edits = fontEditsForMoves(files, [{ from: '/fonts/Raleway-Bold.ttf', to: '/fonts/raleway-bold.ttf' }], FONTS);
    expect(edits[0].edits.map((e) => [e.kind, e.written, e.text])).toEqual([
      ['font-path', './fonts/Raleway-Bold.ttf', './fonts/raleway-bold.ttf'],
    ]);
  });
});

describe('fontRefsIn', () => {
  const SOURCE =
    'const bold = "./fonts/Raleway-Bold.ttf";\n' +
    '@font bold 700;\n' +
    '@font bold 700;\n' +
    '@font "Inconsolata";\n' +
    '@font "./fonts/Raleway-Re\n' +
    "define TextLayer('title') #{ font-family: Raleway-Bold, 'Inter-Regular', serif; }\n" +
    'let family = "Raleway-Bold";\n' +
    'let built = #{ font-family: ${family}; };\n';

  it("lists each @font line's string once (a const's too, a closed one only) and each font-family name written out", () => {
    const refs = fontRefsIn(SOURCE).map((ref) => [ref.kind, ref.written, SOURCE.slice(ref.from, ref.to)]);
    expect(refs).toEqual([
      ['font-path', './fonts/Raleway-Bold.ttf', './fonts/Raleway-Bold.ttf'],
      ['font-path', 'Inconsolata', 'Inconsolata'],
      ['font-family', 'Raleway-Bold', 'Raleway-Bold'],
      ['font-family', "'Inter-Regular'", "'Inter-Regular'"],
      ['font-family', 'serif', 'serif'],
    ]);
  });

  it('every edit fontEditsForMoves makes is exactly one of them, by kind, place and text', () => {
    const files = {
      '/main.pathogen': SOURCE,
      '/posters/a.pathogen':
        'import { x } from "../main.pathogen";\n@font "../fonts/Raleway-Bold.ttf" 700;\n' +
        'let s = #{ font-family: "Raleway-Bold", raleway-bold; };\n',
    };
    const moves = [...RENAME, { from: '/posters', to: '/print/posters' }];
    const edits = fontEditsForMoves(files, moves, FONTS);
    expect(edits.flatMap((file) => file.edits).length).toBeGreaterThan(4);
    for (const { file, edits: list } of edits) {
      const refs = fontRefsIn(files[file as keyof typeof files]);
      for (const edit of list) {
        const same = refs.filter(
          (ref) =>
            ref.kind === edit.kind && ref.from === edit.from && ref.to === edit.to && ref.written === edit.written,
        );
        expect(same, `${file} line ${edit.line}`).toHaveLength(1);
      }
    }
  });
});

describe('applyFontEdits', () => {
  it('makes many edits in one pass, each at its line and column, and refuses two that overlap', () => {
    const names = Array.from({ length: 200 }, (_, i) => `let s${i} = #{ font-family: Raleway-Bold; };`).join('\n');
    const files = { '/main.pathogen': `@font "./fonts/Raleway-Bold.ttf" 700;\n${names}\n` };
    const [{ edits }] = fontEditsForMoves(files, RENAME, FONTS);
    expect(edits).toHaveLength(201);
    // The last name: line 201, after `let s199 = #{ font-family: `.
    expect([edits[200].line, edits[200].column]).toEqual([201, 'let s199 = #{ font-family: '.length + 1]);
    const source = files['/main.pathogen'];
    expect(applyFontEdits(source, edits)).toBe(source.replaceAll('Raleway-Bold', 'Raleway-Heavy'));
    const [first] = edits;
    const shifted = {
      ...first,
      from: first.from + 2,
      to: first.to + 2,
      written: source.slice(first.from + 2, first.to + 2),
    };
    expect(() => applyFontEdits(source, [first, shifted])).toThrow('Two font edits overlap at line 1.');
  });

  it('refuses edits made for another version of the text', () => {
    const files = { '/main.pathogen': '@font "./fonts/Raleway-Bold.ttf" 700;\n' };
    const [{ edits }] = fontEditsForMoves(files, RENAME, FONTS);
    expect(() => applyFontEdits('\n@font "./fonts/Raleway-Bold.ttf" 700;\n', edits)).toThrow(
      'The text at line 1 has changed since its edit was made (expected "./fonts/Raleway-Bold.ttf"). Make the edits again from the current text.',
    );
  });
});
