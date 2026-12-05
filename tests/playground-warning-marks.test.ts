// @vitest-environment jsdom
//
// A compile's warnings in the playground's editor and Console (note 131;
// docs/data-import.md and docs/svg-import.md, "In the editor"): the mark over
// the name an imported file lacks, every warning underline's words in the
// hover box, and the Console's rows.
import { describe, expect, it } from 'vitest';

import {
  dedupeHighlightPositions,
  errorHighlightExtension,
  markRange,
  markWordsAt,
  MAX_HIGHLIGHT_POSITIONS,
} from '../playground/utils/cm-error-highlight.js';
import { editorTooltipSpace } from '../playground/utils/cm-tooltip-space.js';
import { importWarningRows, NO_WARNINGS, warningMarks } from '../playground/utils/warning-marks.js';
import { groupWarnLogEntries, warningFamily } from '../src';

import type { ErrorPosition, MarkDoc } from '../playground/utils/cm-error-highlight.js';

/** A document as CodeMirror gives one: lines from 1, offsets from 0. */
function docOf(text: string): MarkDoc {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  return {
    lines: starts.length,
    line: (n) => {
      const from = starts[n - 1];
      const to = n < starts.length ? starts[n] - 1 : text.length;
      return { from, to, length: to - from };
    },
    sliceString: (from, to) => text.slice(from, to),
  };
}

const PLATE = 'import plate from "./art/plate.svg";\nlet outline = plate.querySelector("#outlne");\n\nlog(outline);\n';
const HASH = PLATE.indexOf('#outlne');
const hashColumn = HASH - PLATE.indexOf('let outline') + 1;

describe('the text a mark covers', () => {
  it('with an end: the name’s own reach, `#` included, which the word at a column would stop before', () => {
    const doc = docOf(PLATE);
    const reach = markRange(doc, { line: 2, column: hashColumn, endLine: 2, endColumn: hashColumn + '#outlne'.length });
    expect(PLATE.slice(reach!.from, reach!.to)).toBe('#outlne');
    // Without an end, as a compile's own warning: `#` isn't a word, so one character.
    const word = markRange(doc, { line: 2, column: hashColumn });
    expect(PLATE.slice(word!.from, word!.to)).toBe('#');
  });

  it('without an end: the word at the column, as before', () => {
    const doc = docOf(PLATE);
    const at = markRange(doc, { line: 2, column: 5 });
    expect(PLATE.slice(at!.from, at!.to)).toBe('outline');
  });

  it('an end past the line stops at the line’s end, and a text that changed since never throws', () => {
    const doc = docOf(PLATE);
    const long = markRange(doc, { line: 2, column: hashColumn, endLine: 2, endColumn: 500 });
    expect(PLATE.slice(long!.from, long!.to)).toBe('#outlne");');
    // A line the text no longer has, and an empty line, mark nothing.
    expect(markRange(doc, { line: 40, column: 1, endLine: 40, endColumn: 4 })).toBeNull();
    expect(markRange(doc, { line: 3, column: 1 })).toBeNull();
    // An end before the start falls back to the word.
    const back = markRange(doc, { line: 2, column: 5, endLine: 2, endColumn: 2 });
    expect(PLATE.slice(back!.from, back!.to)).toBe('outline');
  });
});

describe('the words under the pointer', () => {
  const words = 'art/plate.svg has no element with the id outlne. Did you mean outline?';
  const marks: ErrorPosition[] = [
    { line: 2, column: hashColumn, endLine: 2, endColumn: hashColumn + 7, severity: 'warning', hover: [words] },
    { line: 4, column: 1, severity: 'warning' },
  ];

  it('anywhere on the mark, its ends included; nowhere else', () => {
    const doc = docOf(PLATE);
    for (const pos of [HASH, HASH + 3, HASH + 7]) {
      expect(markWordsAt(doc, marks, pos)).toEqual({ words: [words], from: HASH, to: HASH + 7 });
    }
    expect(markWordsAt(doc, marks, HASH - 1)).toBeNull();
    expect(markWordsAt(doc, marks, HASH + 8)).toBeNull();
  });

  it('at its end with the pointer after it, or its start with the pointer before it, it’s the next character’s', () => {
    const doc = docOf(PLATE);
    // CodeMirror gives the nearest offset and which side of it the pointer is on.
    expect(markWordsAt(doc, marks, HASH + 7, 1)).toBeNull();
    expect(markWordsAt(doc, marks, HASH + 7, -1)?.words).toEqual([words]);
    expect(markWordsAt(doc, marks, HASH, -1)).toBeNull();
    expect(markWordsAt(doc, marks, HASH, 1)?.words).toEqual([words]);
  });

  it('a mark over two lines covers both, to its end on the second', () => {
    const text = 'let a = [\n  1,\n];\n';
    const doc = docOf(text);
    const two: ErrorPosition = { line: 1, column: 9, endLine: 2, endColumn: 4, severity: 'warning', hover: ['two'] };
    const reach = markRange(doc, two);
    expect(text.slice(reach!.from, reach!.to)).toBe('[\n  1');
    expect(markWordsAt(doc, [two], text.indexOf('1'))?.words).toEqual(['two']);
  });

  it('a mark with no words has no box', () => {
    expect(markWordsAt(docOf(PLATE), marks, PLATE.indexOf('log(outline)') + 1)).toBeNull();
  });

  it('two marks over one place: each word once, over both', () => {
    const doc = docOf(PLATE);
    const both: ErrorPosition[] = [
      { line: 2, column: hashColumn, endLine: 2, endColumn: hashColumn + 7, severity: 'warning', hover: ['a', 'b'] },
      { line: 2, column: hashColumn + 1, severity: 'warning', hover: ['b', 'c'] },
    ];
    expect(markWordsAt(doc, both, HASH + 2)).toEqual({ words: ['a', 'b', 'c'], from: HASH, to: HASH + 7 });
  });
});

