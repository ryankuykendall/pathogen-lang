/**
 * SVG import, step 2: from the tree to what a program is given
 * (docs/svg-import.md "The document", "Shapes", "Paint", "What isn't read").
 * Lengths and transforms, the file's CSS, each element's paint in its two
 * forms, and each element's shape placed where the file has it.
 */
import { readdirSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { readDeclarations, readStyleSheet } from '../src/svg-file/css';
import { MAX_SHAPES_VISITED, MAX_USE_DEPTH, SvgDocument, SvgShapeError } from '../src/svg-file/document';
import { readLength, readNumber, readTransform } from '../src/svg-file/lengths';
import { applyToPoint } from '../src/svg-file/matrix';
import { MAX_RULE_TRIES, PaintError } from '../src/svg-file/paint';
import { SvgFileError } from '../src/svg-file/xml';

import type { PathBlockCommand } from '../src/evaluator/types';
import type { SvgElement } from '../src/svg-file/xml';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';
const letters = (commands: PathBlockCommand[]): string => commands.map((c) => c.command).join('');
const ends = (commands: PathBlockCommand[]): [number, number][] =>
  commands.map((c) => [Number(c.end.x.toFixed(4)), Number(c.end.y.toFixed(4))]);

function open(source: string): { doc: SvgDocument; el: (id: string) => SvgElement } {
  const doc = new SvgDocument(source);
  return {
    doc,
    el: (id) => {
      const found = doc.tree.ids.get(id);
      if (!found) throw new Error(`no #${id}`);
      return found;
    },
  };
}

function shapeError(run: () => unknown): SvgShapeError {
  try {
    run();
  } catch (err) {
    expect(err).toBeInstanceOf(SvgShapeError);
    return err as SvgShapeError;
  }
  throw new Error('no error');
}

// The docs' two files, as the page shows them.
const PLATE = `<svg ${SVG} width="210mm" height="120mm" viewBox="0 0 210 120">
  <g id="cuts" transform="translate(10 10)">
    <rect id="outline" width="190" height="100" rx="8"/>
    <circle class="hole" cx="20" cy="20" r="4"/>
    <circle class="hole" cx="170" cy="20" r="4"/>
  </g>
</svg>`;

const LOGO = `<svg ${SVG} viewBox="0 0 120 120">
  <defs>
    <linearGradient id="fade" x2="1">
      <stop id="stop-a" offset="0" style="stop-color:#1A6B5C"/>
      <stop offset="1" style="stop-color:#7FD1B9"/>
    </linearGradient>
  </defs>
  <g transform="scale(2)">
    <circle id="mark" cx="30" cy="30" r="12" fill="#1A6B5C"/>
    <circle id="ring" cx="30" cy="30" r="24" fill="url(#fade)" stroke="#0B3B33" stroke-width="1"/>
  </g>
</svg>`;

describe('lengths', () => {
  it.each([
    ['12', 12],
    ['-3.5', -3.5],
    ['.5', 0.5],
    ['1e2', 100],
    ['2px', 2],
    ['1in', 96],
    ['1cm', 96 / 2.54],
    ['1mm', 96 / 25.4],
    ['1pt', 96 / 72],
    ['1pc', 16],
    ['0.75pt', 1],
    ['210mm', 793.7007874015748],
    [' 4 ', 4],
    ['2PX', 2],
    ['1IN', 96],
  ])('%s reads as %d', (text, value) => {
    const read = readLength(text);
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.value).toBeCloseTo(value, 9);
  });

  it.each([
    ['50%', '%'],
    ['2em', 'em'],
    ['1ex', 'ex'],
    ['1rem', 'rem'],
    ['10vw', 'vw'],
    ['3q', 'q'],
    ['1e', 'e'],
  ])('%s has no fixed size', (text, unit) => {
    expect(readLength(text)).toEqual({ ok: false, unit });
  });

  it.each(['', 'wide', 'auto', '1 2', '1,2', '--1', '1e999', 'px'])('"%s" is no length', (text) => {
    expect(readLength(text)).toEqual({ ok: false, unit: null });
  });

  it('a plain number has no unit', () => {
    expect(readNumber(' -1.5e1 ')).toBe(-15);
    expect(readNumber('2px')).toBeNull();
    expect(readNumber('')).toBeNull();
  });
});

describe('transforms', () => {
  const at = (text: string, x: number, y: number): [number, number] => {
    const m = readTransform(text);
    expect(m, text).not.toBeNull();
    const p = applyToPoint(m!, { x, y });
    return [Number(p.x.toFixed(6)), Number(p.y.toFixed(6))];
  };

  it("reads each of SVG's six", () => {
    expect(at('translate(10 20)', 1, 1)).toEqual([11, 21]);
    expect(at('translate(10)', 1, 1)).toEqual([11, 1]);
    expect(at('scale(2)', 3, 4)).toEqual([6, 8]);
    expect(at('scale(2, 3)', 3, 4)).toEqual([6, 12]);
    expect(at('rotate(90)', 1, 0)).toEqual([0, 1]);
    expect(at('rotate(90 10 10)', 10, 0)).toEqual([20, 10]);
    expect(at('skewX(45)', 0, 10)).toEqual([10, 10]);
    expect(at('skewY(45)', 10, 0)).toEqual([10, 10]);
    expect(at('matrix(1 2 3 4 5 6)', 1, 1)).toEqual([9, 12]);
  });

  it('applies a list left to right, the first outermost', () => {
    // Scale, then move the scaled shape: the point is doubled, then shifted by 10.
    expect(at('translate(10 0) scale(2)', 3, 0)).toEqual([16, 0]);
    // The other way round, the shift is doubled too.
    expect(at('scale(2) translate(10 0)', 3, 0)).toEqual([26, 0]);
  });

  it('takes spaces, commas and line breaks between numbers and between functions', () => {
    expect(at(' translate( 10 , 20 ) ,scale(2)\n rotate(0) ', 1, 1)).toEqual([12, 22]);
    expect(at('', 3, 4)).toEqual([3, 4]);
    expect(at('  ', 3, 4)).toEqual([3, 4]);
    expect(at('matrix(1,0,0,1,1e1,-.5e1)', 0, 0)).toEqual([10, -5]);
  });

  it.each([
    'rotate(',
    'rotate(45deg)',
    'translate(10px)',
    'scale()',
    'scale(1 2 3)',
    'rotate(1 2)',
    'matrix(1 2 3 4 5)',
    'spin(4)',
    'translate(1) junk',
    'translate 10 20',
    'Translate(1)',
    'scale(1e999)',
  ])("%s can't be read", (text) => {
    expect(readTransform(text)).toBeNull();
  });
});

