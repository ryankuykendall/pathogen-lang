// Step 0b: a post's screenshots, with a dark version (website/blog/CLAUDE.md
// "Screenshots"). On the dev stack, against the temporary post setup.ts puts in
// place, with nothing put into the page.
//
// For the static page and the SPA's post view, in light and dark: the figure,
// which image shows, that it loaded, its size attributes, that it fits the
// column, its caption; then a live theme change, a phone, and a published post
// whose images are raw <img> tags, which must show as before.
//
//   (see setup.ts for the run)

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import { pngSize } from '../../../../scripts/lib/doc-images';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'verify', '0b');
const SLUG = 'zz-post-images-check';
const IMAGES = join(ROOT, 'website', 'blog', 'images');

const sizeOf = (name: string): { width: number; height: number } => pngSize(readFileSync(join(IMAGES, name)))!;
const LIGHT = sizeOf('zz-check-card.png');
const DARK = sizeOf('zz-check-card.dark.png');
const ONE = sizeOf('zz-check-one-theme.png');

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
async function poll<T>(page: Page, src: string, ms = 20_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T>(page, src);
    if (value) return value;
    await pause(150);
  }
  return null;
}

interface Shown {
  src: string;
  cls: string;
  display: string;
  loaded: boolean;
  natural: number[];
  attrs: number[];
  width: number;
}
interface Figure {
  images: Shown[];
  caption: string | null;
  column: number;
  inParagraph: boolean;
}

/** Where the post's content is: the static page's article, or the SPA view's. */
const CONTENT = `(document.querySelector('.blog-content') ?? __deep('blog-post-view')?.shadowRoot?.querySelector('.post-content'))`;

/** Every figure of the post, each image scrolled to (they load lazily) and awaited. */
async function figures(page: Page): Promise<Figure[]> {
  return ev<Figure[]>(
    page,
    `const content = ${CONTENT};
     const out = [];
     for (const figure of content.querySelectorAll('figure.doc-figure')) {
       const images = [];
       for (const img of figure.querySelectorAll('img')) {
         const display = getComputedStyle(img).display;
         if (display !== 'none') {
           img.scrollIntoView({ block: 'center' });
           for (let i = 0; i < 100 && !(img.complete && img.naturalWidth > 0); i++) await new Promise((r) => setTimeout(r, 100));
         }
         images.push({
           src: new URL(img.src).pathname, cls: img.className, display,
           loaded: img.complete && img.naturalWidth > 0,
           natural: [img.naturalWidth, img.naturalHeight],
           attrs: [Number(img.getAttribute('width')), Number(img.getAttribute('height'))],
           width: img.getBoundingClientRect().width,
         });
       }
       out.push({
         images,
         caption: figure.querySelector('figcaption')?.textContent ?? null,
         column: content.getBoundingClientRect().width,
         inParagraph: !!figure.closest('p'),
       });
     }
     return out;`,
  );
}

async function openStatic(page: Page): Promise<void> {
  await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
  await poll(page, `return document.querySelector('.blog-content figure') ? 1 : null;`);
}

async function openSpa(page: Page): Promise<void> {
  await page.goto(`${APP}/workspaces`, { waitUntil: 'domcontentloaded' });
  await poll(page, `return __deep('app-shell') ? 1 : null;`);
  await ev(page, `const { navigateTo } = await import('/utils/router.js'); navigateTo('/blog/:slug', { params: { slug: '${SLUG}' } }); return 1;`);
  await poll(page, `return __deep('blog-post-view')?.shadowRoot?.querySelector('.post-content figure') ? 1 : null;`);
}

const browser = await puppeteer.launch({ headless: 'shell' });
const errors: string[] = [];
const badResponses: string[] = [];
/** Each image the server sent whole at least once, as image/png. */
const served = new Set<string>();

