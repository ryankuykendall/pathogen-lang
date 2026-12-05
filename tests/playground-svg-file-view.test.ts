// @vitest-environment jsdom
//
// SVG import, step 6: the SVG view (docs/workspace-files.md "SVG files":
// "Opening an SVG file shows it, read-only, where the editor would be: a
// picture of it, its size and how many shapes it has, the import line to copy,
// and each id and class as a selector to copy. Below that is the file's text,
// which can't be edited here."; mockups v1, screen 1a). The file here is the
// mockup's own, so the words on the screen are the mockup's.

import { beforeAll, describe, expect, it } from 'vitest';

// Importing the module also defines <svg-file-view>.
import {
  PICTURE_AT_ONCE_BYTES,
  sourceLines,
  TEXT_LINE_LENGTH,
  TEXT_LINES_AT_ONCE,
  TEXT_LINES_SHOWN,
} from '../playground/components/svg-file-view.js';
import { utf8Length } from '../playground/utils/format-bytes.js';
import { importLine, namedNote, shapesLine, sizeLine, viewBoxLine } from '../playground/utils/svg-view-text.js';

import type { SvgFileView, SvgFileViewModel } from '../playground/components/svg-file-view.js';
import type { SvgDetailsAnswer } from '../playground/services/svg-details.js';

const loadEngine = async () => import('../src');
let engine: Awaited<ReturnType<typeof loadEngine>>;
// jsdom has no blob addresses: stand-ins that record each one made and each one let go.
const made: string[] = [];
const dropped: string[] = [];
beforeAll(async () => {
  engine = await loadEngine();
  (window as unknown as { PathogenLang: unknown }).PathogenLang = engine;
  Object.assign(URL, {
    createObjectURL: (): string => {
      made.push(`blob:picture-${made.length + 1}`);
      return made[made.length - 1];
    },
    revokeObjectURL: (url: string): void => {
      dropped.push(url);
    },
  });
});

const SVG = 'xmlns="http://www.w3.org/2000/svg"';
/** The mockup's file (project-docs/modules/mockups-svg-v1/shoot.ts). */
const MOCKUP = `<?xml version="1.0" encoding="UTF-8"?>
<svg ${SVG} width="210mm" height="120mm" viewBox="0 0 210 120">
  <g id="cuts" fill="none" stroke="#1f2a44" stroke-width="1" transform="translate(10 10)">
    <rect id="outline" width="190" height="100" rx="8"/>
    <circle class="hole" cx="14" cy="14" r="4"/>
    <circle class="hole" cx="176" cy="14" r="4"/>
    <circle class="hole" cx="14" cy="86" r="4"/>
    <circle class="hole" cx="176" cy="86" r="4"/>
  </g>
  <g id="logo" transform="translate(105 60)">
    <path id="mark" fill="#e4572e" d="M0-26 7-9 26-9 11 3 17 22 0 11-17 22-11 3-26-9-7-9Z"/>
    <circle id="hub" fill="#fff" r="4"/>
  </g>
</svg>
`;

const answerOf = (text: string): SvgDetailsAnswer =>
  (engine.answerSvgDetails({ id: 1, type: 'svgDetails', text }) as unknown as { answer: SvgDetailsAnswer }).answer;

function show(model: SvgFileViewModel): SvgFileView {
  document.body.innerHTML = '';
  const view = document.createElement('svg-file-view');
  document.body.appendChild(view);
  view.view = model;
  return view;
}

const textOf = (view: SvgFileView, selector: string): string[] =>
  [...view.shadowRoot!.querySelectorAll(selector)].map((el) => el.textContent.replace(/\s+/g, ' ').trim());

