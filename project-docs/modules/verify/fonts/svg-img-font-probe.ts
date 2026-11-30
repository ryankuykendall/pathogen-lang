// Font files, note 103: does an SVG drawn through an <img> (as PNG export,
// thumbnails and cards rasterize it) use a font the page has loaded?
// Left: canvas fillText in the page's font. Middle: the same text as SVG
// <text> through an <img>, the font only in the page (PNG export today).
// Right: the same SVG with the font embedded as @font-face data (note 102,
// answer 1c).
//
//   npx tsx project-docs/modules/verify/fonts/svg-img-font-probe.ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

const b64 = readFileSync(join(process.cwd(), 'fonts', 'Raleway', 'Raleway-Bold.ttf')).toString('base64');
const out = join(process.cwd(), 'project-docs', 'modules', 'verify', 'fonts', 'svg-img-font-probe.png');
const browser = await puppeteer.launch({ headless: 'shell' });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 900, height: 140, deviceScaleFactor: 1 });
  await page.setContent('<canvas id="c" width="900" height="140" style="background:#fff"></canvas>');
  // tsx names functions with a helper the page doesn't have.
  await page.evaluate('window.__name = (f) => f;');
  await page.evaluate(async (font: string) => {
    const bytes = Uint8Array.from(atob(font), (c) => c.charCodeAt(0));
    const face = new FontFace('ProbeFace', bytes.buffer);
    await face.load();
    document.fonts.add(face);
    const canvas = document.getElementById('c') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 900, 140);
    ctx.fillStyle = '#000';
    ctx.font = '700 40px ProbeFace';
    ctx.fillText('Gear Works', 10, 60);
    ctx.font = '14px sans-serif';
    ctx.fillText('canvas, page font', 10, 120);
    const draw = (svg: string, x: number, label: string): Promise<void> =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, x, 0);
          ctx.font = '14px sans-serif';
          ctx.fillText(label, x + 10, 120);
          resolve();
        };
        img.onerror = reject;
        img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      });
    const text = '<text x="10" y="60" font-family="ProbeFace" font-weight="700" font-size="40">Gear Works</text>';
    await draw(
      `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100">${text}</svg>`,
      300,
      'SVG in <img>, page font only',
    );
    const style = `<style>@font-face { font-family: "ProbeFace"; font-weight: 700; src: url("data:font/ttf;base64,${font}") format("truetype"); }</style>`;
    await draw(
      `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100">${style}${text}</svg>`,
      600,
      'SVG in <img>, font embedded',
    );
  }, b64);
  await page.screenshot({ path: out });
  console.log(`wrote ${out}`);
} finally {
  await browser.close();
}
