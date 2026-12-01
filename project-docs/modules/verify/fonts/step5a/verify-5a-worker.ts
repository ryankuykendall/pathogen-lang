// Font files, build step 5a (note 110, trap 2): the real compile worker
// (/dist/worker.worker.js), served by the dev stack, decodes a WOFF2 file with
// the IIFE decoder it loads with importScripts (/vendor/woff2-decompress.iife.js),
// and reads a font's details, through the page's own fontWorker client. The
// page's array must stay whole (a copy goes to the worker).
//
//   npm run dev:stack   (then npm run build:playground:dev after a change)
//   npx tsx project-docs/modules/verify/fonts/step5a/verify-5a-worker.ts
//
// 2026-12-01: decoded 241,912 bytes (head 00 01 00 00), the WOFF2 array whole
// (100,468); its details woff2, Raleway Thin, 100, 936; Raleway Bold's: Raleway,
// Bold, 700, 936, Latin/Cyrillic/Greek, 4.026, http://scripts.sil.org/OFL (mockup
// 1a's values); the worker fetched /vendor/woff2-decompress.iife.js.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

const woff2 = readFileSync(join(process.cwd(), 'fonts', 'Raleway', 'Raleway-Regular.woff'));
const ttf = readFileSync(join(process.cwd(), 'fonts', 'Raleway', 'Raleway-Bold.ttf'));
const browser = await puppeteer.launch({ headless: 'shell' });
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)}`}`);
  if (!ok) failures++;
};
try {
  const page = await browser.newPage();
  const requests: string[] = [];
  page.on('request', (r) => {
    if (/worker|vendor\/woff2/.test(r.url())) requests.push(r.url());
  });
  await page.goto('http://localhost:3000/workspace/scratch', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('!!window.PathogenLang');
  const result = (await page.evaluate(
    `(async () => {
      const { fontWorker } = await import('/services/compiler-worker.js');
      const woff2 = new Uint8Array(${JSON.stringify([...woff2])});
      const ttf = new Uint8Array(${JSON.stringify([...ttf])});
      const decoded = await fontWorker.decodeWoff2(woff2);
      const details = await fontWorker.fontDetails(woff2);
      const bold = await fontWorker.fontDetails(ttf);
      return {
        decodedLength: decoded.length, head: Array.from(decoded.slice(0, 4)), woff2Whole: woff2.byteLength,
        woff2Details: details.ok ? [details.details.kind, details.details.family, details.details.weight, details.details.characterCount] : details,
        boldDetails: bold.ok ? [bold.details.family, bold.details.style, bold.details.weight, bold.details.characterCount, bold.details.scripts.slice(0, 3).map((s) => s.name), bold.details.version, bold.details.licenseUrl] : bold,
      };
    })()`,
  )) as Record<string, unknown>;
  check(
    'the worker decodes the WOFF2 file to a TrueType font, and the page’s array stays whole',
    JSON.stringify(result.head) === '[0,1,0,0]' && result.woff2Whole === woff2.length,
    result,
  );
  check(
    'it reads the WOFF2 file’s details from the font inside',
    JSON.stringify(result.woff2Details) === JSON.stringify(['woff2', 'Raleway Thin', 100, 936]),
    result.woff2Details,
  );
  check(
    'Raleway Bold’s details are mockup 1a’s',
    JSON.stringify(result.boldDetails) ===
      JSON.stringify(['Raleway', 'Bold', 700, 936, ['Latin', 'Cyrillic', 'Greek'], '4.026', 'http://scripts.sil.org/OFL']),
    result.boldDetails,
  );
  check(
    'the worker loaded the IIFE decoder',
    requests.some((u) => u.endsWith('/vendor/woff2-decompress.iife.js')),
    requests,
  );
} finally {
  await browser.close();
}
console.log(failures === 0 ? 'All checks passed' : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