describe('the marks in an editor', () => {
  // CodeMirror, as much as the marks' field uses: an effect knows its type, and a field is its own config.
  const cmState = {
    StateEffect: {
      define: () => {
        const type: { of: (value: unknown) => unknown } = {
          of: (value: unknown) => ({ value, is: (other: unknown) => other === type }),
        };
        return type;
      },
    },
    StateField: { define: (config: unknown) => config },
  };
  const cmView = {
    Decoration: {
      none: [],
      line: () => ({ range: (from: number) => ({ line: from }) }),
      mark: () => ({ range: (from: number, to: number) => ({ from, to }) }),
      set: (decorations: unknown[]) => decorations,
    },
    EditorView: { decorations: { from: () => null } },
  };
  interface Field {
    create: () => unknown;
    update: (state: unknown, tr: unknown) => unknown;
  }

  function editor(text: string) {
    const handle = errorHighlightExtension(cmState, cmView);
    const field = handle.extension[0] as Field;
    let held = field.create();
    let doc = docOf(text);
    const view = {
      get state() {
        return { doc, field: () => held };
      },
      dispatch: ({ effects }: { effects: unknown }) => {
        held = field.update(held, { effects: [effects], docChanged: false, state: { doc } });
      },
    };
    const type = (next: string): void => {
      doc = docOf(next);
      held = field.update(held, { effects: [], docChanged: true, state: { doc } });
    };
    return { handle, view, type, marks: () => (held as { decorations: unknown[] }).decorations };
  }

  const words = 'art/plate.svg has no element with the id outlne. Did you mean outline?';
  const mark: ErrorPosition = {
    line: 2,
    column: hashColumn,
    endLine: 2,
    endColumn: hashColumn + 7,
    severity: 'warning',
    hover: [words],
  };

  it('a mark set by a compile says its words, over its own reach', () => {
    const { handle, view, marks } = editor(PLATE);
    handle.setErrors(view, [mark]);
    expect(handle.wordsAt(view, HASH + 2)).toEqual({ words: [words], from: HASH, to: HASH + 7 });
    // Its line, and the name: one mark, from `#` to the last letter.
    expect(marks()).toContainEqual({ from: HASH, to: HASH + 7 });
  });

  it('once the text is edited, the mark stays drawn but says nothing, until the next compile sets it again', () => {
    const { handle, view, type, marks } = editor(PLATE);
    handle.setErrors(view, [mark]);
    // Typed before the name on its line: what sits at those columns now is other text.
    type(PLATE.replace('let outline', 'let the_outline'));
    expect(marks().length).toBeGreaterThan(0);
    expect(handle.wordsAt(view, HASH + 2)).toBeNull();
    expect(handle.wordsAt(view, HASH + 6)).toBeNull();
    // The compile after the edit places it where the name is now.
    handle.setErrors(view, [{ ...mark, column: hashColumn + 4, endColumn: hashColumn + 11 }]);
    expect(handle.wordsAt(view, HASH + 6)).toEqual({ words: [words], from: HASH + 4, to: HASH + 11 });
  });

  it('cleared marks say nothing', () => {
    const { handle, view } = editor(PLATE);
    handle.setErrors(view, [mark]);
    handle.clearError(view);
    expect(handle.wordsAt(view, HASH + 2)).toBeNull();
  });
});