describe('the words the view shows', () => {
  it("the mockup's lines, from the mockup's file", () => {
    const answer = answerOf(MOCKUP);
    if (!answer.ok) throw new Error(answer.problem);
    const { details } = answer;
    expect(sizeLine(details.width, details.height)).toBe('210mm × 120mm');
    expect(viewBoxLine(details.viewBox)).toBe('0 0 210 120');
    expect(shapesLine(details.shapes, details.shapesByTag)).toBe('7: 1 rect, 5 circles, 1 path');
    expect(details.named.map((item) => `${item.selector} ${namedNote(item)}`)).toEqual([
      '#cuts group · 5 shapes',
      '#outline rect',
      '#logo group · 2 shapes',
      '#mark path',
      '#hub circle',
      '.hole 4 circles',
    ]);
    expect(importLine('art/plate.svg', engine.suggestedImportName)).toBe('import plate from "./art/plate.svg";');
  });

  it.each([
    [0, [], 'none'],
    [3, [['circle', 3]], '3 circles'],
    [1, [['path', 1]], '1 path'],
    [
      1234,
      [
        ['path', 1200],
        ['ellipse', 34],
      ],
      '1,234: 1,200 paths, 34 ellipses',
    ],
  ] as [number, [string, number][], string][])('%s shapes: %s', (total, byTag, line) => {
    expect(shapesLine(total, byTag)).toBe(line);
  });

  it('a size or a viewBox the file lacks has no line; a viewBox from sizes shows to two decimals', () => {
    expect([sizeLine(null, null), sizeLine('210mm', null), sizeLine(null, '4in')]).toEqual([
      null,
      '210mm wide',
      '4in high',
    ]);
    expect(viewBoxLine(null)).toBeNull();
    expect(viewBoxLine({ x: 0, y: 0, width: 793.7007874015749, height: 453.5433070866142 })).toBe('0 0 793.7 453.54');
  });

  it('a group of one shape, a class on a mix of elements, and names for each kind of element', () => {
    expect(namedNote({ kind: 'id', name: 'g', selector: '#g', tag: 'g', shapes: 1 })).toBe('group · 1 shape');
    expect(namedNote({ kind: 'id', name: 'g', selector: '#g', tag: 'g', shapes: 0 })).toBe('group · 0 shapes');
    expect(namedNote({ kind: 'id', name: 't', selector: '#t', tag: 'text' })).toBe('text');
    expect(namedNote({ kind: 'class', name: 'c', selector: '.c', count: 2, tag: null })).toBe('2 elements');
    expect(namedNote({ kind: 'class', name: 'c', selector: '.c', count: 1, tag: 'g' })).toBe('1 group');
    expect(namedNote({ kind: 'class', name: 'c', selector: '.c', count: 3, tag: 'g' })).toBe('3 groups');
    expect(namedNote({ kind: 'class', name: 'c', selector: '.c', count: 2, tag: 'switch' })).toBe('2 switches');
  });

  it('the import line names the file from the top of the workspace, with a name a program can use', () => {
    expect(importLine('gear-plate.svg', engine.suggestedImportName)).toBe('import gearPlate from "./gear-plate.svg";');
    expect(importLine('art/2024 logo.svg', engine.suggestedImportName)).toBe(
      'import data2024Logo from "./art/2024 logo.svg";',
    );
    expect(importLine('art/circle.svg', engine.suggestedImportName)).toBe('import circleData from "./art/circle.svg";');
  });
});

