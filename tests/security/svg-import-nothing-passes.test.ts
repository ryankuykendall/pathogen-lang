/**
 * @vitest-environment jsdom
 *
 * Security: nothing passes through an SVG import (note 118's gate; docs/
 * security.md "An imported SVG file is read, never passed through";
 * docs/svg-import.md "What isn't read": "Nothing from the file is copied into
 * your SVG").
 *
 * The file is tests/fixtures/svg-hostile/everything.svg: every way an SVG
 * file can run code or reach out of itself, each address under
 * attacker.example. A program uses every member of the import on it, and its
 * compiled SVG is read both ways it is drawn: as the text the CLI writes, and
 * as the page's elements (the playground's and VS Code's `mountInto`).
 *
 * The browser's side (does a browser, shown this file's own markup or its
 * picture, reach out or run anything) is scripts/security-browser-audit.ts.
 */
/* eslint-disable no-script-url -- the test's subject: `javascript:` here is text a hostile file holds, read and never run */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildSvgTree, compile, generateSvg, mountInto } from '../../src';
import { resolveEditorModules } from '../../src/node';

const HOSTILE = readFileSync(join(__dirname, '..', 'fixtures', 'svg-hostile', 'everything.svg'), 'utf8');
const HEAD = 'import evil from "./art/evil.svg";\n';

let project = '';
beforeAll(() => {
  mkdirSync(join(__dirname, '..', 'tmp'), { recursive: true });
  project = mkdtempSync(join(__dirname, '..', 'tmp', 'svg-hostile-'));
  mkdirSync(join(project, 'art'));
  writeFileSync(join(project, 'pathogen.json'), '{}\n');
  writeFileSync(join(project, 'art', 'evil.svg'), HOSTILE);
});
afterAll(() => rmSync(project, { recursive: true, force: true }));

/** Compile a program that imports the file, read from a real folder as the CLI reads it. */
async function run(body: string): Promise<ReturnType<typeof compile>> {
  const source = `${HEAD}${body}`;
  const main = join(project, 'main.pathogen');
  const modules = await resolveEditorModules(main, source, () => undefined);
  expect(modules.errors).toEqual([]);
  return compile(source, { modules: modules.graph });
}
/** What a program logs, each line's values as text. */
const logged = (result: ReturnType<typeof compile>): string[][] =>
  (result.logs ?? []).map((line) => line.parts.map((part) => String(part.value)));

/** Every way out of the file, and every trace of its code: none may be in what a program draws. */
const FORBIDDEN = [
  'attacker.example',
  'javascript:',
  '__svgScriptRan',
  '<script',
  'foreignObject',
  '<iframe',
  '<image',
  '<use',
  '<a ',
  '<animate',
  '<set',
  '@import',
  '@font-face',
  'url(',
  'onload',
  'onclick',
  'onerror',
  'onbegin',
  'xlink',
];

describe('the fixture holds what it should', () => {
  it('every way out is in the file, so its absence from the output means something', () => {
    for (const word of FORBIDDEN) expect([word, HOSTILE.includes(word)]).toEqual([word, true]);
  });
});

