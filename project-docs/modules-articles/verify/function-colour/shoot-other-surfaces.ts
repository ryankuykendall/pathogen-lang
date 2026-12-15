// The two places the function-name colours reach that the mockups didn't show: the
// homepage's code sample, and a listing on the docs page (which was already coloured
// this way). Light and dark, written beside this script as other-<scene>-<theme>.png.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/verify/function-colour/shoot-other-surfaces.ts
import { join } from 'node:path';

import puppeteer from 'puppeteer';

const APP = 'http://localhost:3000';
const HERE = join(process.cwd(), 'project-docs', 'modules-articles', 'verify', 'function-colour');

const browser = await puppeteer.launch({ headless: 'shell' });
for (const theme of ['light', 'dark']) {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument((t: string) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* a sandboxed frame */
    }
  }, theme);
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1.5 });
  await page.goto(`${APP}/`, { waitUntil: 'networkidle2' });
  const found = await page.evaluate(() => {
    const code = document.querySelector('.dev-code');
    if (!code) return null;
    code.scrollIntoView({ block: 'center' });
    const colours: Record<string, string> = {};
    for (const cls of ['fn', 'mt', 'kw', 'id']) {
      const el = code.querySelector(`.${cls}`);
      if (el) colours[cls] = `${el.textContent} ${getComputedStyle(el).color} ${getComputedStyle(el).fontStyle}`;
    }
    const r = code.getBoundingClientRect();
    return { colours, box: { x: r.left, y: r.top, width: r.width, height: Math.min(r.height, 700) } };
  });
  if (!found) {
    console.log(`${theme}: the homepage has no .dev-code`);
  } else {
    console.log(`${theme}: homepage code sample: ${JSON.stringify(found.colours)}`);
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: join(HERE, `other-homepage-${theme}.png`), clip: found.box });
  }
  await page.close();
}
await browser.close();
console.log('done');