describe('the hover box', () => {
  it('the warning’s words first, as text, then the name’s own hover under them', async () => {
    const { fillHoverBox } = await import('../playground/utils/cm-hover-tooltip.js');
    const box = document.createElement('div');
    // A selector in the words is text: never an element, never Markdown.
    const words = 'art/plate.svg has no element matching <g>*`x`*. Did you mean **outline**?';
    fillHoverBox(box, [words, 'a second warning'], '**let** `outline`');
    expect(box.className).toBe('cm-hover-tooltip');
    expect([...box.children].map((el) => el.className)).toEqual([
      'cm-hover-warning',
      'cm-hover-warning',
      'cm-hover-info',
    ]);
    expect(box.children[0].textContent).toBe(words);
    expect(box.children[0].children).toHaveLength(0);
    expect(box.children[2].innerHTML).toBe('<strong>let</strong> <code>outline</code>');
  });

  describe('in the editor’s hover', () => {
    // The hover source the extension hands CodeMirror, with a mark's words and a name's hover of our choosing.
    async function hoverSource(
      marked: { words: string[]; from: number; to: number } | null,
      info: {
        contents: string;
        range?: { start: { line: number; character: number }; end: { line: number; character: number } };
      } | null,
    ) {
      const { StringTextDocument } = await import('../src');
      const asked: [number, number][] = [];
      (window as unknown as { PathogenLang: unknown }).PathogenLang = { StringTextDocument, getHoverInfo: () => info };
      const { hoverTooltipExtension } = await import('../playground/utils/cm-hover-tooltip.js');
      const [extension] = hoverTooltipExtension(
        { hoverTooltip: (source: unknown, options: unknown) => ({ source, options }) },
        (_view, pos, side) => {
          asked.push([pos, side]);
          return marked;
        },
      ) as {
        source: (
          view: unknown,
          pos: number,
          side: number,
        ) => { pos: number; end?: number; create: () => { dom: HTMLElement } } | null;
        options: unknown;
      }[];
      const view = {
        state: {
          doc: {
            toString: () => PLATE,
            lineAt: (pos: number) => {
              const from = PLATE.lastIndexOf('\n', pos - 1) + 1;
              return { number: PLATE.slice(0, from).split('\n').length, from };
            },
          },
        },
      };
      return {
        run: (pos: number, side: number) => extension.source(view, pos, side),
        asked,
        options: extension.options,
      };
    }
    const words = 'art/plate.svg has no element with the id outlne. Did you mean outline?';

    it('a mark alone: the box is over the mark, and says its words; the pointer’s side is passed on', async () => {
      const { run, asked, options } = await hoverSource({ words: [words], from: HASH, to: HASH + 7 }, null);
      const tip = run(HASH + 2, 1);
      expect(asked).toEqual([[HASH + 2, 1]]);
      expect(tip).toMatchObject({ pos: HASH, end: HASH + 7 });
      expect(tip!.create().dom.textContent).toBe(words);
      // The box goes when the text changes, as before.
      expect(options).toEqual({ hideOnChange: true });
    });

    it('a marked name with a hover of its own: both, over the two ranges together', async () => {
      // The name's hover covers the word; the mark starts a character earlier, at `#`.
      const range = { start: { line: 1, character: hashColumn }, end: { line: 1, character: hashColumn + 6 } };
      const { run } = await hoverSource({ words: [words], from: HASH, to: HASH + 7 }, { contents: '`outlne`', range });
      const tip = run(HASH + 3, 1);
      expect(tip).toMatchObject({ pos: HASH, end: HASH + 7 });
      const box = tip!.create().dom;
      expect([...box.children].map((el) => el.className)).toEqual(['cm-hover-warning', 'cm-hover-info']);
    });

    it('neither: no box; a hover alone: over its own range, as before', async () => {
      const none = await hoverSource(null, null);
      expect(none.run(4, 1)).toBeNull();
      const range = { start: { line: 1, character: 4 }, end: { line: 1, character: 11 } };
      const plain = await hoverSource(null, { contents: '**let** `outline`', range });
      const lineTwo = PLATE.indexOf('let outline');
      expect(plain.run(lineTwo + 5, 1)).toMatchObject({ pos: lineTwo + 4, end: lineTwo + 11 });
    });
  });

  it('a warning alone, and a hover alone as it was', async () => {
    const { fillHoverBox } = await import('../playground/utils/cm-hover-tooltip.js');
    const warned = document.createElement('div');
    fillHoverBox(warned, ['data/gears.json has no key radus. Did you mean radius?'], null);
    expect(warned.children).toHaveLength(1);
    expect(warned.textContent).toBe('data/gears.json has no key radus. Did you mean radius?');
    const plain = document.createElement('div');
    fillHoverBox(plain, [], '`circle(cx, cy, r)`');
    expect(plain.querySelector('.cm-hover-warning')).toBeNull();
    expect(plain.querySelector('.cm-hover-info')!.innerHTML).toBe('<code>circle(cx, cy, r)</code>');
  });
});