describe("the file's CSS", () => {
  it('reads declarations, with !important, quotes, brackets and comments', () => {
    expect(readDeclarations('fill: red; STROKE : #000 ;stroke-width:2px')).toEqual([
      { property: 'fill', value: 'red', important: false },
      { property: 'stroke', value: '#000', important: false },
      { property: 'stroke-width', value: '2px', important: false },
    ]);
    expect(readDeclarations('fill: red !important; stroke: blue ! IMPORTANT ;')).toEqual([
      { property: 'fill', value: 'red', important: true },
      { property: 'stroke', value: 'blue', important: true },
    ]);
    // A ; inside brackets or quotes ends nothing.
    expect(readDeclarations('fill: url(data:image/png;base64,AA==); font-family: "a;b"; stroke: red')).toEqual([
      { property: 'fill', value: 'url(data:image/png;base64,AA==)', important: false },
      { property: 'font-family', value: '"a;b"', important: false },
      { property: 'stroke', value: 'red', important: false },
    ]);
    expect(readDeclarations('/* a: b; */ fill: /* not */ red; ; no-colon; :empty; stroke:')).toEqual([
      { property: 'fill', value: 'red', important: false },
    ]);
  });

  it("reads rules in order, one per selector of a list, with CSS's weights", () => {
    const rules = readStyleSheet('.st0 { fill: red } g > path#a.b, rect { stroke: blue; }');
    expect(rules.map((r) => [r.order, r.specificity, r.declarations[0].property])).toEqual([
      [0, 1e4, 'fill'],
      // An id, a class and two names; then one name.
      [1, 1e8 + 1e4 + 2, 'stroke'],
      [1, 1, 'stroke'],
    ]);
  });

  it('skips what it does not read, and nothing after it', () => {
    const rules = readStyleSheet(`
      @import url("other.css");
      @charset "utf-8";
      @media print { .a { fill: red } .b { fill: blue } }
      @font-face { font-family: x; src: url(x.woff) }
      path:hover { fill: red }
      * { fill: red }
      .keep { fill: green }
      <!-- .old { fill: gray } -->
      .empty { }
      .also /* c */ { stroke: /* c */ black }
    `);
    expect(rules.map((r) => [r.selector.parts[0].classes[0], r.declarations[0].value])).toEqual([
      ['keep', 'green'],
      ['old', 'gray'],
      ['also', 'black'],
    ]);
  });

  it('reads to the end of text that never closes its brackets', () => {
    expect(readStyleSheet('.a { fill: red').map((r) => r.declarations)).toEqual([
      [{ property: 'fill', value: 'red', important: false }],
    ]);
    expect(readStyleSheet('@media x { .a { fill: red }')).toEqual([]);
    // A string the text never closes runs to the end, as in CSS: the value is kept as written.
    expect(readStyleSheet('.a { fill: "never closed').map((r) => r.declarations[0].value)).toEqual(['"never closed']);
    expect(readStyleSheet('{{{{')).toEqual([]);
    expect(readStyleSheet('}}}} .a { fill: red }')).toEqual([]);
  });
});

