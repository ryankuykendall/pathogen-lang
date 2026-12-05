/**
 * SVG import, step 4: the editors' engine (docs/svg-import.md "In the
 * editor"; project-docs/modules/118-svg-import-build-plan.md, decision 7).
 *
 * The language services get an SVG file as the graph has it and read its
 * summary: its ids, classes, viewBox and shape count. These tests build the
 * graph as the language server does, resolveModules over a host, and use the
 * docs page's own file.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  compile,
  DiagnosticSeverity,
  getCompletions,
  getDiagnostics,
  getHoverInfo,
  resolveModules,
  StringTextDocument,
} from '../src';
import { graphForMessage } from '../src/host/load-modules';
import { receiverEndingAt, svgSelectorDiagnostics } from '../src/language-services/svg-files';
import { listProjectDataFiles, resolveEditorModules } from '../src/node';
import { parser } from '../src/parser/pathogen.generated';
import { SvgDocument } from '../src/svg-file/document';
import { matches, parseSelector, selectAll } from '../src/svg-file/selectors';
import { summarizeSvg, svgSummaryOf } from '../src/svg-file/summary';
import { isSvgDocumentValue } from '../src/svg-file/value';

import type { CompletionItem, Diagnostic, ModuleGraph, ProjectFileHost } from '../src';

const PAGE = readFileSync(join(__dirname, '..', 'docs', 'svg-import.md'), 'utf8');
/** The docs page's `art/plate.svg`. */
const PLATE = /```xml\n([\s\S]*?)```/.exec(PAGE)![1];
const SVG = 'xmlns="http://www.w3.org/2000/svg"';
/** A file as Figma writes ids, with more classes, to complete from. */
const BOARD = `<svg ${SVG} width="210mm" height="120mm">
  <g id="Frame 1" class="layer">
    <rect id="outline" class="cut thick" width="10" height="10"/>
    <path id="tab.left" class="cut" d="M0 0L1 1"/>
    <circle class="hole big" r="2"/>
  </g>
</svg>`;

const FILES: Record<string, string> = {
  '/art/plate.svg': PLATE,
  '/art/board.svg': BOARD,
  '/art/bare.svg': `<svg ${SVG}><path d="M0 0L1 1"/></svg>`,
  '/data/sizes.json': '[{ "radius": 4 }]',
  '/parts/kit.pathogen': 'module;\nexport const size = 4;\n',
};

function memoryHost(files: Record<string, string>): ProjectFileHost {
  return {
    projectLabel: '/Users/you/my-plates',
    readFile: async (path) =>
      path in files
        ? { ok: true, bytes: new TextEncoder().encode(files[path]) }
        : { ok: false, code: 'not-found', osPath: `/Users/you/my-plates${path}` },
  };
}

async function graphFor(source: string, files = FILES): Promise<ModuleGraph> {
  return (await resolveModules(source, { host: memoryHost(files), entry: '/main.pathogen' })).graph;
}

const I = 'import plate from "./art/plate.svg";\n';
const CURSOR = '<|>';

/** The completions at `<|>` in `marked`, with the project's files listed as a host lists them. */
async function completionsAt(marked: string, files = FILES): Promise<CompletionItem[]> {
  const offset = marked.indexOf(CURSOR);
  const source = marked.replace(CURSOR, '');
  const doc = new StringTextDocument(source);
  return getCompletions(doc, doc.positionAt(offset), {
    modules: await graphFor(source, files),
    projectFiles: Object.keys(files),
  });
}

const labels = (items: CompletionItem[]): string[] => items.map((item) => item.label);

/** The hover at `<|>` (inside the word that follows it). */
async function hoverAt(marked: string, files = FILES, withGraph = true): Promise<string | undefined> {
  const offset = marked.indexOf(CURSOR);
  const source = marked.replace(CURSOR, '');
  const doc = new StringTextDocument(source);
  const options = withGraph ? { modules: await graphFor(source, files) } : {};
  return getHoverInfo(doc, doc.positionAt(offset + 1), options)?.contents;
}

/** Every diagnostic as `line:from-to severity message «the text underlined»`. */
async function underlines(source: string, files = FILES): Promise<string[]> {
  const { graph, errors } = await resolveModules(source, { host: memoryHost(files), entry: '/main.pathogen' });
  const lines = source.split('\n');
  return getDiagnostics(new StringTextDocument(source), { modules: graph, loadErrors: errors }).map(
    (d: Diagnostic) =>
      `${d.range.start.line + 1}:${d.range.start.character + 1}-${d.range.end.character + 1} ` +
      `${d.severity === DiagnosticSeverity.Warning ? 'warning' : 'error'} ${d.message} ` +
      `«${lines[d.range.start.line].slice(d.range.start.character, d.range.end.character)}»`,
  );
}

