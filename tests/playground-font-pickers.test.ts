// @vitest-environment jsdom
//
// The font pickers' workspace part (font files, step 5e; note 110; mockups
// v2 4a and 4b; docs/workspace-files.md "Font files"): the workspace's font
// files as written from the file edited, the `@font` lines that load one,
// where a text layer's pick adds the line, and each font's own weight, read
// once in the font worker. The popups themselves are checked on the dev
// stack (verify/fonts/step5e): CodeMirror isn't installed for the tests.

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { forgetFontDetails, keepFontDetails } from '../playground/services/font-details.js';
import { keepFontBytes } from '../playground/services/font-files.js';
import { forgetPickerWeights, pickerFonts } from '../playground/services/picker-fonts.js';
import { store } from '../playground/state/store.js';
import { findFontTargets } from '../playground/utils/cm-textlayer-editor.js';
import {
  fontLineInsertion,
  fontLinesByPath,
  fontSourcePath,
  workspaceFontChoices,
} from '../playground/utils/font-picker-choices.js';
import { withEdits } from '../playground/utils/style-block-edits.js';
import {
  classifyFontSource,
  DiagnosticSeverity,
  getDiagnostics,
  parseLezer,
  projectPathStem,
  relativeImportPath,
  resolveProjectPath,
  StringTextDocument,
} from '../src';

import type { FontDirectiveTarget } from '../playground/utils/cm-textlayer-editor.js';

// Hoisted above the imports by Vitest: the font reader's module reads it as it loads.
vi.hoisted(() => {
  (globalThis as unknown as { __PATHOGEN_API_BASE__: string }).__PATHOGEN_API_BASE__ = 'http://api.test';
});

/** The engine's path rules the pickers use (window.PathogenLang in the app). */
const engine = { classifyFontSource, projectPathStem, relativeImportPath, resolveProjectPath };

const FONTS = {
  'fonts/Raleway-Bold.ttf': { sha256: 'a'.repeat(64), size: 138_748 },
  'fonts/Inconsolata-Regular.ttf': { sha256: 'b'.repeat(64), size: 97_864 },
};

beforeAll(() => {
  (window as unknown as { PathogenLang: unknown }).PathogenLang = engine;
});

describe('the workspace’s font files, as a picker offers them', () => {
  it('in path order, each written from the file edited, with its file name and the name styles use', () => {
    expect(workspaceFontChoices(FONTS, 'main.pathogen', engine)).toEqual([
      {
        path: 'fonts/Inconsolata-Regular.ttf',
        written: './fonts/Inconsolata-Regular.ttf',
        fileName: 'Inconsolata-Regular.ttf',
        family: 'Inconsolata-Regular',
        sha256: 'b'.repeat(64),
      },
      {
        path: 'fonts/Raleway-Bold.ttf',
        written: './fonts/Raleway-Bold.ttf',
        fileName: 'Raleway-Bold.ttf',
        family: 'Raleway-Bold',
        sha256: 'a'.repeat(64),
      },
    ]);
  });

  it('from a file in a folder: `../fonts/…`; in the same folder: `./`', () => {
    const written = (open: string): string[] => workspaceFontChoices(FONTS, open, engine).map((c) => c.written);
    expect(written('parts/kit.pathogen')).toEqual(['../fonts/Inconsolata-Regular.ttf', '../fonts/Raleway-Bold.ttf']);
    expect(written('fonts/specimen.pathogen')).toEqual(['./Inconsolata-Regular.ttf', './Raleway-Bold.ttf']);
  });

  it('an @font source names a workspace path from its file; a family name or a path out of it names none', () => {
    expect(fontSourcePath('../fonts/Raleway-Bold.ttf', 'parts/kit.pathogen', engine)).toBe('fonts/Raleway-Bold.ttf');
    expect(fontSourcePath('/fonts/Raleway-Bold.ttf', 'parts/kit.pathogen', engine)).toBe('fonts/Raleway-Bold.ttf');
    expect(fontSourcePath('Raleway', 'main.pathogen', engine)).toBeNull();
    expect(fontSourcePath('../fonts/Raleway-Bold.ttf', 'main.pathogen', engine)).toBeNull();
  });
});

/** The file's @font lines, as the text layer picker reads them. */
function linesOf(source: string, openFile = 'main.pathogen'): Map<string, string | null> {
  const directives = findFontTargets(parseLezer(source).tree, source).filter(
    (t): t is FontDirectiveTarget => t.kind === 'fontdirective',
  );
  return fontLinesByPath(directives, source, openFile, engine);
}

describe('the @font lines that load a workspace font', () => {
  it('by workspace path, with the weight written (null without one); a family line is no font file', () => {
    const source = [
      '@font "Roboto" 700;',
      '@font "./fonts/Raleway-Bold.ttf" 700;',
      '@font "./fonts/Inconsolata-Regular.ttf";',
    ].join('\n');
    expect([...linesOf(source)]).toEqual([
      ['fonts/Raleway-Bold.ttf', '700'],
      ['fonts/Inconsolata-Regular.ttf', null],
    ]);
  });

  it('from a file in a folder, a line written from there', () => {
    expect([...linesOf('module;\n@font "../fonts/Raleway-Bold.ttf" 700;\n', 'parts/kit.pathogen')]).toEqual([
      ['fonts/Raleway-Bold.ttf', '700'],
    ]);
  });
});

