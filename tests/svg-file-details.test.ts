/**
 * SVG import, step 6: what a workspace's SVG view shows of a file
 * (docs/workspace-files.md "SVG files": "a picture of it, its size and how
 * many shapes it has, the import line to copy, and each id and class as a
 * selector to copy"; mockups v1, screen 1a). The details come from the
 * worker, as a font's do: plain data, worked out from the file's text.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { SvgDocument } from '../src/svg-file/document';
import { matches, parseSelector, selectAll } from '../src/svg-file/selectors';
import { readSvgDetails, SVG_VIEW_NAMES, svgDetailsOf } from '../src/svg-file/summary';
import { answerSvgDetails } from '../src/svg-request';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';

/** The file the mockup shows (project-docs/modules/mockups-svg-v1/shoot.ts). */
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

describe("an SVG file's details, for its view", () => {
  it("the mockup's file: its size, its shapes by kind, and each id and class with what it is", () => {
    expect(svgDetailsOf(new SvgDocument(MOCKUP))).toEqual({
      viewBox: { x: 0, y: 0, width: 210, height: 120 },
      shapes: 7,
      ids: ['cuts', 'outline', 'logo', 'mark', 'hub'],
      idTags: ['g', 'rect', 'g', 'path', 'circle'],
      idShapes: [5, -1, 2, -1, -1],
      classes: ['hole'],
      classCounts: [4],
      classTags: ['circle'],
      width: '210mm',
      height: '120mm',
      // In the order the file first uses each: "7: 1 rect, 5 circles, 1 path".
      shapesByTag: [
        ['rect', 1],
        ['circle', 5],
        ['path', 1],
      ],
      named: [
        { kind: 'id', name: 'cuts', selector: '#cuts', tag: 'g', shapes: 5 },
        { kind: 'id', name: 'outline', selector: '#outline', tag: 'rect' },
        { kind: 'id', name: 'logo', selector: '#logo', tag: 'g', shapes: 2 },
        { kind: 'id', name: 'mark', selector: '#mark', tag: 'path' },
        { kind: 'id', name: 'hub', selector: '#hub', tag: 'circle' },
        { kind: 'class', name: 'hole', selector: '.hole', count: 4, tag: 'circle' },
      ],
      namedLeftOut: 0,
    });
  });

  it('a group counts every shape inside it, however deep; a class on mixed elements names no kind', () => {
    const file = `<svg ${SVG}>
  <g id="outer" class="layer">
    <g id="inner"><rect class="cut" width="1" height="1"/><g><circle class="cut thick" r="1"/></g></g>
    <path class="cut cut" d="M0 0"/>
    <text id="title" class="layer">Plate</text>
  </g>
  <g id="empty"/>
</svg>`;
    const { named, shapesByTag, width, height, viewBox } = svgDetailsOf(new SvgDocument(file));
    expect(named).toEqual([
      { kind: 'id', name: 'outer', selector: '#outer', tag: 'g', shapes: 3 },
      { kind: 'id', name: 'inner', selector: '#inner', tag: 'g', shapes: 2 },
      { kind: 'id', name: 'title', selector: '#title', tag: 'text' },
      { kind: 'id', name: 'empty', selector: '#empty', tag: 'g', shapes: 0 },
      // A group and a text share `layer`; a class written twice on one element counts once.
      { kind: 'class', name: 'layer', selector: '.layer', count: 2, tag: null },
      { kind: 'class', name: 'cut', selector: '.cut', count: 3, tag: null },
      { kind: 'class', name: 'thick', selector: '.thick', count: 1, tag: 'circle' },
    ]);
    expect(shapesByTag).toEqual([
      ['rect', 1],
      ['circle', 1],
      ['path', 1],
    ]);
    expect([width, height, viewBox]).toEqual([null, null, null]);
  });

  it("an id that can't follow # gets the attribute form; one with a quote has no selector", () => {
    const file = `<svg ${SVG}><g id="Frame 1"/><g id="tab.left"/><g id="it's"/><g class="1st"/></svg>`;
    expect(svgDetailsOf(new SvgDocument(file)).named.map((n) => [n.name, n.selector])).toEqual([
      ['Frame 1', "[id='Frame 1']"],
      ['tab.left', "[id='tab.left']"],
      ["it's", null],
      ['1st', null],
    ]);
  });

  it(`lists ${SVG_VIEW_NAMES} names at most, and says how many more there are`, () => {
    const ids = Array.from({ length: 1500 }, (_, i) => `<path id="p${i}" class="c${i % 7}" d="M0 0"/>`).join('');
    const details = svgDetailsOf(new SvgDocument(`<svg ${SVG}>${ids}</svg>`));
    expect(details.named).toHaveLength(SVG_VIEW_NAMES);
    expect(details.named.every((n) => n.kind === 'id')).toBe(true);
    // 1,500 ids and 7 classes; the editors' summary still has them all.
    expect(details.namedLeftOut).toBe(1507 - SVG_VIEW_NAMES);
    expect([details.ids.length, details.classes.length, details.shapes]).toEqual([1500, 7, 1500]);
  });

  it('is plain data: a worker posts it as it is', () => {
    const details = svgDetailsOf(new SvgDocument(MOCKUP));
    expect(structuredClone(details)).toEqual(details);
  });
});