describe('where the editor’s boxes may sit', () => {
  it('the window’s height and the editor’s own width', () => {
    expect(editorTooltipSpace({ left: 248, right: 784 }, 1320, 860)).toEqual({
      top: 0,
      bottom: 860,
      left: 248,
      right: 784,
    });
  });

  it('an editor partly off the window keeps to the window', () => {
    expect(editorTooltipSpace({ left: -40, right: 1500 }, 1320, 860)).toEqual({
      top: 0,
      bottom: 860,
      left: 0,
      right: 1320,
    });
  });

  it('an editor that isn’t laid out leaves the whole window, as before', () => {
    const whole = { top: 0, bottom: 860, left: 0, right: 1320 };
    expect(editorTooltipSpace({ left: 0, right: 0 }, 1320, 860)).toEqual(whole);
    expect(editorTooltipSpace({ left: 1400, right: 1900 }, 1320, 860)).toEqual(whole);
  });
});

describe('a compile’s warnings as marks', () => {
  const selector = {
    line: 2,
    column: hashColumn,
    endLine: 2,
    endColumn: hashColumn + 7,
    message: 'art/plate.svg has no element with the id outlne. Did you mean outline?',
  };

  it('a name an imported file lacks: over the name, with its words', () => {
    expect(warningMarks({ compile: [], imports: [selector] }, 'main.pathogen', 'main.pathogen')).toEqual([
      {
        line: 2,
        column: hashColumn,
        endLine: 2,
        endColumn: hashColumn + 7,
        severity: 'warning',
        hover: [selector.message],
      },
    ]);
  });

  it('only in the file it’s in: the program’s in the program, a module’s in the module', () => {
    const inModule = { ...selector, file: 'parts/plate.pathogen' };
    const warnings = { compile: [], imports: [selector, inModule] };
    expect(warningMarks(warnings, 'main.pathogen', 'main.pathogen')).toHaveLength(1);
    expect(warningMarks(warnings, 'parts/plate.pathogen', 'main.pathogen')).toHaveLength(1);
    // Another program open, or no file: nothing of this compile's is marked.
    expect(warningMarks(warnings, 'other.pathogen', 'main.pathogen')).toEqual([]);
    expect(warningMarks(warnings, null, 'main.pathogen')).toEqual([]);
    // A file named as a project path (a leading slash) is the same file.
    const slashed = { compile: [], imports: [{ ...selector, file: '/parts/plate.pathogen' }] };
    expect(warningMarks(slashed, 'parts/plate.pathogen', 'main.pathogen')).toHaveLength(1);
    expect(warningMarks(slashed, 'main.pathogen', 'main.pathogen')).toEqual([]);
  });

  it('a compile’s own warning says its words too, once for a place, with how many more like it', () => {
    const fillet = (r: number) => ({
      code: 'corner-op',
      message: `fillet radius ${r} doesn't fit this corner`,
      line: 7,
      column: 3,
    });
    const warnings = {
      compile: [fillet(4), fillet(5), fillet(6), { message: 'the offset was clamped', line: 7, column: 3 }],
      imports: [],
    };
    expect(warningMarks(warnings, 'main.pathogen', 'main.pathogen', warningFamily)).toEqual([
      {
        line: 7,
        column: 3,
        severity: 'warning',
        hover: ["fillet radius 4 doesn't fit this corner (×3 similar)", 'the offset was clamped'],
      },
    ]);
  });

  it('thousands at one call are one mark', () => {
    const many = Array.from({ length: 5000 }, (_, i) => ({ message: `number ${i} isn't finite`, line: 3, column: 9 }));
    const marks = warningMarks({ compile: many, imports: [] }, 'main.pathogen', 'main.pathogen', warningFamily);
    expect(marks).toEqual([
      { line: 3, column: 9, severity: 'warning', hover: ["number 0 isn't finite (×5000 similar)"] },
    ]);
  });

  it('a warning with no line marks nothing, and one with no column marks its line’s first word', () => {
    const warnings = { compile: [{ message: 'a font was substituted' }, { message: 'here', line: 2 }], imports: [] };
    expect(warningMarks(warnings, 'main.pathogen', 'main.pathogen')).toEqual([
      { line: 2, column: 1, severity: 'warning', hover: ['here'] },
    ]);
  });

  it('a compile’s own warning and a missing name at one character: one mark, the name’s reach, both words', () => {
    const warnings = {
      compile: [{ message: 'from the compile', line: 2, column: hashColumn }],
      imports: [selector],
    };
    expect(warningMarks(warnings, 'main.pathogen', 'main.pathogen')).toEqual([
      {
        line: 2,
        column: hashColumn,
        endLine: 2,
        endColumn: hashColumn + 7,
        severity: 'warning',
        hover: ['from the compile', selector.message],
      },
    ]);
  });

  it('the names imported files lack come first, so the editor’s limit of 200 places never drops them', () => {
    const own = Array.from({ length: MAX_HIGHLIGHT_POSITIONS + 40 }, (_, i) => ({
      message: 'from the compile',
      line: i + 10,
      column: 1,
    }));
    const marks = warningMarks({ compile: own, imports: [selector] }, 'main.pathogen', 'main.pathogen');
    expect(marks).toHaveLength(MAX_HIGHLIGHT_POSITIONS + 41);
    expect(marks[0]).toMatchObject({ line: 2, column: hashColumn, hover: [selector.message] });
    // What the editor draws of them: the name's mark is among the 200.
    const drawn = dedupeHighlightPositions(marks);
    expect(drawn).toHaveLength(MAX_HIGHLIGHT_POSITIONS);
    expect(drawn[0].hover).toEqual([selector.message]);
  });

  it('the program is the compile’s: another program’s own warnings aren’t marked in the file open', () => {
    const warnings = { compile: [{ message: 'from A', line: 3, column: 1 }], imports: [selector] };
    // The compile was of a.pathogen; b.pathogen is open (the chip moved on, or a tab did).
    expect(warningMarks(warnings, 'b.pathogen', 'a.pathogen')).toEqual([]);
    expect(warningMarks(warnings, 'a.pathogen', 'a.pathogen')).toHaveLength(2);
  });

  it('nothing to mark is an empty list, which clears the editor’s marks', () => {
    expect(warningMarks(NO_WARNINGS, 'main.pathogen', 'main.pathogen')).toEqual([]);
  });
});

