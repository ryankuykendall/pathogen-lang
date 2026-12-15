// Mockups v1: a blog sample with several files (step 0a of 01-plan.md).
//
// On the dev stack, light and dark. Real: the blog post's page, <mini-workspace> and its
// <source-files> code panel (the several-files look the snapshots page has, mockups v12 to
// v14), the drawing (the CLI's, from project/), the New Workspace page and its project card.
// Made up: that a post's embed is given several files (the blog build writes one), that
// the ↗ shows with them, and the New Workspace page's heading and head line for a sample.
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/mockups-blog-samples-v1/shoot.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import { writeZip } from '../../../playground/services/zip';

import type { ElementHandle, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'mockups-blog-samples-v1');
const PROJECT = join(HERE, 'project');
const WORK = join(ROOT, 'tmp', 'modules-articles');
const POST = '/blog/heading-turn';
const CAPTION = 'Three gears from one table. The module draws a gear; data/sizes.csv says where each one goes.';

const read = (path: string): string => readFileSync(join(PROJECT, path), 'utf8');
const FILES = [
  { path: 'main.pathogen', text: read('main.pathogen'), kind: 'program' },
  { path: 'parts/gears.pathogen', text: read('parts/gears.pathogen'), kind: 'library' },
  { path: 'data/sizes.csv', text: read('data/sizes.csv'), kind: 'data' },
];
const SVG = read('main.svg');

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const DEEP = `(sel) => {
  const walk = (root) => {
    const f = root.querySelector(sel);
    if (f) return f;
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) { const g = walk(el.shadowRoot); if (g) return g; }
    return null;
  };
  return walk(document);
}`;

/** The post's first embed, once it has its code panel. */
async function firstEmbed(page: Page): Promise<ElementHandle> {
  for (let i = 0; i < 100; i++) {
    const handle = (await page.evaluateHandle(`(${DEEP})('mini-workspace')`)).asElement() as ElementHandle | null;
    if (handle && (await handle.evaluate((el) => !!el.shadowRoot?.querySelector('source-files')))) return handle;
    await pause(100);
  }
  throw new Error('no mini-workspace with a code panel');
}

/** Put a several-files embed in the first embed's place: what the blog build would write. */
async function severalFilesEmbed(page: Page): Promise<ElementHandle> {
  const old = await firstEmbed(page);
  await old.evaluate(
    (el, files, svg, caption) => {
      const fresh = document.createElement('mini-workspace') as HTMLElement & { sourceFiles: unknown };
      fresh.setAttribute('caption', caption);
      fresh.setAttribute('code-open', '');
      fresh.setAttribute('data-mock', '');
      fresh.sourceFiles = { files, folders: [], main: 'main.pathogen', open: 'main.pathogen' };
      fresh.innerHTML = svg;
      el.replaceWith(fresh);
    },
    FILES,
    SVG,
    CAPTION,
  );
  const handle = (await page.evaluateHandle(`(${DEEP})('mini-workspace[data-mock]')`)).asElement() as ElementHandle;
  await handle.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  return handle;
}

/** Wait until the panel's editor shows a file whose first line starts with `start`. */
async function shows(handle: ElementHandle, start: string): Promise<void> {
  for (let i = 0; i < 100; i++) {
    const first = await handle.evaluate(
      (el) =>
        el.shadowRoot!.querySelector('source-files')?.shadowRoot?.querySelector('.cm-editor .cm-line')?.textContent ??
        '',
    );
    if (first.startsWith(start)) {
      await pause(350);
      return;
    }
    await pause(100);
  }
  throw new Error(`the panel never showed a file starting "${start}"`);
}

/** Show a file in the panel, as choosing it does (in a post's column the list is a menu: the panel is under 480 px). */
async function openFile(handle: ElementHandle, path: string): Promise<void> {
  await handle.evaluate((el, p) => (el as HTMLElement & { openFile(path: string): void }).openFile(p), path);
}

/** Open or close the panel's file menu. */
async function toggleMenu(handle: ElementHandle): Promise<void> {
  await handle.evaluate((el) => {
    const menu = el.shadowRoot!.querySelector('source-files')!.shadowRoot!.querySelector('.menu') as HTMLElement | null;
    if (!menu) throw new Error('no file menu');
    menu.click();
  });
  await pause(450);
}

