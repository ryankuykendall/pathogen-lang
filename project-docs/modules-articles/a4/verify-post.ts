// "Files Other Tools Write: GeoJSON, TopoJSON and FOLD" as a reader meets it, on the
// dev stack, nothing put into the page: the static page in light and dark and on a
// phone, each embed's drawing and file count, both screenshots in the right theme,
// what the post quotes against the files it quotes, the numbers it gives against
// the data, and Open in Playground on the world map through to a workspace that
// draws it.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/a4/verify-post.ts

import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'a4');
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post61');
const SLUG = 'files-other-tools-write';
const SHOTS = ['new-data-file', 'hover-fold'];

let failures = 0;
const results: { label: string; ok: boolean; detail?: unknown }[] = [];
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1500)}`}`);
  results.push(ok ? { label, ok } : { label, ok, detail });
  if (!ok) failures++;
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const read = (path: string): string => readFileSync(join(SAMPLES, path), 'utf8');

// What the post quotes and counts, against the files.
const post = readFileSync(join(ROOT, 'website', 'blog', `${SLUG}.md`), 'utf8');
const fences = (tag: string): string[] => {
  const out: string[] = [];
  const open = '```' + tag + '\n';
  let at = post.indexOf(open);
  while (at >= 0) {
    const end = post.indexOf('\n```', at);
    out.push(post.slice(at + open.length, end + 1));
    at = post.indexOf(open, end);
  }
  return out;
};
interface Feature {
  properties: { name: string; kind: string };
  geometry: { type: string; coordinates: unknown };
}
const [shown, town, fold] = fences('json');
const places = JSON.parse(read('02-places/data/iceland.geojson')) as { type: string; features: Feature[] };
const coastFile = JSON.parse(read('01-coast/data/iceland.geojson')) as { features: Feature[] };
const excerpt = JSON.parse(shown) as { type: string; features: Feature[] };
const ring = (places.features[0].geometry.coordinates as number[][][])[0];
check(
  'the GeoJSON the post lays out is the file’s first feature, its ring cut to its first three places',
  excerpt.type === places.type &&
    same(excerpt.features[0].properties, places.features[0].properties) &&
    same((excerpt.features[0].geometry.coordinates as number[][][])[0], ring.slice(0, 3)),
  excerpt,
);
check('the coast has the 453 places the post counts, in both copies of the file', ring.length === 453 && same(coastFile.features[0], places.features[0]), ring.length);
check(
  'the town the post shows is one of the file’s six',
  places.features.filter((f) => f.properties.kind === 'town').length === 6 && places.features.some((f) => same(f, JSON.parse(town))),
  town,
);
check('the FOLD file the post prints whole is the sample’s, to the letter', fold === read('04-crease-pattern/data/bird-base.fold'), fold.slice(0, 200));
const world = JSON.parse(read('03-world/data/countries.topojson')) as { arcs: number[][][]; objects: { countries: { geometries: unknown[] } } };
const bytes = statSync(join(SAMPLES, '03-world/data/countries.topojson')).size;
check(
  'the world file has the 177 countries and 8,246 places the post counts, in about 108 KB, under a sample’s 128 KB',
  world.objects.countries.geometries.length === 177 && world.arcs.reduce((sum, arc) => sum + arc.length, 0) === 8246 && Math.round(bytes / 1000) === 108 && bytes <= 128 * 1024,
  bytes,
);
const moduleLines = read('03-world/parts/topojson.pathogen').split('\n').length - 1;
check('the reader module is the “about seventy-five lines” the post says', moduleLines >= 70 && moduleLines <= 80, moduleLines);
// Iceland in the world's file: one polygon, its ring's arcs end to end (each arc after the first repeats a place).
const icelandShape = (world.objects.countries.geometries as { type: string; arcs: number[][]; properties: { name: string } }[]).find(
  (g) => g.properties.name === 'Iceland',
)!;
const icelandPlaces = icelandShape.arcs[0].reduce((sum, n, i) => sum + world.arcs[n < 0 ? -n - 1 : n].length - (i > 0 ? 1 : 0), 0);
check(
  'Iceland in the world’s file is one polygon of the “about twenty places” the post says',
  icelandShape.type === 'Polygon' && icelandPlaces >= 16 && icelandPlaces <= 26,
  { type: icelandShape.type, icelandPlaces },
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
const embeds = (page: Page): Promise<Embed[]> =>
  ev(
    page,
    `const out = [];
     for (const mw of document.querySelectorAll('mini-workspace')) {
       mw.scrollIntoView({ block: 'center' });
       let drawn = false;
       for (let i = 0; i < 80 && !drawn; i++) {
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

const browser = await puppeteer.launch({ headless: 'shell' });
const errors: string[] = [];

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
  check(`[${theme}] four embeds, each with a drawing`, got.length === 4 && got.every((e) => e.drawn), got);
  check(
    `[${theme}] each embed names its program and counts its files`,
    same(
      got.map((e) => e.menu),
      ['main.pathogen2 files', 'main.pathogen2 files', 'main.pathogen5 files', 'main.pathogen2 files'],
    ),
    got.map((e) => e.menu),
  );
  const dark = theme === 'dark' ? '.dark' : '';
  const shots = await figures(page);
  check(
    `[${theme}] both screenshots show in their ${theme} version, loaded`,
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
    const phoneOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('[phone] the four embeds draw and the page doesn’t scroll sideways', phone.length === 4 && phone.every((e) => e.drawn) && phoneOverflow <= 0, {
      phone,
      phoneOverflow,
    });
    await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });

    // Open in Playground on the world map: the largest file, and a module.
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    await embeds(page);
    const opened = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(page, `document.querySelectorAll('mini-workspace')[2].shadowRoot.querySelector('.playground-link').click(); return 1;`);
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
    check(
      'Open in Playground on the world: the card lists both programs, the module and the TopoJSON file',
      same(card, {
        what: '4 files in 2 folders',
        rows: ['data', '  countries.topojson data', 'parts', '  topojson.pathogen module', 'iceland.pathogen', 'main.pathogen main'],
      }),
      card,
    );
    await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelectorAll('[role="treeitem"]').length > 1 ? 1 : null;`);
    const started = Date.now();
    await poll(next, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`, 90_000);
    const seconds = (Date.now() - started) / 1000;
    await pause(2500);
    const state = await ev<{ error: boolean; paths: number }>(
      next,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       return { error: !!__deep('error-panel')?.classList.contains('visible'),
         paths: frame?.contentDocument?.querySelectorAll('path').length ?? 0 };`,
    );
    check(`its workspace draws the world with no error (first drawing after about ${seconds.toFixed(1)} s)`, !state.error && state.paths >= 3, state);
    await next.screenshot({ path: join(HERE, 'post-open-in-playground.png') });
    await next.close();
  }
  await page.close();
}

await browser.close();
check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-post-results.json'), `${JSON.stringify(results, null, 2)}\n`);
console.log(failures === 0 ? `\nall ${results.length} checks pass` : `\n${failures} of ${results.length} checks FAIL`);
process.exit(failures === 0 ? 0 : 1);