describe("the file's text, as numbered lines", () => {
  it('each line with its number, coloured, and nothing of the file as markup', () => {
    const { rows, more } = sourceLines('<svg a="1">\n  <script>alert("x")</script>\n</svg>\n');
    expect(more).toBe(0);
    const host = document.createElement('div');
    host.innerHTML = rows.join('');
    expect([...host.querySelectorAll('.no')].map((el) => el.textContent)).toEqual(['1', '2', '3']);
    expect([...host.querySelectorAll('.text')].map((el) => el.textContent)).toEqual([
      '<svg a="1">',
      '  <script>alert("x")</script>',
      '</svg>',
    ]);
    // No element of the file's is made: only the view's own spans.
    expect(host.querySelector('script, svg')).toBeNull();
    expect([...host.querySelectorAll('.tag')].map((el) => el.textContent)).toEqual(['svg', 'script', 'script', 'svg']);
    expect([...host.querySelectorAll('.attr')].map((el) => el.textContent)).toEqual(['a']);
  });

  it(`shows ${TEXT_LINES_SHOWN} lines and counts the rest; a long line is cut`, () => {
    const many = Array.from({ length: TEXT_LINES_SHOWN + 250 }, (_, i) => `<path id="p${i}"/>`).join('\n');
    const cut = sourceLines(many);
    expect(cut.more).toBe(250);
    expect(cut.rows).toHaveLength(TEXT_LINES_SHOWN);
    expect(cut.rows.every((row) => row.startsWith('<div class="line">'))).toBe(true);
    expect(sourceLines(`${many}\n`).more).toBe(250);
    expect(sourceLines('one line, no end').more).toBe(0);
    expect(sourceLines('').rows).toEqual([]);

    const long = sourceLines(`<path d="${'M0 0'.repeat(2000)}"/>`);
    const host = document.createElement('div');
    host.innerHTML = long.rows.join('');
    expect(host.querySelector('.text')!.textContent).toHaveLength(TEXT_LINE_LENGTH + 1);
    expect(host.querySelector('.text')!.textContent.endsWith('…')).toBe(true);
  });

  it(`the view writes ${TEXT_LINES_AT_ONCE} lines as it opens and the rest a moment later, in order, before the count of those left out`, async () => {
    const lines = TEXT_LINES_SHOWN + 250;
    const many = `<svg ${SVG}>\n${Array.from({ length: lines - 2 }, (_, i) => `<path id="p${i}" d="M0 0"/>`).join('\n')}\n</svg>`;
    const view = show({ path: 'many.svg', text: many, details: answerOf(many), readError: null });
    const numbers = (): string[] => textOf(view, '.source .no');
    const upTo = (n: number): string[] => Array.from({ length: n }, (_, i) => String(i + 1));
    expect(numbers()).toEqual(upTo(TEXT_LINES_AT_ONCE));
    expect(textOf(view, '.source .more')).toEqual(['… 250 more lines aren’t shown']);
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    expect(numbers()).toEqual(upTo(TEXT_LINES_SHOWN));
    // The count is still the last thing in the text.
    expect(view.shadowRoot!.querySelector('.source')!.lastElementChild!.className).toBe('more');

    // Written again before the rest came (its details arrive): the lines are there once, not twice.
    const again = show({ path: 'many.svg', text: many, details: null, readError: null });
    again.view = { path: 'many.svg', text: many, details: answerOf(many), readError: null };
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    expect(textOf(again, '.source .no')).toEqual(upTo(TEXT_LINES_SHOWN));

    // Hidden before they came: none are written, and shown again it starts over.
    const hidden = show({ path: 'many.svg', text: many, details: answerOf(many), readError: null });
    hidden.hidden = true;
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    expect(textOf(hidden, '.source .no')).toEqual(upTo(TEXT_LINES_AT_ONCE));
    hidden.hidden = false;
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
    expect(textOf(hidden, '.source .no')).toEqual(upTo(TEXT_LINES_SHOWN));
  });
});

