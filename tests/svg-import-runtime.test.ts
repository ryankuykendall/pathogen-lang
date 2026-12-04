/**
 * SVG import, step 3 (project-docs/modules/118-svg-import-build-plan.md): the
 * language. An `.svg` file imported by a name is a document value; its members
 * and its elements' are the docs' (docs/svg-import.md), and the page's
 * examples run word for word.
 */
import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { compile, getCompletions, getDiagnostics, getHoverInfo, StringTextDocument } from '../src';
import { formatModuleLoadError, graphForMessage, graphFromMessage, resolveModules } from '../src/host/load-modules';

import type { HostReadResult, ProjectFileHost } from '../src/host/types';

function memoryHost(files: Record<string, string | Uint8Array>): ProjectFileHost {
  return {
    projectLabel: '/Users/you/plates',
    readFile: async (path): Promise<HostReadResult> => {
      const file = files[path];
      if (file === undefined) return { ok: false, code: 'not-found', osPath: path };
      return { ok: true, bytes: typeof file === 'string' ? new TextEncoder().encode(file) : file };
    },
  };
}

async function compileWith(
  main: string,
  files: Record<string, string | Uint8Array>,
): Promise<ReturnType<typeof compile>> {
  const { graph, errors } = await resolveModules(main, { host: memoryHost(files), entry: '/main.pathogen' });
  expect(errors.map((e) => e.message)).toEqual([]);
  return compile(main, { modules: graph });
}

/** The error a program stops with, or a note that it didn't. */
async function errorOf(main: string, files: Record<string, string | Uint8Array>): Promise<string> {
  try {
    await compileWith(main, files);
    return 'no error';
  } catch (e) {
    return (e as Error).message;
  }
}

/** What the loader says of the imports, as the CLI prints it. */
async function loadErrorsOf(main: string, files: Record<string, string | Uint8Array>): Promise<string[]> {
  const { errors } = await resolveModules(main, { host: memoryHost(files), entry: '/main.pathogen' });
  return errors.map((error) => formatModuleLoadError(error, 'main.pathogen'));
}

async function logsOf(main: string, files: Record<string, string | Uint8Array>): Promise<string[]> {
  const result = await compileWith(main, files);
  return result.logs.map((entry) => entry.parts.map((part) => part.value).join(' '));
}

/** The docs page's files and examples, taken from the page itself. */
const PAGE = readFileSync('docs/svg-import.md', 'utf8');
const fenced = (lang: string): string[] =>
  [...PAGE.matchAll(new RegExp(`\`\`\`${lang}\\n([\\s\\S]*?)\`\`\``, 'g'))].map((m) => m[1]);
const [PLATE, LOGO] = fenced('xml');
const EXAMPLES = fenced('pathogen');
const FILES = { '/art/plate.svg': PLATE, '/art/logo.svg': LOGO };

describe("the page's own files", () => {
  it('are the two the examples import', () => {
    expect(PLATE).toContain('id="outline"');
    expect(LOGO).toContain('id="ring"');
    expect(EXAMPLES.length).toBe(8);
  });
});

