// The screenshots of "Bring Your Own Font File" (website/blog/bring-your-own-font-file.md),
// light and dark, written to website/blog/images/ as the post names them.
//
// On the dev stack, as a throwaway owner (a session in the local D1: a workspace that
// holds a font file, and a public page, both need an account). The workspace starts as
// one program that names its font by family, and the script then does what the post
// does, in the post's order, through the workspace's own controls:
//
//      (New folder: fonts. Upload files… adds to the folder selected, or to the top:
//      it makes no fonts/ folder of its own.)
//   1  upload        Upload files… into fonts/: Baumans-Regular.ttf, and a copy cut to
//                    its first 2,000 bytes, named Baumans-Bold.ttf, which is left out;
//                    the message says why, and the tree shows the font that was added
//   2  font-view     fonts/Baumans-Regular.ttf open: the read-only font view where the
//                    editor would be
//      (main.pathogen edited to load the file: the text of samples/post62/02-font-file)
//   3  aa-picker     the font picker opened by the Aa beside the text layer, its search
//                    box emptied so the whole list shows: "In this workspace" first
//      (Submitted for review as the owner, then approved with the local admin token,
//      POST /admin/review/:id?token=…, with the sample's own drawing as the page's.)
//   4  view-source   the public page /u/<handle>/<slug>, signed out: View source open,
//                    the font file chosen, listed by name and size without its contents
//
// The account's name is in the site's header, so each workspace shot is clipped below
// it (the upload's is the whole window: its message covers the name, and the script
// stops if it doesn't). The public page's shot is its View source section alone.
// The workspaces (and so their public pages), their rows in the publication log, and
// the account are deleted at the end, also when a step throws.
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/a5/shoot-bring-your-own-font-file.ts
//   (--theme=light or --theme=dark takes one theme)

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const SAMPLE = join(ROOT, 'website', 'blog', 'samples', 'post62', '02-font-file');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const SCRATCH = join(ROOT, 'tmp', 'modules-articles', 'a5');
const PREFIX = 'bring-your-own-font-file';
const WIDTH = 1280;
// Tall enough for the font picker under the text layer's line, which is line 16 of the sample.
const HEIGHT = 960;
const SCALE = 1.5;
const FONT = 'fonts/Baumans-Regular.ttf';
const NAME = 'Open sign';

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// The program as the post begins: a font named by its family, no file yet.
const START = `// A sign's word, set in a font named by its family.
@font "Baumans";

define ViewBox(0, 0, 520, 240);

define PathLayer('wall') #{
  fill: #15111d;
  stroke: none;
}
define TextLayer('word') #{
  font-family: Baumans;
  font-size: 170;
  fill: #ff5fa8;
  text-anchor: middle;
}

layer('wall').apply {
  rect(0, 0, 520, 240);
}

layer('word').apply {
  text(260, 180)\`OPEN\`;
}
`;
// The program once it loads the file: the post's sample.
const FINAL = readFileSync(join(SAMPLE, 'main.pathogen'), 'utf8');
// The sample's own drawing, which the public page shows (the review screen sends the one it draws).
const DRAWING = readFileSync(join(SAMPLE, 'main.svg'), 'utf8');

// What Upload files… picks: the font, and a copy cut short under another name.
const UPLOAD = join(SCRATCH, 'upload');
rmSync(UPLOAD, { recursive: true, force: true });
mkdirSync(UPLOAD, { recursive: true });
const REAL = join(UPLOAD, 'Baumans-Regular.ttf');
const CUT = join(UPLOAD, 'Baumans-Bold.ttf');
const fontBytes = readFileSync(join(SAMPLE, 'fonts', 'Baumans-Regular.ttf'));
writeFileSync(REAL, fontBytes);
writeFileSync(CUT, fontBytes.subarray(0, 2000));