describe('the Console’s rows for the names imported files lack', () => {
  const key = {
    line: 7,
    column: 23,
    endLine: 7,
    endColumn: 28,
    message: 'data/gears.json has no key radus. Did you mean radius?',
  };

  it('a warn row each, as a compile’s own warning has: its line, and in a module its file', () => {
    expect(importWarningRows([key, { ...key, line: 3, file: 'parts/train.pathogen' }])).toEqual([
      {
        line: 7,
        column: 23,
        severity: 'warn',
        parts: [{ type: 'string', value: '[warn] data/gears.json has no key radus. Did you mean radius?' }],
      },
      {
        line: 3,
        column: 23,
        severity: 'warn',
        parts: [{ type: 'string', value: '[warn] data/gears.json has no key radus. Did you mean radius?' }],
        file: 'parts/train.pathogen',
      },
    ]);
  });

  it('two names on one line whose messages differ only by a digit are two rows: a family leaves digits out', () => {
    const column = (name: string, at: number) => ({
      line: 4,
      column: at,
      endLine: 4,
      endColumn: at + name.length,
      message: `data/cities.csv has no column ${name}.`,
    });
    const made = importWarningRows([column('col1', 9), column('col2', 20)]);
    expect(made.map((row) => row.column)).toEqual([9, 20]);
    const rows = groupWarnLogEntries(made);
    expect(rows.map((row) => (row.kind === 'group' ? [row.first.parts[0].value, row.count] : null))).toEqual([
      ['[warn] data/cities.csv has no column col1.', 1],
      ['[warn] data/cities.csv has no column col2.', 1],
    ]);
    // A compile's own mirrors, which carry no column, still count as one family at a line.
    const mirror = (n: number) => ({
      line: 4,
      severity: 'warn' as const,
      parts: [{ type: 'string' as const, value: `[warn] fillet radius ${n} doesn't fit` }],
    });
    expect(groupWarnLogEntries([mirror(1), mirror(2)])).toHaveLength(1);
  });

  it('the same name on the same line number of two files is two rows in the Console, not one counted twice', () => {
    const rows = groupWarnLogEntries(
      importWarningRows([
        { ...key, line: 3 },
        { ...key, line: 3, file: 'parts/train.pathogen' },
        { ...key, line: 3, file: 'parts/train.pathogen' },
      ]),
    );
    expect(rows.map((row) => (row.kind === 'group' ? [row.first.file, row.count] : null))).toEqual([
      [undefined, 1],
      ['parts/train.pathogen', 2],
    ]);
  });
});