describe("the docs page's examples, word for word", () => {
  it('the opening example draws the plate and its two holes, 10 in from the corner', async () => {
    const result = await compileWith(EXAMPLES[0], FILES);
    // Each shape is drawn from the file's (0, 0): a move there, then a move to the shape's first point.
    // The rounded outline starts past its first corner, (8, 0), moved by the group's (10, 10). Then four
    // sides and four corners of radius 8. The holes are circles of radius 4 at (30, 30) and (180, 30),
    // each two arcs from its rightmost point. Every number is the file's own.
    expect(result.layers[0].data).toBe(
      'M 0 0 m 18 10 l 174 0 a 8 8 0 0 1 8 8 l 0 84 a 8 8 0 0 1 -8 8 l -174 0 a 8 8 0 0 1 -8 -8 l 0 -84 a 8 8 0 0 1 8 -8 z ' +
        'M 0 0 m 34 30 a 4 4 0 0 1 -8 0 a 4 4 0 0 1 8 0 z ' +
        'M 0 0 m 184 30 a 4 4 0 0 1 -8 0 a 4 4 0 0 1 8 0 z',
    );
  });

  it('the document example draws every shape in the file, in a ViewBox taken from the file', async () => {
    const result = await compileWith(EXAMPLES[1], FILES);
    expect(result.viewBox).toEqual({ originX: 0, originY: 0, width: 210, height: 120 });
    // One PathBlock, so one move from (0, 0); then each shape's own move from where the last ended.
    expect(result.layers[0].data).toBe(
      'M 0 0 m 18 10 l 174 0 a 8 8 0 0 1 8 8 l 0 84 a 8 8 0 0 1 -8 8 l -174 0 a 8 8 0 0 1 -8 -8 l 0 -84 a 8 8 0 0 1 8 -8 z ' +
        'm 16 20 a 4 4 0 0 1 -8 0 a 4 4 0 0 1 8 0 z ' +
        'm 150 0 a 4 4 0 0 1 -8 0 a 4 4 0 0 1 8 0 z',
    );
  });

  it("the element example logs the group's circles and its box, as its comments say", async () => {
    expect(await logsOf(EXAMPLES[2], FILES)).toEqual(['2', '{x: 10, y: 10, width: 190, height: 100}']);
    expect(EXAMPLES[2]).toContain('// 2');
    expect(EXAMPLES[2]).toContain('// {x: 10, y: 10, width: 190, height: 100}');
  });

  it('the offset example draws the outline and a second line 3 inside it', async () => {
    const result = await compileWith(EXAMPLES[3], FILES);
    // Inside, for a rect that runs clockwise: every corner's radius is 5 where the outline's is 8,
    // and each side starts 3 further in.
    expect(result.layers[0].data).toBe(
      'M 0 0 m 18 10 l 174 0 a 8 8 0 0 1 8 8 l 0 84 a 8 8 0 0 1 -8 8 l -174 0 a 8 8 0 0 1 -8 -8 l 0 -84 a 8 8 0 0 1 8 -8 z ' +
        'M 0 0 m 18 13 l 174 0 a 5 5 0 0 1 5 5 l 0 84 a 5 5 0 0 1 -5 5 l -174 0 a 5 5 0 0 1 -5 -5 l 0 -84 a 5 5 0 0 1 5 -5 z',
    );
  });

  it("the style example gives a layer the mark's paint", async () => {
    const result = await compileWith(EXAMPLES[4], FILES);
    const mark = result.layers.find((layer) => layer.name === 'mark')!;
    expect(mark.styles).toEqual({ fill: '#1A6B5C', stroke: 'none', 'stroke-width': '2' });
    // A circle of radius 12 at (30, 30), in a group scaled by 2: radius 24 at (60, 60).
    expect(mark.data).toBe('M 0 0 m 84 60 a 24 24 0 0 1 -48 0 a 24 24 0 0 1 48 0 z');
  });

  it('the per-shape example draws each circle in a layer of its own, in its own paint', async () => {
    const result = await compileWith(EXAMPLES[5], FILES);
    const parts = result.layers.filter((layer) => layer.name.startsWith('part-'));
    expect(parts.map((layer) => layer.name)).toEqual(['part-0', 'part-1']);
    expect(parts[0].styles).toEqual({ fill: '#1A6B5C', stroke: 'none', 'stroke-width': '2' });
    // The ring is filled only by a gradient, which reads as none; its stroke of 1 is 2, as drawn.
    expect(parts[1].styles).toEqual({ fill: 'none', stroke: '#0B3B33', 'stroke-width': '2' });
    expect(parts[1].data).toBe('M 0 0 m 108 60 a 48 48 0 0 1 -96 0 a 48 48 0 0 1 96 0 z');
  });

  it('the computedStyles example logs what the file says, as its comments say', async () => {
    expect(await logsOf(EXAMPLES[6], FILES)).toEqual(['url(#fade)', '1']);
    expect(EXAMPLES[6]).toContain('// "url(#fade)"');
    expect(EXAMPLES[6]).toContain('// "1"');
  });

  it("the gradient example reads the gradient's tag, attribute and stops", async () => {
    expect(await logsOf(EXAMPLES[7], FILES)).toEqual(['linearGradient', '1', '0 #1A6B5C', '1 #7FD1B9']);
  });
});

