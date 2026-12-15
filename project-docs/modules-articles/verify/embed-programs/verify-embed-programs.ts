// A blog sample with several programs, on the dev site: opening a program in the
// embed's code panel shows that program's drawing. Asked for by the user reading
// post A2 ("when I click on seven-of-diamonds.pathogen… I do not get to see the
// rendered version of those programs", 2026-12-12).
//
// Each step picks a file in the embed's own drawer, as a reader does, and reads
// what the preview then holds: the rank written on the card, and how many
// filled shapes it has.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/verify/embed-programs/verify-embed-programs.ts

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'verify', 'embed-programs');

let failures = 0;
const results: { label: string; ok: boolean; detail?: unknown }[] = [];
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1200)}`}`);
  results.push(ok ? { label, ok } : { label, ok, detail });
  if (!ok) failures++;
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const ev = async <T>(page: Page, src: string): Promise<T> => (await page.evaluate(`(async () => { ${src} })()`)) as T;

interface Shown {
  /** The texts the drawing writes, in order: a card's rank, twice. */
  texts: string[];
  /** Its `<path>` elements. */
  paths: number;
  /** How much path data they hold: two drawings with as many paths still differ here. */
  ink: number;
  /** The file the code panel has open. */
  open: string;
}
const EMBED = (nth: number): string => `document.querySelectorAll('mini-workspace')[${nth}]`;

/** What the nth embed shows now. */
const shown = (page: Page, nth: number): Promise<Shown> =>
  ev(
    page,
    `const mw = ${EMBED(nth)};
     const svg = mw.shadowRoot.querySelector('mini-preview').shadowRoot.querySelector('svg');
     const files = mw.shadowRoot.querySelector('source-files');
     return { texts: [...(svg?.querySelectorAll('text') ?? [])].map((t) => t.textContent.trim()),
       paths: svg?.querySelectorAll('path').length ?? 0,
       ink: [...(svg?.querySelectorAll('path') ?? [])].reduce((sum, p) => sum + (p.getAttribute('d') ?? '').length, 0),
       open: files.open };`,
  );

/** Open a file through the embed's drawer, and wait for the preview to settle. */
async function pick(page: Page, nth: number, path: string): Promise<Shown> {
  const before = JSON.stringify(await shown(page, nth));
  await ev(
    page,
    `const files = ${EMBED(nth)}.shadowRoot.querySelector('source-files').shadowRoot;
     if (!files.querySelector('.root').classList.contains('open')) files.querySelector('.menu').click();
     await new Promise((r) => setTimeout(r, 250));
     files.querySelector('[data-path="${path}"]').click();
     return 1;`,
  );
  // A new drawing comes from the blog; a file with no drawing changes only the panel.
  for (let i = 0; i < 20; i++) {
    await pause(150);
    const now = await shown(page, nth);
    if (now.open === path && (i >= 6 || JSON.stringify({ ...now, open: '' }) !== JSON.stringify({ ...JSON.parse(before), open: '' }))) return now;
  }
  return shown(page, nth);
}

const browser = await puppeteer.launch({ headless: 'shell' });
const errors: string[] = [];

for (const theme of ['light', 'dark']) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(`${theme}: ${String(e)}`));
  await page.evaluateOnNewDocument((t: string) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* a sandboxed frame */
    }
  }, theme);
  await page.setViewport({ width: 1100, height: 900, deviceScaleFactor: 2 });

  // The deck (post A2): three programs and two modules in its first sample.
  await page.goto(`${APP}/blog/one-workspace-several-files`, { waitUntil: 'networkidle2' });
  await ev(page, `${EMBED(0)}.scrollIntoView({ block: 'center' }); return 1;`);
  await pause(1500);
  const ace = await shown(page, 0);
  check(`[${theme}] the deck opens on the ace`, same([ace.texts, ace.open], [['A', 'A'], 'ace-of-spades.pathogen']), ace);

  const seven = await pick(page, 0, 'seven-of-diamonds.pathogen');
  check(`[${theme}] opening the seven of diamonds draws the seven`, same([seven.texts, seven.open], [['7', '7'], 'seven-of-diamonds.pathogen']), seven);
  await page.screenshot({ path: join(HERE, `1-seven-opened-${theme}.png`), clip: await clipOf(page, 0) });

  const module = await pick(page, 0, 'suits.pathogen');
  check(
    `[${theme}] opening a module shows its code and leaves the seven in the preview`,
    same([module.texts, module.ink, module.open], [['7', '7'], seven.ink, 'suits.pathogen']),
    module,
  );
  await page.screenshot({ path: join(HERE, `2-module-opened-${theme}.png`), clip: await clipOf(page, 0) });

  const ten = await pick(page, 0, 'ten-of-clubs.pathogen');
  check(`[${theme}] opening the ten of clubs draws the ten`, same([ten.texts, ten.open], [['10', '10'], 'ten-of-clubs.pathogen']), ten);
  const back = await pick(page, 0, 'ace-of-spades.pathogen');
  check(`[${theme}] opening the ace again draws the ace, as it was`, same([back.texts, back.ink], [['A', 'A'], ace.ink]), back);

  // Its second sample opens on the queen; the back is a program in a folder.
  await ev(page, `${EMBED(1)}.scrollIntoView({ block: 'center' }); return 1;`);
  await pause(1500);
  const queen = await shown(page, 1);
  const cardBack = await pick(page, 1, 'backs/back.pathogen');
  check(
    `[${theme}] the finished deck: opening backs/back.pathogen draws the back, which writes no rank`,
    same([queen.texts, cardBack.texts, cardBack.open], [['Q', 'Q'], [], 'backs/back.pathogen']) && cardBack.ink !== queen.ink,
    { queen, cardBack },
  );
  await page.screenshot({ path: join(HERE, `3-back-opened-${theme}.png`), clip: await clipOf(page, 1) });

  if (theme === 'light') {
    // Post A1's last sample: two programs that share a module.
    await page.goto(`${APP}/blog/move-a-function-into-a-module`, { waitUntil: 'networkidle2' });
    await ev(page, `${EMBED(4)}.scrollIntoView({ block: 'center' }); return 1;`);
    await pause(1500);
    const wreath = await shown(page, 4);
    const flower = await pick(page, 4, 'flower.pathogen');
    check(
      'the wreath (post A1): opening flower.pathogen draws the flower',
      flower.open === 'flower.pathogen' && flower.paths > 0 && flower.ink !== wreath.ink,
      { wreath, flower },
    );
    // A sample with one program: nothing to change.
    const one = await shown(page, 1);
    const stays = await pick(page, 1, 'parts/petals.pathogen');
    check('a sample with one program: opening its module leaves its drawing', same([stays.ink, stays.texts], [one.ink, one.texts]), { one, stays });
  }
  await page.close();
}

async function clipOf(page: Page, nth: number): Promise<{ x: number; y: number; width: number; height: number }> {
  return ev(
    page,
    `const r = ${EMBED(nth)}.getBoundingClientRect();
     // A clip is measured from the top of the page, not of the window.
     return { x: Math.max(0, r.left + scrollX - 12), y: Math.max(0, r.top + scrollY - 12), width: r.width + 24, height: r.height + 24 };`,
  );
}

await browser.close();
check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-embed-programs-results.json'), `${JSON.stringify(results, null, 2)}\n`);
console.log(failures === 0 ? `\nall ${results.length} checks pass` : `\n${failures} of ${results.length} checks FAIL`);
process.exit(failures === 0 ? 0 : 1);