describe('paint, as the file writes it and as it draws it', () => {
  const pairs = (list: [string, string | null][]): Record<string, string | null> => Object.fromEntries(list);

  it("gives the docs' two forms for the docs' own file", () => {
    const { doc, el } = open(LOGO);
    const ring = el('ring');
    const drawn = pairs(doc.paint.drawn(ring, doc.matrixOf(ring)));
    const written = pairs(doc.paint.written(ring));
    // The docs' table: a gradient, and a stroke of 1 in a group scaled by 2.
    expect(drawn.fill).toBe('none');
    expect(written.fill).toBe('url(#fade)');
    expect(drawn['stroke-width']).toBe('2');
    expect(written['stroke-width']).toBe('1');
    expect(drawn.stroke).toBe('#0B3B33');
    // What the file doesn't set: left out of the one, null in the other.
    expect(Object.keys(drawn)).toEqual(['fill', 'stroke', 'stroke-width']);
    expect(written['stroke-linecap']).toBeNull();
    expect(Object.keys(written)).toEqual([
      'fill',
      'stroke',
      'stroke-width',
      'stroke-linecap',
      'stroke-linejoin',
      'stroke-miterlimit',
      'stroke-dasharray',
      'stroke-dashoffset',
      'fill-rule',
      'fill-opacity',
      'stroke-opacity',
      'opacity',
    ]);
  });

  it("fill, stroke and stroke-width are always there, with SVG's own values", () => {
    const { doc, el } = open(LOGO);
    const mark = el('mark');
    expect(pairs(doc.paint.drawn(mark, doc.matrixOf(mark)))).toEqual({
      fill: '#1A6B5C',
      stroke: 'none',
      'stroke-width': '2',
    });
    const bare = open(`<svg ${SVG}><path id="p" d="M0 0"/></svg>`);
    expect(pairs(bare.doc.paint.written(bare.el('p')))).toMatchObject({
      fill: 'black',
      stroke: 'none',
      'stroke-width': '1',
    });
  });

  it("a gradient's stop has stop-color and stop-opacity as well", () => {
    const { doc, el } = open(LOGO);
    const written = pairs(doc.paint.written(el('stop-a')));
    expect(written['stop-color']).toBe('#1A6B5C');
    expect(written['stop-opacity']).toBeNull();
    expect('stop-color' in pairs(doc.paint.written(el('ring')))).toBe(false);
  });

  it('an attribute, then a rule, then style="…"; and !important over them', () => {
    const { doc, el } = open(`<svg ${SVG}>
      <style>
        .a { fill: rule; stroke: rule; stroke-width: 5 !important; }
        #d { stroke-linecap: round !important }
      </style>
      <path id="a" class="a" fill="attr" stroke="attr" stroke-width="1" stroke-linejoin="attr"/>
      <path id="b" class="a" fill="attr" style="fill: inline; stroke-width: 9"/>
      <path id="c" class="a" style="stroke-width: 9 !important"/>
      <path id="d" style="stroke-linecap: butt"/>
    </svg>`);
    const of = (id: string): Record<string, string | null> => pairs(doc.paint.written(el(id)));
    expect(of('a')).toMatchObject({ fill: 'rule', stroke: 'rule', 'stroke-width': '5', 'stroke-linejoin': 'attr' });
    // style="…" over a rule; an important rule over style="…".
    expect(of('b')).toMatchObject({ fill: 'inline', 'stroke-width': '5' });
    // An important style="…" over an important rule.
    expect(of('c')).toMatchObject({ 'stroke-width': '9' });
    expect(of('d')).toMatchObject({ 'stroke-linecap': 'round' });
  });

  it('between rules, the heavier selector wins, then the later rule', () => {
    const { doc, el } = open(`<svg ${SVG}>
      <style>
        #x { fill: id }
        g path.c { fill: three }
        .c { fill: class; stroke: first }
        path { fill: name; stroke-width: 7 }
        .c { stroke: second }
      </style>
      <style>.c { stroke-linecap: square } path { stroke-linecap: round }</style>
      <g><path id="x" class="c"/><path id="y" class="c"/></g><path id="z" class="c"/>
    </svg>`);
    const of = (id: string): Record<string, string | null> => pairs(doc.paint.written(el(id)));
    expect(of('x')).toMatchObject({ fill: 'id', stroke: 'second', 'stroke-width': '7', 'stroke-linecap': 'square' });
    expect(of('y')).toMatchObject({ fill: 'three' });
    expect(of('z')).toMatchObject({ fill: 'class' });
    expect(doc.paint.ruleCount).toBe(7);
  });

  it("a rule whose selector isn't read is skipped; so is a <style> that isn't CSS", () => {
    const { doc, el } = open(`<svg ${SVG}>
      <style>path:hover { fill: red } path { stroke: blue }</style>
      <style type="text/x-other">path { fill: green }</style>
      <style type="TEXT/CSS">path { stroke-width: 3 }</style>
      <path id="p"/>
    </svg>`);
    expect(pairs(doc.paint.written(el('p')))).toMatchObject({ fill: 'black', stroke: 'blue', 'stroke-width': '3' });
  });

  it('a group hands down fill, stroke and the stroke properties, and not opacity', () => {
    const { doc, el } = open(`<svg ${SVG} fill="teal">
      <g stroke="navy" stroke-width="3" stroke-dasharray="4 2" opacity="0.5" fill-rule="evenodd">
        <g><path id="deep"/></g>
        <path id="own" stroke="red" fill="inherit" opacity="inherit"/>
      </g>
    </svg>`);
    expect(pairs(doc.paint.written(el('deep')))).toMatchObject({
      fill: 'teal',
      stroke: 'navy',
      'stroke-width': '3',
      'stroke-dasharray': '4 2',
      'fill-rule': 'evenodd',
      // The element's own, without the groups around it.
      opacity: null,
    });
    // `inherit` takes the group's, for a property a group wouldn't otherwise hand down too.
    expect(pairs(doc.paint.written(el('own')))).toMatchObject({ fill: 'teal', stroke: 'red', opacity: '0.5' });
  });

  it('a stroke follows the shape: its width and dashes scale with the groups around it', () => {
    const { doc, el } = open(`<svg ${SVG}>
      <g transform="scale(2)" stroke="black" stroke-width="1" stroke-dasharray="4, 2" stroke-dashoffset="3">
        <path id="even"/>
        <g transform="rotate(30) translate(5 5)"><path id="turned"/></g>
        <path id="still" vector-effect="non-scaling-stroke"/>
        <path id="own" transform="scale(3)"/>
      </g>
      <g transform="scale(2 1)" stroke-width="1"><path id="uneven"/></g>
      <g transform="matrix(0 2 -2 0 0 0)" stroke-width="1"><path id="matrix"/></g>
      <g transform="scale(-2 2)" stroke-width="1"><path id="mirror"/></g>
    </svg>`);
    const drawn = (id: string): Record<string, string | null> => pairs(doc.paint.drawn(el(id), doc.matrixOf(el(id))));
    expect(drawn('even')).toMatchObject({ 'stroke-width': '2', 'stroke-dasharray': '8 4', 'stroke-dashoffset': '6' });
    // A turn and a move change nothing.
    expect(drawn('turned')).toMatchObject({ 'stroke-width': '2', 'stroke-dasharray': '8 4' });
    expect(drawn('still')).toMatchObject({ 'stroke-width': '1', 'stroke-dasharray': '4 2', 'stroke-dashoffset': '3' });
    // The shape's own transform counts with its groups'.
    expect(drawn('own')).toMatchObject({ 'stroke-width': '6' });
    // 2 across and 1 down: the square root of the two multiplied.
    expect(drawn('uneven')).toMatchObject({ 'stroke-width': '1.414214' });
    expect(drawn('matrix')).toMatchObject({ 'stroke-width': '2' });
    expect(drawn('mirror')).toMatchObject({ 'stroke-width': '2' });
    // As written, nothing is scaled.
    expect(pairs(doc.paint.written(el('even')))).toMatchObject({ 'stroke-width': '1', 'stroke-dasharray': '4, 2' });
  });

  it('a width or a dash length with a unit is converted, then scaled', () => {
    const { doc, el } = open(`<svg ${SVG}>
      <path id="pt" style="stroke-width:0.75pt;stroke-dasharray:1.5pt, 3pt"/>
      <g transform="scale(2)"><path id="mm" stroke-width="1mm"/></g>
      <path id="px" stroke-width="2px" stroke-dasharray="none"/>
    </svg>`);
    const drawn = (id: string): Record<string, string | null> => pairs(doc.paint.drawn(el(id), doc.matrixOf(el(id))));
    // Inkscape's 0.75pt is 1 of the file's units.
    expect(drawn('pt')).toMatchObject({ 'stroke-width': '1', 'stroke-dasharray': '2 4' });
    expect(drawn('mm')).toMatchObject({ 'stroke-width': '7.559055' });
    expect(drawn('px')).toMatchObject({ 'stroke-width': '2', 'stroke-dasharray': 'none' });
    expect(pairs(doc.paint.written(el('pt')))).toMatchObject({ 'stroke-width': '0.75pt' });
  });

  it("a length with no fixed size is an error in the docs' words, and still readable as written", () => {
    const source = `<svg ${SVG}>\n  <circle id="ring" r="5" style="stroke-width: 2em"/>\n  <path id="dash" stroke-dasharray="10%"/>\n  <path stroke-width="wide"/>\n</svg>`;
    const { doc, el } = open(source);
    const ring = el('ring');
    let error: PaintError | undefined;
    try {
      doc.paint.drawn(ring, doc.matrixOf(ring));
    } catch (err) {
      error = err as PaintError;
    }
    expect(error).toBeInstanceOf(PaintError);
    expect(error!.describe('art/logo.svg')).toBe(
      '<circle id="ring"> at art/logo.svg line 2 has stroke-width: 2em. A style reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in. el.computedStyles has it as written.',
    );
    expect(pairs(doc.paint.written(ring))['stroke-width']).toBe('2em');
    expect(() => doc.paint.drawn(el('dash'), doc.matrixOf(el('dash')))).toThrow(/has stroke-dasharray: 10%\./);
    const noId = doc.root.children[2];
    expect(() => doc.paint.drawn(noId, doc.matrixOf(noId))).toThrow(
      /^<path> at the file line 4 has stroke-width: wide\./,
    );
  });

  it("a group's opacity is multiplied in, and the element's own is what's written", () => {
    const { doc, el } = open(`<svg ${SVG}>
      <g opacity="0.5"><g style="opacity: 50%"><path id="p" opacity="0.5"/><path id="q"/></g></g>
      <path id="none"/>
      <g opacity="0.5"><path id="odd" opacity="calc(1)"/></g>
    </svg>`);
    const drawn = (id: string): Record<string, string | null> => pairs(doc.paint.drawn(el(id), doc.matrixOf(el(id))));
    expect(drawn('p').opacity).toBe('0.125');
    expect(drawn('q').opacity).toBe('0.25');
    expect('opacity' in drawn('none')).toBe(false);
    expect(pairs(doc.paint.written(el('p'))).opacity).toBe('0.5');
    expect(pairs(doc.paint.written(el('q'))).opacity).toBeNull();
    // One that can't be multiplied is given as written, for the style's own checks.
    expect(drawn('odd').opacity).toBe('calc(1)');
  });

  it('currentColor is the colour the file gives it, or black', () => {
    const { doc, el } = open(`<svg ${SVG}>
      <g color="#c00"><path id="a" fill="currentColor" stroke="CURRENTCOLOR"/></g>
      <path id="b" fill="currentColor"/>
      <path id="c" fill="currentColor" color="currentColor"/>
    </svg>`);
    const drawn = (id: string): Record<string, string | null> => pairs(doc.paint.drawn(el(id), doc.matrixOf(el(id))));
    expect(drawn('a')).toMatchObject({ fill: '#c00', stroke: '#c00' });
    expect(drawn('b').fill).toBe('black');
    expect(drawn('c').fill).toBe('black');
    expect(pairs(doc.paint.written(el('a'))).fill).toBe('currentColor');
  });

  it('a pattern, and a gradient with a colour to fall back on, read as none', () => {
    const { doc, el } = open(`<svg ${SVG}><path id="a" fill="url(#dots)" stroke=" URL(#fade) red"/></svg>`);
    expect(pairs(doc.paint.drawn(el('a'), doc.matrixOf(el('a'))))).toMatchObject({ fill: 'none', stroke: 'none' });
  });

  it('knows what the file hides: display none on the element or a group, and visibility', () => {
    const { doc, el } = open(`<svg ${SVG}>
      <style>.off { display: none }</style>
      <g id="layer" style="display:none"><path id="in-hidden"/></g>
      <g class="off"><path id="by-rule"/></g>
      <g visibility="hidden"><path id="unseen"/><path id="seen" visibility="visible"/></g>
      <path id="plain" display="inline"/>
    </svg>`);
    expect(['in-hidden', 'by-rule', 'unseen', 'seen', 'plain', 'layer'].map((id) => doc.paint.isDrawn(el(id)))).toEqual(
      [false, false, false, true, true, false],
    );
  });
});

