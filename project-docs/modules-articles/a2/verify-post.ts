// "One Workspace, Several Files" as a reader meets it, on the dev stack, nothing
// put into the page: the static page in light and dark and on a phone, each
// embed's drawing and file count, each of the nine screenshots in the right
// theme, what the post quotes against the samples it quotes them from, and Open
// in Playground on both samples through to workspaces that draw.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/a2/verify-post.ts

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'a2');
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post59');
const SLUG = 'one-workspace-several-files';
const SHOTS = [
  'three-parts',
  'program-list',
  'add-menu',
  'upload',
  'move-menu',
  'move-done',
  'phone',
  'project-card',
  'snapshot',
];

let failures = 0;
const results: { label: string; ok: boolean; detail?: unknown }[] = [];
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1500)}`}`);
  results.push(ok ? { label, ok } : { label, ok, detail });
  if (!ok) failures++;
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// What the post quotes, against the files it quotes.
const post = readFileSync(join(ROOT, 'website', 'blog', `${SLUG}.md`), 'utf8');
const fence = (tag: string): string => {
  const open = '```' + tag + '\n';
  const start = post.indexOf(open);
  if (start < 0) return '';
  return post.slice(start + open.length, post.indexOf('\n```', start) + 1);
};
const queen = readFileSync(join(SAMPLES, '02-deck', 'queen-of-hearts.pathogen'), 'utf8').replaceAll('"./parts/', '"./');
check('the queen in the post is the sample’s queen, importing the modules from the top', fence('pathogen') === queen, fence('pathogen').slice(0, 300));
check(
  'the pathogen.json in the post is the first sample’s',
  same(JSON.parse(fence('json') || 'null'), JSON.parse(readFileSync(join(SAMPLES, '01-deck', 'pathogen.json'), 'utf8'))),
  fence('json'),
);
check(
  'the folder the post says a download holds is the second sample’s files',
  same(
    fence('text')
      .split('\n')
      .map((l) => l.trimEnd())
      .filter(Boolean),
    [
      'Deck/',
      '  pathogen.json',
      '  ace-of-spades.pathogen',
      '  queen-of-hearts.pathogen',
      '  seven-of-diamonds.pathogen',
      '  ten-of-clubs.pathogen',
      '  backs/',
      '    back.pathogen',
      '  parts/',
      '    card.pathogen',
      '    suits.pathogen',
    ],
  ),
  fence('text'),
);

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
    const value = await ev<T>(page, src).catch(() => null);
    if (value) return value;
    await pause(200);
  }
  return null;
}

interface Embed {
  drawn: boolean;
  menu: string;
}
/** Each embed, scrolled to so it draws: whether its preview holds a drawing, and its file line. */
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
       const menu = mw.shadowRoot?.querySelector('source-files')?.shadowRoot?.querySelector('.menu');
       out.push({ drawn, menu: menu ? menu.textContent.replace(/\\s+/g, ' ').trim() : '(one file)' });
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

const errors: string[] = [];

/** Open in Playground on the nth embed: the card's rows, then the workspace it makes. */
async function openSample(
  browser: Browser,
  page: Page,
  nth: number,
): Promise<{ card: { what: string; rows: string[] }; shown: string; programs: number; error: boolean; paths: number }> {
  await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
  await embeds(page);
  const opened = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
  await ev(page, `document.querySelectorAll('mini-workspace')[${nth}].shadowRoot.querySelector('.playground-link').click(); return 1;`);
  const next = (await (await opened).page())!;
  next.on('pageerror', (e) => errors.push(`new workspace: ${String(e)}`));
  const view = `__deep('new-workspace-view')?.shadowRoot`;
  await poll(next, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
  const card = await ev<{ what: string; rows: string[] }>(
    next,
    `const root = ${view}; const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
     return { what: text(root.querySelector('.project-head .what')),
       rows: [...root.querySelectorAll('.project-files li')].map((li) => '  '.repeat(Number(li.getAttribute('aria-level')) - 1) + [...li.querySelectorAll('code, .badge-main, .kind, .new, .note')].map(text).join(' ')) };`,
  );
  await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
  await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
  await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelectorAll('[role="treeitem"]').length > 1 ? 1 : null;`);
  await poll(next, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`);
  await pause(2500);
  const state = await ev<{ shown: string; programs: number; error: boolean; paths: number }>(
    next,
    `const { store } = await import('/state/store.js');
     const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
     __deep('program-chip').shadowRoot.querySelector('.pick').click();
     await new Promise((r) => setTimeout(r, 600));
     return { shown: String(store.get('renderedFiles')?.program ?? ''),
       programs: __deep('program-chip').shadowRoot.querySelectorAll('.prow').length,
       error: !!__deep('error-panel')?.classList.contains('visible'),
       paths: frame?.contentDocument?.querySelectorAll('path').length ?? 0 };`,
  );
  await next.screenshot({ path: join(HERE, `post-open-in-playground-${nth + 1}.png`) });
  await next.close();
  return { card, ...state };
}

