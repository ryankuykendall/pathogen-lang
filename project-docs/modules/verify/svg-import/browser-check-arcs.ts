// SVG import, step 1: does a browser agree with the matrix transform?
//
//   npx tsx project-docs/modules/verify/svg-import/browser-check-arcs.ts
//
// For each shape and each matrix, the page holds two paths:
//   A  the shape as written, with transform="matrix(…)": the browser does the transform
//   B  our commands after transformShape(), with no transform
// and measures how far apart the two drawn curves are (both ways). It then
// writes a picture: A in thick red under B in thin black. Where they agree,
// every black line runs down the middle of a red one.
//
// What this can show: a wrong turn, radius, flag or sweep, which would be
// off by whole units. What it can't: the last digits. Chrome draws an arc as
// a few cubic curves, each off by up to about 0.03% of the radius, on both
// paths independently. tests/svg-file-geometry.test.ts holds the 1e-6 check.
import { mkdirSync, writeFileSync } from 'node:fs';

import puppeteer from 'puppeteer';

import { computeBoundingBox } from '../../../../src/evaluator/path-transforms';
import { multiply, rotate, scale, skewX, skewY, translate } from '../../../../src/svg-file/matrix';
import { readPathData } from '../../../../src/svg-file/path-data';
import { transformShape } from '../../../../src/svg-file/place';
import { ellipseCommands, rectCommands } from '../../../../src/svg-file/shapes';

import type { PathBlockCommand } from '../../../../src/evaluator/types';
import type { Matrix } from '../../../../src/svg-file/matrix';

const OUT = 'project-docs/modules/verify/svg-import';

const MATRICES: [string, Matrix][] = [
  ['translate', translate(12, -7)],
  ['rotate 37', rotate(37)],
  ['rotate about a point', rotate(-110, 30, 40)],
  ['scale 2.5', scale(2.5)],
  ['scale 2, 1', scale(2, 1)],
  ['mirror', scale(-1, 1)],
  ['scale 1.5, -0.4', scale(1.5, -0.4)],
  ['skewX 30', skewX(30)],
  ['skewY -20', skewY(-20)],
  ['matrix', [0.8, 0.3, -0.5, 1.2, 10, -4]],
  ['mirroring matrix', [0.2, 1.1, 0.9, -0.3, -5, 8]],
  ['product', multiply(translate(40, 10), multiply(rotate(25), multiply(skewX(15), scale(3, 0.5))))],
  ['product with a mirror', multiply(rotate(200), multiply(scale(1, -2), skewY(35)))],
];

const dOf = (commands: PathBlockCommand[]): string => commands.map((c) => `${c.command}${c.args.join(' ')}`).join(' ');

const SHAPES: [string, string][] = [
  ['quarter circle', 'M 10 20 A 30 30 0 0 1 40 50'],
  ['the long way round', 'M 10 20 A 30 30 0 1 0 40 50'],
  ['ellipse arc', 'M 0 0 A 40 15 0 0 1 50 20'],
  ['turned ellipse, long', 'M 0 0 A 40 15 30 1 1 50 20'],
  ['turned, anticlockwise', 'M 5 5 A 40 15 -65 0 0 -20 30'],
  ['radii too short', 'M 0 0 A 10 5 20 0 1 100 0'],
  ['half a circle', 'M 0 0 A 25 25 0 1 1 50 0'],
  ['relative arc', 'M 3 4 a 12 7 80 1 0 -9 14'],
  ['<rect rx>', dOf(rectCommands({ x: 5, y: 10, width: 60, height: 36, rx: 12, ry: 7 }))],
  ['<ellipse>', dOf(ellipseCommands(30, 20, 28, 14))],
  ['curves', 'M 0 30 C 10 0 30 0 40 30 S 70 60 80 30 Q 90 10 100 30 T 120 30 H 130 V 50 Z'],
  ['arcs between lines', 'M 10 10 L 30 10 A 20 12 15 0 1 60 30 L 60 50 a 9 9 0 1 0 -18 0 Z'],
];

interface Case {
  shape: string;
  matrix: string;
  source: string;
  m: Matrix;
  ours: string;
  /** Each drawn command as a path of its own, before and after: the two lists match one to one. */
  sourceParts: string[];
  oursParts: string[];
  box: { x: number; y: number; width: number; height: number };
}