// A file with one of each thing the Errors table names.
const SVG = 'xmlns="http://www.w3.org/2000/svg"';
const MISTAKES = `<svg ${SVG} width="210mm" height="120mm" viewBox="0 0 210 120">
  <g id="cuts" transform="translate(10 10)">
    <rect id="outline" width="190" height="100" rx="8"/>
    <circle class="hole" cx="20" cy="20" r="4"/>
    <circle class="hole big" cx="170" cy="20" r="4"/>
  </g>
  <text id="title" x="5" y="5">Plate</text>
  <path id="broken" d="M 10 10 L 10"/>
  <rect id="wide" width="50%" height="10"/>
  <circle id="ring" r="5" fill="var(--brand)" style="stroke-width: 2em"/>
  <circle id="themed" r="5" fill="var(--brand)"/>
</svg>`;
const I = 'import plate from "./art/plate.svg";\n';
const ONE = { '/art/plate.svg': MISTAKES };

describe("the docs' Errors table, through the language", () => {
  it.each([
    [
      'a selector Pathogen does not read',
      `${I}let x = plate.querySelector(".hole:first-child");`,
      'Line 2, col 9: querySelector(".hole:first-child"): :first-child isn\'t supported. Selectors take names, #ids, .classes, [attributes], spaces, > and commas.',
    ],
    [
      'toPathBlock() on the null of a selector that matched nothing',
      `${I}let x = plate.querySelector("#outlne").toPathBlock();`,
      'Line 2, col 9: querySelector("#outlne") matched nothing in art/plate.svg, so there\'s no element to read. Did you mean #outline?',
    ],
    [
      'the same through a name the null was put in',
      `${I}let el = plate.querySelector("#outlne");\nlet shape = el.toPathBlock();`,
      'Line 3, col 13: querySelector("#outlne") matched nothing in art/plate.svg, so there\'s no element to read. Did you mean #outline?',
    ],
    [
      'a property of that null, with no name near enough to suggest',
      `${I}let el = plate.querySelector("#nothing-like-it");\nlog(el.styles);`,
      'Line 3, col 5: querySelector("#nothing-like-it") matched nothing in art/plate.svg, so there\'s no element to read.',
    ],
    [
      'a class one letter out',
      `${I}plate.querySelector(".hol").toPathBlock();`,
      'Line 2, col 1: querySelector(".hol") matched nothing in art/plate.svg, so there\'s no element to read. Did you mean .hole?',
    ],
    [
      'toPathBlock() on text',
      `${I}plate.querySelector("#title").toPathBlock();`,
      'Line 2, col 1: <text id="title"> has no outline. In the tool that made art/plate.svg, convert the text to paths.',
    ],
    [
      'path data with a mistake',
      `${I}plate.querySelector("#broken").toPathBlock();`,
      'Line 2, col 1: art/plate.svg line 8: the path data of <path id="broken"> stops making sense at character 9 ("L 10"): L needs 2 numbers.',
    ],
    [
      'a length with no fixed size',
      `${I}plate.querySelector("#wide").toPathBlock();`,
      'Line 2, col 1: <rect id="wide"> at art/plate.svg line 9 has width="50%". Pathogen reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in.',
    ],
    [
      "the document's toPathBlock() stops on the first shape it can't read",
      `${I}plate.toPathBlock().drawTo(0, 0);`,
      'Line 2, col 1: art/plate.svg line 8: the path data of <path id="broken"> stops making sense at character 9 ("L 10"): L needs 2 numbers.',
    ],
    [
      'el.styles on such a length',
      `${I}log(plate.querySelector("#ring").styles);`,
      'Line 2, col 5: <circle id="ring"> at art/plate.svg line 10 has stroke-width: 2em. A style reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in. el.computedStyles has it as written.',
    ],
    [
      "el.styles on a value a style can't hold",
      `${I}log(plate.querySelector("#themed").styles);`,
      'Line 2, col 5: <circle id="themed"> at art/plate.svg line 11 has fill: var(--brand), which a style can\'t hold. el.computedStyles has it as written.',
    ],
    [
      'changing what is imported',
      `${I}plate.width = "5";`,
      'Line 2, col 1: Cannot change plate — it comes from art/plate.svg, and imported values are fixed.',
    ],
    [
      "changing an element's property",
      `${I}let el = plate.querySelector("#outline");\nel.id = "x";`,
      'Line 3, col 1: Cannot change el — it comes from art/plate.svg, and imported values are fixed.',
    ],
    [
      'changing an object the file gave',
      `${I}plate.viewBox.x = 5;`,
      'Line 2, col 1: Cannot change plate.viewBox — it comes from art/plate.svg, and imported values are fixed. Copy it first: { ...plate.viewBox }',
    ],
    [
      'changing a list the file gave',
      `${I}let names = plate.querySelector(".hole").classes;\nnames.push("x");`,
      'Line 3, col 1: Cannot change names — it comes from art/plate.svg, and imported values are fixed. Copy it first: [...names]',
    ],
    [
      'changing computedStyles',
      `${I}let paint = plate.querySelector(".hole").computedStyles;\npaint.fill = "red";`,
      'Line 3, col 1: Cannot change paint — it comes from art/plate.svg, and imported values are fixed. Copy it first: { ...paint }',
    ],
    [
      'giving the name a new value',
      `${I}plate = 5;`,
      'Parse error at line 2, column 1: Cannot assign to plate — it is imported from art/plate.svg. Declare your own with let if it needs to change',
    ],
  ])('%s', async (_name, main, message) => {
    expect(await errorOf(main, ONE)).toBe(message);
  });

  it('a name that is given something else forgets the selector', async () => {
    // Blaming a selector for a null that came from somewhere else would send the reader the wrong way.
    const main = `${I}let el = plate.querySelector("#outlne");\nel = null;\nel.toPathBlock();`;
    expect(await errorOf(main, ONE)).toBe("Line 4, col 1: Cannot call method 'toPathBlock' on non-array value");
  });

  it("what the file says is still readable where a style can't hold it", async () => {
    expect(await logsOf(`${I}log(plate.querySelector("#themed").computedStyles.fill);`, ONE)).toEqual(['var(--brand)']);
    expect(await logsOf(`${I}log(plate.querySelector("#ring").computedStyles['stroke-width']);`, ONE)).toEqual(['2em']);
  });

  it.each([
    [
      'braces on an SVG file',
      'import { outline } from "./art/plate.svg";',
      'main.pathogen:1:25: error: "./art/plate.svg" is an SVG file: import it by a name, as import plate from "./art/plate.svg";',
    ],
    [
      '* as on an SVG file',
      'import * as plate from "./art/plate.svg";',
      'main.pathogen:1:24: error: "./art/plate.svg" is an SVG file: import it by a name, as import plate from "./art/plate.svg";',
    ],
    [
      'hints on an SVG file',
      'import plate from "./art/plate.svg" with { header: false };',
      'main.pathogen:1:37: error: An SVG file takes no hints. Remove with { … } from this import.',
    ],
    [
      'no such file',
      'import plate from "./art/missing.svg";',
      'main.pathogen:1:19: error: import file "./art/missing.svg" was not found (looked for /art/missing.svg).',
    ],
    [
      'a file Pathogen does not import',
      'import plate from "./art/plate.png";',
      'main.pathogen:1:19: error: import path "./art/plate.png" isn\'t a file Pathogen can import. Imports read .pathogen modules, JSON files (.json, .geojson, .topojson, .fold), CSV files (.csv, .tsv) and SVG files (.svg).',
    ],
  ])('%s', async (_name, main, message) => {
    expect(await loadErrorsOf(main, ONE)).toEqual([message]);
  });

  it.each([
    [
      "a file that isn't SVG",
      '<html><body/></html>',
      "Error: art/plate.svg isn't an SVG file: its first element is <html>, not <svg>.\n  imported from main.pathogen line 1",
    ],
    [
      "a file that isn't well formed",
      `<svg ${SVG}>\n  <g>\n    <path d="M0 0">\n  </g>\n</svg>`,
      "Error: art/plate.svg line 4, col 3: </g> closes a <path> that's still open.\n  imported from main.pathogen line 1",
    ],
    [
      "an entity that isn't plain text",
      `<?xml version="1.0"?>\n<!DOCTYPE svg [\n<!ENTITY big "&a;">\n]>\n<svg ${SVG}/>`,
      'Error: art/plate.svg line 3: the entity "big" in this file\'s DOCTYPE isn\'t plain text, which is the only kind Pathogen reads. Save the file again as plain SVG.\n  imported from main.pathogen line 1',
    ],
    [
      'elements nested more than 100 deep',
      `<svg ${SVG}>${'\n<g>'.repeat(100)}${'</g>'.repeat(100)}</svg>`,
      "Error: art/plate.svg line 101: elements are nested more than 100 deep, which Pathogen doesn't read.\n  imported from main.pathogen line 1",
    ],
  ])('%s', async (_name, file, message) => {
    expect(await loadErrorsOf(I, { '/art/plate.svg': file })).toEqual([message]);
  });

  it("a file that isn't UTF-8", async () => {
    const bytes = new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0xff, 0xfe, 0x3e]);
    expect(await loadErrorsOf(I, { '/art/plate.svg': bytes })).toEqual([
      'main.pathogen:1:19: error: import file "./art/plate.svg" isn\'t UTF-8 text, so it can\'t be read. Save it as UTF-8.',
    ]);
  });

  it('a file over the limit says "an SVG file"', async () => {
    const big = `<svg ${SVG}>${' '.repeat(3_000_000)}</svg>`;
    const { errors } = await resolveModules(I, {
      host: memoryHost({ '/art/plate.svg': big }),
      entry: '/main.pathogen',
      maxDataBytes: 1024 * 1024,
    });
    expect(errors.map((e) => e.message)).toEqual([
      'import file "./art/plate.svg" is 2.9 MB, more than the 1 MB an SVG file can be. To read it anyway, pass --max-data-size=50 (in VS Code, the pathogen.maxDataSize setting).',
    ]);
  });
});