describe('details from a file as text: what the worker answers', () => {
  it('a file that reads; the same text again is the same answer, not read twice', () => {
    const first = readSvgDetails(MOCKUP);
    expect(first.ok && first.details.shapes).toBe(7);
    expect(readSvgDetails(MOCKUP)).toBe(first);
  });

  it("a file that doesn't read answers why, in the words an upload uses; it never throws", () => {
    expect(readSvgDetails('<html/>')).toEqual({
      ok: false,
      problem: "isn't an SVG file: its first element is <html>, not <svg>.",
    });
    expect(readSvgDetails(`<svg ${SVG}>\n  <g>\n</svg>`)).toEqual({
      ok: false,
      problem: "line 3, col 1: </svg> closes a <g> that's still open.",
    });
    for (const text of ['', String.fromCharCode(0), `<svg ${SVG}>${'<g>'.repeat(5000)}`]) {
      const answer = readSvgDetails(text);
      expect(answer.ok).toBe(false);
    }
  });

  it('as a request: the answer carries its id, clones as it is, and a failure answers why', () => {
    const ok = answerSvgDetails({ id: 7, type: 'svgDetails', text: MOCKUP });
    expect(ok).toMatchObject({
      id: 7,
      type: 'svgDetails',
      success: true,
      answer: { ok: true, details: { shapes: 7 } },
    });
    expect(structuredClone(ok)).toEqual(ok);
    expect(answerSvgDetails({ id: 8, type: 'svgDetails', text: '<html/>' })).toEqual({
      id: 8,
      type: 'svgDetails',
      success: true,
      answer: { ok: false, problem: "isn't an SVG file: its first element is <html>, not <svg>." },
    });
    // Not a text at all (a page's mistake): still an answer, never an exception.
    const bad = answerSvgDetails({ id: 9, type: 'svgDetails', text: undefined as unknown as string });
    expect([bad.id, bad.type]).toEqual([9, 'svgDetails']);
    expect(bad.success ? bad.answer.ok : false).toBe(false);
  });

  describe('real files', () => {
    const root = join(__dirname, 'fixtures', 'svg-import');
    const files = ['inkscape', 'illustrator', 'figma'].flatMap((tool) =>
      readdirSync(join(root, tool))
        .filter((name) => name.endsWith('.svg'))
        .map((name) => `${tool}/${name}`),
    );

    it.each(files)('%s: every name it lists is found by its selector, and the counts add up', (file) => {
      const text = readFileSync(join(root, file), 'utf8');
      const answer = readSvgDetails(text);
      expect(answer.ok).toBe(true);
      if (!answer.ok) return;
      const { details } = answer;
      const document = new SvgDocument(text);
      expect(details.shapesByTag.reduce((sum, [, count]) => sum + count, 0)).toBe(details.shapes);
      expect(details.named.length + details.namedLeftOut).toBe(details.ids.length + details.classes.length);
      for (const item of details.named.filter((named) => named.selector !== null)) {
        const list = parseSelector(item.selector!);
        const found = selectAll(document.root, list).length + (matches(document.root, list) ? 1 : 0);
        // An id finds its one element; a class, as many as it says.
        expect(found, item.selector).toBe(item.kind === 'id' ? 1 : item.count);
        if (item.kind === 'id' && item.shapes !== undefined) {
          const group = document.tree.ids.get(item.name)!;
          const shapes = selectAll(group, parseSelector('path, rect, circle, ellipse, line, polyline, polygon'));
          expect(item.shapes, item.selector).toBe(shapes.length);
        }
      }
    });
  });
});