mkdirSync(WORK, { recursive: true });
const ZIP = join(WORK, 'gear-train.zip');
writeFileSync(
  ZIP,
  writeZip(FILES.map((f) => ({ path: `gear-train/${f.path}`, bytes: new TextEncoder().encode(f.text) }))),
);

const browser = await puppeteer.launch({ headless: 'shell' });
const errors: string[] = [];

for (const theme of ['light', 'dark']) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(`${theme}: ${String(e)}`));
  page.on('dialog', (d) => void d.accept());
  await page.evaluateOnNewDocument((t: string) => localStorage.setItem('pathogen-theme', t), theme);

  // ── 1 · The embed in a post ───────────────────────────────────────────
  await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
  await page.goto(`${APP}${POST}`, { waitUntil: 'networkidle2' });
  const embed = await severalFilesEmbed(page);
  await shows(embed, '// Gear train');
  const link = await embed.evaluate(
    (el) => !(el.shadowRoot!.querySelector('.playground-link') as HTMLElement).hidden,
  );
  console.log(`${theme}: the ↗ shows with several files: ${link}`);
  await embed.screenshot({ path: join(HERE, `1a-embed-main-${theme}.png`) });

  await openFile(embed, 'parts/gears.pathogen');
  await shows(embed, '// A gear');
  await embed.screenshot({ path: join(HERE, `1c-embed-module-${theme}.png`) });

  await openFile(embed, 'data/sizes.csv');
  await shows(embed, 'name,x,y');
  await embed.screenshot({ path: join(HERE, `1d-embed-data-${theme}.png`) });

  // The menu open, last (the page is left after it): the whole window, since the
  // menu's sheet is the page's, not the embed's.
  await openFile(embed, 'main.pathogen');
  await shows(embed, '// Gear train');
  await toggleMenu(embed);
  await page.screenshot({ path: join(HERE, `1b-embed-menu-${theme}.png`) });

  // ── On a phone: the list is a menu above the code ─────────────────────
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.goto(`${APP}${POST}`, { waitUntil: 'networkidle2' });
  const phone = await severalFilesEmbed(page);
  await shows(phone, '// Gear train');
  await pause(400);
  await phone.screenshot({ path: join(HERE, `1e-embed-phone-${theme}.png`) });

  // ── 2 · Open in Playground: the New Workspace page ────────────────────
  await page.setViewport({ width: 1320, height: 1100, deviceScaleFactor: 1 });
  await page.goto(`${APP}/workspace/new`, { waitUntil: 'domcontentloaded' });
  const view = `(${DEEP})('new-workspace-view').shadowRoot`;
  for (let i = 0; i < 150; i++) {
    if (await page.evaluate(`!!${view}?.querySelector('[data-project="zip"]')`)) break;
    await pause(100);
  }
  const [chooser] = await Promise.all([
    page.waitForFileChooser({ timeout: 5000 }),
    page.evaluate(`${view}.querySelector('[data-project="zip"]').click()`),
  ]);
  await chooser.accept([ZIP]);
  for (let i = 0; i < 150; i++) {
    const what = (await page.evaluate(`${view}.querySelector('.project-head .what')?.textContent ?? ''`)) as string;
    if (what && what !== 'Reading…') break;
    await pause(100);
  }
  await pause(300);
  // The made-up parts: the page's words for a sample, in place of a .zip's.
  await page.evaluate(`(() => {
    const root = ${view};
    root.querySelector('.subtitle').textContent = 'Create a workspace from a blog sample';
    root.querySelector('.import-section h2').textContent = 'From the blog';
    root.querySelector('.project-head b').textContent = 'Gear train';
    root.querySelector('.project-head .what').textContent = 'A sample from “Move a fn into a module”';
    root.querySelector('.project-head [data-project="again"]')?.remove();
    root.querySelector('.project-head .zip')?.remove();
    const foot = root.querySelector('.project-foot');
    foot.innerHTML = foot.innerHTML.replace('This .zip', 'This sample');
    root.querySelector('#name').value = 'Gear train: the kit draws, the table says where';
    root.querySelector('#description').value = ${JSON.stringify(CAPTION)};
  })()`);
  await pause(200);
  await page.screenshot({ path: join(HERE, `2a-new-workspace-${theme}.png`), fullPage: true });
  await page.close();
}

await browser.close();
if (errors.length > 0) console.log(`page errors:\n${errors.join('\n')}`);
console.log('done');