describe("a file's summary: what the editors read of it", () => {
  it("the docs page's plate", () => {
    expect(summarizeSvg(new SvgDocument(PLATE))).toEqual({
      viewBox: { x: 0, y: 0, width: 210, height: 120 },
      shapes: 3,
      ids: ['cuts', 'outline'],
      // What each id is: a group holding three shapes, and a rect (-1: not a group).
      idTags: ['g', 'rect'],
      idShapes: [3, -1],
      classes: ['hole'],
      // Two circles have the class.
      classCounts: [2],
      classTags: ['circle'],
    });
  });

  it("ids and classes come in the file's order, each once; shapes are counted wherever they are", () => {
    const file = `<svg ${SVG} width="210mm" height="120mm">
  <defs><circle id="dot" class="b a" r="1"/></defs>
  <g id="z" class="a  layer\n\tb">
    <rect id="a" width="1" height="1"/><rect id="a" width="2" height="2"/>
    <line class="" x2="1"/><polyline points="0,0 1,1"/><polygon points="0,0 1,1 1,0"/><ellipse rx="1" ry="2"/>
    <text id="title">no shape</text>
  </g>
</svg>`;
    const summary = summarizeSvg(new SvgDocument(file));
    expect(summary.ids).toEqual(['dot', 'z', 'a', 'title']);
    expect(summary.classes).toEqual(['b', 'a', 'layer']);
    expect(summary.shapes).toBe(7);
    // What each is, side by side with its name: the first `a` is the one an id finds.
    expect([summary.idTags, summary.idShapes]).toEqual([
      ['circle', 'g', 'rect', 'text'],
      [-1, 6, -1, -1],
    ]);
    // `b` and `a` are on a circle and a group: a mix. `layer` is on the group alone.
    expect([summary.classCounts, summary.classTags]).toEqual([
      [2, 2, 1],
      ['', '', 'g'],
    ]);
    // No viewBox: the one its width and height give, as `plate.viewBox` reads.
    expect(summary.viewBox!.width).toBeCloseTo(793.7007874, 6);
    expect(summarizeSvg(new SvgDocument(`<svg ${SVG}/>`))).toEqual({
      viewBox: null,
      shapes: 0,
      ids: [],
      idTags: [],
      idShapes: [],
      classes: [],
      classCounts: [],
      classTags: [],
    });
  });

  it('a file nested to its limit is summarized without recursion', () => {
    const deep = `<svg ${SVG}>${'<g>'.repeat(98)}<path id="deep" d="M0 0"/>${'</g>'.repeat(98)}</svg>`;
    expect(summarizeSvg(new SvgDocument(deep))).toMatchObject({ shapes: 1, ids: ['deep'] });
  });

  it('is plain data: it survives a structured clone unchanged', () => {
    const summary = summarizeSvg(new SvgDocument(BOARD));
    expect(structuredClone(summary)).toEqual(summary);
  });

  describe('the CLI and the language server read the same summary', () => {
    let project: string;
    beforeAll(() => {
      mkdirSync(join(__dirname, 'tmp'), { recursive: true });
      project = mkdtempSync(join(__dirname, 'tmp', 'svg-editors-'));
      writeFileSync(join(project, 'pathogen.json'), '{}\n');
      mkdirSync(join(project, 'art'));
      writeFileSync(join(project, 'art', 'plate.svg'), PLATE);
      writeFileSync(join(project, 'art', 'board.svg'), BOARD);
      writeFileSync(join(project, 'main.pathogen'), `${I}M 0 0\n`);
    });
    afterAll(() => rmSync(project, { recursive: true, force: true }));

    it("from the project folder, as the server's host reads it", async () => {
      const main = join(project, 'main.pathogen');
      const editor = await resolveEditorModules(main, `${I}M 0 0\n`, () => undefined);
      expect(editor.errors).toEqual([]);
      const file = editor.graph.data!.get('/art/plate.svg')!;
      expect(isSvgDocumentValue(file.value) && svgSummaryOf(file.value)).toEqual(summarizeSvg(new SvgDocument(PLATE)));
      // The same graph gives hover its line.
      const doc = new StringTextDocument(`${I}M 0 0\n`);
      expect(getHoverInfo(doc, { line: 0, character: 9 }, { modules: editor.graph })?.contents).toBe(
        '**plate** — *imported SVG file*\n\nart/plate.svg · viewBox 0 0 210 120 · 3 shapes · ids: cuts, outline',
      );
    });

    it("the project's SVG files are listed with its data files, for an import's path", async () => {
      writeFileSync(join(project, 'sizes.json'), '[]');
      expect((await listProjectDataFiles(project)).sort()).toEqual(['/art/board.svg', '/art/plate.svg', '/sizes.json']);
    });
  });

  it('an editor with no document reads a summary a host hands in', async () => {
    // A page whose worker read the file has the file's summary, not its tree
    // (note 118, decisions 6 and 7): the entry carries `svg`.
    const source = `${I}let el = plate.querySelector("#outlne");\n`;
    const graph = await graphFor(source);
    const posted = graphForMessage(graph);
    const summary = summarizeSvg(new SvgDocument(PLATE));
    const data = new Map(
      [...posted.data!].map(([key, file]) => [key, { ...file, value: null, svg: summary }] as const),
    );
    const handed = { ...posted, data } as unknown as ModuleGraph;
    const doc = new StringTextDocument(source);
    expect(getHoverInfo(doc, { line: 0, character: 9 }, { modules: handed })?.contents).toBe(
      '**plate** — *imported SVG file*\n\nart/plate.svg · viewBox 0 0 210 120 · 3 shapes · ids: cuts, outline',
    );
    // After `("#`: the ids.
    expect(labels(getCompletions(doc, { line: 1, character: 31 }, { modules: handed }))).toEqual(['#cuts', '#outline']);
  });

  describe("a page that leaves SVG files to its worker (the loader's `svgSummaryOf`)", () => {
    const source = `${I}import sizes from "./data/sizes.json";\nlet el = plate.querySelector("#outlne");\nlog(sizes[0].radius);\n`;
    const host = memoryHost(FILES);

    it('reads no SVG file: the entry holds its text and the summary handed in, and data files are read as before', async () => {
      const asked: [string, number][] = [];
      const summary = summarizeSvg(new SvgDocument(PLATE));
      const { graph, errors } = await resolveModules(source, {
        host,
        entry: '/main.pathogen',
        svgSummaryOf: (path, text) => {
          asked.push([path, text.length]);
          return summary;
        },
      });
      expect(errors).toEqual([]);
      expect(asked).toEqual([['/art/plate.svg', PLATE.length]]);
      const plate = graph.data!.get('/art/plate.svg')!;
      expect(plate.value).toBeUndefined();
      expect([plate.format, plate.text, plate.svg]).toEqual(['svg', PLATE, summary]);
      // The JSON file beside it is read here, as it always was.
      expect(graph.data!.get('/data/sizes.json')!.value).toMatchObject({ type: 'ArrayValue' });

      // The editors work from the summary.
      const doc = new StringTextDocument(source);
      expect(getHoverInfo(doc, { line: 0, character: 9 }, { modules: graph })?.contents).toBe(
        '**plate** — *imported SVG file*\n\nart/plate.svg · viewBox 0 0 210 120 · 3 shapes · ids: cuts, outline',
      );
      expect(labels(getCompletions(doc, { line: 2, character: 31 }, { modules: graph }))).toEqual([
        '#cuts',
        '#outline',
      ]);
      // The graph posts as it is: nothing in it is a document.
      expect(() => structuredClone(graphForMessage(graph))).not.toThrow();
    });

    it('a summary not known yet: the import still resolves, hover names the file, and nothing of it is offered', async () => {
      const { graph, errors } = await resolveModules(source, {
        host,
        entry: '/main.pathogen',
        svgSummaryOf: () => undefined,
      });
      expect(errors).toEqual([]);
      const doc = new StringTextDocument(source);
      expect(getHoverInfo(doc, { line: 0, character: 9 }, { modules: graph })?.contents).toBe(
        '**plate** — *imported SVG file*',
      );
      expect(labels(getCompletions(doc, { line: 2, character: 31 }, { modules: graph }))).not.toContain('#cuts');
      // The type still comes from the path: its members complete.
      expect(
        labels(getCompletions(new StringTextDocument(`${I}plate.`), { line: 1, character: 6 }, { modules: graph })),
      ).toContain('querySelector');
    });

    it("a mistake inside the SVG file isn't found on this thread (the worker's compile finds it); the path's own mistakes are", async () => {
      const broken = { ...FILES, '/art/plate.svg': `<svg ${SVG}><g></svg>` };
      const here = await resolveModules(source, {
        host: memoryHost(broken),
        entry: '/main.pathogen',
        svgSummaryOf: () => undefined,
      });
      expect(here.errors).toEqual([]);
      const there = await resolveModules(source, { host: memoryHost(broken), entry: '/main.pathogen' });
      expect(there.errors.map((e) => e.message)).toEqual(["</svg> closes a <g> that's still open."]);

      const missing = await resolveModules('import plate from "./art/nope.svg";\n', {
        host,
        entry: '/main.pathogen',
        svgSummaryOf: () => undefined,
      });
      expect(missing.errors.map((e) => e.message)).toEqual([
        'import file "./art/nope.svg" was not found (looked for /Users/you/my-plates/art/nope.svg).',
      ]);
      const hinted = await resolveModules('import plate from "./art/plate.svg" with { delimiter: ";" };\n', {
        host,
        entry: '/main.pathogen',
        svgSummaryOf: () => undefined,
      });
      expect(hinted.errors.map((e) => e.message)).toEqual([
        'An SVG file takes no hints. Remove with { … } from this import.',
      ]);
    });

    it("a program run on that thread says the file wasn't loaded, rather than reading a value that isn't there", async () => {
      const { graph } = await resolveModules(source, { host, entry: '/main.pathogen', svgSummaryOf: () => undefined });
      expect(() => compile(source, { modules: graph })).toThrow(
        'Cannot import "./art/plate.svg": the file was not loaded.',
      );
      // The worker's side: the same graph, posted, is read there and compiles.
      const { graphFromMessage } = await import('../src/host/load-modules');
      const there = graphFromMessage(structuredClone(graphForMessage(graph)), 'the worker');
      const result = compile(source, { modules: there });
      expect(result.logs.map((entry) => entry.parts.map((part) => part.value).join(' '))).toEqual(['4']);
    });
  });
});