describe('the document', () => {
  it("gives the docs' file its box and its size as written", () => {
    const { doc } = open(PLATE);
    expect(doc.viewBox()).toEqual({ x: 0, y: 0, width: 210, height: 120 });
    expect(doc.size('width')).toBe('210mm');
    expect(doc.size('height')).toBe('120mm');
  });

  it('takes a box from the width and height when there is no viewBox, converting units', () => {
    const mm = open(`<svg ${SVG} width="210mm" height="120mm"/>`).doc;
    expect(mm.viewBox()!.width).toBeCloseTo(793.7008, 4);
    expect(mm.viewBox()!.height).toBeCloseTo(453.5433, 4);
    expect(mm.size('width')).toBe('210mm');
    expect(open(`<svg ${SVG} width="300" height="150px"/>`).doc.viewBox()).toEqual({
      x: 0,
      y: 0,
      width: 300,
      height: 150,
    });
    // Commas, and a box that doesn't start at 0.
    expect(open(`<svg ${SVG} viewBox="-10,-5, 20 , 10"/>`).doc.viewBox()).toEqual({
      x: -10,
      y: -5,
      width: 20,
      height: 10,
    });
  });

  it('has no box when the file gives neither', () => {
    expect(open(`<svg ${SVG}/>`).doc.viewBox()).toBeNull();
    expect(open(`<svg ${SVG} width="100%" height="100%"/>`).doc.viewBox()).toBeNull();
    expect(open(`<svg ${SVG} width="100"/>`).doc.viewBox()).toBeNull();
    expect(open(`<svg ${SVG}/>`).doc.size('width')).toBeNull();
    // A viewBox that can't be read falls back to the size.
    expect(open(`<svg ${SVG} viewBox="0 0 10" width="5" height="6"/>`).doc.viewBox()).toEqual({
      x: 0,
      y: 0,
      width: 5,
      height: 6,
    });
    expect(open(`<svg ${SVG} viewBox="0 0 -10 10"/>`).doc.viewBox()).toBeNull();
  });
});

