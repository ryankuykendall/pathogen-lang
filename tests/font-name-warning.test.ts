/**
 * The `font-name` warning (docs/path-blocks.md "Naming a font file by the
 * font's own name"; docs/debug.md; note 104, decision 4). A font loaded from
 * a file is named by the file's name, so after
 * `@font "./fonts/Raleway-Bold.ttf" 700;` a style that says
 * `font-family: Raleway` doesn't use the file: a warning at the style, which
 * says what to write. Not when an `@font` loads that family by name, or a
 * font file is named after it. `--strict=font-name` makes it an error.
 *
 * The registries here are what the CLI's loader builds: a font file
 * registered under its file's name. Raleway-Bold.ttf calls itself "Raleway"
 * (name record 1).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { addFont, compile, createFontRegistry, createMemoryProjectHost, resolveModules } from '../src';

import type { FontRegistry } from '../src/evaluator/types';

const raleway = readFileSync(join(__dirname, '..', 'fonts', 'Raleway', 'Raleway-Bold.ttf'));
const buffer = (): ArrayBuffer => raleway.buffer.slice(raleway.byteOffset, raleway.byteOffset + raleway.byteLength);

/** Fonts as loaded: each [family, weight], all from Raleway-Bold.ttf's bytes. */
function registry(...fonts: [string, number][]): FontRegistry {
  const r = createFontRegistry();
  for (const [family, weight] of fonts) addFont(r, family, weight, 'normal', buffer());
  return r;
}

const FILE = '@font "./fonts/Raleway-Bold.ttf" 700;';
const MESSAGE =
  'font-family: Raleway names the font inside ./fonts/Raleway-Bold.ttf, which styles call Raleway-Bold. Write font-family: Raleway-Bold to use the file.';

function warningsOf(source: string, fonts: FontRegistry = registry(['Raleway-Bold', 700])) {
  return compile(source, { fonts }).warnings.filter((w) => w.code === 'font-name');
}

/** Line and column (1-based) of the first `needle` in `source`. */
function at(source: string, needle: string): { line: number; column: number } {
  const before = source.slice(0, source.indexOf(needle)).split('\n');
  return { line: before.length, column: before[before.length - 1].length + 1 };
}

