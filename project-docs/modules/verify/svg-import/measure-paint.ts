// Times for note 122: the paint and shape code on files meant to break it, and on 5 MB.
//
//   npx tsx project-docs/modules/verify/svg-import/measure-paint.ts
import { readFileSync } from 'node:fs';

import { SvgDocument, SvgShapeError } from '../../../../src/svg-file/document';
import { SvgFileError } from '../../../../src/svg-file/xml';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';

function time(name: string, run: () => string): void {
  let best = Infinity;
  let outcome = '';
  for (let i = 0; i < 3; i++) {
    const began = performance.now();
    try {
      outcome = run();
    } catch (err) {
      if (!(err instanceof SvgShapeError) && !(err instanceof SvgFileError)) throw err;
      outcome = `refused: ${err.describe('a.svg').slice(0, 70)}`;
    }
    best = Math.min(best, performance.now() - began);
  }
  console.log(`${name.padEnd(52)} ${best.toFixed(0).padStart(6)} ms  ${outcome}`);
}

const everything = (source: string): string => {
  const doc = new SvgDocument(source);
  const shapes = doc.drawnShapes(doc.root);
  for (const shape of shapes) doc.paint.drawn(shape.element, shape.matrix);
  return `${shapes.length} shapes, ${doc.paint.ruleCount} rules`;
};

time('a <style> of 100,000 rules, one path', () =>
  everything(
    `<svg ${SVG}><style>${Array.from({ length: 100_000 }, (_, i) => `.c${i}{fill:red}`).join('')}</style><path class="c5" d="M0 0L1 1"/></svg>`,
  ),
);
time('20,000 rules that 1,000 elements could all match', () =>
  everything(
    `<svg ${SVG}><style>${'.a .a .a{stroke:red}'.repeat(20_000)}</style><g class="a">${'<path class="a" d="M0 0L1 1"/>'.repeat(1000)}</g></svg>`,
  ),
);
time('a chain of 250,000 <use>', () =>
  everything(
    `<svg ${SVG}>${Array.from({ length: 250_000 }, (_, i) => `<use id="u${i}" href="#u${i + 1}"/>`).join('')}<path id="u250000" d="M0 0L1 1"/></svg>`,
  ),
);
time('<use> ten levels deep, ten at each', () =>
  everything(
    `<svg ${SVG}><defs><path id="l0" d="M0 0L1 1"/>${Array.from({ length: 10 }, (_, i) => `<g id="l${i + 1}">${`<use href="#l${i}"/>`.repeat(10)}</g>`).join('')}</defs><use href="#l10"/></svg>`,
  ),
);
time('a <use> that points at itself', () => everything(`<svg ${SVG}><use id="a" href="#a"/></svg>`));

const inner = (file: string): string => {
  const text = readFileSync(file, 'utf8');
  return text.slice(text.indexOf('>', text.indexOf('<svg')) + 1, text.lastIndexOf('</svg>'));
};
for (const [name, file, ns] of [
  ['5 MB of an Inkscape drawing', 'tests/fixtures/svg-import/inkscape/Tetrahedron_and_edge_midpoints.svg', 'xmlns:inkscape="i" xmlns:sodipodi="s" xmlns:rdf="r" xmlns:cc="c" xmlns:dc="d"'],
  ['5 MB of a Figma drawing', 'tests/fixtures/svg-import/figma/Traffic_Signal_Components_United_States_.svg', ''],
] as const) {
  const piece = inner(file).replace(/\sid="[^"]*"/g, '');
  const source = `<svg ${SVG} ${ns}>${piece.repeat(Math.ceil(5e6 / piece.length))}</svg>`;
  time(`${name}: read, every shape, every paint`, () => everything(source));
}
time('250,000 small paths: read, every shape, every paint', () =>
  everything(`<svg ${SVG}>${'<path d="M0 0L1 1"/>'.repeat(250_000)}</svg>`),
);