const browser = await puppeteer.launch({ headless: 'shell' });

for (const theme of ['light', 'dark']) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(`${theme}: ${String(e)}`));
  page.on('dialog', (d) => void d.accept());
  await page.evaluateOnNewDocument((t: string) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* a sandboxed frame */
    }
  }, theme);
  await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
  await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });

  const got = await embeds(page);
  check(`[${theme}] two embeds, each with a drawing`, got.length === 2 && got.every((e) => e.drawn), got);
  check(
    `[${theme}] each embed names its program and counts its files`,
    same(
      got.map((e) => e.menu),
      // The name and the count sit side by side with no space in the markup.
      ['ace-of-spades.pathogen6 files', 'queen-of-hearts.pathogen8 files'],
    ),
    got.map((e) => e.menu),
  );
  const dark = theme === 'dark' ? '.dark' : '';
  const shots = await figures(page);
  check(
    `[${theme}] nine screenshots show in their ${theme} version, loaded`,
    same(
      shots,
      SHOTS.map((name) => ({ src: `${SLUG}-${name}${dark}.png`, loaded: true })),
    ),
    shots,
  );
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`[${theme}] the page doesn't scroll sideways`, overflow <= 0, overflow);
  await page.evaluate(() => window.scrollTo(0, 0));
  await pause(400);
  await page.screenshot({ path: join(HERE, `post-${theme}.png`), fullPage: true });

  if (theme === 'light') {
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    const phone = await embeds(page);
    const phoneShots = await figures(page);
    const phoneOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(
      '[phone] both embeds draw, nine screenshots load, and the page doesn’t scroll sideways',
      phone.length === 2 && phone.every((e) => e.drawn) && phoneShots.length === 9 && phoneShots.every((s) => s.loaded) && phoneOverflow <= 0,
      { phone, phoneShots, phoneOverflow },
    );
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: join(HERE, 'post-phone.png'), fullPage: true });
    await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });

    const first = await openSample(browser, page, 0);
    check(
      'Open in Playground, first sample: the card lists five files, the ace as the main',
      same(first.card, {
        what: '5 files',
        rows: ['ace-of-spades.pathogen main', 'card.pathogen module', 'seven-of-diamonds.pathogen', 'suits.pathogen module', 'ten-of-clubs.pathogen'],
      }),
      first.card,
    );
    check(
      'its workspace opens on the ace and draws it, with three programs',
      first.shown === 'ace-of-spades.pathogen' && first.programs === 3 && !first.error && first.paths >= 2,
      first,
    );

    const last = await openSample(browser, page, 1);
    check(
      'Open in Playground, second sample: the card lists seven files in two folders, the ace as the main',
      same(last.card, {
        what: '7 files in 2 folders',
        rows: [
          'backs',
          '  back.pathogen',
          'parts',
          '  card.pathogen module',
          '  suits.pathogen module',
          'ace-of-spades.pathogen main',
          'queen-of-hearts.pathogen',
          'seven-of-diamonds.pathogen',
          'ten-of-clubs.pathogen',
        ],
      }),
      last.card,
    );
    check(
      'its workspace opens on the ace, its main, and draws it, with five programs',
      last.shown === 'ace-of-spades.pathogen' && last.programs === 5 && !last.error && last.paths >= 2,
      last,
    );
  }
  await page.close();
}

await browser.close();
check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-post-results.json'), `${JSON.stringify(results, null, 2)}\n`);
console.log(failures === 0 ? `\nall ${results.length} checks pass` : `\n${failures} of ${results.length} checks FAIL`);
process.exit(failures === 0 ? 0 : 1);