describe('hover (docs/svg-import.md "In the editor")', () => {
  it("on the import's name says what the file holds, in the docs' words", async () => {
    const line = 'art/plate.svg · viewBox 0 0 210 120 · 3 shapes · ids: cuts, outline';
    expect(PAGE).toContain(`\`${line}\``);
    expect(await hoverAt(`import <|>plate from "./art/plate.svg";\n`)).toBe(
      `**plate** — *imported SVG file*\n\n${line}`,
    );
    // And wherever the name is used.
    expect(await hoverAt(`${I}let el = <|>plate.querySelector("#cuts");\n`)).toBe(
      `**plate** — *imported SVG file*\n\n${line}`,
    );
  });

  it.each([
    [
      'a viewBox made from sizes with a unit, to two decimals; ids as the file writes them',
      'board',
      'art/board.svg · viewBox 0 0 793.7 453.54 · 3 shapes · ids: Frame 1, outline, tab.left',
    ],
    ['no viewBox and no ids: those parts are left out; one shape is "1 shape"', 'bare', 'art/bare.svg · 1 shape'],
  ])('%s', async (_name, file, line) => {
    expect(await hoverAt(`import <|>art from "./art/${file}.svg";\n`)).toBe(`**art** — *imported SVG file*\n\n${line}`);
  });

  it('a file with many ids lists the first twelve and counts the rest', async () => {
    const ids = Array.from({ length: 1500 }, (_, i) => `p${i}`);
    const many = `<svg ${SVG} viewBox="0 0 1 1">${ids.map((id) => `<path id="${id}" d="M0 0"/>`).join('')}</svg>`;
    expect(await hoverAt(`import <|>art from "./art/many.svg";\n`, { '/art/many.svg': many })).toBe(
      `**art** — *imported SVG file*\n\nart/many.svg · viewBox 0 0 1 1 · 1,500 shapes · ids: ${ids.slice(0, 12).join(', ')}, … (1,500 ids)`,
    );
  });

  it('with no files, or a file that did not load, names it an SVG file and says no more', async () => {
    expect(await hoverAt(`import <|>plate from "./art/plate.svg";\n`, FILES, false)).toBe(
      '**plate** — *imported SVG file*',
    );
    expect(await hoverAt(`import <|>plate from "./art/missing.svg";\n`)).toBe('**plate** — *imported SVG file*');
    const broken = { '/art/broken.svg': `<svg ${SVG}><g></svg>` };
    expect(await hoverAt(`import <|>plate from "./art/broken.svg";\n`, broken)).toBe('**plate** — *imported SVG file*');
  });

  it('a data import beside it still reads as data', async () => {
    expect(await hoverAt(`${I}import <|>sizes from "./data/sizes.json";\n`)).toBe(
      '**sizes** — *imported data*\n\ndata/sizes.json · an array of 1 object: radius',
    );
  });

  it('names what a query gives: an element, a list of elements; and each member', async () => {
    const source = `${I}let el = plate.querySelector("#cuts");\nlet holes = plate.querySelectorAll(".hole");\nlet box = el.boundingBox();\n`;
    expect(await hoverAt(source.replace('let el', 'let <|>el'))).toBe(
      '**el** — *variable: SvgElement*\n\nDefined at line 2',
    );
    expect(await hoverAt(source.replace('let holes', 'let <|>holes'))).toBe(
      '**holes** — *variable: array<SvgElement>*\n\nDefined at line 3',
    );
    expect(await hoverAt(source.replace('plate.querySelector(', 'plate.<|>querySelector('))).toBe(
      '**querySelector** — *SvgDocument method*\n\nquerySelector(selector) — The first element the selector matches, or null: a name, #id, .class, [attribute], with spaces, > and commas',
    );
    expect(await hoverAt(source.replace('el.boundingBox', 'el.<|>boundingBox'))).toBe(
      '**boundingBox** — *SvgElement method*\n\nboundingBox() — The box around what the element draws',
    );
  });
});