describe('the document and its elements as values', () => {
  it('print as the file names them', async () => {
    expect(
      await logsOf(
        `${I}log(plate);\nlog(plate.querySelector("#outline"));\nlog(plate.querySelector(".hole"));\nlog(plate.querySelector("svg"));\nlog(\`found \${plate.querySelector("#cuts")}\`);`,
        ONE,
      ),
    ).toEqual(['SVG file art/plate.svg', '<rect id="outline">', '<circle>', '<svg>', 'found <g id="cuts">']);
  });

  it("have the document's members", async () => {
    expect(await logsOf(`${I}log(plate.width, plate.height, plate.viewBox);`, ONE)).toEqual([
      '210mm 120mm {x: 0, y: 0, width: 210, height: 120}',
    ]);
    const bare = { '/art/plate.svg': `<svg ${SVG}><path d="M0 0L4 3"/></svg>` };
    // Neither a viewBox nor a size: no box of its own, and the docs point to boundingBox().
    expect(await logsOf(`${I}log(plate.width, plate.viewBox, plate.boundingBox());`, bare)).toEqual([
      'null null {x: 0, y: 0, width: 4, height: 3}',
    ]);
  });

  it("have an element's members", async () => {
    const main = `${I}let big = plate.querySelector(".big");
log(big.tagName, big.id, big.classes, big.getAttribute("cx"), big.getAttribute("nope"));
log(plate.querySelector("#cuts").id, plate.querySelector("#cuts").getAttribute("transform"));
log(big.boundingBox());`;
    expect(await logsOf(main, ONE)).toEqual([
      'circle null [hole, big] 170 null',
      'cuts translate(10 10)',
      '{x: 176, y: 26, width: 8, height: 8}',
    ]);
  });

  it('an element is equal to itself however it was found, and null is null', async () => {
    const main = `${I}let a = plate.querySelector("#outline");
let b = plate.querySelector("rect");
let inside = plate.querySelector("#cuts").querySelector("rect");
log(a == b, a == inside, a == plate.querySelector(".hole"), a == null, plate.querySelector("#no") == null);
if (plate.querySelector("#no") == null) { log("none"); }`;
    expect(await logsOf(main, ONE)).toEqual(['true true false false true', 'none']);
  });

  it("querySelectorAll gives a list to loop over, in the file's order, and the root can be found", async () => {
    const main = `${I}for (hole in plate.querySelectorAll(".hole")) { log(hole.getAttribute("cx")); }
log(plate.querySelectorAll("svg").length, plate.querySelectorAll("circle, #outline").length);
log(plate.querySelector("#cuts").querySelectorAll("g").length);`;
    expect(await logsOf(main, ONE)).toEqual(['20', '170', '1 5', '0']);
  });

  it("says what a member isn't, and what there is", async () => {
    const cases: [string, string][] = [
      [
        'log(plate.title);',
        "Line 2, col 5: Property 'title' does not exist on an SVG file. It has viewBox, width and height, and the methods querySelector, querySelectorAll, toPathBlock and boundingBox.",
      ],
      [
        'plate.getElementById("outline");',
        "Line 2, col 1: Unknown method 'getElementById' on an SVG file. It has querySelector, querySelectorAll, toPathBlock and boundingBox, and the properties viewBox, width and height.",
      ],
      ['log(plate.toPathBlock);', 'Line 2, col 5: toPathBlock is a method of an SVG file: call it, as toPathBlock(…).'],
      [
        'log(plate.viewBox());',
        'Line 2, col 5: viewBox is a property of an SVG file: read it without brackets, as viewBox.',
      ],
      [
        'plate.querySelector(5);',
        'Line 2, col 1: querySelector() takes a selector as text, as querySelector("#outline").',
      ],
      [
        'log(plate.querySelector("#outline").style);',
        "Line 2, col 5: Property 'style' does not exist on an SVG element. It has tagName, id, classes, styles and computedStyles, and the methods getAttribute, toPathBlock, boundingBox, querySelector and querySelectorAll.",
      ],
      ['plate.toPathBlock(1);', 'Line 2, col 1: toPathBlock() takes no arguments.'],
      [
        'plate.getAttribute("width");',
        "Line 2, col 1: Unknown method 'getAttribute' on an SVG file. It has querySelector, querySelectorAll, toPathBlock and boundingBox, and the properties viewBox, width and height.",
      ],
    ];
    for (const [line, message] of cases) expect(await errorOf(`${I}${line}`, ONE), line).toBe(message);
  });

  it('a module can import a file and export what it takes out of it', async () => {
    const result = await compileWith('import { outline } from "./parts.pathogen";\noutline.drawTo(0, 0);', {
      ...ONE,
      '/parts.pathogen':
        'module;\nimport plate from "./art/plate.svg";\nexport const outline = plate.querySelector("#outline").toPathBlock();\n',
    });
    expect(result.layers[0].data.startsWith('M 0 0 m 18 10 l 174 0 a 8 8 0 0 1 8 8')).toBe(true);
  });

  it('two files that import one SVG file hold the same document', async () => {
    const main = `import plate from "./art/plate.svg";\nimport { same } from "./parts.pathogen";\nlog(same(plate.querySelector("#outline")));`;
    expect(
      await logsOf(main, {
        ...ONE,
        '/parts.pathogen':
          'module;\nimport sheet from "./art/plate.svg";\nexport fn same(el) { return el == sheet.querySelector("#outline"); }\n',
      }),
    ).toEqual(['true']);
  });
});