for (const theme of ['light', 'dark']) {
  const page = await browser.newPage();
  page.on('pageerror', (e) => errors.push(`${theme}: ${String(e)}`));
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (!url.pathname.startsWith('/blog/images/')) return;
    // 304: the browser's own copy is still good, on a later visit in the run.
    const ok = r.status() === 304 || (r.status() === 200 && (r.headers()['content-type'] ?? '').startsWith('image/png'));
    if (r.status() === 200) served.add(url.pathname);
    if (!ok) badResponses.push(`${url.pathname}: ${r.status()} ${r.headers()['content-type']}`);
  });
  await page.evaluateOnNewDocument((t: string) => localStorage.setItem('pathogen-theme', t), theme);
  await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });

  for (const where of ['static', 'SPA'] as const) {
    await (where === 'static' ? openStatic(page) : openSpa(page));
    const got = await figures(page);
    const [first, second] = got;
    const shown = first?.images.filter((i) => i.display !== 'none') ?? [];
    const want = theme === 'light' ? { src: '/blog/images/zz-check-card.png', size: LIGHT } : { src: '/blog/images/zz-check-card.dark.png', size: DARK };
    check(`[${theme}, ${where}] two figures, neither inside a paragraph`, got.length === 2 && got.every((f) => !f.inParagraph), got);
    check(
      `[${theme}, ${where}] the first holds both versions and shows the ${theme} one, loaded`,
      first?.images.length === 2 && shown.length === 1 && shown[0].src === want.src && shown[0].loaded,
      first,
    );
    check(
      `[${theme}, ${where}] its width and height are the file's, in the page and in the tag`,
      same(shown[0]?.natural, [want.size.width, want.size.height]) && same(shown[0]?.attrs, [want.size.width, want.size.height]),
      { shown: shown[0], want },
    );
    check(
      `[${theme}, ${where}] it fits the column, and its caption is under it`,
      (shown[0]?.width ?? 9999) <= (first?.column ?? 0) + 0.5 && first?.caption === 'The card lists what comes in, folders first.',
      first,
    );
    check(
      `[${theme}, ${where}] the screenshot with no dark version shows in this theme too`,
      second?.images.length === 1 &&
        second.images[0].display !== 'none' &&
        second.images[0].loaded &&
        second.images[0].src === '/blog/images/zz-check-one-theme.png' &&
        same(second.images[0].attrs, [ONE.width, ONE.height]) &&
        second.caption === null,
      second,
    );
    const handle = (await page.evaluateHandle(`(() => { ${DEEP} return ${CONTENT}.querySelector('figure.doc-figure'); })()`)).asElement()!;
    await handle.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await pause(300);
    await handle.screenshot({ path: join(HERE, `1-figure-${where.toLowerCase()}-${theme}.png`) });
  }

  // ── The theme changed while the post is open: the other version shows, with no reload ──
  if (theme === 'light') {
    await openStatic(page);
    await page.evaluate(() => {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.documentElement.setAttribute('data-active-theme', 'dark');
    });
    await pause(300);
    const after = (await figures(page))[0]?.images.filter((i) => i.display !== 'none') ?? [];
    check('[static] the theme changed to dark with the post open: the dark version shows, loaded', after.length === 1 && after[0].src.endsWith('.dark.png') && after[0].loaded, after);
    // Named -light for the gallery script (the run's theme); the page in it is dark by then.
    await page.screenshot({ path: join(HERE, '2-post-after-theme-change-light.png') });
  }

  // ── On a phone ──
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await openStatic(page);
  const phone = (await figures(page))[0];
  const phoneShown = phone?.images.find((i) => i.display !== 'none');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(
    `[${theme}, phone] the screenshot is scaled to the column and the page doesn't scroll sideways`,
    !!phoneShown && phoneShown.loaded && phoneShown.width <= phone.column + 0.5 && phoneShown.width < 390 && overflow <= 0,
    { phoneShown, column: phone?.column, overflow },
  );
  await page.screenshot({ path: join(HERE, `3-phone-${theme}.png`) });
  await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });

  // ── A published post whose screenshots are raw <img> tags: as before ──
  await page.goto(`${APP}/blog/unified-export`, { waitUntil: 'networkidle2' });
  const old = await ev<{ count: number; loaded: number; figures: number }>(
    page,
    `const imgs = [...document.querySelectorAll('.blog-content > img, .blog-content p > img')];
     for (const img of imgs) { img.scrollIntoView({ block: 'center' }); for (let i = 0; i < 100 && !(img.complete && img.naturalWidth > 0); i++) await new Promise((r) => setTimeout(r, 100)); }
     return { count: imgs.length, loaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, figures: document.querySelectorAll('figure.doc-figure').length };`,
  );
  check(`[${theme}] “unified-export”, a post with raw <img> tags: its four screenshots still show, and none became a figure`, old.count === 4 && old.loaded === 4 && old.figures === 0, old);

  await page.close();
}

await browser.close();
check(
  'each of the three /blog/images/ files was served as image/png, and no request for one failed',
  badResponses.length === 0 &&
    same([...served].sort(), ['/blog/images/zz-check-card.dark.png', '/blog/images/zz-check-card.png', '/blog/images/zz-check-one-theme.png']),
  { badResponses, served: [...served] },
);
check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-0b-results.json'), `${JSON.stringify(results, null, 2)}\n`);
console.log(failures === 0 ? `\nall ${results.length} checks pass` : `\n${failures} of ${results.length} checks FAIL`);
process.exit(failures === 0 ? 0 : 1);