describe("completion after a dot: the file's and an element's members", () => {
  const DOCUMENT = ['viewBox', 'width', 'height', 'querySelector', 'querySelectorAll', 'toPathBlock', 'boundingBox'];
  const ELEMENT = [
    'tagName',
    'id',
    'classes',
    'styles',
    'computedStyles',
    'getAttribute',
    'toPathBlock',
    'boundingBox',
    'querySelector',
    'querySelectorAll',
  ];

  it('the file', async () => {
    expect(labels(await completionsAt(`${I}plate.<|>`))).toEqual(DOCUMENT);
    expect(labels(await completionsAt(`${I}plate.q<|>`))).toEqual(['querySelector', 'querySelectorAll']);
    // With no files at all: the type comes from the import's extension.
    const source = `${I}plate.`;
    const doc = new StringTextDocument(source);
    expect(labels(getCompletions(doc, doc.positionAt(source.length)))).toEqual(DOCUMENT);
  });

  it.each([
    ['a name that holds an element', `let el = plate.querySelector("#cuts");\nel.<|>`],
    ['a query, straight after it', `plate.querySelector("#cuts").<|>`],
    ['a query inside an element', `let el = plate.querySelector("#cuts");\nel.querySelector("rect").<|>`],
    ['a loop over a list of elements', `for (hole in plate.querySelectorAll(".hole")) {\n  hole.<|>\n}`],
    ['an item of a list', `let holes = plate.querySelectorAll(".hole");\nholes[0].<|>`],
    ["a block's parameter", `let shapes = plate.querySelectorAll(".hole").map {|hole| return hole.<|>; };`],
    [
      'an item of a filtered list',
      `let all = plate.querySelectorAll("circle");\nlet big = all.filter {|c| return c.tagName == "circle"; };\nlet first = big[0];\nfirst.<|>`,
    ],
    [
      'a loop over a sorted, sliced list',
      `let all = plate.querySelectorAll("circle");\nfor (c in all.slice(0, 1).reverse()) {\n  c.<|>\n}`,
    ],
  ])('an element: %s', async (_name, body) => {
    expect(labels(await completionsAt(`${I}${body}`))).toEqual(ELEMENT);
  });

  it("what a member gives is that member's type, not an element", async () => {
    expect(labels(await completionsAt(`${I}plate.viewBox.<|>`))).toEqual(['x', 'y', 'width', 'height']);
    expect(labels(await completionsAt(`${I}plate.querySelector("#cuts").toPathBlock().<|>`))).toContain('drawTo');
    expect(labels(await completionsAt(`${I}plate.querySelector("#cuts").boundingBox().<|>`))).toEqual([
      'x',
      'y',
      'width',
      'height',
    ]);
  });
});

