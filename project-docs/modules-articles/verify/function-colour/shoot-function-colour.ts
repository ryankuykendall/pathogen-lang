// Screenshots for the "function names in colour" mockups: the same three places
// Pathogen code is coloured, taken before the change and after each variant.
//
//   editor   the playground's editor on website/blog/samples/post63/04-flock/main.pathogen,
//            in a workspace made from that sample folder (signed out, through the
//            New Workspace page, the way Open in Playground makes one). Two crops:
//            editor-top (Point(…), fn fly, part.scale(…).drawTo(…)) and
//            editor-calls (fn band, hash01(…), fly(…), rect(…), band(16, …)).
//            The window is 1900 px tall for this scene, so every line is drawn
//            and nothing has to scroll.
//   listing  fenced listings in a post's body (coloured when the blog is built):
//            listing-fn and listing-calls from /blog/move-a-function-into-a-module,
//            listing-methods from /blog/one-workspace-several-files (the first
//            post has no method call in a listing): the middle of a listing
//            taller than the window, with twice(heart.scale(…)…) in it.
//   embed    the code panel of the first <mini-workspace> on the first post, and
//            embed-methods, the third sample of /blog/import-an-svg-and-take-it-apart,
//            for a method call in an embed (taken for a and b only: it was added
//            after the change was made).
//
// Each is taken in the light and the dark theme, at 1280 px wide and 1.5x, and
// written as <label>-<scene>-<light|dark>.png beside this file. The colour each
// kind of name was drawn in is read from the page and written to
// <label>-colours.json.
//
//   npm run dev:stack          (already running: Pages on :3000, the API on :8787)
//   npx tsx project-docs/modules-articles/verify/function-colour/shoot-function-colour.ts --label=before
//   …                                                                                   --label=a
//   …                                                                                   --label=b

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Browser, Page } from 'puppeteer';

const labelArg = process.argv.find((a) => a.startsWith('--label='));
const LABEL = labelArg ? labelArg.slice('--label='.length) : '';
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const ONLY = onlyArg ? onlyArg.slice('--only='.length) : '';
if (!['before', 'a', 'b'].includes(LABEL)) {
  console.error('usage: shoot-function-colour.ts --label=<before|a|b>');
  process.exit(1);
}

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const OUT = join(ROOT, 'project-docs', 'modules-articles', 'verify', 'function-colour');
const SAMPLE = join(ROOT, 'website', 'blog', 'samples', 'post63', '04-flock');
const POST = `${APP}/blog/move-a-function-into-a-module`;
const POST_WITH_METHODS = `${APP}/blog/one-workspace-several-files`;
const WIDTH = 1280;
const HEIGHT = 860;
const TALL = 1900;
const SCALE = 1.5;
const CODE_WIDTH = 700;

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const FLOCK = {
  program: 'main.pathogen',
  main: 'main.pathogen',
  files: [
    { path: 'art/bird.svg', text: readFileSync(join(SAMPLE, 'art', 'bird.svg'), 'utf8'), kind: 'svg' },
    { path: 'main.pathogen', text: readFileSync(join(SAMPLE, 'main.pathogen'), 'utf8'), kind: 'program' },
  ],
  fonts: [],
  drawings: [],
};