describe("a null is blamed on a selector only when it is that selector's", () => {
  const GENERIC = "Cannot call method 'toPathBlock' on non-array value";
  const MISSED =
    'querySelector("#outlne") matched nothing in art/plate.svg, so there\'s no element to read. Did you mean #outline?';

  it.each([
    [
      'a parameter of the same name',
      `let none = plate.querySelector("#outlne");\nfn f(none) { return none.toPathBlock(); }\nf(null);`,
      `Line 3, col 21: ${GENERIC}`,
    ],
    [
      'a loop variable of the same name',
      `let s = plate.querySelector("#outlne");\nfor (s in [null]) { s.toPathBlock(); }`,
      `Line 3, col 21: ${GENERIC}`,
    ],
    [
      'the same name in another fn',
      `fn first() { let found = plate.querySelector("#outlne"); return 1; }\nfn second() { let found = null; return found.toPathBlock(); }\nfirst();\nsecond();`,
      `Line 3, col 40: ${GENERIC}`,
    ],
    [
      'a name given a null of its own afterwards',
      `let el = plate.querySelector("#outlne");\nel = null;\nel.toPathBlock();`,
      `Line 4, col 1: ${GENERIC}`,
    ],
  ])('not through %s', async (_name, body, message) => {
    expect(await errorOf(`${I}${body}`, ONE)).toBe(message);
  });

  it.each([
    ['a const', `const el = plate.querySelector("#outlne");\nel.toPathBlock();`, `Line 3, col 1: ${MISSED}`],
    [
      'a name read inside a fn that can see it',
      `let el = plate.querySelector("#outlne");\nfn draw() { return el.toPathBlock(); }\ndraw();`,
      `Line 3, col 20: ${MISSED}`,
    ],
    [
      'a name given a second miss',
      `let el = plate.querySelector("#cuts");\nel = plate.querySelector("#outlne");\nel.toPathBlock();`,
      `Line 4, col 1: ${MISSED}`,
    ],
  ])('but through %s', async (_name, body, message) => {
    expect(await errorOf(`${I}${body}`, ONE)).toBe(message);
  });
});