// The local admin token, as the fonts' own verify scripts read it. Never printed.
const ADMIN_TOKEN = existsSync('api/.dev.vars')
  ? (readFileSync('api/.dev.vars', 'utf8').match(/^ADMIN_TOKEN=(.*)$/m)?.[1] ?? '').trim()
  : '';

const d1 = (sql: string): void => {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  );
};
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `a5-${tag}`, token: `a5-${randomUUID()}`, handle: `a5${tag}` };

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Cookie: `pathogen_session=${OWNER.token}`, 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, ...((await res.json().catch(() => ({}))) as Record<string, unknown>) };
}
/** The review's decision, as the admin: by the local token, with no session. */
async function approve(id: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}/admin/review/${id}?token=${encodeURIComponent(ADMIN_TOKEN)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision: 'approve', feature: false, svg: DRAWING }),
  });
  return { status: res.status, ...((await res.json().catch(() => ({}))) as Record<string, unknown>) };
}

const DEEP = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };
  window.__tree = () => window.__deep('file-tree').shadowRoot;
  window.__toast = () => window.__deep('app-toast').shadowRoot;
  window.__pane = () => window.__deep('code-editor-pane');
  window.__cm = () => window.__pane()._editor;
  window.__fontView = () => window.__pane().shadowRoot.querySelector('font-file-view');
  window.__popup = () => window.__cm().dom.querySelector('.cm-textlayer-editor');
  window.__flat = (el) => (el?.textContent ?? '').replace(/\\s+/g, ' ').trim();`;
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

/** A real click at the middle of an element: menus and file pickers open only on one. */
async function click(page: Page, src: string): Promise<void> {
  const rect = await poll<{ x: number; y: number }>(
    page,
    `const el = ${src}; if (!el) return null; const r = el.getBoundingClientRect();
     return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`,
  );
  await page.mouse.click(rect.x, rect.y);
}
const row = (path: string): string => `__tree().querySelector('[role="treeitem"][data-path="${path}"]')`;
const item = (action: string): string => `__tree().querySelector('.menu [role="menuitem"][data-action="${action}"]')`;

/** Saved, and not drawing: the breadcrumb redraws on each, and a click across a redraw is lost. */
async function settled(page: Page): Promise<void> {
  await poll(page, `return ${store('saveStatus')} === 'saved' && ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await pause(400);
}

/** Another agent may be building while this runs: a page that fails to load is tried again. */
async function go(page: Page, url: string): Promise<void> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const res = await page.goto(url, { waitUntil: 'networkidle2', timeout: 45_000 });
      if (res && res.status() < 400) return;
      throw new Error(`${url} answered ${res?.status() ?? 'nothing'}`);
    } catch (err) {
      if (attempt === 3) throw err;
      console.log(`${url} didn't load (${(err as Error).message}); trying again`);
      await pause(4000);
    }
  }
}

async function newPage(browser: Browser | Awaited<ReturnType<Browser['createBrowserContext']>>, theme: string, signedIn = true): Promise<Page> {
  const page = await browser.newPage();
  page.on('dialog', (d) => void d.accept());
  page.on('pageerror', (e) => console.log(`page error (${theme}): ${String(e)}`));
  // The preview's frame runs this too, and has no localStorage.
  await page.evaluateOnNewDocument((t: string) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* a sandboxed frame */
    }
    // A message stays until it's closed, so a shot can be taken of it; and each is kept as it was said.
    const heard: unknown[] = [];
    (window as unknown as { __toasts: unknown[] }).__toasts = heard;
    document.addEventListener(
      'show-toast',
      (e) => {
        const detail = (e as CustomEvent<{ duration?: number }>).detail;
        if (detail) {
          detail.duration = 0;
          heard.push(detail);
        }
      },
      true,
    );
  }, theme);
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: SCALE });
  if (signedIn) await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  return page;
}

