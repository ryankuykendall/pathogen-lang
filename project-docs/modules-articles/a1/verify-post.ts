// "Move a Function into a Module" as a reader meets it, on the dev stack, nothing put
// into the page: the static page in light and dark and on a phone, each embed's
// drawing and file count, each screenshot in the right theme, and Open in
// Playground on the last sample through to a workspace that draws.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/a1/verify-post.ts

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'a1');
const SLUG = 'move-a-function-into-a-module';

let failures = 0;
const results: { label: string; ok: boolean; detail?: unknown }[] = [];
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1500)}`}`);
  results.push(ok ? { label, ok } : { label, ok, detail });
  if (!ok) failures++;
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const DEEP = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function poll<T>(page: Page, src: string, ms = 30_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T>(page, src);
    if (value) return value;
    await pause(200);
  }
  return null;
}

interface Embed {
  caption: string;
  drawn: boolean;
  menu: string;
}

/** Each embed, scrolled to so it draws: its caption's start, whether its preview holds a drawing, and its file line. */
const embeds = (page: Page): Promise<Embed[]> =>
  ev(
    page,
    `const out = [];
     for (const mw of document.querySelectorAll('mini-workspace')) {
       mw.scrollIntoView({ block: 'center' });
       let drawn = false;
       for (let i = 0; i < 60 && !drawn; i++) {
         const preview = mw.shadowRoot?.querySelector('mini-preview');
         drawn = !!preview?.shadowRoot?.querySelector('svg path, svg g path');
         if (!drawn) await new Promise((r) => setTimeout(r, 150));
       }
       const files = mw.shadowRoot?.querySelector('source-files');
       const menu = files?.shadowRoot?.querySelector('.menu');
       out.push({
         caption: (mw.getAttribute('caption') ?? '').slice(0, 28),
         drawn,
         menu: menu ? menu.textContent.replace(/\\s+/g, ' ').trim() : '(one file)',
       });
     }
     return out;`,
  );

const figures = (page: Page): Promise<{ src: string; loaded: boolean }[]> =>
  ev(
    page,
    `const out = [];
     for (const img of document.querySelectorAll('figure.doc-figure img')) {
       if (getComputedStyle(img).display === 'none') continue;
       img.scrollIntoView({ block: 'center' });
       for (let i = 0; i < 100 && !(img.complete && img.naturalWidth > 0); i++) await new Promise((r) => setTimeout(r, 100));
       out.push({ src: new URL(img.src).pathname.split('/').pop(), loaded: img.complete && img.naturalWidth > 0 });
     }
     return out;`,
  );

const browser = await puppeteer.launch({ headless: 'shell' });
const errors: string[] = [];

for (const theme of ['light', 'dark']) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(`${theme}: ${String(e)}`));
  page.on('dialog', (d) => void d.accept());
  await page.evaluateOnNewDocument((t: string) => localStorage.setItem('pathogen-theme', t), theme);
  await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
  await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });

  const got = await embeds(page);
  check(`[${theme}] five embeds, each with a drawing`, got.length === 5 && got.every((e) => e.drawn), got);
  check(
    `[${theme}] the one-file sample has no file list; the others name main.pathogen and count their files`,
    same(
      got.map((e) => e.menu),
      // The name and the count sit side by side with no space in the markup.
      ['(one file)', 'main.pathogen2 files', 'main.pathogen2 files', 'main.pathogen2 files', 'main.pathogen4 files'],
    ),
    got.map((e) => e.menu),
  );
  const dark = theme === 'dark' ? '.dark' : '';
  const shots = await figures(page);
  check(
    `[${theme}] both screenshots show in their ${theme} version, loaded`,
    same(shots, [
      { src: `${SLUG}-module-open${dark}.png`, loaded: true },
      { src: `${SLUG}-error-other-file${dark}.png`, loaded: true },
    ]),
    shots,
  );
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`[${theme}] the page doesn't scroll sideways`, overflow <= 0, overflow);
  await page.evaluate(() => window.scrollTo(0, 0));
  await pause(400);
  await page.screenshot({ path: join(HERE, `post-${theme}.png`), fullPage: true });

  if (theme === 'light') {
    // On a phone.
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    const phone = await embeds(page);
    const phoneOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('[phone] five embeds draw and the page doesn’t scroll sideways', phone.length === 5 && phone.every((e) => e.drawn) && phoneOverflow <= 0, { phone, phoneOverflow });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: join(HERE, 'post-phone.png'), fullPage: true });
    await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });

    // Open in Playground on the last sample, through to a workspace that draws.
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    await embeds(page);
    const opened = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(
      page,
      `const all = document.querySelectorAll('mini-workspace'); const mw = all[all.length - 1];
       mw.shadowRoot.querySelector('.playground-link').click(); return 1;`,
    );
    const next = (await (await opened).page())!;
    next.on('pageerror', (e) => errors.push(`new workspace: ${String(e)}`));
    const view = `__deep('new-workspace-view')?.shadowRoot`;
    await poll(next, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
    const card = await ev<{ what: string; rows: string[]; foot: string }>(
      next,
      `const root = ${view}; const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
       return { what: text(root.querySelector('.project-head .what')),
         rows: [...root.querySelectorAll('.project-files li')].map((li) => '  '.repeat(Number(li.getAttribute('aria-level')) - 1) + [...li.querySelectorAll('code, .badge-main, .kind, .new, .note')].map(text).join(' ')),
         foot: text(root.querySelector('.project-foot')).slice(0, 58) };`,
    );
    check(
      'Open in Playground: the card lists the wreath’s files as a tree, its own pathogen.json naming the main',
      same(card, {
        what: '3 files in 1 folder',
        rows: ['parts', '  petals.pathogen module', 'flower.pathogen', 'main.pathogen main'],
        foot: 'The main and the program list come from its pathogen.json.',
      }),
      card,
    );
    await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
    const made = await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    check('Create Workspace opens the workspace', made !== null, await next.evaluate(() => location.pathname));
    await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelectorAll('[role="treeitem"]').length > 1 ? 1 : null;`);
    await pause(3000);
    const state = await ev<{ status: string; error: boolean; paths: number }>(
      next,
      `const { store } = await import('/state/store.js');
       const panel = __deep('error-panel');
       const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       const paths = frame?.contentDocument?.querySelectorAll('path').length ?? 0;
       return { status: String(store.get('compilationStatus') ?? ''), error: !!panel?.classList.contains('visible'), paths };`,
    );
    check('The workspace draws the wreath with no error', !state.error && state.paths >= 2, state);
    await next.screenshot({ path: join(HERE, 'post-open-in-playground-workspace.png') });
    await next.close();
  }
  await page.close();
}

await browser.close();
check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-post-results.json'), `${JSON.stringify(results, null, 2)}\n`);
console.log(failures === 0 ? `\nall ${results.length} checks pass` : `\n${failures} of ${results.length} checks FAIL`);
process.exit(failures === 0 ? 0 : 1);