describe('completion inside querySelector("…") (docs/svg-import.md "In the editor")', () => {
  const B = 'import board from "./art/board.svg";\n';
  const ALL = ["[id='Frame 1']", '#outline', "[id='tab.left']", '.layer', '.cut', '.thick', '.hole', '.big'];

  it.each([
    ["nothing typed: the ids, then the classes, each in the file's order", 'board.querySelector("<|>");', ALL],
    ['after #: ids', 'board.querySelector("#<|>");', ["[id='Frame 1']", '#outline', "[id='tab.left']"]],
    ['after #, narrowed by what is typed, in any case', 'board.querySelector("#OUT<|>");', ['#outline']],
    ['after a dot: classes', 'board.querySelector(".<|>");', ['.layer', '.cut', '.thick', '.hole', '.big']],
    ['a later part of a selector', 'board.querySelector("#outline .h<|>");', ['.hole']],
    ['after >, a comma or a space', 'board.querySelectorAll("g > .cut, <|>");', ALL],
    ['a class joined to a name', 'board.querySelectorAll("rect.t<|>");', ['.thick']],
    ['querySelectorAll, with a space before the quote', 'board.querySelectorAll( "#o<|>");', ['#outline']],
    ["an element's name being typed: nothing of the file's", 'board.querySelector("rec<|>");', []],
    ['inside [ ]: nothing', 'board.querySelector("[i<|>");', []],
    ['after a closed [ ]: again', 'board.querySelector("[id] .b<|>");', ['.big']],
  ])('%s', async (_name, body, expected) => {
    expect(labels(await completionsAt(`${B}${body}`))).toEqual(expected);
  });

  it('follows the receiver back to its file', async () => {
    const cases = [
      `let el = board.querySelector("g");\nel.querySelector("#o<|>");`,
      `board.querySelector("g").querySelectorAll("#o<|>");`,
      `for (el in board.querySelectorAll("g")) {\n  el.querySelector("#o<|>");\n}`,
      `let groups = board.querySelectorAll("g");\ngroups[0].querySelector("#o<|>");`,
      `let cuts = board.querySelectorAll(".cut").filter {|c| return c.tagName == "rect"; };\ncuts[0].querySelector("#o<|>");`,
      `let found = board.querySelectorAll("g").map {|g| return g.querySelector("#o<|>"); };`,
    ];
    for (const body of cases) expect(labels(await completionsAt(`${B}${body}`)), body).toEqual(['#outline']);
    // Two files: each receiver's own.
    const both = `${I}${B}plate.querySelector("#<|>");\nboard.querySelector("#");`;
    expect(labels(await completionsAt(both))).toEqual(['#cuts', '#outline']);
  });

  it('an item replaces what is typed of it, and says what it is, as the file’s view does (mockup 2a)', async () => {
    const [item] = await completionsAt(`${B}board.querySelector("g #ou<|>");`);
    expect(item).toMatchObject({
      label: '#outline',
      kind: 'constant',
      detail: 'rect',
      // `#ou`, and not the `g ` before it.
      range: { start: { line: 1, character: 23 }, end: { line: 1, character: 26 } },
    });
    const all = await completionsAt(`${B}board.querySelector("<|>");`);
    expect(all.map((c) => `${c.label} ${c.detail}`)).toEqual([
      "[id='Frame 1'] group · 3 shapes",
      '#outline rect',
      "[id='tab.left'] path",
      '.layer 1 group',
      // A rect and a path share `cut`: a mix.
      '.cut 2 elements',
      '.thick 1 rect',
      '.hole 1 circle',
      '.big 1 circle',
    ]);
    // The mockup's file, in the mockup's order and words.
    const plate = await completionsAt(`${I}plate.querySelector("#<|>");`);
    expect(plate.map((c) => `${c.label} ${c.detail}`)).toEqual(['#cuts group · 3 shapes', '#outline rect']);
  });

  it("keeps the file's order in an editor that sorts by the text, and in one that ranks in two digits", async () => {
    const ids = Array.from(
      { length: 60 },
      (_, i) => `<path id="${String.fromCharCode(122 - (i % 26))}${i}" class="c${59 - i}" d="M0 0"/>`,
    );
    const files = { '/art/many.svg': `<svg ${SVG}>${ids.join('')}</svg>` };
    const items = await completionsAt('import art from "./art/many.svg";\nart.querySelector("<|>");', files);
    expect(items).toHaveLength(120);
    // By the text (VS Code): exactly the file's order, ids then classes.
    const byText = [...items].sort((a, b) => (a.sortText < b.sortText ? -1 : 1)).map((item) => item.label);
    expect(byText).toEqual(items.map((item) => item.label));
    expect(byText.slice(0, 3)).toEqual(['#z0', '#y1', '#x2']);
    expect(byText[60]).toBe('.c59');
    // By rank (the playground's editor reads the first two digits as a rank): every id before
    // every class, and the first 40 of each in the file's order.
    const rank = (item: (typeof items)[number]): number => Number(item.sortText.slice(0, 2));
    expect(items.slice(0, 41).map(rank)).toEqual(Array.from({ length: 41 }, (_, i) => 9 + i));
    expect(Math.max(...items.slice(0, 60).map(rank))).toBeLessThan(Math.min(...items.slice(60).map(rank)));
    expect(items.every((item) => /^\d{2}\d{6}$/.test(item.sortText))).toBe(true);
  });

  it("an id that can't follow # is written as an attribute, in the quote the string doesn't use", async () => {
    const [frame] = await completionsAt(`${B}board.querySelector("#<|>");`);
    // What's typed (`#Fra`) is matched against the id; the item replaces it.
    expect(frame).toMatchObject({ label: "[id='Frame 1']", filterText: '#Frame 1' });
    expect(labels(await completionsAt(`${B}board.querySelector('#f<|>');`))).toEqual(['[id="Frame 1"]']);
    // An id with a quote or a backslash in it has no plain way to be written: not offered.
    const odd = { '/art/odd.svg': `<svg ${SVG}><g id="it's"/><g id='say "hi"'/><g id="ok"/></svg>` };
    expect(labels(await completionsAt(`import odd from "./art/odd.svg";\nodd.querySelector("<|>");`, odd))).toEqual([
      '#ok',
    ]);
  });

  it('every item, used as the selector, finds something in its file', async () => {
    const document = new SvgDocument(BOARD);
    for (const item of await completionsAt(`${B}board.querySelector("<|>");`)) {
      expect(selectAll(document.root, parseSelector(item.label)).length, item.label).toBeGreaterThan(0);
    }
  });

  it("isn't offered where the receiver isn't from an SVG file", async () => {
    const other = await completionsAt(`${I}let other = { querySelector: 1 };\nlog(other.querySelector("<|>"));`);
    expect(labels(other)).not.toContain('#cuts');
    const data = await completionsAt(`import sizes from "./data/sizes.json";\nsizes.querySelector("<|>");`);
    expect(labels(data).some((label) => label.startsWith('#'))).toBe(false);
    // A member's value isn't an element: `plate.viewBox` has no selectors.
    expect(labels(await completionsAt(`${I}plate.viewBox.querySelector("<|>");`))).not.toContain('#cuts');
    // After the string is closed, completion is the code's again.
    expect(labels(await completionsAt(`${I}plate.querySelector("#cuts").<|>`))).toContain('toPathBlock');
  });
});