describe("the language's general operations on a file and its elements", () => {
  const EL = `${I}let el = plate.querySelector("#outline");\n`;

  it('a list of elements is a list: spread, filter, map, index', async () => {
    const main = `${EL}let all = [...plate.querySelectorAll(".hole"), el];
let circles = plate.querySelectorAll("#cuts rect, #cuts circle").filter {|s| return s.tagName == "circle"; };
let shapes = plate.querySelectorAll(".hole").map {|s| return s.toPathBlock(); };
log(all.length, all[2], circles.length, shapes.length);`;
    expect(await logsOf(main, ONE)).toEqual(['3 <rect id="outline"> 2 2']);
  });

  it('an element is true in an if, a miss is not, and both go into text', async () => {
    const main = `${EL}if (el) { log("found"); }
let none = plate.querySelector("#no");
if (none) { log("found"); } else { log("none"); }
log(\`\${el} in \${plate}\`, el != plate.querySelector("circle"), el != null);`;
    expect(await logsOf(main, ONE)).toEqual([
      'found',
      'none',
      '<rect id="outline"> in SVG file art/plate.svg true true',
    ]);
  });

  it("what a member gives back destructures; an element itself doesn't, and isn't looped over", async () => {
    expect(await logsOf(`${I}let { width, height } = plate.viewBox;\nlog(width, height);`, ONE)).toEqual(['210 120']);
    expect(await errorOf(`${EL}let { tagName } = el;`, ONE)).toBe(
      'Line 3: Cannot destructure non-object value with object pattern',
    );
    expect(await errorOf(`${EL}for (x in el) { log(x); }`, ONE)).toBe('Line 3: for-each requires an array or object');
    expect(await errorOf(`${EL}let copy = { ...el };`, ONE)).toBe('Line 3: Spread argument must be an object');
    expect(await errorOf(`${EL}log(el == 5);`, ONE)).toBe('Line 3: Binary operator == requires numeric operands');
  });

  it('a fn takes an element', async () => {
    const main = `${EL}fn area(e) { let b = e.boundingBox(); return b.width * b.height; }\nlog(area(el));`;
    expect(await logsOf(main, ONE)).toEqual(['19000']);
  });

  it("a module can export an element, its style and its classes, and they stay the file's", async () => {
    const kit =
      'module;\nimport plate from "./art/plate.svg";\nexport const el = plate.querySelector(".big");\nexport const paint = el.styles;\nexport const names = el.classes;\nexport const sheet = plate;\n';
    const files = { ...ONE, '/kit.pathogen': kit };
    expect(
      await logsOf(
        'import { el, names, sheet } from "./kit.pathogen";\nlog(el, names, sheet.querySelector("#outline"));',
        files,
      ),
    ).toEqual(['<circle> [hole, big] <rect id="outline">']);
    expect(await errorOf('import { names } from "./kit.pathogen";\nnames.push("x");', files)).toBe(
      'Line 2, col 1: Cannot change names — it comes from art/plate.svg, and imported values are fixed. Copy it first: [...names]',
    );
    expect(await errorOf('import { sheet } from "./kit.pathogen";\nsheet.width = 1;', files)).toBe(
      'Line 2, col 1: Cannot change sheet — it comes from art/plate.svg, and imported values are fixed.',
    );
    // A style is the program's own once it has it: merging over it makes a new one.
    const merged = await compileWith(
      "import { paint } from \"./kit.pathogen\";\nlet mine = paint << #{ stroke: red; };\ndefine PathLayer('a') mine;\nlayer('a').apply { M 0 0 L 1 1 }",
      files,
    );
    expect(merged.layers.find((layer) => layer.name === 'a')!.styles).toMatchObject({ fill: 'black', stroke: 'red' });
  });
});