async function openWorkspace(page: Page, url: string): Promise<void> {
  await go(page, url);
  await poll(page, `return __deep('file-tree') && __deep('#files-toggle') ? 1 : null;`);
  await poll(page, `return ${store('renderedFiles')} ? 1 : null;`, 60_000);
  await pause(1500);
}

const fileOf = (name: string, theme: string): string =>
  join(IMAGES, `${PREFIX}-${name}${theme === 'dark' ? '.dark' : ''}.png`);

/**
 * The workspace, from its breadcrumb down, within the window (a capture past it resizes the
 * page and closes menus). A message sits over the site's header, at the right, where the
 * account's name is: a shot of one is `whole`, from the top of the window.
 */
async function shoot(page: Page, name: string, theme: string, from = `__deep('app-breadcrumb')`): Promise<void> {
  const top =
    from === 'whole'
      ? 0
      : await ev<number>(page, `return Math.max(0, Math.round(${from}.getBoundingClientRect().top));`);
  await page.screenshot({
    path: fileOf(name, theme),
    clip: { x: 0, y: top, width: WIDTH, height: HEIGHT - top },
    captureBeyondViewport: false,
  });
  console.log(`${theme}: ${name}`);
}

async function closeToasts(page: Page): Promise<void> {
  await ev(page, `for (const b of __toast().querySelectorAll('.toast .dismiss')) b.click(); return 1;`);
  await pause(300);
}
/** A whole-window shot shows the site's header: stop unless the message hides the account's name. */
async function coversAccount(page: Page, theme: string): Promise<void> {
  const seen = await ev<string>(
    page,
    `const toast = __toast().querySelector('.toast').getBoundingClientRect();
     const walk = (root, out = []) => {
       for (const el of root.querySelectorAll('*')) {
         if (el.shadowRoot) walk(el.shadowRoot, out);
         if (el.children.length === 0 && el.textContent.includes('${OWNER.handle}')) out.push(el);
       }
       return out;
     };
     const names = walk(document).filter((el) => !__deep('app-toast').shadowRoot.contains(el));
     return names
       .map((el) => el.getBoundingClientRect())
       .filter((r) => r.width && !(r.left >= toast.left && r.right <= toast.right && r.top >= toast.top && r.bottom <= toast.bottom))
       .map((r) => Math.round(r.left) + ',' + Math.round(r.top))
       .join(' ');`,
  );
  if (seen) throw new Error(`${theme}: the account's name shows outside the message, at ${seen}`);
}

/** No error panel, no error, and nothing the compile warned of: a shot of a drawing shows it drawn. */
async function drawnClean(page: Page, theme: string, what: string): Promise<void> {
  const state = await ev<{ error: string | null; panel: boolean; warnings: string[] }>(
    page,
    `const s = (await import('/state/store.js')).store;
     return {
       error: s.get('error'),
       panel: !!__deep('error-panel')?.classList.contains('visible'),
       warnings: (s.get('warnings') ?? []).map((w) => w.message ?? String(w)),
     };`,
  );
  if (state.error || state.panel) throw new Error(`${theme}: ${what}: an error is showing: ${JSON.stringify(state)}`);
  if (state.warnings.length) throw new Error(`${theme}: ${what}: the compile warned: ${state.warnings.join(' | ')}`);
}