describe('<svg-file-view>', () => {
  it("the mockup's file: its kind line, facts, import line, selectors and text", () => {
    const view = show({ path: 'art/plate.svg', text: MOCKUP, details: answerOf(MOCKUP), readError: null });
    const root = view.shadowRoot!;
    expect(root.querySelector('[role="region"]')!.getAttribute('aria-label')).toBe('plate.svg, an SVG file');
    expect(textOf(view, '.kind')).toEqual(['SVG file · 678 B · can’t be edited here']);
    expect(textOf(view, 'dl.facts dt')).toEqual(['Size', 'viewBox', 'Shapes']);
    expect(textOf(view, 'dl.facts dd')).toEqual(['210mm × 120mm', '0 0 210 120', '7: 1 rect, 5 circles, 1 path']);
    expect(textOf(view, 'h3')).toEqual(['Import it', 'Find its elements', 'The file']);
    expect(textOf(view, '.code')).toEqual(['import plate from "./art/plate.svg";']);
    expect(root.querySelector<HTMLButtonElement>('button.copy')!.dataset.copy).toBe(
      'import plate from "./art/plate.svg";',
    );
    expect(textOf(view, '.chip')).toEqual([
      '#cuts group · 5 shapes',
      '#outline rect',
      '#logo group · 2 shapes',
      '#mark path',
      '#hub circle',
      '.hole 4 circles',
    ]);
    expect([...root.querySelectorAll<HTMLButtonElement>('.chip')].map((chip) => chip.dataset.copy)).toEqual([
      '#cuts',
      '#outline',
      '#logo',
      '#mark',
      '#hub',
      '.hole',
    ]);
    expect(textOf(view, '.note')).toEqual(['Each is a selector for plate.querySelector("…"). Click one to copy it.']);
    expect(root.querySelectorAll('.source .line')).toHaveLength(14);
    expect(root.querySelector('.more')).toBeNull();
  });

  it('nothing of the file reaches the page as markup: a file with a script shows it as text', () => {
    // Markup in every place the view writes something of the file's: its name, an id, its text.
    const hostile = `<svg ${SVG} onload="alert(1)"><script>alert(2)</script><g id="&lt;img src=x onerror=alert(3)&gt;" class="x"><rect width="1" height="1"/></g></svg>`;
    const details = answerOf(hostile);
    expect(details.ok).toBe(true);
    // (No `/` in the name: a path's name is what follows its last one.)
    const view = show({ path: 'art/<b onclick="alert(4)">odd.svg', text: hostile, details, readError: null });
    const root = view.shadowRoot!;
    const all = [...root.querySelectorAll('*')];
    // No element of the file's or of its name's, and no handler attribute on anything.
    expect(root.querySelector('script, foreignObject, b, g')).toBeNull();
    expect(all.flatMap((el) => el.getAttributeNames()).filter((name) => name.startsWith('on'))).toEqual([]);
    // One image, the picture, and its address is the blob made for it: never anything from the file.
    expect([...root.querySelectorAll('img')].map((img) => img.getAttribute('src'))).toEqual([made[made.length - 1]]);
    expect(root.querySelector('.picture img')).not.toBeNull();
    // What the file says is there as text, word for word.
    expect(root.querySelector('.source')!.textContent).toContain('<script>alert(2)</script>');
    expect(root.querySelector('[role="region"]')!.getAttribute('aria-label')).toBe(
      '<b onclick="alert(4)">odd.svg, an SVG file',
    );
    const chip = root.querySelector<HTMLButtonElement>('.chip')!;
    expect(chip.dataset.copy).toBe("[id='<img src=x onerror=alert(3)>']");
    expect(chip.querySelector('code')!.textContent).toBe("[id='<img src=x onerror=alert(3)>']");

    // A reason that names elements shows them as text too.
    const notSvg = '<html><body onload="alert(5)">notes</body></html>';
    const refused = show({ path: 'notes.svg', text: notSvg, details: answerOf(notSvg), readError: null });
    expect(textOf(refused, '.error')).toEqual(["notes.svg isn't an SVG file: its first element is <html>, not <svg>."]);
    expect(refused.shadowRoot!.querySelector('html, body, img')).toBeNull();
  });

  it('lets its picture go when it leaves the page, and when there is no longer a file to draw', () => {
    const view = show({ path: 'art/plate.svg', text: MOCKUP, details: answerOf(MOCKUP), readError: null });
    const first = view.shadowRoot!.querySelector('.picture img')!.getAttribute('src')!;
    expect(first).toBe(made[made.length - 1]);
    expect(dropped).not.toContain(first);
    view.remove();
    expect(dropped).toContain(first);

    // Back on the page, a new one is made; a Replace being read again (no details yet) lets that one go.
    document.body.appendChild(view);
    const second = view.shadowRoot!.querySelector('.picture img')!.getAttribute('src')!;
    expect(second).not.toBe(first);
    view.view = { path: 'art/plate.svg', text: `${MOCKUP}\n`, details: null, readError: null };
    expect(dropped).toContain(second);
    expect(view.shadowRoot!.querySelector('.picture img')).toBeNull();

    // With its details, a third; with no file at all, that one goes too.
    view.view = { path: 'art/plate.svg', text: `${MOCKUP}\n`, details: answerOf(`${MOCKUP}\n`), readError: null };
    const third = view.shadowRoot!.querySelector('.picture img')!.getAttribute('src')!;
    view.view = null;
    expect(dropped).toContain(third);
  });

  it('while the worker reads it: the file is there, its details say so', () => {
    const view = show({ path: 'art/plate.svg', text: MOCKUP, details: null, readError: null });
    expect(textOf(view, '.status')).toEqual(['Reading the file…']);
    expect(textOf(view, '.code')).toEqual(['import plate from "./art/plate.svg";']);
    expect(view.shadowRoot!.querySelectorAll('.chip')).toHaveLength(0);
    expect(view.shadowRoot!.querySelectorAll('.source .line')).toHaveLength(14);
    // The answer arrives: the same element draws it.
    view.view = { path: 'art/plate.svg', text: MOCKUP, details: answerOf(MOCKUP), readError: null };
    expect(view.shadowRoot!.querySelector('.status')).toBeNull();
    expect(view.shadowRoot!.querySelectorAll('.chip')).toHaveLength(6);
  });

  it("a file that can't be read says why, in an import's words, and still shows its text", () => {
    const broken = `<svg ${SVG}>\n  <g>\n</svg>`;
    const view = show({ path: 'art/broken.svg', text: broken, details: answerOf(broken), readError: null });
    expect(textOf(view, '.error')).toEqual(["broken.svg line 3, col 1: </svg> closes a <g> that's still open."]);
    expect(view.shadowRoot!.querySelector('.picture')).toBeNull();
    expect(view.shadowRoot!.querySelectorAll('.source .line')).toHaveLength(3);

    // The worker couldn't answer: the file's text is still shown, and Try again asks whoever holds the view.
    const lost = show({ path: 'art/plate.svg', text: MOCKUP, details: null, readError: 'Worker error' });
    expect(textOf(lost, '.error')).toEqual(['Couldn’t read the shapes in plate.svg (Worker error). Try again']);
    expect(lost.shadowRoot!.querySelectorAll('.source .line')).toHaveLength(14);
    const asked: Event[] = [];
    document.body.addEventListener('svg-details-retry', (e) => asked.push(e), { once: true });
    lost.shadowRoot!.querySelector<HTMLButtonElement>('.error button.retry')!.click();
    // Heard outside the view's shadow root.
    expect(asked.map((e) => [e.bubbles, e.composed])).toEqual([[true, true]]);
  });

  it('a file with no ids or classes says how to find its shapes; one with many says how many more', () => {
    const bare = `<svg ${SVG}><path d="M0 0L1 1"/></svg>`;
    const none = show({ path: 'bare.svg', text: bare, details: answerOf(bare), readError: null });
    expect(textOf(none, '.note')).toEqual([
      'This file has no ids or classes. bare.querySelector("…") also finds an element by its name, such as path, and bare.toPathBlock() takes every shape.',
    ]);
    const ids = Array.from({ length: 450 }, (_, i) => `<path id="p${i}" d="M0 0"/>`).join('');
    const many = `<svg ${SVG}>${ids}<g id="Frame 1"/></svg>`;
    const view = show({ path: 'many.svg', text: many, details: answerOf(many), readError: null });
    expect(view.shadowRoot!.querySelectorAll('.chip')).toHaveLength(engine.SVG_VIEW_NAMES);
    expect(textOf(view, '.note')).toEqual([
      'Each is a selector for many.querySelector("…"). Click one to copy it. 251 more ids and classes aren’t listed here.',
    ]);

    // One not listed: an id with a quote in it has no plain selector.
    const quoted = `<svg ${SVG}><path id="a" d="M0 0"/><path id="it's" d="M0 0"/></svg>`;
    const one = show({ path: 'quoted.svg', text: quoted, details: answerOf(quoted), readError: null });
    expect(textOf(one, '.chip')).toEqual(['#a path']);
    expect(textOf(one, '.note')).toEqual([
      'Each is a selector for quoted.querySelector("…"). Click one to copy it. 1 more id or class isn’t listed here.',
    ]);

    // Only names that can't be written: the file isn't said to have none.
    const only = `<svg ${SVG}><path id="it's" class="1st" d="M0 0"/></svg>`;
    const unwritable = show({ path: 'only.svg', text: only, details: answerOf(only), readError: null });
    expect(unwritable.shadowRoot!.querySelectorAll('.chip')).toHaveLength(0);
    expect(textOf(unwritable, '.note')).toEqual([
      'This file’s ids and classes can’t be written as selectors here. only.querySelector("…") also finds an element by its name, such as path, and only.toPathBlock() takes every shape.',
    ]);
  });

  it("an id that can't follow # is copied as an attribute selector", () => {
    const figma = `<svg ${SVG}><g id="Frame 1"><rect width="1" height="1"/></g></svg>`;
    const view = show({ path: 'figma.svg', text: figma, details: answerOf(figma), readError: null });
    const [chip] = [...view.shadowRoot!.querySelectorAll<HTMLButtonElement>('.chip')];
    expect([chip.dataset.copy, chip.textContent.replace(/\s+/g, ' ').trim()]).toEqual([
      "[id='Frame 1']",
      "[id='Frame 1'] group · 1 shape",
    ]);
  });

  it('hidden, it draws nothing new and lets its picture go; shown again, it draws', () => {
    const view = show({ path: 'art/plate.svg', text: MOCKUP, details: answerOf(MOCKUP), readError: null });
    view.hidden = true;
    view.view = { path: 'art/other.svg', text: MOCKUP, details: answerOf(MOCKUP), readError: null };
    expect(view.shadowRoot!.querySelector('[role="region"]')!.getAttribute('aria-label')).toBe(
      'plate.svg, an SVG file',
    );
    view.hidden = false;
    expect(view.shadowRoot!.querySelector('[role="region"]')!.getAttribute('aria-label')).toBe(
      'other.svg, an SVG file',
    );
  });

  describe('a large file’s picture is drawn when it’s asked for (note 118’s gate: opening a file never holds the page)', () => {
    const sized = (bytes: number): string => {
      const head = `<svg ${SVG} viewBox="0 0 10 10"><path id="a" d="M0 0`;
      const tail = '"/></svg>';
      const room = bytes - head.length - tail.length;
      // Whole `l1 1`s, then spaces to the byte.
      return `${head}${'l1 1'.repeat(Math.floor(room / 4))}${' '.repeat(room % 4)}${tail}`;
    };
    const picture = (view: SvgFileView): string | null =>
      view.shadowRoot!.querySelector('.picture img')?.getAttribute('src') ?? null;
    const button = (view: SvgFileView): HTMLButtonElement | null =>
      view.shadowRoot!.querySelector('button.show-picture');

    it(`a file of ${PICTURE_AT_ONCE_BYTES.toLocaleString('en-US')} bytes is drawn as it opens; a larger one waits`, () => {
      const small = sized(PICTURE_AT_ONCE_BYTES);
      expect(small.length).toBe(PICTURE_AT_ONCE_BYTES);
      const at = show({ path: 'small.svg', text: small, details: answerOf(small), readError: null });
      expect(picture(at)).toBe(made[made.length - 1]);
      expect(button(at)).toBeNull();

      const large = sized(PICTURE_AT_ONCE_BYTES + 1);
      const count = made.length;
      const view = show({ path: 'large.svg', text: large, details: answerOf(large), readError: null });
      // No image, and none was made: the browser has nothing of the file to draw.
      expect(picture(view)).toBeNull();
      expect(made).toHaveLength(count);
      expect(button(view)!.textContent).toBe('Show the picture');
      expect(textOf(view, '.later .note')).toEqual([
        'At this size, the page can freeze for a moment while the picture is drawn.',
      ]);
      // Everything else of the view is there: its facts, its selectors, its text.
      expect(textOf(view, 'dl.facts dd')).toEqual(['0 0 10 10', '1 path']);
      expect(textOf(view, '.chip')).toEqual(['#a path']);
      expect(textOf(view, '.kind')).toEqual(['SVG file · 1 MB · can’t be edited here']);
    });

    it('asked for, it is drawn, and stays through a change that isn’t the file’s text; hidden, it is let go and asked for again', () => {
      const large = sized(PICTURE_AT_ONCE_BYTES + 400);
      const details = answerOf(large);
      const view = show({ path: 'large.svg', text: large, details, readError: null });
      button(view)!.click();
      const url = picture(view);
      expect(url).toBe(made[made.length - 1]);
      expect(button(view)).toBeNull();
      // The keyboard is on the picture, not lost with the button.
      expect(view.shadowRoot!.activeElement).toBe(view.shadowRoot!.querySelector('.picture'));
      // Renamed: the same text, the same picture.
      view.view = { path: 'renamed.svg', text: large, details, readError: null };
      expect(picture(view)).toBe(url);

      view.hidden = true;
      expect(dropped).toContain(url);
      view.hidden = false;
      expect(picture(view)).toBeNull();
      expect(button(view)).not.toBeNull();

      // Asked for, then the file is replaced by another large one: the new one waits to be asked.
      button(view)!.click();
      expect(picture(view)).not.toBeNull();
      const other = sized(PICTURE_AT_ONCE_BYTES + 800);
      view.view = { path: 'renamed.svg', text: other, details: answerOf(other), readError: null };
      expect(picture(view)).toBeNull();
      expect(button(view)).not.toBeNull();
    });
  });
});

describe('a text’s length in bytes', () => {
  it('counts as UTF-8 does, and a long text is counted once', () => {
    expect(utf8Length('aé€😀')).toBe(1 + 2 + 3 + 4);
    expect(utf8Length('aé€😀')).toBe(new TextEncoder().encode('aé€😀').length);
    const long = 'é'.repeat(70_000);
    expect(utf8Length(long)).toBe(140_000);
    // The same text again, and as another string of the same characters.
    expect(utf8Length(long)).toBe(140_000);
    expect(utf8Length(`${'é'.repeat(35_000)}${'é'.repeat(35_000)}`)).toBe(140_000);
    // More long texts than are kept: each still counts right, the first one too.
    for (let i = 1; i <= 6; i++) expect(utf8Length('a'.repeat(70_000 + i))).toBe(70_000 + i);
    expect(utf8Length(long)).toBe(140_000);
  });
});