describe('shapes, where the file has them', () => {
  it("draws the docs' plate 10 in from the corner, as its group says", () => {
    const { doc, el } = open(PLATE);
    const outline = doc.commands(el('outline'));
    // Four lines and four arcs, starting past the first corner: (8, 0) moved by (10, 10).
    // (Under any transform a side is written `l`, since a turn would stop it being level.)
    expect(letters(outline)).toBe('mlalalalaz');
    expect(outline[0]).toEqual({ command: 'm', args: [18, 10], start: { x: 0, y: 0 }, end: { x: 18, y: 10 } });
    expect(doc.boundingBox(el('outline'))).toEqual({ x: 10, y: 10, width: 190, height: 100 });
    // The whole group: the outline and its two holes, as one run.
    const cuts = doc.commands(el('cuts'));
    expect(letters(cuts)).toBe('mlalalalazmaazmaaz');
    expect(doc.boundingBox(el('cuts'))).toEqual({ x: 10, y: 10, width: 190, height: 100 });
    // And the document is the same shapes.
    expect(doc.commands(doc.root)).toEqual(cuts);
    expect(doc.drawnShapes(doc.root).map((s) => s.element.name)).toEqual(['rect', 'circle', 'circle']);
  });

  it('reads each kind of shape', () => {
    const { doc, el } = open(`<svg ${SVG}>
      <path id="path" d="M 1 2 L 3 4"/>
      <rect id="rect" x="1" y="2" width="3" height="4"/>
      <circle id="circle" cx="10" cy="10" r="5"/>
      <ellipse id="ellipse" cx="10" cy="10" rx="5" ry="2"/>
      <ellipse id="auto" cx="10" cy="10" rx="5" ry="auto"/>
      <line id="line" x1="1" y1="2" x2="3" y2="4"/>
      <polyline id="polyline" points="0,0 5,0 5,5"/>
      <polygon id="polygon" points="0,0 5,0 5,5"/>
    </svg>`);
    expect(ends(doc.commands(el('path')))).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(ends(doc.commands(el('rect')))).toEqual([
      [1, 2],
      [4, 2],
      [4, 6],
      [1, 6],
      [1, 2],
    ]);
    expect(ends(doc.commands(el('circle')))).toEqual([
      [15, 10],
      [5, 10],
      [15, 10],
      [15, 10],
    ]);
    expect(doc.boundingBox(el('ellipse'))).toEqual({ x: 5, y: 8, width: 10, height: 4 });
    expect(doc.boundingBox(el('auto'))).toEqual({ x: 5, y: 5, width: 10, height: 10 });
    expect(ends(doc.commands(el('line')))).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(letters(doc.commands(el('polyline')))).toBe('mll');
    expect(letters(doc.commands(el('polygon')))).toBe('mllz');
  });

  it("a shape SVG doesn't draw is no commands, and has no box", () => {
    const { doc, el } = open(`<svg ${SVG}>
      <rect id="flat" width="10"/><circle id="dot" cx="5" cy="5"/><path id="blank"/><path id="empty" d=""/>
      <polyline id="one" points="1,2"/><g id="group"><rect width="0" height="5"/></g>
    </svg>`);
    for (const id of ['flat', 'dot', 'blank', 'empty', 'one', 'group']) {
      expect(doc.commands(el(id)), id).toEqual([]);
      expect(doc.boundingBox(el(id)), id).toBeNull();
    }
  });

  it("converts a length with a fixed size: CSS's size, not the file's", () => {
    // The docs' caveat: in a file whose numbers are millimetres, r="4mm" is still 15.1.
    const { doc, el } = open(`<svg ${SVG} width="210mm" viewBox="0 0 210 120">
      <circle id="hole" cx="1in" cy="0.5in" r="4mm"/><rect id="r" x="1cm" width="72pt" height="6pc"/>
    </svg>`);
    const box = doc.boundingBox(el('hole'))!;
    expect(box.width).toBeCloseTo(2 * 15.1181, 3);
    expect(box.x + box.width / 2).toBeCloseTo(96, 9);
    expect(doc.boundingBox(el('r'))).toEqual({ x: 96 / 2.54, y: 0, width: 96, height: 96 });
  });

  it("a length with no fixed size is an error in the docs' words, for the shape and for the group around it", () => {
    const source = `<svg ${SVG}>\n  <g id="all">\n    <path d="M0 0L1 1"/>\n    <rect id="outline" width="50%" height="10"/>\n  </g>\n  <circle id="c" r="2em"/>\n</svg>`;
    const { doc, el } = open(source);
    const err = shapeError(() => doc.commands(el('outline')));
    expect(err.code).toBe('length');
    expect(err.describe('art/plate.svg')).toBe(
      '<rect id="outline"> at art/plate.svg line 4 has width="50%". Pathogen reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in.',
    );
    // No shape goes missing without a word: the group and the document stop on it too.
    expect(shapeError(() => doc.commands(el('all'))).describe('art/plate.svg')).toBe(err.describe('art/plate.svg'));
    expect(shapeError(() => doc.boundingBox(doc.root)).code).toBe('length');
    expect(shapeError(() => doc.commands(el('c'))).describe('a.svg')).toMatch(
      /^<circle id="c"> at a\.svg line 6 has r="2em"\./,
    );
  });

  it('applies every transform around a shape, outermost first, then its own', () => {
    const { doc, el } = open(`<svg ${SVG}>
      <g transform="translate(100 0)"><g transform="scale(2)">
        <rect id="r" x="1" y="1" width="2" height="2" transform="translate(10 0)"/>
        <circle id="c" cx="0" cy="0" r="1" transform="matrix(1 0 0.5 1 0 0) rotate(90)"/>
      </g></g>
    </svg>`);
    // (1, 1) moved by 10, doubled, moved by 100.
    expect(doc.boundingBox(el('r'))).toEqual({ x: 122, y: 2, width: 4, height: 4 });
    // A skewed circle is an ellipse: still two arcs, with new radii.
    const circle = doc.commands(el('c'));
    expect(letters(circle)).toBe('maaz');
    expect(circle[1].args[0]).not.toBeCloseTo(circle[1].args[1], 3);
    // The first move is from the file's (0, 0) whatever the transforms.
    expect(circle[0].start).toEqual({ x: 0, y: 0 });
  });

  it("a transform that can't be read is an error that names the element", () => {
    const { doc, el } = open(
      `<svg ${SVG}>\n<g id="cuts" transform="rotate(45deg)"><path id="p" d="M0 0L1 1"/></g></svg>`,
    );
    const err = shapeError(() => doc.commands(el('p')));
    expect(err.code).toBe('transform');
    expect(err.describe('art/plate.svg')).toBe(
      '<g id="cuts"> at art/plate.svg line 2 has transform="rotate(45deg)", which Pathogen can\'t read.',
    );
  });

  it("gives path data's mistake in the docs' words", () => {
    const d = `M 10 10 ${'h 1 '.repeat(8)}L 10`;
    const { doc, el } = open(`<svg ${SVG}>\n\n<path id="outline" d="${d}"/></svg>`);
    const err = shapeError(() => doc.commands(el('outline')));
    expect(err.code).toBe('path-data');
    expect(err.describe('art/plate.svg')).toBe(
      'art/plate.svg line 3: the path data of <path id="outline"> stops making sense at character 41 ("L 10"): L needs 2 numbers.',
    );
  });

  it("a polygon's points that can't be read", () => {
    const { doc, el } = open(`<svg ${SVG}><polygon id="p" points="0,0 10px,0"/></svg>`);
    expect(shapeError(() => doc.commands(el('p'))).describe('a.svg')).toBe(
      '<polygon id="p"> at a.svg line 1 has points="0,0 10px,0", which Pathogen can\'t read.',
    );
  });
});

describe("what a group's toPathBlock leaves out", () => {
  const source = `<svg ${SVG}>
    <style>.off { display: none }</style>
    <defs><path id="in-defs" d="M0 0L1 0"/><g id="group-in-defs"><rect id="deep" width="2" height="2"/></g></defs>
    <clipPath id="clip"><rect id="in-clip" width="5" height="5"/></clipPath>
    <mask id="mask"><rect id="in-mask" width="5" height="5"/></mask>
    <pattern id="pattern"><circle id="in-pattern" r="1"/></pattern>
    <marker id="arrow"><path id="in-marker" d="M0 0L2 1L0 2z"/></marker>
    <symbol id="symbol"><rect id="in-symbol" width="3" height="3"/></symbol>
    <g id="layer" style="display:none"><path id="in-hidden" d="M0 0L7 0"/></g>
    <path id="by-rule" class="off" d="M0 0L8 0"/>
    <path id="unseen" visibility="hidden" d="M0 0L9 0"/>
    <text id="title" x="5" y="5">Plate</text>
    <image id="photo" width="10" height="10"/>
    <switch id="switch">
      <path id="french" systemLanguage="fr" d="M0 0L1 1"/>
      <path id="needs" requiredExtensions="http://example.com/x" d="M0 0L2 2"/>
      <g id="fallback"><path id="default" d="M0 0L3 3"/></g>
      <path id="later" d="M0 0L4 4"/>
    </switch>
    <a id="link"><path id="in-link" d="M0 0L5 5"/></a>
    <path id="drawn" d="M0 0L6 6"/>
  </svg>`;

  it('draws only what the file draws, in order', () => {
    const { doc } = open(source);
    expect(doc.drawnShapes(doc.root).map((s) => s.element.attributes[s.element.attributes.indexOf('id') + 1])).toEqual([
      'default',
      'in-link',
      'drawn',
    ]);
  });

  it('but each shape left out is found, and has its own toPathBlock', () => {
    const { doc, el } = open(source);
    for (const id of [
      'in-defs',
      'deep',
      'in-clip',
      'in-mask',
      'in-pattern',
      'in-marker',
      'in-symbol',
      'in-hidden',
      'by-rule',
      'unseen',
      'french',
      'later',
    ]) {
      expect(doc.commands(el(id)).length, id).toBeGreaterThan(1);
    }
    // And so has the thing that holds them, asked by name: its shapes, as a group.
    for (const id of ['clip', 'mask', 'pattern', 'arrow', 'symbol', 'layer', 'group-in-defs']) {
      expect(doc.drawnShapes(el(id)).length, id).toBe(1);
    }
    // A <switch> asked by name still draws one child.
    expect(doc.drawnShapes(el('switch')).map((s) => s.element)).toEqual([el('default')]);
  });

  it('a switch with no child free of conditions draws nothing', () => {
    const { doc, el } = open(`<svg ${SVG}><switch id="s"><path systemLanguage="en" d="M0 0L1 1"/></switch></svg>`);
    expect(doc.commands(el('s'))).toEqual([]);
    expect(doc.commands(doc.root)).toEqual([]);
  });

  it("text and an image have no outline, in the docs' words", () => {
    const { doc, el } = open(source);
    const text = shapeError(() => doc.commands(el('title')));
    expect(text.code).toBe('no-outline');
    expect(text.describe('art/plate.svg')).toBe(
      '<text id="title"> has no outline. In the tool that made art/plate.svg, convert the text to paths.',
    );
    expect(shapeError(() => doc.commands(el('photo'))).describe('art/plate.svg')).toBe(
      '<image id="photo"> has no outline.',
    );
    const style = doc.root.children[0];
    expect(shapeError(() => doc.boundingBox(style)).describe('a.svg')).toBe('<style> has no outline.');
  });

  it("an <svg> inside the <svg> isn't read: skipped in a group, an error by name", () => {
    const { doc, el } = open(
      `<svg ${SVG}>\n<svg id="inner" x="10" viewBox="0 0 1 1"><path id="p" d="M0 0L1 1"/></svg><path d="M0 0L2 2"/></svg>`,
    );
    expect(doc.drawnShapes(doc.root).length).toBe(1);
    expect(shapeError(() => doc.commands(el('inner'))).describe('a.svg')).toBe(
      '<svg id="inner"> at a.svg line 2 is inside a second <svg>, which Pathogen doesn\'t read.',
    );
    expect(shapeError(() => doc.commands(el('p'))).describe('a.svg')).toBe(
      '<path id="p"> at a.svg line 2 is inside a second <svg>, which Pathogen doesn\'t read.',
    );
  });
});