describe('a selector that matches nothing is underlined (docs/svg-import.md "In the editor")', () => {
  it("in the docs' words, at the name, as a warning", async () => {
    const message = 'art/plate.svg has no element with the id outlne. Did you mean outline?';
    expect(PAGE).toContain(`\`${message}\``);
    expect(await underlines(`${I}let el = plate.querySelector("#outlne");\n`)).toEqual([
      `2:31-38 warning ${message} «#outlne»`,
    ]);
  });

  it.each([
    [
      'a class, among the parts of a longer selector',
      'let holes = plate.querySelectorAll("#cuts .hol, rect");',
      ['2:43-47 warning art/plate.svg has no element with the class hol. Did you mean hole? «.hol»'],
    ],
    [
      'ids are matched by their exact letters',
      "let el = plate.querySelector('#Outline');",
      ['2:31-39 warning art/plate.svg has no element with the id Outline. Did you mean outline? «#Outline»'],
    ],
    [
      'nothing near: no suggestion',
      'let el = plate.querySelector("rect.nowhere");',
      ['2:35-43 warning art/plate.svg has no element with the class nowhere. «.nowhere»'],
    ],
    [
      'each missing name once, however often it is written',
      'let el = plate.querySelector("#a .hole, #a > rect");',
      ['2:31-33 warning art/plate.svg has no element with the id a. «#a»'],
    ],
    [
      'a query inside an element is checked against the whole file',
      'let cuts = plate.querySelector("#cuts");\nlet el = cuts.querySelector("#outlne");',
      ['3:30-37 warning art/plate.svg has no element with the id outlne. Did you mean outline? «#outlne»'],
    ],
    [
      'through a loop',
      'for (g in plate.querySelectorAll("g")) {\n  let h = g.querySelector(".holes");\n}',
      ['3:28-34 warning art/plate.svg has no element with the class holes. Did you mean hole? «.holes»'],
    ],
  ])('%s', async (_name, body, expected) => {
    expect(await underlines(`${I}${body}\n`)).toEqual(expected);
  });

  it.each([
    ['names the file has', 'let el = plate.querySelector("#cuts > #outline, .hole");'],
    [
      'an element name or an attribute, which the summary does not hold',
      'let el = plate.querySelector("ellipse[data-name]");',
    ],
    ['a string with an escape', 'let el = plate.querySelector("#out\\\\lne");'],
    ['a selector built from parts', 'let id = "outlne";\nlet el = plate.querySelector(`#${id}`);'],
    ['a name passed in', 'let which = "#outlne";\nlet el = plate.querySelector(which);'],
    ['a receiver that is not from an SVG file', 'let other = [1];\nlet el = other.querySelector;'],
    ['an id only written as an attribute', 'let el = plate.querySelector("[id=nope]");'],
  ])('nothing for %s', async (_name, body) => {
    expect((await underlines(`${I}${body}\n`)).filter((line) => line.includes('has no element'))).toEqual([]);
  });

  it("a selector Pathogen doesn't read gets the compile's message, and no second underline", async () => {
    expect(await underlines(`${I}let el = plate.querySelector("#nope:hover");\n`)).toEqual([
      '2:10-45 error querySelector("#nope:hover"): :hover isn\'t supported. Selectors take names, #ids, .classes, [attributes], spaces, > and commas. «plate.querySelector("#nope:hover");»',
    ]);
  });

  it('is only a warning: the program compiles, and the query gives null', async () => {
    const source = `${I}let el = plate.querySelector("#outlne");\nlog(el);\n`;
    const result = compile(source, { modules: await graphFor(source) });
    expect(result.logs[0].parts.map((part) => part.value)).toEqual(['null']);
  });

  it("a file with ids Figma's way: an id with a space is found as an attribute, and a dotted id needs its escape", async () => {
    const B = 'import board from "./art/board.svg";\n';
    expect(await underlines(`${B}let a = board.querySelector("[id='Frame 1'] > .cut");\n`)).toEqual([]);
    // `#tab.left` reads as the id `tab` with the class `left`: neither is in the file.
    expect(await underlines(`${B}let b = board.querySelector("#tab.left");\n`)).toEqual([
      '2:30-34 warning art/board.svg has no element with the id tab. «#tab»',
      '2:34-39 warning art/board.svg has no element with the class left. «.left»',
    ]);
  });

  it('the underline is where the name is written, not where the same text sits in an attribute or a longer name', async () => {
    expect(await underlines(`${I}let a = plate.querySelector('[href="#a"] #a, #ab #a');\n`)).toEqual([
      // After the attribute, and not the start of `#ab`.
      '2:42-44 warning art/plate.svg has no element with the id a. «#a»',
      '2:46-49 warning art/plate.svg has no element with the id ab. «#ab»',
    ]);
    // A name only inside an attribute's value is no name at all.
    expect(await underlines(`${I}let b = plate.querySelector('[href="#nope.gone"]');\n`)).toEqual([]);
  });
});

