// SVG import, step 2: the real-files gate (note 118), before any program can import a file.
//
//   npx tsx project-docs/modules/verify/svg-import/real-files-in-a-browser.ts
//
// For each fixture, Chrome draws three pictures side by side:
//   left    the file itself, as Chrome reads it
//   middle  what Pathogen read: one <path> per shape the file draws, from
//           SvgDocument's commands, in the paint `el.styles` would give it
//   right   where the two differ, in red, over a grey ghost of the file
// and counts the pixels that differ. One PNG per tool, and a table.
//
// The two are meant to differ wherever the docs say something isn't read:
// text, gradients (a fill of none), arrowheads and other markers, filters,
// masks and clip paths. Anything else that differs is a bug.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

import puppeteer from 'puppeteer';

import { SvgDocument } from '../../../../src/svg-file/document';

const OUT = 'project-docs/modules/verify/svg-import';
const FIXTURES = 'tests/fixtures/svg-import';
const WIDTH = 420;

interface Row {
  file: string;
  original: string;
  ours: string;
  width: number;
  height: number;
  shapes: number;
}

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function build(file: string): Row {
  const source = readFileSync(`${FIXTURES}/${file}`, 'utf8');
  const doc = new SvgDocument(source);
  const box = doc.viewBox() ?? doc.boundingBox(doc.root) ?? { x: 0, y: 0, width: 100, height: 100 };
  const shapes = doc.drawnShapes(doc.root);
  const paths = shapes.map((shape) => {
    const d = shape.commands.map((c) => `${c.command}${c.args.join(' ')}`).join(' ');
    const paint = doc.paint
      .drawn(shape.element, shape.matrix)
      .map(([property, value]) => `${property}="${escape(value)}"`)
      .join(' ');
    return `<path d="${d}" ${paint}/>`;
  });
  const ours = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.x} ${box.y} ${box.width} ${box.height}">${paths.join('')}</svg>`;
  // The file itself, given the same box when it has none, so both pictures frame the same area.
  const original = /<svg\b[^>]*\sviewBox=/.test(source)
    ? source
    : source.replace(/<svg\b/, `<svg viewBox="${box.x} ${box.y} ${box.width} ${box.height}"`);
  return {
    file,
    original: Buffer.from(original, 'utf8').toString('base64'),
    ours: Buffer.from(ours, 'utf8').toString('base64'),
    width: WIDTH,
    height: Math.max(1, Math.round((WIDTH * box.height) / box.width)),
    shapes: shapes.length,
  };
}

// Runs in the page, as text (a function compiled by tsx carries a helper the page lacks).
const COMPARE = `(async function (rows) {
  const load = (b64) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image failed'));
    img.src = 'data:image/svg+xml;base64,' + b64;
  });
  const results = [];
  for (const row of rows) {
    const line = document.createElement('div');
    line.style.cssText = 'display:flex;gap:12px;align-items:flex-start;margin:0 0 18px 0;font:12px system-ui';
    const label = document.createElement('div');
    label.style.cssText = 'width:150px;word-break:break-all;padding-top:4px';
    line.appendChild(label);
    const canvases = [];
    for (const b64 of [row.original, row.ours]) {
      const img = await load(b64);
      const canvas = document.createElement('canvas');
      canvas.width = row.width; canvas.height = row.height;
      canvas.style.cssText = 'border:1px solid #ccc';
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, row.width, row.height);
      ctx.drawImage(img, 0, 0, row.width, row.height);
      canvases.push(canvas); line.appendChild(canvas);
    }
    const a = canvases[0].getContext('2d').getImageData(0, 0, row.width, row.height);
    const b = canvases[1].getContext('2d').getImageData(0, 0, row.width, row.height);
    const diff = document.createElement('canvas');
    diff.width = row.width; diff.height = row.height; diff.style.cssText = 'border:1px solid #ccc';
    const out = diff.getContext('2d').createImageData(row.width, row.height);
    let differing = 0, inked = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      const d = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
      const ink = a.data[i] + a.data[i + 1] + a.data[i + 2] < 720 || b.data[i] + b.data[i + 1] + b.data[i + 2] < 720;
      if (ink) inked++;
      if (d > 96) { differing++; out.data[i] = 229; out.data[i + 1] = 72; out.data[i + 2] = 77; }
      else { const g = 255 - (255 - (a.data[i] + a.data[i + 1] + a.data[i + 2]) / 3) * 0.25; out.data[i] = out.data[i + 1] = out.data[i + 2] = g; }
      out.data[i + 3] = 255;
    }
    diff.getContext('2d').putImageData(out, 0, 0);
    line.appendChild(diff);
    const share = differing / (row.width * row.height);
    label.textContent = row.file + ' — ' + row.shapes + ' shapes — ' + (share * 100).toFixed(1) + '% of pixels differ';
    document.body.appendChild(line);
    results.push({ file: row.file, differing, inked, total: row.width * row.height });
  }
  return results;
})`;

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ headless: 'shell', args: ['--no-sandbox'] });
  const report: string[] = [
    '# The real files, read by Pathogen, against Chrome',
    '',
    `Written by \`real-files-in-a-browser.ts\` (${new Date().toISOString().slice(0, 10)}). Each file is drawn twice by Chrome, ${WIDTH} pixels wide: the file itself, and one \`<path>\` per shape Pathogen read, in the paint \`el.styles\` gives. The pictures are \`step2-real-files-<tool>.png\`: the file, what was read, and where they differ in red.`,
    '',
    '| File | Shapes read | Pixels that differ |',
    '|---|---|---|',
  ];
  try {
    for (const tool of ['inkscape', 'illustrator', 'figma']) {
      const rows = readdirSync(`${FIXTURES}/${tool}`)
        .filter((name) => name.endsWith('.svg'))
        .map((name) => build(`${tool}/${name}`));
      const page = await browser.newPage();
      await page.setViewport({ width: 150 + 3 * (WIDTH + 14) + 40, height: 800, deviceScaleFactor: 1 });
      await page.setContent('<html><body style="margin:16px;background:#fff"></body></html>');
      const results = (await page.evaluate(`${COMPARE}(${JSON.stringify(rows)})`)) as {
        file: string;
        differing: number;
        total: number;
      }[];
      await page.screenshot({ path: `${OUT}/step2-real-files-${tool}.png`, fullPage: true });
      await page.close();
      for (const [i, result] of results.entries()) {
        const share = ((result.differing / result.total) * 100).toFixed(1);
        report.push(`| \`${result.file}\` | ${rows[i].shapes} | ${share}% |`);
        console.log(`${result.file.padEnd(60)} ${String(rows[i].shapes).padStart(4)} shapes  ${share.padStart(5)}% differ`);
      }
    }
  } finally {
    await browser.close();
  }
  report.push('');
  writeFileSync(`${OUT}/step2-real-files.md`, report.join('\n'));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
