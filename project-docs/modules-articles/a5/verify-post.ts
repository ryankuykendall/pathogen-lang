// "Bring Your Own Font File" as a reader meets it, on the dev stack, nothing put into
// the page: the static page in light and dark and on a phone, each embed's drawing and
// file count, the four screenshots in the right theme, what the post quotes against
// the samples and the docs, that the first embed's text is set in the sample's own
// font file (and that the embeds that draw letters as paths never fetch it), and
// Open in Playground on the sign through to a workspace that draws it.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/a5/verify-post.ts

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'a5');
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post62');
const SLUG = 'bring-your-own-font-file';
const SHOTS = ['upload', 'font-view', 'aa-picker', 'view-source'];
const FOLDERS = ['02-font-file', '03-letters', '04-sign'];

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

// What the post says, against the samples and the docs.
const post = readFileSync(join(ROOT, 'website', 'blog', `${SLUG}.md`), 'utf8');
const programs = FOLDERS.map((folder) => read(`${folder}/main.pathogen`));
const byFile = '@font "./fonts/Baumans-Regular.ttf";';
check(
  'the two @font lines the post shows side by side: by family, and the one every sample loads its font with',
  post.includes('```pathogen\n@font "Baumans";\n' + byFile + '\n```') && programs.every((text) => text.includes(byFile)),
  programs.map((text) => text.split('\n').find((line) => line.startsWith('@font'))),
);
check(
  'the family name the post gives is the one the samples’ styles use, and none uses the font’s own name',
  post.includes('`font-family: Baumans-Regular`') &&
    programs.every((text) => text.includes('font-family: Baumans-Regular;') && !/font-family: Baumans;/.test(text)),
);
const repoFont = readFileSync(join(ROOT, 'fonts', 'Baumans', 'Baumans-Regular.ttf'));
check(
  'each sample’s font file is the repository’s Baumans Regular, with its licence beside it',
  FOLDERS.every(
    (folder) =>
      readFileSync(join(SAMPLES, folder, 'fonts', 'Baumans-Regular.ttf')).equals(repoFont) &&
      read(`${folder}/fonts/OFL.txt`).includes('SIL Open Font License'),
  ),
);
check(
  'the distance the post gives for the inner line is the samples’',
  post.includes('letter.offset(-3.5)') && post.includes('3.5 units') && programs.slice(1).every((text) => text.includes('letter.offset(-3.5)')),
);
const fontsDoc = readFileSync(join(ROOT, 'docs', 'fonts.md'), 'utf8');
check(
  'the Raleway counts are the docs’ (936 characters complete, 856 in the slices)',
  /936 characters in the\s+complete file and 856 in the slices/.test(post) &&
    fontsDoc.includes('Raleway Bold has 936 characters in the complete file and 856 in the browser slices'),
);
const svgs = FOLDERS.map((folder) => read(`${folder}/main.svg`));
check(
  'the first sample’s drawing is text that asks for the font by the file’s name; the other two hold no text at all',
  /<text[^>]*>OPEN<\/text>/.test(svgs[0]) && svgs[0].includes('font-family="Baumans-Regular"') && !svgs[1].includes('<text') && !svgs[2].includes('<text'),
  svgs.map((svg) => (svg.match(/<text[^>]*>/g) ?? []).concat(svg.match(/font-family="[^"]*"/g) ?? [])),
);
check(
  'the sign is three strokes of the word’s path and three of the frame’s, as the post says',
  ['word-glow', 'word-halo', 'word-tube', 'frame-glow', 'frame-halo', 'frame-tube'].every((name) => svgs[2].includes(`data-layer-name="${name}"`)) &&
    !svgs[2].includes('Color('),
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
  /** The families of the fonts loaded in the preview's frame. */
  loaded: string[];
  /** Whether the frame was given font rules at all. */
  rules: boolean;
  text: number;
}
const embeds = (page: Page): Promise<Embed[]> =>
  ev(
    page,
    `const out = [];
     for (const mw of document.querySelectorAll('mini-workspace')) {
       mw.scrollIntoView({ block: 'center' });
       const preview = () => mw.shadowRoot?.querySelector('mini-preview');
       const frame = () => preview()?.shadowRoot?.querySelector('iframe')?.contentDocument;
       let drawn = false;
       for (let i = 0; i < 80 && !drawn; i++) {
         drawn = !!frame()?.querySelector('#preview-content path');
         if (!drawn) await new Promise((r) => setTimeout(r, 150));
       }
       // A font the text names comes after the drawing: give it a moment, then let it load.
       await new Promise((r) => setTimeout(r, 700));
       const doc = frame();
       await doc?.fonts.ready;
       const menu = mw.shadowRoot?.querySelector('source-files')?.shadowRoot?.querySelector('.menu');
       out.push({
         drawn,
         menu: menu ? menu.textContent.replace(/\\s+/g, ' ').trim() : '(one file)',
         loaded: doc ? [...doc.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')) : [],
         rules: !!doc?.querySelector('style[data-sample-fonts]'),
         text: doc?.querySelectorAll('#preview-content text').length ?? 0,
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
  const asked: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.ttf')) asked.push(new URL(request.url()).pathname);
  });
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
  check(`[${theme}] three embeds, each with a drawing`, got.length === 3 && got.every((e) => e.drawn), got);
  check(
    `[${theme}] each embed names its program and counts its files: the program and the font`,
    same(
      got.map((e) => e.menu),
      ['main.pathogen2 files', 'main.pathogen2 files', 'main.pathogen2 files'],
    ),
    got.map((e) => e.menu),
  );
  check(
    `[${theme}] the first embed’s word is text, set in the sample’s own font file`,
    got[0]?.text === 1 && got[0].rules && got[0].loaded.includes('Baumans-Regular'),
    got[0],
  );
  check(
    `[${theme}] the embeds whose letters are paths hold no text, and the page fetched the font once, for the first`,
    got[1]?.text === 0 && got[2]?.text === 0 && !got[1].rules && !got[2].rules && same(asked, [`/blog/samples/post62/02-font-file/fonts/Baumans-Regular.ttf`]),
    { second: got[1], third: got[2], asked },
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
    // The first embed alone, close up: the record that its word is in Baumans, not a serif.
    const box = await ev<{ x: number; y: number; width: number; height: number }>(
      page,
      `const mw = document.querySelector('mini-workspace'); mw.scrollIntoView({ block: 'center' });
       await new Promise((r) => setTimeout(r, 500));
       const r = mw.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height };`,
    );
    await page.screenshot({ path: join(HERE, 'post-first-embed.png'), clip: box });

    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
    const phone = await embeds(page);
    const phoneOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('[phone] the three embeds draw and the page doesn’t scroll sideways', phone.length === 3 && phone.every((e) => e.drawn) && phoneOverflow <= 0, {
      phone,
      phoneOverflow,
    });
    await page.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });

    // Open in Playground on the sign: a program and a font file, fetched from the blog.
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
      'Open in Playground on the sign: the card lists the program, its font file, and the pathogen.json it will write',
      same(card, {
        what: '2 files in 1 folder',
        rows: ['fonts', '  Baumans-Regular.ttf font', 'main.pathogen main', 'pathogen.json new'],
      }),
      card,
    );
    await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
    await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
    await next.setViewport({ width: 1320, height: 1000, deviceScaleFactor: 1 });
    await poll(next, `return (await import('/state/store.js')).store.get('renderedFiles') ? 1 : null;`, 90_000);
    await pause(1500);
    // The tree is in the Files panel, which a new tab opens closed.
    await ev(next, `const t = __deep('#files-toggle'); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
    await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelector('[role="treeitem"][data-path="fonts/Baumans-Regular.ttf"]') ? 1 : null;`, 15_000);
    await pause(1000);
    const state = await ev<{ error: boolean; paths: number; text: number; tree: string[] }>(
      next,
      `const frame = __deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe');
       return { error: !!__deep('error-panel')?.classList.contains('visible'),
         paths: frame?.contentDocument?.querySelectorAll('path').length ?? 0,
         text: frame?.contentDocument?.querySelectorAll('text').length ?? 0,
         tree: [...__deep('file-tree').shadowRoot.querySelectorAll('[role="treeitem"]')].map((el) => el.getAttribute('data-path')) };`,
    );
    check(
      'its workspace holds the font file and draws the sign with no error: the wall, six strokes, no text',
      !state.error && state.paths >= 7 && state.text === 0 && state.tree.includes('fonts/Baumans-Regular.ttf') && state.tree.includes('main.pathogen'),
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