describe('the receiver of a query, read back from its dot', () => {
  const MISS = 'warning art/plate.svg has no element with the id outlne. Did you mean outline?';

  it('a chain broken across lines, one call to a line', async () => {
    const source = `${I}let el = plate\n  .querySelector("#cuts")\n  .querySelector("#outlne");\n`;
    expect(await underlines(source)).toEqual([`4:19-26 ${MISS} «#outlne»`]);
    const typing = `${I}let el = plate\n  .querySelectorAll("g")\n  .filter {|g| return g.id == "cuts"; }[0]\n`;
    expect(
      labels(await completionsAt(`${I}let el = plate\n  .querySelector("#cuts")\n  .querySelector("#o<|>");`)),
    ).toEqual(['#outline']);
    // A block in the chain isn't followed: nothing is said, rightly or wrongly.
    expect(await underlines(`${typing}  .querySelector("#outlne");\n`.replace('[0]\n', '[0]'))).toEqual([]);
  });

  it('quoted text in the calls before it, with brackets, the other quote and an escaped quote inside', async () => {
    const cases = [
      `plate.querySelector("g[id='cuts']").querySelector("#outlne");`,
      `plate.querySelectorAll('g, [data-name="a) b"]')[0].querySelector("#outlne");`,
      `plate.querySelector("[data-name=\\"a ( b\\"], #cuts").querySelector("#outlne");`,
    ];
    for (const body of cases) {
      const found = await underlines(`${I}let el = ${body}\n`);
      expect(
        found.map((line) => line.replace(/^\d+:\d+-\d+ /, '')),
        body,
      ).toEqual([`${MISS} «#outlne»`]);
    }
  });

  it('after a condition or inside a call, the receiver is the name alone', async () => {
    expect(await underlines(`${I}if (plate.viewBox) { log(plate.querySelector("#outlne")); }\n`)).toEqual([
      `2:47-54 ${MISS} «#outlne»`,
    ]);
  });

  it("an apostrophe in a comment above doesn't stop it, or send it to the top of the file", async () => {
    // 60,000 lines of comment with apostrophes, then a query whose arguments hold one too.
    const comment = "// it's a comment, isn't it\n".repeat(60_000);
    const source = `${I}${comment}let el = plate.querySelectorAll("g")[0].querySelector("#outlne");\nlet odd = plate.querySelector("g")\n  // don't mind me\n  .querySelector("#outlne");\n`;
    const { graph } = await resolveModules(source, { host: memoryHost(FILES), entry: '/main.pathogen' });
    const tree = parser.parse(source);
    const doc = new StringTextDocument(source);
    const start = performance.now();
    const found = svgSelectorDiagnostics(tree, source, doc, graph);
    // Each receiver is read within its own 2,000 characters: milliseconds, not a walk of 1.7 MB per query.
    expect(performance.now() - start).toBeLessThan(2000);
    // The first is found. The second has a comment inside its chain, which isn't read through: no underline.
    expect(found.map((d) => d.message)).toEqual([MISS.replace('warning ', '')]);
  });

  it.each([
    ['plate', 'Identifier'],
    ['plate.querySelector("#cuts")', 'MethodCallExpression'],
    ['shapes[0]', 'IndexExpression'],
    ['plate\n  .querySelectorAll("g")[1]\n  ', 'IndexExpression'],
    ['a.b["c d"].e(f(1, "x)"), [2])', 'MethodCallExpression'],
  ])('%s reads as one expression', (text, type) => {
    const source = `let before = 1;\nlog(${text}.querySelector("x"));`;
    const end = source.indexOf('.querySelector("x")');
    expect(receiverEndingAt(source, end)?.type).toBe(type);
  });

  it.each([
    ['nothing before the dot', 'let x = .querySelector("x");'],
    ['an unclosed bracket', 'let x = a)(.querySelector("x");'],
    ['an unclosed quote', 'let x = f(\'a).querySelector("x");'],
    // Read alone, `[1]` is a list and `(plate)` a name: neither is what was written.
    ['a bracket after a space', 'let x = shapes [1].querySelector("x");'],
    ['a call written with a space', 'let x = pick (plate).querySelector("x");'],
  ])('%s: no receiver', (_name, source) => {
    expect(receiverEndingAt(source, source.indexOf('.querySelector'))).toBeNull();
  });
});

describe('a program with very many misspelled selectors', () => {
  it('every one is underlined; the near name is looked for within a budget, and kept for the next pass', async () => {
    // 3,000 ids, 400 misspelled selectors: 1,200,000 comparisons to suggest for all, three times the budget.
    const ids = Array.from({ length: 3000 }, (_, i) => `part-${i}`);
    const many = `<svg ${SVG}>${ids.map((id) => `<path id="${id}" d="M0 0"/>`).join('')}</svg>`;
    const lines = Array.from({ length: 400 }, (_, i) => `let e${i} = art.querySelector("#prt-${i}");`);
    const source = `import art from "./art/many.svg";\n${lines.join('\n')}\n`;
    const { graph } = await resolveModules(source, {
      host: memoryHost({ '/art/many.svg': many }),
      entry: '/main.pathogen',
    });
    const doc = new StringTextDocument(source);
    const pass = (): string[] => svgSelectorDiagnostics(parser.parse(source), source, doc, graph).map((d) => d.message);
    const first = pass();
    expect(first).toHaveLength(400);
    expect(first[0]).toBe('art/many.svg has no element with the id prt-0. Did you mean part-0?');
    const suggested = (messages: string[]): number => messages.filter((m) => m.includes('Did you mean')).length;
    // 400,000 comparisons at 3,000 a name: 133 names.
    expect(suggested(first)).toBe(133);
    expect(first[399]).toBe('art/many.svg has no element with the id prt-399.');
    // The next passes go on from there, and then nothing is left to look for.
    expect(suggested(pass())).toBe(266);
    expect(suggested(pass())).toBe(399);
    expect(suggested(pass())).toBe(400);
    expect(pass()).toEqual(pass());
  });
});