describe('what the import gives of a hostile file', () => {
  it('no selector finds what was dropped as the file was read; what is kept has no link out and no handler', async () => {
    const names = ['script', 'foreignObject', 'body', 'img', 'iframe', 'animate', 'set', 'a', 'image', 'use', 'rect'];
    const result = await run(
      names.map((name) => `log("${name}", evil.querySelectorAll("${name}").length);`).join('\n'),
    );
    expect(logged(result)).toEqual([
      // Dropped: scripts, <foreignObject> and the page inside it, animation.
      ['script', '0'],
      ['foreignObject', '0'],
      ['body', '0'],
      ['img', '0'],
      ['iframe', '0'],
      ['animate', '0'],
      ['set', '0'],
      // Kept as elements, with what points out of the file gone from them (below).
      ['a', '1'],
      ['image', '1'],
      ['use', '1'],
      ['rect', '1'],
    ]);
  });

  it('event attributes and links out of the file read as null; text stays text', async () => {
    const result = await run(
      [
        'let link = evil.querySelector("a");',
        'let linked = evil.querySelector("#linked");',
        'let named = evil.querySelector("#named");',
        'log(evil.querySelector("svg").getAttribute("onload"));',
        'log(link.getAttribute("href"), link.getAttribute("xlink:href"));',
        'log(linked.getAttribute("onclick"));',
        'log(evil.querySelector("#picture").getAttribute("href"), evil.querySelector("#picture").getAttribute("xlink:href"));',
        'log(evil.querySelector("#sprite").getAttribute("href"));',
        // An attribute that isn't a link or a handler is the file's text, whatever it says.
        'log(named.getAttribute("data-note"));',
        'log(named.getAttribute("stroke"));',
        'log(linked.getAttribute("style"), linked.classes, linked.tagName, linked.id);',
      ].join('\n'),
    );
    expect(logged(result)).toEqual([
      ['null'],
      ['null', 'null'],
      ['null'],
      ['null', 'null'],
      ['null'],
      ["<script>window.top.__svgScriptRan = 'note'</script>"],
      ['javascript:alert(7)'],
      ['stroke-width: 2', '[leak]', 'rect', 'linked'],
    ]);
  });

  it('el.styles never holds a way out: an outside url() reads as none, and a javascript: paint is an error', async () => {
    // .leak { fill: url(https://attacker.example/fill.png) }: no paint of the file's own, so none.
    const drawn = await run(
      'let part = PathLayer("part");\npart << evil.querySelector("#linked").styles;\npart.apply {\n  evil.querySelector("#linked").toPathBlock().drawTo(0, 0);\n}\n',
    );
    expect(generateSvg(drawn)).toContain(
      '<path data-layer-name="part" id="part" d="M 0 0 m 10 10 h 30 v 20 h -30 z" fill="none" stroke="red" stroke-width="2"/>',
    );
    await expect(run('log(evil.querySelector("#named").styles);\n')).rejects.toThrow(
      `<path id="named"> at art/evil.svg line 21 has stroke: javascript:alert(7), which a style can't hold. el.computedStyles has it as written.`,
    );
  });

  it('el.computedStyles gives the file’s text, and putting it into a style is checked as a typed value is', async () => {
    const read = await run(
      'let paint = evil.querySelector("#named").computedStyles;\nlog(paint.stroke);\nlog(paint.fill);\n',
    );
    expect(logged(read)).toEqual([['javascript:alert(7)'], ['url(https://attacker.example/paint.svg#g)']]);
    const into = (property: string): string =>
      `let paint = evil.querySelector("#named").computedStyles;\nlet part = PathLayer('part') #{ ${property}: \${paint.${property}}; };\npart.apply {\n  M 0 0 L 1 1\n}\n`;
    await expect(run(into('stroke'))).rejects.toThrow(
      'Style value for "stroke" contains forbidden javascript: URI: "javascript:alert(7)".',
    );
    await expect(run(into('fill'))).rejects.toThrow('Style value for "fill" contains url(): only local fragment refs');
  });
});