// In the page: a selector through shadow roots, every match of one, and the colour
// a piece of code is drawn in (`token` inside the first `snippet` under `root`).
const DEEP = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };
  window.__all = (sel, root = document, out = []) => {
    for (const el of root.querySelectorAll(sel)) out.push(el);
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) window.__all(sel, el.shadowRoot, out);
    return out;
  };
  window.__colourOf = (root, snippet, token) => {
    const at = root.textContent.indexOf(snippet);
    if (at < 0) return null;
    const target = at + snippet.indexOf(token);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let pos = 0;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const length = node.nodeValue.length;
      if (target < pos + length) {
        return { colour: getComputedStyle(node.parentElement).color, background: window.__backgroundOf(node.parentElement) };
      }
      pos += length;
    }
    return null;
  };
  // The first background that isn't clear, from the element outwards (through shadow roots).
  window.__backgroundOf = (el) => {
    for (let node = el; node; node = node.parentElement || (node.getRootNode() && node.getRootNode().host)) {
      const bg = getComputedStyle(node).backgroundColor;
      if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
    }
    return 'rgb(255, 255, 255)';
  };`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function poll<T>(page: Page, src: string, ms = 30_000): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T | null>(page, src).catch(() => null);
    if (value) return value;
    await pause(150);
  }
  throw new Error(`timed out: ${src.slice(0, 160)}`);
}
const store = (key: string): string => `(await import('/state/store.js')).store.get('${key}')`;

/** `rgb(r, g, b)` as the page gives it, as `#rrggbb`. */
function hex(colour: string | null): string | null {
  if (!colour) return null;
  const parts = colour.match(/[\d.]+/g);
  if (!parts || parts.length < 3) return colour;
  return `#${parts
    .slice(0, 3)
    .map((p) => Math.round(Number(p)).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** The WCAG contrast ratio of two `#rrggbb` colours. */
function contrast(a: string, b: string): number {
  const luminance = (colour: string): number => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(colour.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

type Sample = [name: string, snippet: string, token: string];
type Colours = Record<string, Record<string, string | number | null>>;
const colours: Colours = {};

/** The colours of `samples` under the element `rootSrc` names, with each one's contrast on its background. */
async function readColours(page: Page, key: string, rootSrc: string, samples: Sample[]): Promise<void> {
  const row: Record<string, string | number | null> = {};
  for (const [name, snippet, token] of samples) {
    const found = await ev<{ colour: string; background: string } | null>(
      page,
      `return __colourOf(${rootSrc}, ${JSON.stringify(snippet)}, ${JSON.stringify(token)});`,
    );
    const colour = hex(found?.colour ?? null);
    const background = hex(found?.background ?? null);
    row[name] = colour;
    if (colour && background) {
      // The background the code sits on (the listing's own dark block, not the page's).
      row.background = background;
      row[`${name} contrast`] = contrast(colour, background);
    }
  }
  colours[key] = row;
  // One short line here; every value, with its contrast, goes to the colours file.
  const first = (...starts: string[]): string | number | null => {
    const name = Object.keys(row).find((k) => !k.endsWith(' contrast') && starts.some((s) => k.startsWith(s)));
    return name ? row[name] : null;
  };
  console.log(
    `${key}: function ${first('fn name', 'call of')}, method ${first('method call')}, variable ${first('variable', 'argument', 'receiver')}, property ${first('property read')}, keyword ${first('keyword')}, on ${row.background}`,
  );
}

async function newPage(browser: Browser, theme: string, height: number): Promise<Page> {
  const page = await browser.newPage();
  page.on('dialog', (d) => void d.accept());
  page.on('pageerror', (e) => console.log(`page error (${theme}): ${String(e)}`));
  await page.evaluateOnNewDocument((t: string) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* a sandboxed frame */
    }
  }, theme);
  await page.setViewport({ width: WIDTH, height, deviceScaleFactor: SCALE });
  return page;
}

const fileOf = (scene: string, theme: string): string => join(OUT, `${LABEL}-${scene}-${theme}.png`);

/** A screenshot of one element, at most CODE_WIDTH wide, scrolled into the window first. */
async function shootElement(page: Page, src: string, scene: string, theme: string): Promise<void> {
  await ev(page, `(${src}).scrollIntoView({ block: 'center', behavior: 'instant' }); return 1;`);
  await pause(500);
  const rect = await ev<{ x: number; y: number; width: number; height: number }>(
    page,
    `const r = (${src}).getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height };`,
  );
  const top = Math.max(0, rect.y);
  if (rect.height < 1 || top >= HEIGHT) throw new Error(`${scene}: nothing to shoot at ${JSON.stringify(rect)}`);
  // A clip is in the page's coordinates, not the window's, so the scroll is added back.
  const scroll = await ev<{ x: number; y: number }>(page, `return { x: window.scrollX, y: window.scrollY };`);
  await page.screenshot({
    path: fileOf(scene, theme),
    clip: {
      x: rect.x + scroll.x,
      y: top + scroll.y,
      width: Math.min(CODE_WIDTH, rect.width),
      height: Math.min(rect.height, HEIGHT - top),
    },
    captureBeyondViewport: false,
  });
  console.log(`${theme}: ${scene}`);
}

// ---- editor ----

const EDITOR_SAMPLES: Sample[] = [
  ['fn name (fn fly)', 'fn fly(x, y, size', 'fly'],
  ['parameter (size)', 'fn fly(x, y, size', 'size'],
  ['call of a user fn (fly(…))', 'fly(x, y, scaled', 'fly'],
  ['call of a built-in (hash01(…))', 'hash01(i, seed) *', 'hash01'],
  ['call of a built-in (rect(…))', 'rect(0, 0, 640', 'rect'],
  ['method call (.drawTo(…))', '.drawTo(x, y);', 'drawTo'],
  ['method call (.scale(…))', 'part.scale(size', 'scale'],
  ['property read (.width)', 'guide.width / 2', 'width'],
  ['variable read (wing)', 'let lifted = wing', 'wing'],
  ['variable declared (lifted)', 'let lifted = wing', 'lifted'],
  ['argument (scaled)', 'fly(x, y, scaled', 'scaled'],
  ['constructor (Point(…))', 'Point(guide.x', 'Point'],
  ['layer type (PathLayer(…))', "PathLayer('sky')", 'PathLayer'],
  ['keyword (layer(…))', "layer('sky')", 'layer'],
  ['keyword (fn)', 'fn fly(x, y, size', 'fn'],
];

async function editorScene(browser: Browser, theme: string): Promise<void> {
  const page = await newPage(browser, theme, TALL);
  const key = `mw-import-${Date.now()}`;
  await page.goto(`${APP}/blog`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((k, state) => localStorage.setItem(k, JSON.stringify(state)), key, {
    title: 'Flock (function colour mockup)',
    desc: '',
    code: '',
    project: FLOCK,
  });
  await page.goto(`${APP}/workspace/new?import=${key}`, { waitUntil: 'networkidle2' });
  const view = `__deep('new-workspace-view').shadowRoot`;
  await poll(page, `return ${view}?.querySelectorAll('.project-files li').length > 0 ? 1 : null;`);
  await ev(page, `${view}.querySelector('form').requestSubmit(); return 1;`);
  await poll(page, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? 1 : null;`);
  await poll(page, `return __deep('code-editor-pane')?._editor ? 1 : null;`);
  await poll(page, `return ${store('renderedFiles')} ? 1 : null;`, 60_000);
  await poll(page, `return __deep('code-editor-pane')._editor.state.doc.toString().includes('fn fly(') ? 1 : null;`);
  await pause(1500);

  const editor = `__deep('code-editor-pane')._editor`;
  const crop = async (scene: string, from: string, to: string): Promise<void> => {
    const rect = await ev<{ x: number; y: number; width: number; height: number }>(
      page,
      `const view = ${editor};
       const text = view.state.doc.toString();
       const a = view.coordsAtPos(text.indexOf(${JSON.stringify(from)}));
       const b = view.coordsAtPos(text.indexOf(${JSON.stringify(to)}));
       const box = view.dom.getBoundingClientRect();
       return { x: box.left, y: a.top - 6, width: box.width, height: b.bottom - a.top + 12 };`,
    );
    await page.screenshot({
      path: fileOf(scene, theme),
      clip: { x: rect.x, y: rect.y, width: Math.min(CODE_WIDTH, rect.width), height: rect.height },
      captureBeyondViewport: false,
    });
    console.log(`${theme}: ${scene}`);
  };
  await crop('editor-top', "// The parts that don't move", 'lifted.scale(size, size)');
  await crop('editor-calls', 'fn band(count', 'band(4, 0.58');
  await readColours(page, `editor ${theme}`, `${editor}.contentDOM`, EDITOR_SAMPLES);
  await page.close();
}

// ---- listing ----

const LISTING_FN_SAMPLES: Sample[] = [
  ['fn name (fn petal)', 'fn petal(length', 'petal'],
  ['parameter (length)', 'fn petal(length', 'length'],
  ['call of a built-in (turn(…))', 'turn(-spread)', 'turn'],
  ['call of a built-in (sin(…))', 'sin(spread)', 'sin'],
  ['variable declared (radius)', 'let radius', 'radius'],
  ['argument (spread)', 'turn(-spread)', 'spread'],
  ['keyword (calc(…))', 'calc(length', 'calc'],
  ['keyword (fn)', 'fn petal(length', 'fn'],
];
const LISTING_CALLS_SAMPLES: Sample[] = [
  ['fn name (fn ring)', 'fn ring(count', 'ring'],
  ['call of a user fn (petal(…))', 'petal(shape);', 'petal'],
  ['call of a built-in (turn(…))', 'turn(360deg', 'turn'],
  ['argument (shape)', 'petal(shape);', 'shape'],
  ['constant declared (narrow)', 'const narrow', 'narrow'],
];
const LISTING_METHODS_SAMPLES: Sample[] = [
  ['method call (.drawTo(…))', 'piece.drawTo(', 'drawTo'],
  ['method call (.rotate(…))', 'piece.rotate(', 'rotate'],
  ['receiver (piece)', 'piece.rotate(', 'piece'],
  ['property read (.center)', 'card.center.x', 'center'],
];

const listing = (containing: string): string =>
  `__all('pre').find((p) => p.querySelector('code.language-pathogen') && p.textContent.includes(${JSON.stringify(containing)}))`;

async function listingScene(browser: Browser, theme: string): Promise<void> {
  const page = await newPage(browser, theme, HEIGHT);
  await page.goto(POST, { waitUntil: 'networkidle2' });
  const defines = listing('export fn petal(length, spread)');
  const calls = listing('export fn ring(count, shape)');
  await poll(page, `return ${defines} ? 1 : null;`);
  await shootElement(page, defines, 'listing-fn', theme);
  await readColours(page, `listing-fn ${theme}`, defines, LISTING_FN_SAMPLES);
  await shootElement(page, calls, 'listing-calls', theme);
  await readColours(page, `listing-calls ${theme}`, calls, LISTING_CALLS_SAMPLES);

  const response = await page.goto(POST_WITH_METHODS, { waitUntil: 'networkidle2' });
  const methods = listing('piece.rotate(180deg).drawTo(');
  const found = response?.ok() ? await ev<number | null>(page, `return ${methods} ? 1 : null;`) : null;
  if (found) {
    // A listing taller than the window: the shot is its middle, which holds
    // twice(heart.scale(…).translateCenterPointTo(…)) and card.corners(heart).
    // The colours are read from the same listing's piece.rotate(180deg).drawTo(…),
    // some lines above the shot.
    await shootElement(page, methods, 'listing-methods', theme);
    await readColours(page, `listing-methods ${theme}`, methods, LISTING_METHODS_SAMPLES);
  } else {
    console.log(`${theme}: listing-methods NOT TAKEN: ${POST_WITH_METHODS} has no such listing`);
  }
  await page.close();
}

// ---- embed ----

const EMBED_SAMPLES: Sample[] = [
  ['fn name (fn petal)', 'fn petal(length', 'petal'],
  ['parameter (length)', 'fn petal(length', 'length'],
  ['call of a built-in (turn(…))', 'turn(-spread)', 'turn'],
  ['call of a built-in (sin(…))', 'sin(spread)', 'sin'],
  ['variable declared (radius)', 'let radius', 'radius'],
  ['argument (spread)', 'turn(-spread)', 'spread'],
  ['keyword (calc(…))', 'calc(length', 'calc'],
  ['layer type (PathLayer(…))', "PathLayer('bloom')", 'PathLayer'],
  ['keyword (fn)', 'fn petal(length', 'fn'],
];

// The first post's first sample has no method call, so a second embed is shot for
// one: the third sample of "Import an SVG and Take It Apart", whose line 19 is
// bird.querySelector('#shoulder').boundingBox(). It was added after the change
// was made, so there is no `before` of it.
const EMBED_METHODS_SAMPLES: Sample[] = [
  ['method call (.querySelector(…))', "bird.querySelector('#shoulder')", 'querySelector'],
  ['method call (.boundingBox(…))', '.boundingBox()', 'boundingBox'],
  ['receiver (bird)', "bird.querySelector('#shoulder')", 'bird'],
  ['variable declared (guide)', 'let guide', 'guide'],
  ['keyword (import)', 'import bird', 'import'],
];

interface Embed {
  scene: string;
  post: string;
  index: number;
  /** Text the panel holds once its code is in. */
  holds: string;
  samples: Sample[];
}
const EMBED: Embed = { scene: 'embed', post: POST, index: 0, holds: 'fn petal(', samples: EMBED_SAMPLES };
const EMBED_METHODS: Embed = {
  scene: 'embed-methods',
  post: `${APP}/blog/import-an-svg-and-take-it-apart`,
  index: 2,
  holds: '.boundingBox()',
  samples: EMBED_METHODS_SAMPLES,
};

async function embedScene(browser: Browser, theme: string, which: Embed): Promise<void> {
  const page = await newPage(browser, theme, HEIGHT);
  await page.goto(which.post, { waitUntil: 'networkidle2' });
  const embed = `__all('mini-workspace')[${which.index}]`;
  await poll(page, `return ${embed}?.shadowRoot?.querySelector('source-files')?.shadowRoot ? 1 : null;`);
  await ev(page, `${embed}.scrollIntoView({ block: 'center', behavior: 'instant' }); return 1;`);
  const files = `${embed}.shadowRoot.querySelector('source-files').shadowRoot`;
  await poll(page, `return ${files}.querySelector('.code.loaded .cm-content') ? 1 : null;`, 60_000);
  await poll(page, `return ${files}.querySelector('.cm-content').textContent.includes(${JSON.stringify(which.holds)}) ? 1 : null;`);
  await pause(800);
  await shootElement(page, `${embed}.shadowRoot.querySelector('.code-panel')`, which.scene, theme);
  await readColours(page, `${which.scene} ${theme}`, `${files}.querySelector('.cm-content')`, which.samples);
  await page.close();
}

mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ headless: true, args: [`--window-size=${WIDTH},${TALL}`] });
for (const theme of ['light', 'dark']) {
  if (!ONLY || ONLY === 'editor') await editorScene(browser, theme);
  if (!ONLY || ONLY === 'listing') await listingScene(browser, theme);
  if (!ONLY || ONLY === 'embed') await embedScene(browser, theme, EMBED);
  if ((!ONLY && LABEL !== 'before') || ONLY === 'embed-methods') await embedScene(browser, theme, EMBED_METHODS);
}
await browser.close();
// A run of one scene (--only) adds its rows to the label's colours file and keeps the rest.
const coloursFile = join(OUT, `${LABEL}-colours.json`);
const kept: Colours = ONLY && existsSync(coloursFile) ? (JSON.parse(readFileSync(coloursFile, 'utf8')) as Colours) : {};
writeFileSync(coloursFile, `${JSON.stringify({ ...kept, ...colours }, null, 2)}\n`);
console.log(`done: ${LABEL}`);
