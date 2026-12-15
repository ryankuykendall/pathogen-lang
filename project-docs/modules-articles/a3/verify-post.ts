// "The Table Says Where: JSON, YAML and CSV Files" as a reader meets it, on the
// dev stack, nothing put into the page: the static page in light and dark and on a
// phone, each embed's drawing and file count, each of the four screenshots in the
// right theme, what the post quotes against the samples it quotes them from, the
// three changes it invites the reader to make, and Open in Playground on the last
// sample through to a workspace that draws.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/a3/verify-post.ts

import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'a3');
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post60');
const SLUG = 'the-table-says-where';
const SHOTS = ['csv-cells', 'bad-cell', 'hover', 'new-data-file'];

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

// What the post quotes, against the files it quotes.
const post = readFileSync(join(ROOT, 'website', 'blog', `${SLUG}.md`), 'utf8');
/** Every fenced block with this tag, in order. */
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
const [typedIn, declared] = fences('pathogen');
const literal = [...typedIn.matchAll(/\{ name: "(\w+)", ra: ([-\d.]+), dec: ([-\d.]+), mag: ([-\d.]+) \}/g)].map((m) => ({
  name: m[1],
  ra: Number(m[2]),
  dec: Number(m[3]),
  mag: Number(m[4]),
}));
check('the stars typed into the program are the JSON file’s stars', same(literal, JSON.parse(read('01-json/data/stars.json'))), literal);
check('the import with its columns is the third sample’s', read('03-figure/main.pathogen').includes(declared), declared);
check('the CSV the post shows is how the second sample’s table begins', read('02-csv/data/stars.csv').startsWith(fences('text')[0]), fences('text')[0]);
const pairs = JSON.parse(fences('json')[0]) as string[][];
const lines = JSON.parse(read('03-figure/data/lines.json')) as string[][];
check('each pair the post shows is in lines.json', pairs.length > 0 && pairs.every((p) => lines.some((l) => same(l, p))), pairs);
check('the settings file in the post is the last sample’s chart.yaml', fences('yaml')[0] === read('04-chart/data/chart.yaml'), fences('yaml')[0].slice(0, 200));

// The three changes the post invites, made to the last sample's files and compiled.
const CHART = '04-chart';
let tries = 0;
/** The chart's four files, changed, written to a folder of their own and drawn by the command line. */
function chartWith(change: (path: string, text: string) => string): { circles: number; names: string[]; error: string } {
  const folder = join(ROOT, 'tmp', 'modules-articles', 'a3', `try-${++tries}`);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(join(folder, 'data'), { recursive: true });
  for (const path of ['main.pathogen', 'data/stars.csv', 'data/lines.json', 'data/chart.yaml']) {
    writeFileSync(join(folder, path), change(path, read(`${CHART}/${path}`)));
  }
  const svgFile = join(folder, 'out.svg');
  const run = spawnSync('npx', ['tsx', 'src/cli.ts', join(folder, 'main.pathogen'), `--output-svg-file=${svgFile}`], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (run.status !== 0) return { circles: 0, names: [], error: run.stderr.trim() };
  const svg = readFileSync(svgFile, 'utf8');
  const names = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
  // Every subpath starts with a move: the sky is one, each of the figure's lines one, each star one.
  const moves = [...svg.matchAll(/<path[^>]* d="([^"]*)"/g)].reduce((sum, m) => sum + (m[1].match(/M /g) ?? []).length, 0);
  const figure = (JSON.parse(read(`${CHART}/data/lines.json`)) as unknown[]).length;
  return { circles: moves - 1 - figure, names, error: '' };
}

const asIs = chartWith((_, text) => text);
check(
  'the finished chart, compiled from its four files: twelve stars, five of them named',
  asIs.error === '' && asIs.circles === 12 && same([...asIs.names].sort(), ['Aldebaran', 'Betelgeuse', 'Procyon', 'Rigel', 'Sirius']),
  asIs,
);
const alhena = chartWith((path, text) => (path === 'data/stars.csv' ? `${text}Alhena,6.629,16.40,1.93,A,47105\n` : text));
check('with the row the post gives, a thirteenth star is drawn, unnamed', alhena.error === '' && alhena.circles === 13 && alhena.names.length === 5, alhena);
const fewer = chartWith((path, text) => (path === 'data/chart.yaml' ? text.replace('nameBelow: 1', 'nameBelow: 0.4') : text));
check('with nameBelow at 0.4, only Sirius, Rigel and Procyon are named', same([...fewer.names].sort(), ['Procyon', 'Rigel', 'Sirius']), fewer);
const smaller = chartWith((path, text) => (path === 'data/chart.yaml' ? text.replace('perDegree: 7', 'perDegree: 6') : text));
check('with perDegree at 6, the chart still draws its twelve stars', smaller.error === '' && smaller.circles === 12, smaller);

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
      ['main.pathogen2 files', 'main.pathogen2 files', 'main.pathogen3 files', 'main.pathogen4 files'],
    ),
    got.map((e) => e.menu),
  );
  const dark = theme === 'dark' ? '.dark' : '';
  const shots = await figures(page);
  check(
    `[${theme}] four screenshots show in their ${theme} version, loaded`,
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
      '[phone] the four embeds draw, the four screenshots load, and the page doesn’t scroll sideways',
      phone.length === 4 && phone.every((e) => e.drawn) && phoneShots.length === 4 && phoneShots.every((s) => s.loaded) && phoneOverflow <= 0,
      { phone, phoneShots, phoneOverflow },
    );
    await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });

    // Open in Playground on the finished chart.
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    await embeds(page);
    const opened = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(page, `const all = document.querySelectorAll('mini-workspace'); all[all.length - 1].shadowRoot.querySelector('.playground-link').click(); return 1;`);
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
      'Open in Playground on the chart: the card lists the program, its three data files, and the pathogen.json it will write',
      same(card, {
        what: '4 files in 1 folder',
        rows: ['data', '  chart.yaml data', '  lines.json data', '  stars.csv data', 'main.pathogen main', 'pathogen.json new'],
      }),
      card,
    );
    await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelectorAll('[role="treeitem"]').length > 1 ? 1 : null;`);
    await poll(next, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`);
    await pause(2500);
    const state = await ev<{ error: boolean; paths: number; texts: number }>(
      next,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       return { error: !!__deep('error-panel')?.classList.contains('visible'),
         paths: frame?.contentDocument?.querySelectorAll('path').length ?? 0,
         texts: frame?.contentDocument?.querySelectorAll('text').length ?? 0 };`,
    );
    check('its workspace draws the chart with no error: the sky, the figure, the stars and five names', !state.error && state.paths >= 3 && state.texts === 5, state);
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