/** The preview's text, and the face it's set in: stop unless a face of that name has loaded. */
async function previewFont(page: Page, theme: string, wanted: RegExp): Promise<string> {
  const seen = await poll<{ text: string; family: string; faces: string[] }>(
    page,
    `const doc = __deep('svg-preview-pane')._iframeDoc;
     const text = doc?.querySelector('#preview text');
     if (!text) return null;
     await doc.fonts.ready;
     const family = doc.defaultView.getComputedStyle(text).fontFamily;
     const faces = [...doc.fonts].map((f) => f.family.replace(/["']/g, '') + ' ' + f.status);
     return faces.length ? { text: text.textContent.trim(), family, faces } : null;`,
    60_000,
  );
  const first = seen.family.split(',')[0].replace(/["']/g, '').trim();
  if (seen.text !== 'OPEN' || !wanted.test(first) || !seen.faces.includes(`${first} loaded`)) {
    throw new Error(`${theme}: the preview's text isn't set in the font: ${JSON.stringify(seen)}`);
  }
  return `${seen.text} in ${first} (${seen.faces.join(', ')})`;
}

async function tour(browser: Browser, theme: string, made: string[]): Promise<void> {
  const created = await api('POST', '/workspace', {
    name: NAME,
    files: { 'main.pathogen': { text: START } },
    folders: [],
    entryPoints: ['main.pathogen'],
  });
  if (!created.id) throw new Error(`the workspace wasn't made: ${JSON.stringify(created)}`);
  const id = created.id as string;
  made.push(id);
  const url = `${APP}/workspace/${created.slug as string}--${id}`;

  const page = await newPage(browser, theme);
  await openWorkspace(page, url);
  // The toggle remembers its state: open the tree only if it's closed.
  await ev(page, `const t = __deep('#files-toggle'); if (t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
  await poll(page, `return ${row('main.pathogen')} ? 1 : null;`);
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await drawnClean(page, theme, 'the program that names Baumans by family');
  console.log(`${theme}: before the file: ${await previewFont(page, theme, /^Baumans$/)}`);

  // New folder: fonts, at the top (a file at the top is the one selected).
  await ev(page, `${row('main.pathogen')}.click(); return 1;`);
  await pause(400);
  await click(page, `__tree().querySelector('.add')`);
  await poll(page, `return ${item('new-folder')} ? 1 : null;`);
  console.log(`${theme}: the + menu: ${await ev<string>(page, `return [...__tree().querySelectorAll('.menu [role="menuitem"] .label')].map((n) => n.textContent.trim()).join(', ');`)}`);
  await click(page, item('new-folder'));
  await poll(page, `return __tree().querySelector('.row.input input') ? 1 : null;`);
  await page.keyboard.type('fonts');
  await page.keyboard.press('Enter');
  await poll(page, `return ${row('fonts')} ? 1 : null;`);
  await pause(500);

  // 1. Upload files…, with fonts/ selected: the font goes in; the cut copy is left out, and the message says why.
  await ev(page, `const r = ${row('fonts')}; if (r.getAttribute('aria-selected') !== 'true') r.click(); return 1;`);
  await pause(400);
  await click(page, `__tree().querySelector('.add')`);
  await poll(page, `return ${item('upload-files')} ? 1 : null;`);
  const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 8000 }), click(page, item('upload-files'))]);
  console.log(`${theme}: the picker takes: ${await ev<string>(page, `return __tree().querySelector('input.pick-files').accept;`)}`);
  await chooser.accept([REAL, CUT]);
  await poll(page, `return __toast().querySelector('.toast') ? 1 : null;`, 60_000);
  // The folder open, so the font that was added shows.
  await ev(page, `const r = ${row('fonts')}; if (r.getAttribute('aria-expanded') === 'false') r.click(); return 1;`);
  await poll(page, `return ${row(FONT)} ? 1 : null;`);
  await settled(page);
  await pause(900);
  const said = await ev<{ type?: string; title?: string; message?: string; items?: string[] }[]>(
    page,
    `return window.__toasts.map((t) => ({ type: t.type, title: t.title, message: t.message, items: t.items }));`,
  );
  console.log(`${theme}: the upload's message: ${JSON.stringify(said)}`);
  console.log(`${theme}: the tree: ${await ev<string>(page, `return [...__tree().querySelectorAll('[role="treeitem"]')].map((r) => r.dataset.path).join(', ');`)}`);
  const refused = said.flatMap((t) => [t.title ?? '', t.message ?? '', ...(t.items ?? [])]).find((line) => line.includes('Baumans-Bold.ttf'));
  if (!refused || !/damaged|incomplete|can't be used|not a font/.test(refused)) {
    throw new Error(`${theme}: no message says why Baumans-Bold.ttf was left out: ${JSON.stringify(said)}`);
  }
  if (await ev<boolean>(page, `return !!${row('fonts/Baumans-Bold.ttf')};`)) throw new Error(`${theme}: the cut font was added`);
  const shown = await ev<string>(page, `return [...__toast().querySelectorAll('.toast')].map((t) => __flat(t)).join(' || ');`);
  if (!shown.includes('Baumans-Bold.ttf')) throw new Error(`${theme}: the message on screen doesn't name Baumans-Bold.ttf: ${shown}`);
  console.log(`${theme}: on screen: ${shown}`);
  await drawnClean(page, theme, 'after the upload');
  await coversAccount(page, theme);
  await shoot(page, 'upload', theme, 'whole');
  await closeToasts(page);

  // 2. The font file, opened: read-only, where the editor would be.
  await click(page, row(FONT));
  const view = await poll<Record<string, unknown>>(
    page,
    `const v = __fontView(); if (!v || v.hidden) return null;
     const r = v.shadowRoot;
     if (!r.querySelector('dt') || !r.querySelector('.sample') || r.querySelector('.sample.reading')) return null;
     return {
       region: r.querySelector('.in').getAttribute('aria-label'),
       kind: __flat(r.querySelector('.kind')),
       problem: __flat(r.querySelector('.error')),
       sample: [...r.querySelectorAll('.sample p')].map((p) => p.innerText.replace(/\\n/g, ' / ')),
       sampleFont: getComputedStyle(r.querySelector('.sample')).fontFamily,
       copy: [...r.querySelectorAll('h3')].map((h) => [h.textContent, h.nextElementSibling.querySelector('code').textContent, h.nextElementSibling.querySelector('button').title]),
       rule: __flat(r.querySelector('.rule')),
       facts: [...r.querySelectorAll('dt')].map((dt) => [dt.textContent, __flat(dt.nextElementSibling)]),
     };`,
    60_000,
  );
  console.log(`${theme}: the font view: ${JSON.stringify(view)}`);
  const facts = Object.fromEntries(view.facts as [string, string][]);
  if (facts.Family !== 'Baumans' || view.problem) throw new Error(`${theme}: the font view doesn't show Baumans: ${JSON.stringify(view)}`);
  const sampleFace = (view.sampleFont as string).replace(/["']/g, '');
  if (!(await ev<boolean>(page, `return [...document.fonts].some((f) => f.family.replace(/["']/g, '') === ${JSON.stringify(sampleFace)} && f.status === 'loaded');`))) {
    throw new Error(`${theme}: the font view's sample isn't set in the file (${sampleFace})`);
  }
  console.log(`${theme}: the tab and the path: ${await ev<string>(page, `return __flat(__pane().shadowRoot.querySelector('[role="tablist"], .tabs')) + ' | ' + __flat(__deep('app-breadcrumb').shadowRoot.querySelector('nav, .crumbs') ?? __deep('app-breadcrumb').shadowRoot);`)}`);
  await pause(600);
  await shoot(page, 'font-view', theme);

  // The program, edited to load the file: the post's sample.
  await click(page, row('main.pathogen'));
  await poll(page, `return __pane().activePath === 'main.pathogen' && __fontView()?.hidden !== false ? 1 : null;`);
  await pause(600);
  await ev(
    page,
    `const view = __cm();
     view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: ${JSON.stringify(FINAL)} }, selection: { anchor: 0 }, userEvent: 'input.paste' });
     return 1;`,
  );
  await poll(page, `return (${store('renderedCode')} ?? '').includes('./fonts/Baumans-Regular.ttf') ? 1 : null;`, 60_000);
  await settled(page);
  await drawnClean(page, theme, 'the program that loads the file');
  console.log(`${theme}: with the file: ${await previewFont(page, theme, /^(?!Baumans$).+/)}`);
  const stored = await api('GET', `/workspace/${id}`);
  const files = (stored.files ?? {}) as Record<string, { text?: string; sha256?: string; size?: number }>;
  if (files['main.pathogen']?.text !== undefined && files['main.pathogen'].text !== FINAL) throw new Error(`${theme}: main.pathogen differs from the sample`);
  if (!files[FONT]) throw new Error(`${theme}: the workspace as stored holds no ${FONT}: ${Object.keys(files).join(', ')}`);
  console.log(`${theme}: stored: ${Object.keys(files).sort().join(', ')}`);

  // 3. The Aa beside the text layer: its font picker, the search box emptied so the whole list shows.
  await click(
    page,
    `[...__cm().dom.querySelectorAll('.cm-textlayer-btn')].find((b) => b.closest('.cm-line')?.textContent.includes('define TextLayer'))`,
  );
  await poll(page, `return __popup()?.querySelector('.cm-textlayer-font-input') ? 1 : null;`);
  await pause(300);
  // Clicked, the box lists what matches the name it holds (the one file). Its text selected
  // (as Select All does: the key isn't sent to a headless page) and deleted, the list is
  // whole: the workspace's files, then the families.
  await click(page, `__popup().querySelector('.cm-textlayer-font-input')`);
  await pause(300);
  const typed = await ev<string>(page, `return __popup().querySelector('.cm-textlayer-font-input').value;`);
  const filtered = await ev<string>(page, `return __flat(__popup().querySelector('.cm-textlayer-font-dropdown'));`);
  await ev(page, `__popup().querySelector('.cm-textlayer-font-input').select(); return 1;`);
  if (typed !== '') await page.keyboard.press('Backspace');
  await poll(page, `return __popup().querySelector('.cm-textlayer-font-input').value === '' ? 1 : null;`, 5000);
  const list = await poll<string[][]>(
    page,
    `const list = __popup()?.querySelector('.cm-textlayer-font-dropdown');
     if (!list || !list.getBoundingClientRect().height) return null;
     const rows = [...list.children].map((el) => el.classList.contains('cm-textlayer-font-heading')
       ? ['heading', el.textContent]
       : el.classList.contains('cm-textlayer-font-file')
         ? ['file', el.querySelector('.cm-textlayer-font-name').textContent, el.querySelector('.cm-textlayer-font-detail').textContent, el.classList.contains('is-active') ? 'chosen' : '']
         : ['family', el.textContent, el.classList.contains('is-active') ? 'chosen' : '']);
     return rows.some((r) => r[0] === 'file') && rows.some((r) => r[0] === 'family') ? rows : null;`,
  );
  console.log(`${theme}: the picker (the box held "${typed}", and listed "${filtered}"):${JSON.stringify(list.slice(0, 9))} … ${list.length} rows`);
  console.log(`${theme}: the picker's labels: ${await ev<string>(page, `return [...__popup().querySelectorAll('label, .cm-textlayer-label')].map((l) => __flat(l)).filter(Boolean).join(' | ');`)}`);
  if (list[0][1] !== 'In this workspace' || list[1][0] !== 'file' || list[1][1] !== 'Baumans-Regular') {
    throw new Error(`${theme}: the picker doesn't start with the workspace's font: ${JSON.stringify(list.slice(0, 4))}`);
  }
  const fits = await ev<{ bottom: number; top: number }>(
    page,
    `const d = __popup().querySelector('.cm-textlayer-font-dropdown').getBoundingClientRect(); const p = __popup().getBoundingClientRect();
     return { top: Math.min(d.top, p.top), bottom: Math.max(d.bottom, p.bottom) };`,
  );
  if (fits.top < 0 || fits.bottom > HEIGHT) throw new Error(`${theme}: the picker runs past the window: ${JSON.stringify(fits)}`);
  await pause(500);
  await shoot(page, 'aa-picker', theme);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await pause(300);
  const after = await ev<string>(page, `return __cm().state.doc.toString();`);
  if (after !== FINAL) throw new Error(`${theme}: opening the picker changed the program`);
  await settled(page);
  await page.close();

  // 4. A public page: submitted by the owner, approved by the local admin token, then read signed out.
  if (!ADMIN_TOKEN) throw new Error('api/.dev.vars has no ADMIN_TOKEN: the public page can\'t be made');
  const submitted = await api('POST', `/workspace/${id}/submit-for-review`);
  if (!submitted.ok) throw new Error(`${theme}: the workspace wasn't submitted: ${JSON.stringify(submitted)}`);
  const approved = await approve(id);
  if (!approved.ok || !approved.slug) throw new Error(`${theme}: the workspace wasn't approved: ${JSON.stringify(approved)}`);
  const address = `/u/${OWNER.handle}/${approved.slug as string}`;
  console.log(`${theme}: public at /u/<handle>/${approved.slug as string}`);

  const outside = await browser.createBrowserContext();
  try {
    const visitor = await newPage(outside, theme, false);
    await go(visitor, `${APP}${address}`);
    console.log(`${theme}: the public page: ${await ev<string>(visitor, `return [__flat(document.querySelector('.detail-subnav')), __flat(document.querySelector('.detail-meta')), __flat(document.querySelector('details.detail-source-disclosure summary'))].join(' | ').replaceAll('${OWNER.handle}', '<handle>');`)}`);
    // The section is below the drawing: scrolled into the window, then opened by a click on its title.
    const toSection = `const d = document.querySelector('details.detail-source-disclosure'); window.scrollBy(0, d.getBoundingClientRect().top - 96); return 1;`;
    await ev(visitor, toSection);
    await pause(500);
    await click(visitor, `document.querySelector('details.detail-source-disclosure summary .detail-source-title')`);
    await poll(visitor, `return document.querySelector('details.detail-source-disclosure').open ? 1 : null;`, 5000);
    const viewer = `document.querySelector('source-files')`;
    await poll(visitor, `const sf = ${viewer}; return sf && sf.files.length && !sf.files.some((f) => f.pending) ? 1 : null;`, 60_000);
    await click(visitor, `${viewer}.shadowRoot.querySelector('.row.file[data-path="${FONT}"]')`);
    const font = await poll<{ rows: string[]; path: string; info: string[]; copyOff: boolean }>(
      visitor,
      `const sf = ${viewer}; if (sf.open !== '${FONT}') return null;
       const r = sf.shadowRoot;
       if (!r.querySelector('.code.font')) return null;
       return {
         rows: [...r.querySelectorAll('.row')].map((row) => __flat(row)),
         path: __flat(r.querySelector('.path')),
         info: [...r.querySelector('.fontinfo').children].map((c) => __flat(c)),
         copyOff: !!r.querySelector('.path .cp')?.disabled,
       };`,
    );
    console.log(`${theme}: View source: ${JSON.stringify(font)}`);
    if (!/^Baumans-Regular\.ttf · \d+(\.\d+)? KB$/.test(font.info[0] ?? '') || !/stay with the workspace/.test(font.info.join(' '))) {
      throw new Error(`${theme}: View source doesn't list the font by name and size: ${JSON.stringify(font)}`);
    }
    // The section alone: above it are the drawing and the owner's name.
    await ev(visitor, toSection);
    await pause(800);
    const box = await ev<{ left: number; right: number; top: number; bottom: number }>(
      visitor,
      `const d = document.querySelector('details.detail-source-disclosure').getBoundingClientRect();
       return { left: Math.round(d.left), right: Math.round(d.right), top: Math.round(d.top), bottom: Math.round(d.bottom) };`,
    );
    const clip = {
      x: Math.max(0, box.left - 24),
      y: Math.max(0, box.top - 24),
      width: Math.min(WIDTH, box.right + 24) - Math.max(0, box.left - 24),
      height: Math.min(HEIGHT, box.bottom + 24) - Math.max(0, box.top - 24),
    };
    if (box.bottom > HEIGHT) console.log(`${theme}: View source runs ${box.bottom - HEIGHT}px past the window; the shot stops at the window`);
    const named = await ev<boolean>(
      visitor,
      `const y0 = ${clip.y}, y1 = ${clip.y + clip.height};
       return [...document.querySelectorAll('body *')].some((el) => el.children.length === 0 && el.textContent.includes('${OWNER.handle}') && (() => { const r = el.getBoundingClientRect(); return r.height && r.bottom > y0 && r.top < y1; })());`,
    );
    if (named) throw new Error(`${theme}: the account's name is inside the View source shot`);
    // A clip is measured from the page's top, not the window's, and this page is scrolled.
    const scrolled = await ev<{ x: number; y: number }>(visitor, `return { x: window.scrollX, y: window.scrollY };`);
    await visitor.screenshot({
      path: fileOf('view-source', theme),
      clip: { ...clip, x: clip.x + scrolled.x, y: clip.y + scrolled.y },
      captureBeyondViewport: false,
    });
    console.log(`${theme}: view-source (${clip.width}x${clip.height})`);
  } catch (err) {
    // This window closes with its page: what it showed is kept first.
    for (const open of await outside.pages()) {
      await open.screenshot({ path: join(SCRATCH, 'failed-public.png'), captureBeyondViewport: false }).catch(() => undefined);
    }
    throw err;
  } finally {
    await outside.close();
  }

  // Gone before the next theme's, so that one's page gets the same address and no "More by" row.
  const gone = await api('DELETE', `/workspace/${id}`);
  if (gone.status === 200) made.splice(made.indexOf(id), 1);
  d1(`DELETE FROM workspace_publication_states WHERE workspace_id = '${id}';`);
}

mkdirSync(IMAGES, { recursive: true });
const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', '${OWNER.handle}', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);

const only = process.argv.find((a) => a.startsWith('--theme='))?.slice('--theme='.length);
const made: string[] = [];
const browser = await puppeteer.launch({ headless: true, args: [`--window-size=${WIDTH},${HEIGHT}`] });
try {
  for (const theme of ['light', 'dark']) {
    if (only && only !== theme) continue;
    await tour(browser, theme, made);
  }
} catch (err) {
  // What each open page showed when the step threw, for whoever fixes it.
  const contexts = browser.browserContexts();
  const pages = (await Promise.all(contexts.map(async (c) => c.pages()))).flat();
  let n = 0;
  for (const page of pages) {
    if (page.url() === 'about:blank') continue;
    n += 1;
    await page.screenshot({ path: join(SCRATCH, `failed-${n}.png`), captureBeyondViewport: false }).catch(() => undefined);
  }
  console.log(`failed: ${n} page(s) shot to tmp/modules-articles/a5/failed-*.png`);
  throw err;
} finally {
  for (const id of made) {
    await api('DELETE', `/workspace/${id}`);
    d1(`DELETE FROM workspace_publication_states WHERE workspace_id = '${id}';`);
  }
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
}

// Each shot's two versions are the same size, as the blog's build asks.
const sizeOf = (path: string): string => {
  const png = readFileSync(path);
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
};
for (const name of ['upload', 'font-view', 'aa-picker', 'view-source']) {
  const light = fileOf(name, 'light');
  const dark = fileOf(name, 'dark');
  if (!existsSync(light) || !existsSync(dark)) throw new Error(`${name}: a version is missing (run both themes once)`);
  console.log(`${PREFIX}-${name}: ${sizeOf(light)}`);
  if (sizeOf(light) !== sizeOf(dark)) throw new Error(`${name}: light is ${sizeOf(light)}, dark is ${sizeOf(dark)}`);
}
console.log('done');