describe('font-name: a style names a font file by the font’s own name', () => {
  it('warns at the style’s value, with the docs’ words', () => {
    const source = `${FILE}\ndefine TextLayer('title') #{ font-family: Raleway; font-weight: 700; font-size: 34; }\nlayer('title').apply {\n  text(10, 40)\`Gear Works\`\n}`;
    expect(warningsOf(source)).toEqual([{ code: 'font-name', message: MESSAGE, ...at(source, 'Raleway;') }]);
  });

  it('warns although the playground and VS Code load the curated Raleway that the style names (decision 4)', () => {
    const source = `${FILE}\nlet s = #{ font-family: Raleway; };`;
    expect(warningsOf(source, registry(['Raleway-Bold', 700], ['Raleway', 700])).map((w) => w.message)).toEqual([
      MESSAGE,
    ]);
  });

  it('says nothing when an @font also loads the family by name, or the style names the file', () => {
    expect(warningsOf(`${FILE}\n@font "Raleway" 700;\nlet s = #{ font-family: Raleway; };`)).toEqual([]);
    expect(warningsOf(`${FILE}\nlet s = #{ font-family: Raleway-Bold; };`)).toEqual([]);
    expect(warningsOf(`${FILE}\nlet s = #{ font-family: "Raleway-Bold", sans-serif; };`)).toEqual([]);
  });

  it('says nothing when a font file is named after the family', () => {
    const source = '@font "./fonts/Raleway.ttf" 700;\nlet s = #{ font-family: Raleway; };';
    expect(warningsOf(source, registry(['Raleway', 700]))).toEqual([]);
  });

  it('looks at the family the style uses, the first in its list, in any case and quotes', () => {
    expect(warningsOf(`${FILE}\nlet s = #{ font-family: Raleway-Bold, Raleway; };`)).toEqual([]);
    expect(warningsOf(`${FILE}\nlet s = #{ font-family: "Raleway", sans-serif; };`).map((w) => w.message)).toEqual([
      MESSAGE,
    ]);
    expect(warningsOf(`${FILE}\nlet s = #{ font-family: raleway; };`).map((w) => w.message)).toEqual([
      MESSAGE.replace('font-family: Raleway names', 'font-family: raleway names'),
    ]);
  });

  it('warns once for a style written once, however often it runs', () => {
    const source = `${FILE}\nfn titled() {\n  return #{ font-family: Raleway; };\n}\nlet a = titled();\nlet b = titled();\nlet c = titled();`;
    expect(warningsOf(source)).toEqual([{ code: 'font-name', message: MESSAGE, ...at(source, 'Raleway;') }]);
  });

  it('a name a style builds is checked for each value it has', () => {
    const source = `${FILE}\nfn styled(f) {\n  return #{ font-family: \${f}; };\n}\nlet a = styled("Inter");\nlet b = styled("Raleway");`;
    expect(warningsOf(source).map((w) => [w.message, w.line])).toEqual([[MESSAGE, 3]]);
  });

  it('a style in an imported file warns in that file, and --strict places the error there', async () => {
    const files = {
      'parts/style.pathogen': 'module;\nexport const title = #{ font-family: Raleway; };\n',
    };
    const main = `import { title } from "./parts/style.pathogen";\n${FILE}\nlet s = title;`;
    const { graph, errors } = await resolveModules(main, {
      host: createMemoryProjectHost(files, { label: 'Gear Works' }),
      entry: '/main.pathogen',
    });
    expect(errors).toEqual([]);
    const fonts = registry(['Raleway-Bold', 700]);
    const warnings = compile(main, { fonts, modules: graph }).warnings.filter((w) => w.code === 'font-name');
    expect(warnings).toEqual([
      { code: 'font-name', message: MESSAGE, line: 2, column: 38, file: 'parts/style.pathogen' },
    ]);
    expect(() => compile(main, { fonts, modules: graph, strict: ['font-name'] })).toThrow(
      /parts\/style\.pathogen.*\(strict: font-name\)/s,
    );
  });

  it('with several such files, names the one whose weight is nearest the style’s', () => {
    const two = '@font "./fonts/Raleway-Regular.ttf" 400;\n@font "./fonts/Raleway-Bold.ttf" 700;';
    const fonts = registry(['Raleway-Regular', 400], ['Raleway-Bold', 700]);
    const light = warningsOf(`${two}\nlet s = #{ font-family: Raleway; font-weight: 300; };`, fonts);
    const bold = warningsOf(`${two}\nlet s = #{ font-family: Raleway; font-weight: bold; };`, fonts);
    expect([...light, ...bold].map((w) => w.message)).toEqual([
      'font-family: Raleway names the font inside ./fonts/Raleway-Regular.ttf, which styles call Raleway-Regular. Write font-family: Raleway-Regular to use the file.',
      MESSAGE,
    ]);
  });

  it('a path held in a top-level const counts as the line that writes it', () => {
    const source = 'const bold = "./fonts/Raleway-Bold.ttf";\n@font bold 700;\nlet s = #{ font-family: Raleway; };';
    expect(warningsOf(source).map((w) => w.message)).toEqual([MESSAGE]);
  });

  it('says nothing without a font file, or for a family no font file calls itself', () => {
    expect(warningsOf('@font "Raleway" 700;\nlet s = #{ font-family: Raleway; };', registry(['Raleway', 700]))).toEqual(
      [],
    );
    expect(warningsOf(`${FILE}\nlet s = #{ font-family: Inter; };`)).toEqual([]);
    expect(compile('let s = #{ font-family: Raleway; };').warnings).toEqual([]);
  });

  it('--strict=font-name makes it an error at the style', () => {
    const source = `${FILE}\nlet s = #{ font-family: Raleway; };`;
    const { line, column } = at(source, 'Raleway;');
    expect(() => compile(source, { fonts: registry(['Raleway-Bold', 700]), strict: ['font-name'] })).toThrow(
      `Line ${line}, col ${column}: ${MESSAGE} (strict: font-name)`,
    );
  });
});