describe('where a text layer’s pick adds the @font line', () => {
  const LINE = '@font "./fonts/Inconsolata-Regular.ttf" 400;';
  const added = (source: string): string =>
    withEdits(source, [fontLineInsertion(parseLezer(source).tree, source, LINE)]);

  it('after `module;` and the imports, never before an import', () => {
    expect(added('module;\nimport { gear } from "./gears.pathogen";\n\nexport const n = 1;\n')).toBe(
      `module;\nimport { gear } from "./gears.pathogen";\n${LINE}\n\nexport const n = 1;\n`,
    );
  });

  it('after the imports, a comment between them; after the @font lines the file starts with', () => {
    expect(
      added(
        'import { gear } from "./gears.pathogen";\n// the badge\n@font "./fonts/Raleway-Bold.ttf" 700; // the title\n\ndefine ViewBox(0, 0, 240, 90);\n',
      ),
    ).toBe(
      `import { gear } from "./gears.pathogen";\n// the badge\n@font "./fonts/Raleway-Bold.ttf" 700; // the title\n${LINE}\n\ndefine ViewBox(0, 0, 240, 90);\n`,
    );
  });

  it('a comment heading the file (a blank line after it): after the comment; one about the first statement: above it', () => {
    expect(added("// A badge, set in the workspace's own font.\n\ndefine ViewBox(0, 0, 240, 90);\n")).toBe(
      `// A badge, set in the workspace's own font.\n${LINE}\n\ndefine ViewBox(0, 0, 240, 90);\n`,
    );
    expect(added('// The canvas\ndefine ViewBox(0, 0, 240, 90);\n')).toBe(
      `${LINE}\n// The canvas\ndefine ViewBox(0, 0, 240, 90);\n`,
    );
  });

  it('nothing at the head, or an empty file: at the very start', () => {
    expect(added('define ViewBox(0, 0, 240, 90);\n')).toBe(`${LINE}\ndefine ViewBox(0, 0, 240, 90);\n`);
    expect(added('')).toBe(`${LINE}\n`);
  });

  it('the imports still come first: no error but the import no workspace here can read; the line before them would be one', () => {
    const errorsOf = (source: string): string[] =>
      getDiagnostics(new StringTextDocument(source))
        .filter(
          (d) => d.severity === DiagnosticSeverity.Error && !d.message.startsWith('Cannot import "./gears.pathogen"'),
        )
        .map((d) => d.message);
    const program = 'module;\nimport { gear } from "./gears.pathogen";\nexport const n = 1;\n';
    expect(errorsOf(added(program))).toEqual([]);
    expect(errorsOf(program.replace('module;\n', `module;\n${LINE}\n`)).length).toBeGreaterThan(0);
  });
});

describe('a font’s own weight (services/picker-fonts.ts)', () => {
  beforeEach(() => {
    forgetPickerWeights();
    forgetFontDetails();
    store.update({ workspaceId: 'ws-1', workspaceFonts: FONTS, openFile: 'main.pathogen' });
  });

  const details = (weight: number) =>
    ({
      ok: true,
      details: {
        kind: 'ttf',
        family: 'Raleway',
        style: 'Bold',
        weight,
        characterCount: 936,
        scripts: [],
        version: '4.026',
        licenseUrl: null,
      },
    }) as const;

  it('not read before it’s asked; read once, then known', async () => {
    keepFontDetails('a'.repeat(64), details(700));
    expect(pickerFonts.knownWeight('a'.repeat(64))).toBeUndefined();
    expect(await pickerFonts.weight('a'.repeat(64))).toBe(700);
    expect(pickerFonts.knownWeight('a'.repeat(64))).toBe(700);
  });

  it('a font the loader refuses has none (null, kept); a read that fails is tried again', async () => {
    keepFontDetails('a'.repeat(64), { ok: false, problem: 'is damaged or incomplete' });
    expect(await pickerFonts.weight('a'.repeat(64))).toBeNull();
    expect(pickerFonts.knownWeight('a'.repeat(64))).toBeNull();
    // No bytes kept and no server here: the read fails, and nothing is kept.
    keepFontBytes('c'.repeat(64), new Uint8Array(0));
    expect(await pickerFonts.weight('b'.repeat(64))).toBeNull();
    expect(pickerFonts.knownWeight('b'.repeat(64))).toBeUndefined();
  });

  it('the choices come from the store: the workspace’s fonts, from the open file', () => {
    store.set('openFile', 'parts/kit.pathogen');
    expect(pickerFonts.choices().map((c) => c.written)).toEqual([
      '../fonts/Inconsolata-Regular.ttf',
      '../fonts/Raleway-Bold.ttf',
    ]);
  });
});