describe('the compiled SVG of a program that uses every member', () => {
  // The document's seven members and the element's ten (docs/svg-import.md "The document", "An element").
  const EVERY_MEMBER = [
    'define ViewBox(evil.viewBox.x, evil.viewBox.y, evil.viewBox.width, evil.viewBox.height);',
    'evil.toPathBlock().drawTo(0, 0);',
    'let all = evil.boundingBox();',
    'rect(all.x, all.y, all.width, all.height);',
    'log(evil.width, evil.height);',
    'for ([shape, i] in evil.querySelectorAll("rect, circle")) {',
    '  let part = PathLayer(`part-${i}`);',
    '  part << shape.styles;',
    '  part.apply {',
    '    shape.toPathBlock().drawTo(0, 0);',
    '  }',
    '  let around = shape.boundingBox();',
    '  rect(around.x, around.y, around.width, around.height);',
    '  log(shape.tagName, shape.id, shape.classes, shape.getAttribute("onclick"), shape.computedStyles.fill);',
    '}',
    'let link = evil.querySelector("a");',
    'log(link.querySelector("rect").id, link.querySelectorAll("rect").length, link.getAttribute("href"));',
    '',
  ].join('\n');

  it('draws the file’s shapes: the rect, the line and the circle at its own radius, and nothing else', async () => {
    const result = await run(EVERY_MEMBER);
    const svg = generateSvg(result);
    // The whole file: the rect (30 by 20 at 10, 10), the path's line, and the circle of radius 8 (its
    // <animate to="40"> is dropped, so it is where its own attributes put it).
    expect(svg).toContain(
      'd="M 0 0 m 10 10 h 30 v 20 h -30 z m 40 40 l 30 30 m -2 -50 a 8 8 0 0 1 -16 0 a 8 8 0 0 1 16 0 z',
    );
    // Each shape in its own paint, with nothing of an outside address in it.
    expect(svg).toContain(
      'data-layer-name="part-0" id="part-0" d="M 0 0 m 10 10 h 30 v 20 h -30 z" fill="none" stroke="red" stroke-width="2"',
    );
    expect(svg).toContain(
      'data-layer-name="part-1" id="part-1" d="M 0 0 m 78 30 a 8 8 0 0 1 -16 0 a 8 8 0 0 1 16 0 z" fill="teal" stroke="none" stroke-width="1"',
    );
    // What the program read is the file's text, in its log and nowhere in the drawing.
    expect(logged(result)).toEqual([
      ['null', 'null'],
      ['rect', 'linked', '[leak]', 'null', 'url(https://attacker.example/fill.png)'],
      ['circle', 'dot', '[]', 'null', 'teal'],
      ['linked', '1', 'null'],
    ]);
  });

  it('as the text the CLI writes: none of the file’s ways out, and none of its code', async () => {
    const svg = generateSvg(await run(EVERY_MEMBER));
    for (const word of FORBIDDEN) expect([word, svg.includes(word)]).toEqual([word, false]);
    // Only the elements a drawing is made of.
    const names = new Set([...svg.matchAll(/<([A-Za-z][\w:-]*)/g)].map((m) => m[1]));
    expect([...names].sort()).toEqual(['path', 'svg']);
  });

  it('as the page’s elements (the playground’s and VS Code’s mount): the same', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    mountInto(host, buildSvgTree(await run(EVERY_MEMBER)));
    const elements = [...host.querySelectorAll('*')];
    expect([...new Set(elements.map((el) => el.localName))].sort()).toEqual(['path', 'svg']);
    const attributes = elements.flatMap((el) => [...el.attributes]);
    expect(attributes.filter((a) => a.name.toLowerCase().startsWith('on'))).toEqual([]);
    expect(attributes.filter((a) => a.name === 'href' || a.name.endsWith(':href'))).toEqual([]);
    for (const word of FORBIDDEN) expect([word, host.innerHTML.includes(word)]).toEqual([word, false]);
    host.remove();
  });

  it('text from the file put into a text layer is text: escaped in the SVG, never an element', async () => {
    const result = await run(
      'let named = evil.querySelector("#named");\ndefine TextLayer(\'words\') #{ font-size: 4; };\nlayer(\'words\').apply {\n  text(0, 50)`${named.getAttribute("data-note")}`\n}\n',
    );
    const svg = generateSvg(result);
    expect(svg).toContain(">&lt;script&gt;window.top.__svgScriptRan = 'note'&lt;/script&gt;</text>");
    expect(svg).not.toContain('<script');
    const host = document.createElement('div');
    document.body.appendChild(host);
    mountInto(host, buildSvgTree(result));
    expect(host.querySelector('script')).toBeNull();
    expect(host.querySelector('text')!.textContent).toBe("<script>window.top.__svgScriptRan = 'note'</script>");
    host.remove();
  });
});