describe('a graph posted to another thread', () => {
  it('carries an SVG file as its text, and the file is read there once per text', async () => {
    const main = `${I}let el = plate.querySelector("#outline");\nlog(el, plate.viewBox);\nel.toPathBlock().drawTo(0, 0);`;
    const { graph, errors } = await resolveModules(main, { host: memoryHost(ONE), entry: '/main.pathogen' });
    expect(errors).toEqual([]);
    const message = graphForMessage(graph);
    const posted = [...message.data!.values()];
    expect(posted.map((file) => [file.path, file.format, 'value' in file])).toEqual([['/art/plate.svg', 'svg', false]]);
    // The message is plain data: a document, with its tree and its caches, never crosses.
    const there = graphFromMessage(structuredClone(message), 'the worker');
    const here = compile(main, { modules: graph });
    const result = compile(main, { modules: there });
    expect(result.layers[0].data).toBe(here.layers[0].data);
    expect(result.logs[0].parts.map((part) => part.value)).toEqual([
      '<rect id="outline">',
      '{x: 0, y: 0, width: 210, height: 120}',
    ]);
    // The same text a second time is the same document, not read again.
    const again = graphFromMessage(structuredClone(message), 'the worker');
    expect(again.data!.get('/art/plate.svg')!.value).toBe(there.data!.get('/art/plate.svg')!.value);
  });
});

