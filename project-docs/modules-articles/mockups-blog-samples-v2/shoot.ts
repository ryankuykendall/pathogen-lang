// Mockups v2: the file picker of a blog sample with several files (note 03; your
// answer to v1's question 2: "a fly-out menu over the code-editor (or a drawer from
// the left that slides in and out")).
//
// On the dev stack, light and dark. Real: the blog post's page, <mini-workspace>, its
// <source-files> code panel, the file rows (the viewer's own, from its sheet), the
// drawing (the CLI's, from mockups-blog-samples-v1/project/). Made up: that a post's
// embed is given several files, and where the rows show: the viewer's bottom sheet
// is restyled here by a stylesheet put on the panel, as a fly-out under the file's
// name (A) and as a drawer from the panel's left edge (B).
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/mockups-blog-samples-v2/shoot.ts

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { ElementHandle, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'mockups-blog-samples-v2');
const PROJECT = join(ROOT, 'project-docs', 'modules-articles', 'mockups-blog-samples-v1', 'project');
const POST = '/blog/heading-turn';
const CAPTION = 'Three gears from one table. The module draws a gear; data/sizes.csv says where each one goes.';

const read = (path: string): string => readFileSync(join(PROJECT, path), 'utf8');
const FILES = [
  { path: 'main.pathogen', text: read('main.pathogen'), kind: 'program' },
  { path: 'parts/gears.pathogen', text: read('parts/gears.pathogen'), kind: 'library' },
  { path: 'data/sizes.csv', text: read('data/sizes.csv'), kind: 'data' },
];
const SVG = read('main.svg');

type Variant = 'flyout' | 'drawer';

/** A: a fly-out under the file's name, over the code. No dimming: a click outside closes it. */
const FLYOUT_CSS = `
  .root { position: relative; }
  .scrim { background: transparent; }
  .sheet { position: absolute; top: 31px; left: 6px; right: auto; bottom: auto; width: min(248px, calc(100% - 12px));
    max-height: calc(100% - 40px); padding: 4px; border-radius: 10px; border: 1px solid var(--border-color, #e2e8f0);
    background: var(--bg-elevated, #fff); box-shadow: var(--shadow-lg, 0 10px 15px rgba(0, 0, 0, 0.1)); }
  .sheet .grab, .sheet .head { display: none; }
  .sheet .row { --indent: calc(8px + (var(--level, 1) - 1) * 16px); height: 28px; font-size: 12.5px; border-radius: 6px; }
  .menu[aria-expanded='true'] { background: var(--hover-bg, rgba(0, 0, 0, 0.04)); }
  .menu[aria-expanded='true'] .cv { transform: rotate(180deg); }
`;

/** B: a drawer from the panel's left edge, in the list's own look, the code dimmed beside it. */
const DRAWER_CSS = `
  .root { position: relative; overflow: hidden; }
  .scrim { position: absolute; inset: 34px 0 0 0; z-index: 3; background: rgba(20, 16, 28, 0.28); }
  .sheet { position: absolute; top: 34px; left: 0; right: auto; bottom: 0; width: 204px; max-height: none; padding: 0 0 4px;
    border-radius: 0; border-right: 1px solid var(--border-color, #e2e8f0); background: var(--bg-secondary, #fdf6ed);
    box-shadow: 8px 0 18px rgba(0, 0, 0, 0.14); z-index: 4; }
  .sheet .grab { display: none; }
  .sheet .head { height: 30px; padding: 0 10px 0 12px; }
  .sheet .row { --indent: calc(6px + (var(--level, 1) - 1) * 16px); height: 26px; font-size: 12px; border-radius: 0; }
  .menu .cv { transform: rotate(-90deg); }
  .menu[aria-expanded='true'] { background: var(--hover-bg, rgba(0, 0, 0, 0.04)); }
  .menu[aria-expanded='true'] .cv { transform: rotate(90deg); }
`;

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

/** Put a several-files embed in the first embed's place, and wait for its code. */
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
  for (let i = 0; i < 100; i++) {
    const first = await handle.evaluate(
      (el) =>
        el.shadowRoot!.querySelector('source-files')?.shadowRoot?.querySelector('.cm-editor .cm-line')?.textContent ??
        '',
    );
    if (first.startsWith('// Gear train')) break;
    await pause(100);
  }
  await pause(400);
  return handle;
}

/** Give the panel the variant's look. An adopted stylesheet, so it outlives the panel's own redraws. */
async function dress(handle: ElementHandle, css: string): Promise<void> {
  await handle.evaluate((el, text) => {
    const root = el.shadowRoot!.querySelector('source-files')!.shadowRoot!;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
  }, css);
}

/** Open the picker with the panel's own button, and say what it holds. */
async function openPicker(handle: ElementHandle): Promise<string[]> {
  const rows = await handle.evaluate((el) => {
    const root = el.shadowRoot!.querySelector('source-files')!.shadowRoot!;
    const menu = root.querySelector('.menu') as HTMLElement | null;
    if (!menu) throw new Error('no file menu');
    menu.click();
    return [...root.querySelectorAll('.sheet [data-path]')].map((r) => r.getAttribute('data-path') ?? '');
  });
  await pause(400);
  return rows;
}

const browser = await puppeteer.launch({ headless: 'shell' });
const errors: string[] = [];
const VARIANTS: { name: Variant; css: string; n: number }[] = [
  { name: 'flyout', css: FLYOUT_CSS, n: 2 },
  { name: 'drawer', css: DRAWER_CSS, n: 3 },
];

for (const theme of ['light', 'dark']) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(`${theme}: ${String(e)}`));
  page.on('dialog', (d) => void d.accept());
  await page.evaluateOnNewDocument((t: string) => localStorage.setItem('pathogen-theme', t), theme);

  for (const variant of VARIANTS) {
    // ── In a post, on a wide screen ─────────────────────────────────────
    await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
    await page.goto(`${APP}${POST}`, { waitUntil: 'networkidle2' });
    const embed = await severalFilesEmbed(page);
    await dress(embed, variant.css);
    await pause(150);
    await embed.screenshot({ path: join(HERE, `${variant.n}a-${variant.name}-closed-${theme}.png`) });
    const rows = await openPicker(embed);
    console.log(`${theme} ${variant.name}: ${rows.join(', ')}`);
    await embed.screenshot({ path: join(HERE, `${variant.n}b-${variant.name}-open-${theme}.png`) });
    await page.screenshot({ path: join(HERE, `${variant.n}c-${variant.name}-window-${theme}.png`) });

    // ── On a phone ──────────────────────────────────────────────────────
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    await page.goto(`${APP}${POST}`, { waitUntil: 'networkidle2' });
    const phone = await severalFilesEmbed(page);
    await dress(phone, variant.css);
    await openPicker(phone);
    await phone.screenshot({ path: join(HERE, `${variant.n}d-${variant.name}-phone-${theme}.png`) });
  }
  await page.close();
}

await browser.close();
if (errors.length > 0) console.log(`page errors:\n${errors.join('\n')}`);
console.log('done');