describe('completion inside the import\'s quotes (docs/svg-import.md "In the editor")', () => {
  it("a name alone: the project's SVG files with its data files", async () => {
    const items = await completionsAt('import plate from "<|>";\n');
    // In the order an editor shows them: by each item's sort text.
    items.sort((a, b) => (a.sortText < b.sortText ? -1 : 1));
    expect(items.map((item) => [item.label, item.detail])).toEqual([
      ['./art/bare.svg', 'SVG file'],
      ['./art/board.svg', 'SVG file'],
      ['./art/plate.svg', 'SVG file'],
      ['./data/sizes.json', 'data file'],
    ]);
    expect(labels(await completionsAt('import plate from "./art/p<|>";\n'))).toEqual(['./art/plate.svg']);
  });

  it('braces and * as: modules only', async () => {
    expect(labels(await completionsAt('import { size } from "<|>";\n'))).toEqual(['./parts/kit.pathogen']);
    expect(labels(await completionsAt('import * as kit from "<|>";\n'))).toEqual(['./parts/kit.pathogen']);
  });
});

describe('real files', () => {
  const root = join(__dirname, 'fixtures', 'svg-import');
  const files = ['inkscape', 'illustrator', 'figma'].flatMap((tool) =>
    readdirSync(join(root, tool))
      .filter((name) => name.endsWith('.svg'))
      .map((name) => `${tool}/${name}`),
  );

  it.each(files)(
    '%s: hover reads, every offered selector finds something, and none of them is underlined',
    async (file) => {
      const text = readFileSync(join(root, file), 'utf8');
      const project = { '/art/file.svg': text };
      const hover = await hoverAt('import <|>art from "./art/file.svg";\n', project);
      expect(hover).toMatch(
        /^\*\*art\*\* — \*imported SVG file\*\n\nart\/file\.svg · (viewBox [-\d. ]+ · )?[\d,]+ shapes?( · ids: .+)?$/,
      );

      const items = await completionsAt('import art from "./art/file.svg";\nart.querySelector("<|>");', project);
      const document = new SvgDocument(text);
      const summary = summarizeSvg(document);
      // Everything the file has is offered, but for a name with no plain way to write it.
      expect(items.length).toBeLessThanOrEqual(summary.ids.length + summary.classes.length);
      // The file's own <svg> often has an id (Inkscape's `svg2`): a query on the file finds it too.
      for (const item of items) {
        const list = parseSelector(item.label);
        const found = matches(document.root, list) || selectAll(document.root, list, true).length === 1;
        expect(found, item.label).toBe(true);
      }
      // Written out as a program, the same selectors draw no underline.
      const lines = items
        .slice(0, 200)
        .map((item, i) => `let e${i} = art.querySelector(${JSON.stringify(item.label)});`);
      const source = `import art from "./art/file.svg";\n${lines.join('\n')}\n`;
      expect((await underlines(source, project)).filter((line) => line.includes('has no element'))).toEqual([]);
    },
  );
});

describe('two changes to the shared engine, which every type gains', () => {
  const POINT = ['x', 'y', 'translate', 'rotate', 'distanceTo', 'angleTo'];
  const complete = (source: string): string[] => {
    const doc = new StringTextDocument(source);
    return labels(getCompletions(doc, doc.positionAt(source.length)));
  };

  it("a property's own members: `grid.origin.` is a point", () => {
    const grid = 'let grid = Grid({ rows: 2, cols: 2, xDim: 10, yDim: 10 });\n';
    expect(complete(`${grid}grid.origin.`).slice(0, 6)).toEqual(POINT);
    // A property that is a number has no members: the general list, as before.
    expect(complete(`${grid}grid.rows.`)).toContain('let');
    // The cases written out by hand come first, unchanged.
    expect(complete('ctx.position.').slice(0, 6)).toEqual(POINT);
    expect(complete("define PathLayer('a') #{ stroke: red; };\nlet l = layer('a');\nl.ctx.")).toEqual([
      'position',
      'start',
      'heading',
      'tangentAngle',
      'transform',
      'commands',
    ]);
  });

  it('a list filtered, sliced, sorted or reversed keeps what its items are', () => {
    const points = 'let xs = [Point(1, 2), Point(3, 4)];\n';
    expect(complete(`${points}let near = xs.filter {|p| return p.x > 1; };\nfor (q in near) { q.`).slice(0, 6)).toEqual(
      POINT,
    );
    expect(complete(`${points}let back = xs.slice(0, 1).reverse();\nback[0].`).slice(0, 6)).toEqual(POINT);
    // Numbers have no members, sorted or not.
    expect(
      complete('let ns = [3, 1, 2];\nlet sorted = ns.sort {|a, b| return a - b; };\nfor (n in sorted) { n.'),
    ).toContain('let');
    // `map` makes new items: what they are isn't the list's to say.
    expect(complete(`${points}let made = xs.map {|p| return p.x; };\nfor (m in made) { m.`)).toContain('let');
  });
});

describe('typing: every position of a program answers', () => {
  it('hover, completion and the underlines never throw, at any cursor and any cut of the text', async () => {
    const source = `${I}let cuts = plate.querySelector("#cuts > .hole, #outlne");
for (hole in cuts.querySelectorAll('.hol')) {
  hole.toPathBlock().drawTo(0, 0);
}
let big = plate.querySelectorAll("circle").filter {|c| return c.getAttribute("r") == "4"; };
`;
    const graph = await graphFor(source);
    const doc = new StringTextDocument(source);
    for (let offset = 0; offset <= source.length; offset++) {
      const position = doc.positionAt(offset);
      expect(() => getHoverInfo(doc, position, { modules: graph }), `hover @${offset}`).not.toThrow();
      expect(() => getCompletions(doc, position, { modules: graph }), `completion @${offset}`).not.toThrow();
      // The text as it is while being typed: cut at each character.
      const cut = new StringTextDocument(source.slice(0, offset));
      expect(() => getDiagnostics(cut, { modules: graph }), `diagnostics, cut @${offset}`).not.toThrow();
      expect(() => getCompletions(cut, position, { modules: graph }), `completion, cut @${offset}`).not.toThrow();
    }
  });
});
