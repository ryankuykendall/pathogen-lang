// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { stripToDrawing } from '../playground/utils/export-drawing-only.ts';

/**
 * An export's clone of the preview, as the dialog holds it before download:
 * the shape read from a real export of the laser-cut box on 2026-12-18
 * (project-docs/modules-articles/b5/shoot-box.ts --export).
 */
function exportClone(layers: string, extra = ''): SVGSVGElement {
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg" width="328" height="170" viewBox="0 0 328 170">` +
      `<defs>${extra}</defs>` +
      `<rect id="preview-bg" width="328" height="170" fill="#f5f5f5" x="0" y="0"/>` +
      `<g id="preview-layers">${layers}</g>` +
      `<path id="preview-path" fill="none" stroke="#000000" stroke-width="2" d=""/>` +
      `<g id="pathogen-watermark"><text x="326" y="168"><tspan>Created in</tspan><tspan>pathogen.studio</tspan></text></g>` +
      `</svg>`,
    'image/svg+xml',
  );
  return doc.documentElement as unknown as SVGSVGElement;
}

const CUT =
  '<path data-layer-name="cut" d="M 16 16 h 120" fill="none" stroke="#228be6" stroke-width="0.5" data-has-layer-stroke="true" data-has-layer-stroke-width="true"/>';
const ETCH =
  '<path data-layer-name="etch" d="M 68 57 L 24 52" fill="none" stroke="#e03131" stroke-width="0.5" data-has-layer-stroke="true" data-has-layer-stroke-width="true"/>';

const OPEN = '<svg xmlns="http://www.w3.org/2000/svg" width="328" height="170" viewBox="0 0 328 170">';

function serialized(svg: SVGSVGElement): string {
  return new XMLSerializer().serializeToString(svg);
}