describe('the editors, before their own step of the build', () => {
  // The editors' hover, completion and underline for an SVG file come later
  // (project-docs/modules/118-svg-import-build-plan.md, step 4). Until then an
  // SVG import must not be described as data: its document read as a data
  // value has no kind, and hover said "art/plate.svg · false".
  it('hover on an SVG import names it and says nothing about a value; nothing is underlined', async () => {
    const source = `${I}let el = plate.querySelector("#outline");\nel.toPathBlock().drawTo(0, 0);\n`;
    const { graph, errors } = await resolveModules(source, { host: memoryHost(ONE), entry: '/main.pathogen' });
    const doc = new StringTextDocument(source);
    const options = { modules: graph };
    for (const position of [
      { line: 0, character: 9 },
      { line: 1, character: 11 },
    ]) {
      const hover = getHoverInfo(doc, position, options);
      expect(hover?.contents).toMatch(/^\*\*plate\*\*/);
      expect(hover?.contents).not.toMatch(/false|true|·/);
    }
    expect(getDiagnostics(doc, { modules: graph, loadErrors: errors })).toEqual([]);
    // Every position answers without throwing.
    for (let offset = 0; offset <= source.length; offset++) {
      const position = doc.positionAt(offset);
      expect(() => getHoverInfo(doc, position, options), `hover @${offset}`).not.toThrow();
      expect(() => getCompletions(doc, position, options), `completion @${offset}`).not.toThrow();
    }
  });
});

describe('real files, through the language', () => {
  const root = 'tests/fixtures/svg-import';
  const files = ['inkscape', 'illustrator', 'figma'].flatMap((tool) =>
    readdirSync(`${root}/${tool}`)
      .filter((name) => name.endsWith('.svg'))
      .map((name) => `${tool}/${name}`),
  );

  it.each(files)('%s: the whole file draws, and every shape gives its style', async (file) => {
    const source = readFileSync(`${root}/${file}`, 'utf8');
    const main = `import art from "./art/file.svg";
let box = art.viewBox;
define ViewBox(box.x, box.y, box.width, box.height);
art.toPathBlock().drawTo(0, 0);
let shapes = art.querySelectorAll("path, rect, circle, ellipse, line, polyline, polygon");
let styled = 0;
for (shape in shapes) {
  let paint = shape.styles;
  let written = shape.computedStyles;
  styled = styled + 1;
}
log(shapes.length, styled);`;
    const result = await compileWith(main, { '/art/file.svg': source });
    const [found, styled] = result.logs[0].parts.map((part) => Number(part.value));
    expect(found).toBeGreaterThan(0);
    expect(styled).toBe(found);
    expect(result.layers[0].data.startsWith('M 0 0 m ')).toBe(true);
    expect(result.layers[0].data).not.toMatch(/NaN|Infinity|undefined/);
  });
});
