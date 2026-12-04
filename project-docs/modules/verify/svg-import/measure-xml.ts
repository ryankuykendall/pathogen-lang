// Time and memory of the XML reader on 5 MB files of different shapes.
//
//   npx tsx project-docs/modules/verify/svg-import/measure-xml.ts
import { readFileSync } from 'node:fs';

import { readSvgXml } from '../../../../src/svg-file/xml';

const SVG = 'xmlns="http://www.w3.org/2000/svg"';

function fill(body: string, bytes: number): string {
  return `<svg ${SVG}>${body.repeat(Math.ceil(bytes / body.length))}</svg>`;
}

// The inside of a real file (its root's children), repeated to 5 MB.
const real = readFileSync('tests/fixtures/svg-import/inkscape/Tetrahedron_and_edge_midpoints.svg', 'utf8');
const inner = real.slice(real.indexOf('>', real.indexOf('<svg')) + 1, real.lastIndexOf('</svg>'));
const figma = readFileSync('tests/fixtures/svg-import/figma/Traffic_Signal_Components_United_States_.svg', 'utf8');
const figmaInner = figma.slice(figma.indexOf('>', figma.indexOf('<svg')) + 1, figma.lastIndexOf('</svg>'));

const cases: [string, string][] = [
  ['an Inkscape drawing, repeated', `<svg ${SVG} xmlns:inkscape="i" xmlns:sodipodi="s" xmlns:rdf="r" xmlns:cc="c" xmlns:dc="d">${inner.repeat(Math.ceil(5_000_000 / inner.length))}</svg>`],
  ['a Figma drawing, repeated', fill(figmaInner, 5_000_000)],
  ['small paths', fill('<path d="M0 0L1 1"/>', 5_000_000)],
  ['one path of 5 MB', `<svg ${SVG}><path d="M0 0${' l1.25 -3.5'.repeat(455_000)}"/></svg>`],
  ['many attributes', fill('<rect x="1" y="2" width="3" height="4" rx="5" fill="#abc" stroke="#def" stroke-width="2" id="r"/>', 5_000_000)],
];

for (const [name, source] of cases) {
  // Warm up, then take the best of five.
  readSvgXml(source);
  let best = Infinity;
  let count = 0;
  for (let i = 0; i < 5; i++) {
    const began = performance.now();
    count = readSvgXml(source).elementCount;
    best = Math.min(best, performance.now() - began);
  }
  globalThis.gc?.();
  const before = process.memoryUsage().heapUsed;
  const tree = readSvgXml(source);
  globalThis.gc?.();
  const held = process.memoryUsage().heapUsed - before;
  console.log(
    `${name.padEnd(32)} ${(source.length / 1e6).toFixed(1)} MB  ${String(count).padStart(7)} elements  ${best.toFixed(0).padStart(4)} ms  tree holds ${(held / 1e6).toFixed(1)} MB (${(held / source.length).toFixed(1)}× the file)`,
  );
  if (tree.elementCount !== count) throw new Error('count changed');
}