describe('stripToDrawing', () => {
  it('leaves the <svg> and one element for each layer, named by id', () => {
    const svg = exportClone(CUT + ETCH);
    stripToDrawing(svg);
    expect(serialized(svg)).toBe(
      `${OPEN}` +
        '<path data-layer-name="cut" id="cut" d="M 16 16 h 120" fill="none" stroke="#228be6" stroke-width="0.5"/>' +
        '<path data-layer-name="etch" id="etch" d="M 68 57 L 24 52" fill="none" stroke="#e03131" stroke-width="0.5"/>' +
        '</svg>',
    );
  });

  it('removes the legend and the grid, with the grid pattern under either of its ids', () => {
    for (const patternId of ['grid-pattern', 'snapshot-grid']) {
      const svg = exportClone(CUT, `<pattern id="${patternId}"><path id="grid-path" d="M 10 0 L 0 0 0 10"/></pattern>`);
      const grid = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'rect');
      grid.setAttribute('id', 'preview-grid');
      grid.setAttribute('fill', `url(#${patternId})`);
      svg.insertBefore(grid, svg.querySelector('#preview-layers'));
      const legend = svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'g');
      legend.setAttribute('id', 'pathogen-legend');
      legend.appendChild(svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'rect'));
      svg.appendChild(legend);

      stripToDrawing(svg);
      expect(serialized(svg)).toBe(
        `${OPEN}<path data-layer-name="cut" id="cut" d="M 16 16 h 120" fill="none" stroke="#228be6" stroke-width="0.5"/></svg>`,
      );
    }
  });

  it('keeps the definitions the layers use', () => {
    const svg = exportClone(
      '<path data-layer-name="plate" d="M 0 0 h 10" fill="url(#fade)"/>',
      '<linearGradient id="fade"><stop offset="0" stop-color="#000"/></linearGradient>',
    );
    stripToDrawing(svg);
    expect(serialized(svg)).toBe(
      `${OPEN}<defs><linearGradient id="fade"><stop offset="0" stop-color="#000"/></linearGradient></defs>` +
        '<path data-layer-name="plate" id="plate" d="M 0 0 h 10" fill="url(#fade)"/></svg>',
    );
  });

  it('leaves out a layer hidden in the inspector, and every text of a hidden text layer', () => {
    const svg = exportClone(
      `${CUT}<path data-layer-name="etch" d="M 1 1 h 2" style="display: none;"/>` +
        '<text data-layer-name="notes" x="1" y="2" style="display:none">one</text>' +
        '<text data-layer-name="notes" x="1" y="9" style="display:none">two</text>',
    );
    stripToDrawing(svg);
    expect(Array.from(svg.children, (el) => el.getAttribute('data-layer-name'))).toEqual(['cut']);
  });

  it('reads "display: none" among other declarations and however it is spaced, and nothing else as hidden', () => {
    const svg = exportClone(
      '<path data-layer-name="one" d="M 0 0 h 1" style="stroke: red; display : none"/>' +
        '<path data-layer-name="two" d="M 0 0 h 2" style="DISPLAY:none"/>' +
        '<path data-layer-name="three" d="M 0 0 h 3" style="display: inline; opacity: 0.5"/>' +
        '<path data-layer-name="four" d="M 0 0 h 4" style=""/>',
    );
    stripToDrawing(svg);
    expect(Array.from(svg.children, (el) => el.getAttribute('data-layer-name'))).toEqual(['three', 'four']);
    expect(svg.querySelector('[data-layer-name="four"]')!.hasAttribute('style')).toBe(false);
    expect(svg.querySelector('[data-layer-name="three"]')!.getAttribute('style')).toBe('display: inline; opacity: 0.5');
  });

  it('removes the attributes the preview keeps for itself, on layers and on definitions', () => {
    const svg = exportClone(
      '<path data-layer-name="plate" d="M 0 0 h 10" fill="url(#fade)" data-orig-mask="url(#hole)" data-orig-clip-path="url(#edge)"/>',
      '<style data-css-properties="true">@property --ink { syntax: "*"; inherits: true; }</style>' +
        '<linearGradient id="fade" data-gradient-def="fade"/><mask id="hole" data-mask-def="hole"/>' +
        '<clipPath id="edge" data-clippath-def="edge"/><pattern id="dots" data-pattern-def="dots"/>' +
        '<marker id="tip" data-marker-def="tip"/><filter id="blur" data-filter-def="blur" data-fragment-layer="art"/>',
    );
    stripToDrawing(svg);
    const left = Array.from(svg.querySelectorAll('*')).flatMap((el) =>
      Array.from(el.attributes, (attribute) => attribute.name).filter((name) => name.startsWith('data-')),
    );
    expect(left).toEqual(['data-layer-name']);
    // The definitions themselves stay: the layers use them.
    expect(Array.from(svg.querySelector('defs')!.children, (el) => el.tagName)).toEqual([
      'style',
      'linearGradient',
      'mask',
      'clipPath',
      'pattern',
      'marker',
      'filter',
    ]);
  });

  it('keeps an attribute’s namespace when it puts the id after the name', () => {
    const svg = exportClone('<text data-layer-name="notes" xml:space="preserve" x="1" y="2">a  b</text>');
    stripToDrawing(svg);
    const text = svg.querySelector('text')!;
    expect(Array.from(text.attributes, (attribute) => attribute.name)).toEqual(['data-layer-name', 'id', 'xml:space', 'x', 'y']);
    expect(text.getAttributeNS('http://www.w3.org/XML/1998/namespace', 'space')).toBe('preserve');
  });

  it('gives a layer of several elements one id, on the first', () => {
    const svg = exportClone(
      '<text data-layer-name="notes" x="1" y="2">one</text><text data-layer-name="notes" x="1" y="9">two</text>',
    );
    stripToDrawing(svg);
    expect(Array.from(svg.children, (el) => el.getAttribute('id'))).toEqual(['notes', null]);
  });

  it('names a group layer and the layers inside it', () => {
    const svg = exportClone(`<g data-layer-name="beam">${CUT}${ETCH}</g>`);
    stripToDrawing(svg);
    expect(Array.from(svg.querySelectorAll('[id]'), (el) => `${el.tagName}#${el.getAttribute('id')}`)).toEqual([
      'g#beam',
      'path#cut',
      'path#etch',
    ]);
    expect(svg.children.length).toBe(1);
  });

  it('gives no id to the layer a program draws on when it names none', () => {
    const svg = exportClone('<path data-layer-name="default" d="M 0 0 h 5" fill="none" stroke="#000" stroke-width="2"/>');
    stripToDrawing(svg);
    expect(serialized(svg)).toBe(
      `${OPEN}<path data-layer-name="default" d="M 0 0 h 5" fill="none" stroke="#000" stroke-width="2"/></svg>`,
    );
  });

  it('leaves a layer without an id when a definition has its name already', () => {
    const svg = exportClone(
      '<path data-layer-name="fade" d="M 0 0 h 10" fill="url(#fade)"/>',
      '<linearGradient id="fade"/>',
    );
    stripToDrawing(svg);
    expect(svg.querySelectorAll('[id="fade"]').length).toBe(1);
    expect(svg.querySelector('path')!.hasAttribute('id')).toBe(false);
  });

  it('keeps a drawing made on the lone path, without the preview’s id', () => {
    const svg = exportClone('');
    svg.querySelector('#preview-path')!.setAttribute('d', 'M 0 0 L 9 9');
    stripToDrawing(svg);
    expect(serialized(svg)).toBe(`${OPEN}<path fill="none" stroke="#000000" stroke-width="2" d="M 0 0 L 9 9"/></svg>`);
  });

  it('keeps the layers’ group when it carries more than its id', () => {
    const svg = exportClone(CUT);
    svg.querySelector('#preview-layers')!.setAttribute('transform', 'translate(4 0)');
    stripToDrawing(svg);
    const group = svg.querySelector('g')!;
    expect(group.getAttribute('transform')).toBe('translate(4 0)');
    expect(group.hasAttribute('id')).toBe(false);
    expect(group.querySelector('path')!.getAttribute('id')).toBe('cut');
  });
});