/**
 * One path per drawn command, so each is measured against its own counterpart
 * and a corner is always an end point. Measured whole, a path's samples fall
 * at different places around its corners before and after a skew, and the gap
 * between two polylines that cut a corner differently looks like an error.
 */
function parts(commands: PathBlockCommand[]): string[] {
  const out: string[] = [];
  for (const c of commands) {
    if (c.command === 'm') continue;
    const from = `M${c.start.x} ${c.start.y}`;
    out.push(c.command === 'z' ? `${from} L${c.end.x} ${c.end.y}` : `${from} ${c.command}${c.args.join(' ')}`);
  }
  return out;
}

const cases: Case[] = [];
for (const [shape, source] of SHAPES) {
  for (const [matrix, m] of MATRICES) {
    const before = readPathData(source);
    const moved = transformShape(before, m);
    // The box of the drawn part: without the first move from the file's (0, 0).
    const box = computeBoundingBox([{ ...moved[0], start: moved[0].end, args: [0, 0] }, ...moved.slice(1)]);
    cases.push({ shape, matrix, source, m, ours: dOf(moved), sourceParts: parts(before), oursParts: parts(moved), box });
  }
}

// Runs in the page. For each command: samples it before and after, moves the
// "before" samples by the matrix, and takes the larger of the two one-way
// distances between the polylines. A case's number is its worst command's.
const MEASURE = `(cases) => {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  document.body.appendChild(svg);
  const sample = (d, n) => {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
    const total = path.getTotalLength();
    const points = [];
    for (let i = 0; i <= n; i++) {
      const p = path.getPointAtLength((total * i) / n);
      points.push([p.x, p.y]);
    }
    path.remove();
    return points;
  };
  const toSegment = (p, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    let t = len2 === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
  };
  const oneWay = (from, to) => {
    let worst = 0;
    for (const p of from) {
      let best = Infinity;
      for (let i = 1; i < to.length; i++) best = Math.min(best, toSegment(p, to[i - 1], to[i]));
      worst = Math.max(worst, best);
    }
    return worst;
  };
  return cases.map((c) => {
    const [a, b, cc, d, e, f] = c.m;
    if (c.sourceParts.length !== c.oursParts.length) return Infinity;
    let worst = 0;
    c.sourceParts.forEach((part, i) => {
      const A = sample(part, 400).map(([x, y]) => [a * x + cc * y + e, b * x + d * y + f]);
      const B = sample(c.oursParts[i], 400);
      // Ends first: a command that ran the wrong way round would still lie on the same curve.
      const ends = Math.max(
        Math.hypot(A[0][0] - B[0][0], A[0][1] - B[0][1]),
        Math.hypot(A[400][0] - B[400][0], A[400][1] - B[400][1]),
      );
      worst = Math.max(worst, ends, oneWay(A, B), oneWay(B, A));
    });
    return worst;
  });
}`;

const CELL = 150;
const LABEL = 30;
const LEFT = 150;

