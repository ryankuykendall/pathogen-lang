// "Import an SVG and Take It Apart" as a reader meets it, on the dev stack, nothing put
// into the page: the static page in light and dark and on a phone, each embed's drawing
// and file count, the three screenshots in the right theme, what the post quotes and
// counts against the samples (the SVG file to the letter, the pasted path data, the
// compiler's messages, the flock's thirty), and Open in Playground on the flock through
// to a workspace that draws it.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/a6/verify-post.ts

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'a6');
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post63');
const SLUG = 'import-an-svg-and-take-it-apart';
const SHOTS = ['svg-view', 'completion', 'no-match'];
const FOLDERS = ['01-whole', '02-wing', '03-poses', '04-flock'];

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

// What the post quotes and counts, against the samples.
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
const art = read('01-whole/art/bird.svg');
check('the SVG file the post prints is the sample’s, to the letter', fences('xml')[0] === art, fences('xml')[0]?.slice(0, 200));
check(
  'every sample imports the same drawing',
  FOLDERS.every((folder) => read(`${folder}/art/bird.svg`) === art),
);

// The pasted path data: the wing's own numbers with the group's move added.
const wingD = /<path id="wing"[^>]* d="([^"]+)"/.exec(art)![1];
const [moveX, moveY] = /transform="translate\((\d+) (\d+)\)"/.exec(art)!.slice(1).map(Number);
const moved = wingD
  .replace(/([MCLZ])/g, '\n$1')
  .trim()
  .split('\n')
  .map((line) => {
    const [command, ...numbers] = line.trim().split(/\s+/);
    return [command, ...numbers.map((n, i) => String(Number(n) + (i % 2 === 0 ? moveX : moveY)))].join(' ');
  })
  .join('\n');
const pasted = fences('pathogen').find((text) => text.startsWith('M '));
check('the path data the post pastes is the file’s wing with the group’s move added', pasted?.trim() === moved, { pasted, moved });
check(
  'it is the 32 numbers the post counts, moved by the 16 and 18 it names',
  moved.split(/\s+/).filter((token) => /^-?\d/.test(token)).length === 32 && moveX === 16 && moveY === 18 && post.includes('32 numbers') && post.includes('16 and 18'),
);

const messages = execFileSync('npx', ['tsx', join('project-docs', 'modules-articles', 'a6', 'quoted-messages.ts')], { encoding: 'utf8' });
const quoted = fences('text').map((text) => text.trim());
check(
  'each compiler message the post quotes is what the compiler says for the sample, changed as the post says',
  quoted.length === 2 && quoted.every((text) => messages.includes(text)),
  { quoted, messages },
);

const flock = read('04-flock/main.pathogen');
const counts = [...flock.matchAll(/\bband\((\d+),/g)].map((m) => Number(m[1]));
check(
  'the flock is the thirty birds the post counts: sixteen, ten and four',
  same(counts, [16, 10, 4]) && /sixteen far off, ten nearer, four close/.test(post),
  counts,
);
check(
  'the size the post says the document reports is the file’s, and the first sample’s ViewBox matches it',
  art.includes('width="230" height="150" viewBox="0 0 230 150"') && post.includes('230 and 150 here') && read('01-whole/main.pathogen').includes('define ViewBox(0, 0, 230, 150);'),
);
const poses = read('03-poses/main.pathogen');
check(
  'the poses scale by the 0.72 the post gives and turn the wing about the shoulder mark',
  poses.includes('posed.scale(0.72, 0.72)') && poses.includes('shape.rotate(angle, shoulder)') && post.includes('`posed.scale(0.72, 0.72)`') && post.includes('`shape.rotate(angle, shoulder)`'),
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
  paths: number;
}
const embeds = (page: Page): Promise<Embed[]> =>
  ev(
    page,
    `const out = [];
     for (const mw of document.querySelectorAll('mini-workspace')) {
       mw.scrollIntoView({ block: 'center' });
       const frame = () => mw.shadowRoot?.querySelector('mini-preview')?.shadowRoot?.querySelector('iframe')?.contentDocument;
       let drawn = false;
       for (let i = 0; i < 80 && !drawn; i++) {
         drawn = !!frame()?.querySelector('#preview-content path');
         if (!drawn) await new Promise((r) => setTimeout(r, 150));
       }
       const menu = mw.shadowRoot?.querySelector('source-files')?.shadowRoot?.querySelector('.menu');
       out.push({ drawn, menu: menu ? menu.textContent.replace(/\\s+/g, ' ').trim() : '(one file)',
         paths: frame()?.querySelectorAll('#preview-content path').length ?? 0 });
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
    `[${theme}] each embed names its program and counts its files: the program and the drawing it imports`,
    same(
      got.map((e) => e.menu),
      ['main.pathogen2 files', 'main.pathogen2 files', 'main.pathogen2 files', 'main.pathogen2 files'],
    ),
    got.map((e) => e.menu),
  );
  check(
    `[${theme}] the poses are five layers (one for each part of the bird) on the paper, and the flock three bands, the sun and the sky`,
    got[2]?.paths === 6 && got[3]?.paths === 5,
    got.map((e) => e.paths),
  );
  const dark = theme === 'dark' ? '.dark' : '';
  const shots = await figures(page);
  check(
    `[${theme}] three screenshots show in their ${theme} version, loaded`,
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

    // Open in Playground on the flock: a program and the drawing it imports.
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    await embeds(page);
    const opened = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(page, `document.querySelectorAll('mini-workspace')[3].shadowRoot.querySelector('.playground-link').click(); return 1;`);
    const next = (await (await opened).page())!;
    next.on('pageerror', (e) => errors.push(`new workspace: ${String(e)}`));
    await next.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
    const view = `__deep('new-workspace-view')?.shadowRoot`;
    await poll(next, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
    const card = await ev<{ what: string; rows: string[] }>(
      next,
      `const root = ${view}; const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
       return { what: text(root.querySelector('.project-head .what')),
         rows: [...root.querySelectorAll('.project-files li')].map((li) => '  '.repeat(Number(li.getAttribute('aria-level')) - 1) + [...li.querySelectorAll('code, .badge-main, .kind, .new, .note')].map(text).join(' ')) };`,
    );
    check(
      'Open in Playground on the flock: the card lists the program and the SVG file it imports',
      same(card, { what: '2 files in 1 folder', rows: ['art', '  bird.svg SVG', 'main.pathogen main', 'pathogen.json new'] }),
      card,
    );
    await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await poll(next, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`, 90_000);
    await pause(1500);
    await ev(next, `const t = __deep('#files-toggle'); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
    await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelector('[role="treeitem"][data-path="art/bird.svg"]') ? 1 : null;`, 15_000);
    await pause(1000);
    const state = await ev<{ error: boolean; paths: number; tree: (string | null)[] }>(
      next,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       return { error: !!__deep('error-panel')?.classList.contains('visible'),
         paths: frame?.contentDocument?.querySelectorAll('path').length ?? 0,
         tree: [...__deep('file-tree').shadowRoot.querySelectorAll('[role="treeitem"]')].map((el) => el.getAttribute('data-path')) };`,
    );
    check(
      'its workspace holds the SVG file and draws the flock with no error',
      !state.error && state.paths >= 5 && state.tree.includes('art/bird.svg') && state.tree.includes('main.pathogen'),
      state,
    );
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