describe('<use>', () => {
  it('draws what it points to, moved by its x and y and its own transform', () => {
    const { doc, el } = open(`<svg ${SVG} xmlns:xlink="http://www.w3.org/1999/xlink">
      <defs><g id="gear" transform="scale(2)"><rect id="tooth" width="1" height="1"/></g></defs>
      <g transform="translate(100 100)">
        <use id="a" href="#gear" x="10" y="20"/>
        <use id="b" xlink:href="#tooth" transform="rotate(90)"/>
        <use id="c" href=" #gear"/>
      </g>
    </svg>`);
    // The gear's own scale applies; the <defs> around it doesn't; then x and y, then the group.
    expect(doc.boundingBox(el('a'))).toEqual({ x: 110, y: 120, width: 2, height: 2 });
    const b = doc.boundingBox(el('b'))!;
    expect([b.x, b.y, b.width, b.height].map((n) => Number(n.toFixed(6)))).toEqual([99, 100, 1, 1]);
    expect(doc.boundingBox(el('c'))).toEqual({ x: 100, y: 100, width: 2, height: 2 });
    // In the document: the three uses, and nothing from <defs> itself.
    expect(doc.drawnShapes(doc.root).length).toBe(3);
  });

  it('a symbol without a viewBox is drawn as a group; one with its own is an error', () => {
    const { doc, el } = open(`<svg ${SVG}>
      <symbol id="plain"><rect width="2" height="2"/><circle r="1"/></symbol>
      <symbol id="gear" viewBox="0 0 10 10"><rect width="2" height="2"/></symbol>
      <use id="a" href="#plain" x="5"/>
      <g id="g"><use id="b" href="#gear"/></g>
    </svg>`);
    expect(doc.drawnShapes(el('a')).length).toBe(2);
    const box = doc.boundingBox(el('a'))!;
    expect([box.x, box.y, box.width, box.height].map((n) => Number(n.toFixed(9)))).toEqual([4, -1, 3, 3]);
    const err = shapeError(() => doc.commands(el('b')));
    expect(err.code).toBe('use-symbol-viewbox');
    expect(err.describe('art/plate.svg')).toBe(
      "<use> at art/plate.svg line 5 points to the symbol #gear, which has its own viewBox. Pathogen doesn't read that yet: in the tool that made the file, expand the symbol.",
    );
    expect(shapeError(() => doc.commands(el('g'))).code).toBe('use-symbol-viewbox');
  });

  it("one that points nowhere is an error in the docs' words; one with no href draws nothing", () => {
    const { doc, el } = open(
      `<svg ${SVG}>\n<use id="a" href="#gear"/>\n<use id="b"/>\n<use id="c" href="https://example.com/x.svg#gear"/></svg>`,
    );
    const err = shapeError(() => doc.commands(el('a')));
    expect(err.code).toBe('use-missing');
    expect(err.describe('art/plate.svg')).toBe(
      "<use> at art/plate.svg line 2 points to #gear, which the file doesn't have.",
    );
    expect(doc.commands(el('b'))).toEqual([]);
    // A link out of the file was dropped as the file was read.
    expect(doc.commands(el('c'))).toEqual([]);
  });

  it.each([
    ['itself', '<use id="a" href="#a"/>'],
    ['another that points back', '<use id="a" href="#b"/><use id="b" href="#a"/>'],
    ['a group it is inside', '<g id="g"><use id="a" href="#g"/></g>'],
    ['a longer ring', '<use id="a" href="#b"/><g id="b"><use href="#c"/></g><g id="c"><g><use href="#b"/></g></g>'],
  ])('one that points at %s is refused, not followed for ever', (_name, body) => {
    const { doc, el } = open(`<svg ${SVG}>${body}</svg>`);
    const err = shapeError(() => doc.commands(el('a')));
    expect(err.code).toBe('use-loop');
    expect(err.describe('a.svg')).toMatch(/^<use> at a\.svg line 1 points to #\w+, which leads back to this <use>\.$/);
    expect(shapeError(() => doc.commands(doc.root)).code).toBe('use-loop');
  });

  it('uses that draw each other over and over are stopped', { timeout: 60_000 }, () => {
    // Ten levels, each drawing the one below ten times: ten thousand million shapes from 600 characters.
    const levels = Array.from(
      { length: 10 },
      (_, i) => `<g id="l${i + 1}">${`<use href="#l${i}"/>`.repeat(10)}</g>`,
    ).join('');
    const { doc, el } = open(
      `<svg ${SVG}><defs><path id="l0" d="M0 0L1 1"/>${levels}</defs><use id="top" href="#l10"/></svg>`,
    );
    const began = performance.now();
    const err = shapeError(() => doc.commands(el('top')));
    expect(err.code).toBe('too-many');
    expect(err.describe('art/plate.svg')).toBe(
      'art/plate.svg asks for more shapes at once than Pathogen reads: its <use> elements draw each other over and over.',
    );
    expect(performance.now() - began).toBeLessThan(20_000);
    // A level that fits is drawn: 10 to the 4th.
    expect(doc.drawnShapes(el('l4')).length).toBe(10_000);
    expect(MAX_SHAPES_VISITED).toBe(1_000_000);
  });
});

describe('files meant to break the paint', { timeout: 120_000 }, () => {
  it('a <style> of 100,000 rules, each for its own class', () => {
    const rules = Array.from({ length: 100_000 }, (_, i) => `.c${i}{fill:#${String(i % 1000).padStart(3, '0')}}`).join(
      '',
    );
    const began = performance.now();
    const { doc, el } = open(`<svg ${SVG}><style>${rules}</style><path id="p" class="c99999 c5"/><path id="q"/></svg>`);
    expect(doc.paint.ruleCount).toBe(100_000);
    // The later rule wins between two of the same weight.
    expect(doc.paint.valueOf(el('p'), 'fill')).toBe('#999');
    expect(doc.paint.valueOf(el('q'), 'fill')).toBe('black');
    expect(performance.now() - began).toBeLessThan(10_000);
  });

  it('rules that every element could match are refused past a limit, not tried for ever', () => {
    // 20,000 rules ending in the class every one of 1,000 elements has: 20 million tries.
    const rules = '.a .a .a{stroke:red}'.repeat(20_000);
    const paths = '<path class="a" d="M0 0L1 1"/>'.repeat(1000);
    const { doc } = open(`<svg ${SVG}><style>${rules}</style><g class="a">${paths}</g></svg>`);
    const began = performance.now();
    let error: unknown;
    try {
      doc.commands(doc.root);
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(SvgFileError);
    expect((error as SvgFileError).describe('art/plate.svg')).toBe(
      'art/plate.svg has more <style> rules, matching more elements, than Pathogen reads.',
    );
    expect(performance.now() - began).toBeLessThan(60_000);
    expect(MAX_RULE_TRIES).toBe(5_000_000);
  });

  it('5 MB of style text of each awkward kind', () => {
    const began = performance.now();
    for (const css of [
      'a;'.repeat(2_500_000),
      '{'.repeat(5_000_000),
      '}'.repeat(5_000_000),
      '/*'.repeat(2_500_000),
      '"'.repeat(5_000_001),
      '('.repeat(5_000_000),
      `.a{${'fill:red;'.repeat(550_000)}}`,
      '@media x{'.repeat(500_000),
      '.a,'.repeat(1_600_000),
    ]) {
      expect(() => readStyleSheet(css)).not.toThrow();
      expect(() => readDeclarations(css)).not.toThrow();
    }
    expect(performance.now() - began).toBeLessThan(60_000);
  });

  it('a 5 MB transform, and a 5 MB length', () => {
    const began = performance.now();
    expect(readTransform('translate(1 1) '.repeat(330_000))).not.toBeNull();
    expect(readTransform('a'.repeat(5_000_000))).toBeNull();
    expect(readTransform(`rotate(${'1 '.repeat(2_500_000)})`)).toBeNull();
    expect(readLength('9'.repeat(5_000_000))).toEqual({ ok: false, unit: null });
    expect(readLength(`1${'x'.repeat(5_000_000)}`).ok).toBe(false);
    expect(performance.now() - began).toBeLessThan(20_000);
  });
});

describe('found in review', () => {
  const pairs = (list: [string, string | null][]): Record<string, string | null> => Object.fromEntries(list);

  it('a chain of <use> elements, each pointing to the next, is refused past 100, not followed until it crashes', () => {
    const chain = (n: number): string =>
      `<svg ${SVG}>${Array.from({ length: n }, (_, i) => `<use id="u${i}" href="#u${i + 1}"/>`).join('')}<path id="u${n}" d="M0 0L1 1"/></svg>`;
    // 20,000 of them ran the reader out of stack: a RangeError, which nothing was ready for.
    for (const n of [101, 20_000, 250_000]) {
      const { doc, el } = open(chain(n));
      const err = shapeError(() => doc.commands(el('u0')));
      expect(err.code).toBe('too-many');
      expect(err.describe('art/plate.svg')).toBe(
        "<use> at art/plate.svg line 1 is more than 100 steps along a chain of <use> elements, each pointing to the next, which Pathogen doesn't read.",
      );
      expect(shapeError(() => doc.commands(doc.root)).code).toBe('too-many');
    }
    // A hundred is read.
    const fits = open(chain(100));
    expect(fits.doc.drawnShapes(fits.el('u0')).length).toBe(1);
    expect(MAX_USE_DEPTH).toBe(100);
  });

  it("a <use>'s styles are its own: what the shape it points to is drawn in", () => {
    const { doc, el } = open(`<svg ${SVG}>
      <defs><path id="p" d="M0 0L1 1"/></defs>
      <g stroke="navy"><use id="u" href="#p" fill="red" opacity=".5" transform="scale(3)" stroke-width="1"/></g>
    </svg>`);
    expect(pairs(doc.paint.drawn(el('u'), doc.matrixOf(el('u'))))).toEqual({
      fill: 'red',
      stroke: 'navy',
      'stroke-width': '3',
      opacity: '0.5',
    });
    // The path, asked as itself, has only what it sets and what's around it in the file.
    expect(pairs(doc.paint.drawn(el('p'), doc.matrixOf(el('p'))))).toEqual({
      fill: 'black',
      stroke: 'none',
      'stroke-width': '1',
    });
  });

  it('a <switch> passes over a <title> or a <desc> to the first child it could draw', () => {
    const { doc, el } = open(`<svg ${SVG}>
      <switch id="s"><title>t</title><desc>d</desc><metadata/><g><path id="p" d="M0 0L1 1"/></g><path d="M0 0L2 2"/></switch>
      <switch id="t"><text>words</text><path d="M0 0L3 3"/></switch>
    </svg>`);
    expect(doc.drawnShapes(el('s')).map((s) => s.element)).toEqual([el('p')]);
    // Text is what a browser would draw there; it has no outline, so nothing is.
    expect(doc.drawnShapes(el('t'))).toEqual([]);
  });

  it('a shape that says visible inside a hidden group is drawn', () => {
    const { doc, el } = open(`<svg ${SVG}>
      <g visibility="hidden">
        <path id="seen" visibility="visible" d="M0 0L1 1"/><path id="unseen" d="M0 0L2 2"/>
        <g><path id="deep" style="visibility: visible" d="M0 0L3 3"/></g>
        <g visibility="visible"><path id="again" d="M0 0L4 4"/></g>
      </g>
      <g display="none"><path id="gone" display="inline" visibility="visible" d="M0 0L5 5"/></g>
      <defs><path id="target" d="M0 0L6 6"/></defs><use id="hidden-use" href="#target" visibility="hidden"/>
    </svg>`);
    // `display: none` can't be undone from inside; `visibility: hidden` can.
    expect(doc.drawnShapes(doc.root).map((s) => s.element)).toEqual([el('seen'), el('deep'), el('again')]);
  });

  it("a dash pattern's mistake shows the whole pattern; a comma with nothing after it adds nothing", () => {
    const { doc, el } = open(
      `<svg ${SVG}><path id="a" stroke-dasharray="4, 2em"/><path id="b" stroke-dasharray="5, "/><path id="c" stroke-dasharray=" , "/></svg>`,
    );
    expect(() => doc.paint.drawn(el('a'), doc.matrixOf(el('a')))).toThrow(/has stroke-dasharray: 4, 2em\./);
    expect(pairs(doc.paint.drawn(el('b'), doc.matrixOf(el('b'))))['stroke-dasharray']).toBe('5');
    expect(pairs(doc.paint.drawn(el('c'), doc.matrixOf(el('c'))))['stroke-dasharray']).toBe('none');
  });

  it("opacity: inherit is the group's opacity, once more", () => {
    const { doc, el } = open(
      `<svg ${SVG}><g opacity="0.5"><path id="p" opacity="inherit"/></g><path id="q" opacity="inherit"/></svg>`,
    );
    expect(pairs(doc.paint.drawn(el('p'), doc.matrixOf(el('p')))).opacity).toBe('0.25');
    // With nothing to inherit, it's SVG's own: no opacity at all.
    expect('opacity' in pairs(doc.paint.drawn(el('q'), doc.matrixOf(el('q'))))).toBe(false);
  });

  it('transforms too large for a number to hold are an error, not a shape of NaN', () => {
    const { doc, el } = open(
      `<svg ${SVG}>\n<g transform="scale(1e200)"><g id="g" transform="scale(1e200)"><path id="p" d="M0 0L1 1" stroke-width="2"/></g></g></svg>`,
    );
    const err = shapeError(() => doc.commands(el('p')));
    expect(err.code).toBe('transform');
    // Asked for the path, it's the path that is named; walking down from the top, the group where it went wrong.
    expect(err.describe('a.svg')).toBe(
      '<path id="p"> at a.svg line 2 is under transforms too large for a number to hold.',
    );
    expect(shapeError(() => doc.matrixOf(el('p'))).code).toBe('transform');
    expect(shapeError(() => doc.commands(doc.root)).describe('a.svg')).toBe(
      '<g id="g"> at a.svg line 2 is under transforms too large for a number to hold.',
    );
  });

  it('a <use> whose link has no # in it draws nothing', () => {
    const { doc, el } = open(`<svg ${SVG}><path id="gear" d="M0 0L1 1"/><use id="u" data-x="1"/></svg>`);
    expect(doc.commands(el('u'))).toEqual([]);
  });
});

describe('real files', () => {
  const root = 'tests/fixtures/svg-import';
  const files = ['inkscape', 'illustrator', 'figma'].flatMap((tool) =>
    readdirSync(`${root}/${tool}`)
      .filter((name) => name.endsWith('.svg'))
      .map((name) => `${tool}/${name}`),
  );

  // How many shapes each file draws, as counted when the pictures were checked against Chrome
  // (project-docs/modules/verify/svg-import/step2-real-files.md).
  const SHAPES: Record<string, number> = {
    'inkscape/Intervals_of_lattice.svg': 10,
    'inkscape/Right-hand_and_left-hand_coordinate_systems.svg': 24,
    'inkscape/Supporting_hyperplane3_-_ray.svg': 6,
    'inkscape/Tetrahedron_and_edge_midpoints.svg': 25,
    'illustrator/A_rake_and_a_shovel_in_saltire.svg': 4,
    'illustrator/Available_Energy-3.svg': 12,
    'illustrator/Counting_the_triangles.svg': 22,
    'illustrator/Dipole_in_uniform_H_field.svg': 41,
    'illustrator/Leitner_system_alternative.svg': 51,
    'illustrator/Wikimania_fork_2026.svg': 12,
    'figma/Codex_OR_icon.svg': 2,
    'figma/Magnetic_Dip.svg': 80,
    'figma/Magnetic_dip_and_shifting_in_CG.svg': 42,
    'figma/Traffic_Signal_Components_United_States_.svg': 194,
    'figma/Turning_error_diagram_for_animation.svg': 41,
  };

  it('the counts cover every file', () => {
    expect(Object.keys(SHAPES).sort()).toEqual([...files].sort());
  });

  it.each(files)('%s: every shape it draws reads, in place and in its paint', (file) => {
    const doc = new SvgDocument(readFileSync(`${root}/${file}`, 'utf8'));
    const shapes = doc.drawnShapes(doc.root);
    expect(shapes.length).toBe(SHAPES[file]);
    for (const shape of shapes) {
      // Each starts with a move from the file's (0, 0), and every number is one.
      expect(shape.commands[0].command).toBe('m');
      expect(shape.commands[0].start).toEqual({ x: 0, y: 0 });
      for (const command of shape.commands) {
        expect(command.args.every(Number.isFinite)).toBe(true);
        expect(Number.isFinite(command.end.x) && Number.isFinite(command.end.y)).toBe(true);
      }
      // Its paint as drawn: the three that are always there, and nothing a style couldn't take a length from.
      const drawn = Object.fromEntries(doc.paint.drawn(shape.element, shape.matrix));
      expect(drawn.fill).toBeDefined();
      expect(drawn.stroke).toBeDefined();
      expect(Number(drawn['stroke-width'])).toBeGreaterThanOrEqual(0);
      expect(drawn.fill.startsWith('url(')).toBe(false);
    }
    // The document as one run joins them, and has a box.
    const all = doc.commands(doc.root);
    expect(all.length).toBe(shapes.reduce((sum, s) => sum + s.commands.length, 0));
    for (let i = 1; i < all.length; i++) expect(all[i].start).toEqual(all[i - 1].end);
    const box = doc.boundingBox(doc.root)!;
    expect(box.width).toBeGreaterThan(0);
    expect(box.height).toBeGreaterThan(0);
    expect(doc.viewBox()).not.toBeNull();
  });

  it('an Inkscape file with no viewBox and a width in pt takes its box from the size', () => {
    const doc = new SvgDocument(readFileSync(`${root}/inkscape/Supporting_hyperplane3_-_ray.svg`, 'utf8'));
    expect(doc.size('width')).toBe('531.02185pt');
    expect(doc.viewBox()!.width).toBeCloseTo((531.02185 * 96) / 72, 6);
  });

  it("Illustrator's class rules give each shape its paint", () => {
    const doc = new SvgDocument(readFileSync(`${root}/illustrator/Wikimania_fork_2026.svg`, 'utf8'));
    expect(doc.paint.ruleCount).toBeGreaterThan(0);
    const fills = new Set(doc.drawnShapes(doc.root).map((s) => doc.paint.valueOf(s.element, 'fill')));
    // More than one colour, none of them SVG's default: the rules were found.
    expect(fills.size).toBeGreaterThan(1);
    expect(fills.has('black')).toBe(false);
  });
});