function picture(): { svg: string; width: number; height: number } {
  const width = LEFT + MATRICES.length * CELL;
  const height = LABEL + SHAPES.length * CELL;
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="system-ui, sans-serif" font-size="11">`,
    `<rect width="${width}" height="${height}" fill="#fff"/>`,
  ];
  MATRICES.forEach(([name], col) => {
    parts.push(`<text x="${LEFT + col * CELL + CELL / 2}" y="18" text-anchor="middle">${name}</text>`);
  });
  SHAPES.forEach(([name], row) => {
    parts.push(`<text x="8" y="${LABEL + row * CELL + CELL / 2}">${name.replace(/</g, '&lt;')}</text>`);
  });
  cases.forEach((c, i) => {
    const row = Math.floor(i / MATRICES.length);
    const col = i % MATRICES.length;
    const pad = Math.max(c.box.width, c.box.height) * 0.12 + 1;
    const side = Math.max(c.box.width, c.box.height) + 2 * pad;
    const vx = c.box.x + c.box.width / 2 - side / 2;
    const vy = c.box.y + c.box.height / 2 - side / 2;
    parts.push(
      `<svg x="${LEFT + col * CELL + 6}" y="${LABEL + row * CELL + 6}" width="${CELL - 12}" height="${CELL - 12}" viewBox="${vx} ${vy} ${side} ${side}">`,
      `<path d="${c.source}" transform="matrix(${c.m.join(' ')})" fill="none" stroke="#e5484d" stroke-width="5" vector-effect="non-scaling-stroke"/>`,
      `<path d="${c.ours}" fill="none" stroke="#111" stroke-width="1" vector-effect="non-scaling-stroke"/>`,
      `</svg>`,
    );
  });
  parts.push('</svg>');
  return { svg: parts.join('\n'), width, height };
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ headless: 'shell', args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    await page.setContent('<html><body style="margin:0;background:#fff"></body></html>');
    const worst = (await page.evaluate(`(${MEASURE})(${JSON.stringify(cases)})`)) as number[];

    // Chrome's own error on an arc grows with the drawn size; judge each case against it.
    let failed = 0;
    const rows: string[] = [];
    SHAPES.forEach(([shape], row) => {
      const cells = MATRICES.map((_, col) => {
        const i = row * MATRICES.length + col;
        const size = Math.max(cases[i].box.width, cases[i].box.height);
        const limit = Math.max(0.02, size * 0.001);
        if (!(worst[i] <= limit)) failed++;
        return `${worst[i].toFixed(4)}${worst[i] <= limit ? '' : ' !'}`;
      });
      rows.push(`| ${shape.replace(/</g, '&lt;')} | ${cells.join(' | ')} |`);
    });
    const table = [
      `| | ${MATRICES.map(([name]) => name).join(' | ')} |`,
      `|---|${MATRICES.map(() => '---').join('|')}|`,
      ...rows,
    ].join('\n');
    const overall = Math.max(...worst);
    const report = [
      '# Arcs under a matrix, against a browser',
      '',
      `Written by \`browser-check-arcs.ts\` (${new Date().toISOString().slice(0, 10)}). Each number is the largest distance, in the file's units, between the curve Chrome draws for a shape with \`transform="matrix(…)"\` and the curve it draws for our transformed commands with no transform, measured command by command. ${cases.length} cases; the largest is ${overall.toFixed(4)}; ${failed} over their limit (0.1% of the drawn size, or 0.02). The picture beside this file (\`step1-arcs-in-a-browser.png\`) draws the first in thick red under the second in thin black.`,
      '',
      'What the numbers are, and are not:',
      '',
      "- **They show the transform is right in kind:** a wrong turn, radius, flag or sweep would be off by whole units.",
      "- **They are Chrome's error, not ours.** Chrome draws an arc as a few cubic curves, worked out in single precision, and cuts the arc into those curves at different places before and after a skew or an uneven scale. So the two drawings differ by up to about 0.05% of the radius where an arc is long. The row with no arcs (`curves`) is at or near 0 everywhere, and so are the columns that keep a circle a circle (translate, rotate, an even scale, a mirror), but for one kind of arc.",
      "- **That kind is an exact half of an ellipse** (`radii too short`, `half a circle`, `<ellipse>`). Its centre comes from the square root of a number that should be 0, and in single precision isn't, so Chrome's own two drawings of the same half-ellipse differ by up to 0.03 even under a plain translate. Note 119 has the same effect in our own arithmetic, at about 1e-6.",
      '- **The exact check** is in `tests/svg-file-geometry.test.ts`: to 1e-6, two ways.',
      '',
      table,
      '',
    ].join('\n');
    writeFileSync(`${OUT}/step1-arcs-in-a-browser.md`, report);
    console.log(`${cases.length} cases, worst ${overall.toFixed(5)}, ${failed} over their limit`);

    const pic = picture();
    writeFileSync(`${OUT}/step1-arcs-in-a-browser.svg`, pic.svg);
    await page.setViewport({ width: pic.width, height: pic.height, deviceScaleFactor: 1 });
    await page.setContent(`<html><body style="margin:0;background:#fff">${pic.svg}</body></html>`);
    await page.screenshot({ path: `${OUT}/step1-arcs-in-a-browser.png`, clip: { x: 0, y: 0, width: pic.width, height: pic.height } });
    if (failed > 0) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
