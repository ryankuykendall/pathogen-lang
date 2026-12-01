// Font files, build step 5g (note 110): the door open, on the dev stack,
// signed in. Each theme gets a fresh workspace: main.pathogen (mockups v1's
// badge), parts/badge.pathogen (a module loading the same font from a folder)
// and fonts/Raleway-Bold.ttf. Each leg runs on its own, so one failure doesn't
// hide the rest.
//
// 1b. Typing `@font "./fonts/`: the font files, each with its size.
// 2a. Upload files… into fonts/, mockup 2a's mix: one good font, a cut one, a
//     collection, a text file named .ttf, a 23.4 MB file. The toast.
// 2b. Rename… a font: the hint; Enter: note 108's toast; both files rewritten.
// 3b. A refused Undo (the @font line retyped since); Move to…'s hint; the drag
//     label: note 108's wordings, reachable now.
// 5f. The 19.5 MiB WOFF2 uploaded: no long task on the page while it's read
//     (in the worker); its view and the @font picker open with its details.
// Light only: the import card with a font (no mockup: for your approval),
// and the workspace it makes holding the font by hash; trap 4 (a font named
// like one the page uses: the page's own text keeps its font while the export
// dialog is open, the dialog's text is set in the file, an export names it).
// Then each screen beside its mockup on the gallery page (1a, 4a and 4b come
// from verify-5c and verify-5e, copied here).
//
//   npm run dev:stack   (then npm run build:playground:dev after a change)
//   npx tsx project-docs/modules/verify/fonts/step4f/make-test-fonts.ts
//   npx tsx project-docs/modules/verify/fonts/step5g/verify-5g.ts

import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import { writeZip } from '../../../../../playground/services/zip.ts';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const SHOTS = 'project-docs/modules/verify/fonts/step5g';
const RESULTS = `${SHOTS}/verify-5g-results.json`;
const UPLOADS = join(ROOT, 'tmp', 'fonts', 'step5g', 'upload');
const BIG = join(ROOT, 'tmp', 'fonts', 'step4f', 'fonts', 'Raleway-Big.woff2');
const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};
const results: { check: string; ok: boolean; detail?: unknown }[] = [];
const measures: Record<string, unknown> = {};
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1200)}`}`);
  results.push({ check: label, ok, ...(detail === undefined ? {} : { detail }) });
  if (!ok) failures++;
};
const d1 = (sql: string): string =>
  execFileSync(
    'npx',
    [
      'wrangler',
      'd1',
      'execute',
      'svg-path-extended-users',
      '--local',
      '--persist-to=../.wrangler/state',
      '--command',
      sql,
      '--json',
    ],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  ).toString();
const sha = (c: string | Uint8Array): string => createHash('sha256').update(c).digest('hex');
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `v5g-${tag}`, token: `v5g-${randomUUID()}`, handle: `v5g${tag}` };

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const raw = body instanceof Uint8Array;
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: {
      Cookie: `pathogen_session=${OWNER.token}`,
      'Content-Type': raw ? 'application/octet-stream' : 'application/json',
    },
    ...(body !== undefined ? { body: raw ? body : JSON.stringify(body) } : {}),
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
  window.__tree = () => __deep('file-tree').shadowRoot;
  window.__pane = () => __deep('code-editor-pane');
  window.__cm = () => __pane()._editor;
  window.__doc = () => __cm().state.doc.toString();
  window.__view = () => __pane().shadowRoot.querySelector('font-file-view');
  window.__toastEl = () => __deep('app-toast')?.shadowRoot;`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function until<T>(page: Page, src: string, ms = 60_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T | null>(page, src).catch(() => null);
    if (value) return value;
    await pause(100);
  }
  return null;
}
const storeGet = async <T>(page: Page, key: string): Promise<T> =>
  ev<T>(page, `const { store } = await import('/state/store.js'); return store.get(${JSON.stringify(key)});`);

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}
async function rectIn(page: Page, selector: string): Promise<Rect> {
  const rect = await ev<Rect | null>(
    page,
    `const el = __tree().querySelector(${JSON.stringify(selector)}); if (!el) return null;
     const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height };`,
  );
  if (!rect) throw new Error(`nothing at ${selector}`);
  return rect;
}
async function clickIn(page: Page, selector: string): Promise<void> {
  const rect = await rectIn(page, selector);
  await page.mouse.click(rect.left + rect.width / 2, rect.top + rect.height / 2);
  await pause(250);
}
async function rowMenu(page: Page, path: string): Promise<void> {
  const row = await rectIn(page, `[role="treeitem"][data-path="${path}"]`);
  await page.mouse.move(row.left + 20, row.top + row.height / 2);
  await pause(100);
  await clickIn(page, `[role="treeitem"][data-path="${path}"] .row-menu`);
}
const choose = async (page: Page, action: string): Promise<void> =>
  clickIn(page, `[role="menuitem"][data-action="${action}"]`);
/** The latest toast as heard (its detail), and the toasts on screen. */
const lastToast = async (page: Page): Promise<{ type?: string; title?: string; message?: string; items?: string[] } | null> =>
  ev(page, `const t = window.__toasts.at(-1); return t ? { type: t.type, title: t.title, message: t.message, items: t.items } : null;`);
const dismissToasts = async (page: Page): Promise<void> => {
  await ev(page, `for (const b of [...(__toastEl()?.querySelectorAll('.dismiss') ?? [])]) b.click(); return 1;`);
  await pause(400);
};

const BOLD = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Bold.ttf')));
const MONO = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Inconsolata', 'Inconsolata-Regular.ttf')));
const BAUMANS = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Baumans', 'Baumans-Regular.ttf')));
const MAIN = [
  "// A badge, set in the workspace's own font.",
  '@font "./fonts/Raleway-Bold.ttf" 700;',
  '',
  'define ViewBox(0, 0, 240, 90);',
  "define TextLayer('title') #{ font-family: Raleway-Bold; font-weight: 700; font-size: 34; fill: #1f2a44; text-anchor: middle; }",
  '',
  'rect(10, 10, 220, 70);',
  "layer('title').apply {",
  '  text(120, 57)`Gear Works`',
  '}',
  '',
].join('\n');
const BADGE = [
  'module;',
  '@font "../fonts/Raleway-Bold.ttf" 700;',
  '',
  'export const title = #{ font-family: Raleway-Bold; font-weight: 700; };',
  '',
].join('\n');

/** Mockup 2a's mix, made in tmp/: one good font, a cut one, a collection, a text file named .ttf, 23.4 MB. */
function uploadMix(): string[] {
  mkdirSync(UPLOADS, { recursive: true });
  const files: [string, Uint8Array][] = [
    ['Inconsolata-Regular.ttf', MONO],
    ['Raleway-Heavy.ttf', BOLD.slice(0, 4000)],
    ['Menlo.ttc', new Uint8Array([0x74, 0x74, 0x63, 0x66, 0, 1, 0, 0, 0, 0, 0, 0])],
    ['notes.ttf', new TextEncoder().encode('to do: pick a font\n')],
    ['NotoSansSC-Regular.otf', (() => {
      const big = new Uint8Array(Math.round(23.4 * 1024 * 1024));
      big.set([0x4f, 0x54, 0x54, 0x4f]);
      return big;
    })()],
  ];
  return files.map(([name, bytes]) => {
    const path = join(UPLOADS, name);
    writeFileSync(path, bytes);
    return path;
  });
}

async function makeWorkspace(name: string, texts: Record<string, string>, fonts: Record<string, Uint8Array>): Promise<{ id: string; slugId: string }> {
  const folders = [...new Set(Object.keys(texts).filter((p) => p.includes('/')).map((p) => p.slice(0, p.lastIndexOf('/'))))];
  const created = await api('POST', '/workspace', {
    name,
    files: Object.fromEntries(Object.entries(texts).map(([p, text]) => [p, { text }])),
    folders,
    entryPoints: ['main.pathogen'],
  });
  const id = created.id as string;
  for (const bytes of Object.values(fonts)) await api('PUT', `/workspace/${id}/font`, bytes);
  const rev = ((await api('GET', `/workspace/${id}`)) as { rev?: number }).rev ?? 0;
  const saved = await api('PUT', `/workspace/${id}`, {
    files: {
      ...Object.fromEntries(Object.entries(texts).map(([p, t]) => [p, { sha256: sha(t) }])),
      ...Object.fromEntries(Object.entries(fonts).map(([p, b]) => [p, { sha256: sha(b) }])),
    },
    folders,
    entryPoints: ['main.pathogen'],
    baseRev: rev,
  });
  if (saved.status !== 200) throw new Error(`the workspace wasn't saved: ${JSON.stringify(saved)}`);
  return { id, slugId: `${created.slug as string}--${id}` };
}

async function openPage(browser: Browser, theme: string, slugId: string, errors: string[]): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({ width: 1320, height: 860 });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  await page.evaluateOnNewDocument((t: string) => {
    localStorage.setItem('pathogen-theme', t);
    const w = window as unknown as { __longTasks: number[]; __toasts: unknown[] };
    w.__longTasks = [];
    w.__toasts = [];
    document.addEventListener('show-toast', (e) => w.__toasts.push((e as CustomEvent).detail));
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) w.__longTasks.push(Math.round(entry.duration));
    }).observe({ type: 'longtask', buffered: true });
  }, theme);
  await page.goto(`${PAGES_URL}/workspace/${slugId}`, { waitUntil: 'domcontentloaded' });
  await until(
    page,
    `const { store } = await import('/state/store.js'); return (store.get('renderedCode') ?? '').includes('Gear Works') && __tree()?.querySelector('[data-path="fonts"]') ? 1 : null;`,
    120_000,
  );
  return page;
}

async function leg(label: string, run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (err) {
    check(`${label}: the leg ran`, false, (err as Error).stack ?? String(err));
  }
}

if (!existsSync(BIG)) throw new Error('Run project-docs/modules/verify/fonts/step4f/make-test-fonts.ts first');
const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'Verify fonts 5g', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);
const made: string[] = [];
const mix = uploadMix();
const browser = await puppeteer.launch({ headless: 'shell', args: ['--window-size=1320,860'] });
try {
  for (const theme of ['light', 'dark'] as const) {
    const ws = await makeWorkspace(
      `Gear Works badge ${tag}`,
      { 'main.pathogen': MAIN, 'parts/badge.pathogen': BADGE },
      { 'fonts/Raleway-Bold.ttf': BOLD },
    );
    made.push(ws.id);
    const errors: string[] = [];
    const page = await openPage(browser, theme, ws.slugId, errors);

    // 1b. Completion inside @font "…".
    await leg(`${theme} 1b`, async () => {
      // On line 3, empty in the badge.
      await ev(page, `__pane().focusEditor(); __cm().dispatch({ selection: { anchor: __cm().state.doc.line(3).from } }); return 1;`);
      await page.keyboard.type('@font "./fonts/');
      const items = await until<string[][]>(
        page,
        `const li = [...__cm().dom.querySelectorAll('.cm-tooltip-autocomplete li')];
         return li.length ? li.map((el) => [el.querySelector('.cm-completionLabel')?.textContent, el.querySelector('.cm-completionDetail')?.textContent]) : null;`,
        10_000,
      );
      check(
        `${theme}: typing @font "./fonts/ lists the font file with its size (mockup 1b)`,
        JSON.stringify(items) === JSON.stringify([['./fonts/Raleway-Bold.ttf', 'font file · 139 KB']]),
        items,
      );
      await page.screenshot({ path: `${SHOTS}/1b-completion-${theme}.png` });
      await page.keyboard.press('Escape');
      await ev(page, `const u = __pane()._cmModules.commands.undo; for (let i = 0; i < 40 && __doc() !== ${JSON.stringify(MAIN)}; i++) u(__cm()); return 1;`);
      check(`${theme}: the typing undone`, (await ev<string>(page, `return __doc();`)) === MAIN);
    });

    // 2a. Upload files… into fonts/: mockup 2a's mix.
    await leg(`${theme} 2a`, async () => {
      await rowMenu(page, 'fonts');
      const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 5000 }), choose(page, 'upload-files')]);
      const accept = await ev<string>(page, `return __tree().querySelector('input.pick-files').accept;`);
      await chooser.accept(mix);
      const toast = await until<{ title: string; items: string[] }>(
        page,
        `const t = window.__toasts.find((x) => (x.title ?? '').startsWith('Added')); return t ? { title: t.title, message: t.message, items: t.items } : null;`,
        60_000,
      );
      const expected = [
        'Raleway-Heavy.ttf is damaged or incomplete: its tables run past the end of the file.',
        "Menlo.ttc is a font collection (.ttc), which isn't supported. Use a single .ttf or .otf file.",
        'notes.ttf is not a font file: expected TrueType (.ttf), OpenType (.otf), WOFF or WOFF2 data.',
        'NotoSansSC-Regular.otf: 23.4 MB, more than the 20 MB a font file can be in a workspace.',
      ];
      check(
        `${theme}: the upload adds the good font to fonts/ and leaves each other out with why (mockup 2a's words)`,
        !!toast &&
          toast.title.startsWith('Added Inconsolata-Regular.ttf to fonts/') &&
          [...(toast.items ?? [])].sort().join('\n') === [...expected].sort().join('\n') &&
          accept.endsWith('.ttf,.otf,.woff,.woff2'),
        { toast, accept },
      );
      measures.uploadToastOrder = toast?.items;
      await pause(600);
      await page.screenshot({ path: `${SHOTS}/2a-upload-message-${theme}.png` });
      const fonts = await storeGet<Record<string, { sha256: string }>>(page, 'workspaceFonts');
      check(
        `${theme}: the workspace holds the uploaded font by its hash`,
        fonts['fonts/Inconsolata-Regular.ttf']?.sha256 === sha(MONO),
        fonts,
      );
      await dismissToasts(page);
      // Its view opens with its details at once: read in the worker on the way in.
      const t0 = Date.now();
      await clickIn(page, '[role="treeitem"][data-path="fonts/Inconsolata-Regular.ttf"]');
      const rows = await until<string[][]>(
        page,
        `const v = __view(); if (!v || v.hidden) return null; const r = v.shadowRoot; const rows = [...r.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling.textContent]); return rows.length ? rows : null;`,
        10_000,
      );
      measures[`${theme}.uploadedViewMs`] = Date.now() - t0;
      check(
        `${theme}: the uploaded font's view shows its details (${Date.now() - t0} ms)`,
        !!rows && rows[0][1] === 'Inconsolata',
        rows,
      );
      await clickIn(page, '[role="treeitem"][data-path="main.pathogen"]');
      await until(page, `return __doc().includes('Gear Works') ? 1 : null;`);
    });

    // 2b. Rename… on a font: the hint; Enter: the toast; both files rewritten.
    await leg(`${theme} 2b`, async () => {
      await dismissToasts(page);
      await rowMenu(page, 'fonts/Raleway-Bold.ttf');
      await choose(page, 'rename');
      await ev(page, `const i = __tree().querySelector('.row.input input'); i.select(); return 1;`);
      await page.keyboard.type('Raleway-Heavy');
      const hint = await until<string>(
        page,
        `const h = __tree().querySelector('.name-hint')?.textContent ?? ''; return h.includes('Updates') ? h : null;`,
        10_000,
      );
      check(
        `${theme}: Rename…'s hint (mockup 2b, approved): ${hint}`,
        hint === 'Updates the @font lines and font-family names in 2 files · Enter to rename, Esc to cancel',
        hint,
      );
      await page.screenshot({ path: `${SHOTS}/2b-rename-font-${theme}.png` });
      await page.keyboard.press('Enter');
      const toast = await until<{ title: string }>(
        page,
        `const t = window.__toasts.find((x) => (x.title ?? '').startsWith('Renamed')); return t ? { title: t.title } : null;`,
        10_000,
      );
      const files = await storeGet<Record<string, string>>(page, 'workspaceFiles');
      check(
        `${theme}: the toast (note 108's words), and both files' @font lines and font-family names rewritten`,
        toast?.title ===
          'Renamed fonts/Raleway-Bold.ttf to Raleway-Heavy.ttf, and updated the @font lines and font-family names in main.pathogen and parts/badge.pathogen.' &&
          files['main.pathogen'] === MAIN.replaceAll('Raleway-Bold', 'Raleway-Heavy') &&
          files['parts/badge.pathogen'] === BADGE.replaceAll('Raleway-Bold', 'Raleway-Heavy'),
        { toast, main: files['main.pathogen'], badge: files['parts/badge.pathogen'] },
      );
      await pause(400);
      await page.screenshot({ path: `${SHOTS}/3b-rename-toast-${theme}.png` });

      // 3b. A refused Undo: main's @font line retyped since.
      const at = await ev<number>(page, `return __doc().indexOf('Raleway-Heavy.ttf');`);
      await ev(
        page,
        `__pane().focusEditor(); __cm().dispatch({ selection: { anchor: ${at} + 'Raleway-Heavy.'.length, head: ${at} + 'Raleway-Heavy.ttf'.length } }); return 1;`,
      );
      await page.keyboard.type('otf');
      await pause(400);
      await ev(page, `[...__toastEl().querySelectorAll('.toast')].find((t) => t.textContent.includes('Renamed')).querySelector('.action').click(); return 1;`);
      const refused = await until<{ title: string; message: string }>(
        page,
        `const t = window.__toasts.at(-1); return t?.type === 'error' ? { title: t.title, message: t.message } : null;`,
        10_000,
      );
      check(
        `${theme}: Undo after the @font line was retyped is refused, in note 108's words`,
        refused?.title === 'Nothing was undone' &&
          refused.message === 'main.pathogen no longer loads "./fonts/Raleway-Heavy.ttf" where it did, so its @font lines were left as they are.',
        refused,
      );
      await pause(400);
      await page.screenshot({ path: `${SHOTS}/3b-undo-refused-${theme}.png` });
      await dismissToasts(page);
    });

    // 3b. Move to…'s hint, and the drag label (parts/badge.pathogen still loads the font).
    await leg(`${theme} 3b move`, async () => {
      await rowMenu(page, 'fonts/Raleway-Heavy.ttf');
      await choose(page, 'move');
      const item = await rectIn(page, '[role="menuitem"][data-path="parts"]').catch(async () => {
        // The Move to… items name their folder in the label.
        const all = await ev<Rect[]>(
          page,
          `return [...__tree().querySelectorAll('[role="menuitem"]')].filter((m) => (m.textContent ?? '').trim().startsWith('parts')).map((m) => { const r = m.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; });`,
        );
        if (!all[0]) throw new Error('no parts/ item in Move to…');
        return all[0];
      });
      await page.mouse.move(item.left + item.width / 2, item.top + item.height / 2);
      await pause(400);
      const foot = await ev<string>(page, `return __tree().querySelector('.menu .menu-foot:not([hidden])')?.textContent ?? '';`);
      check(
        `${theme}: Move to…'s hint over parts/: "${foot}"`,
        foot === 'Moving it to parts/ updates the @font lines in parts/badge.pathogen.',
        foot,
      );
      await page.screenshot({ path: `${SHOTS}/3b-move-hint-${theme}.png` });
      await page.keyboard.press('Escape');
      await pause(300);
      // The drag label: the row dragged over parts/ (HTML5 drag events, as the browser sends them).
      const label = await ev<string>(
        page,
        `const root = __tree();
         const row = root.querySelector('[role="treeitem"][data-path="fonts/Raleway-Heavy.ttf"]');
         const target = root.querySelector('[role="treeitem"][data-path="parts"]');
         const dt = new DataTransfer();
         const r = row.getBoundingClientRect(); const t = target.getBoundingClientRect();
         row.dispatchEvent(new DragEvent('dragstart', { bubbles: true, composed: true, dataTransfer: dt, clientX: r.left + 30, clientY: r.top + 8 }));
         for (let i = 0; i < 3; i++) {
           target.dispatchEvent(new DragEvent('dragover', { bubbles: true, composed: true, cancelable: true, dataTransfer: dt, clientX: t.left + 40, clientY: t.top + 8 }));
           await new Promise((res) => setTimeout(res, 300));
         }
         const l = root.querySelector('.drop-label');
         return l && !l.hidden ? l.textContent : '';`,
      );
      check(`${theme}: the drag label over parts/: "${label}"`, label === 'Move to parts/ · updates the @font lines in 1 file', label);
      await page.screenshot({ path: `${SHOTS}/3b-drag-label-${theme}.png` });
      await ev(
        page,
        `const row = __tree().querySelector('[role="treeitem"][data-path="fonts/Raleway-Heavy.ttf"]'); row.dispatchEvent(new DragEvent('dragend', { bubbles: true, composed: true })); return 1;`,
      );
      await pause(300);
    });

    // 5f. The 19.5 MiB WOFF2: read in the worker, no long task; its view and the picker open with its details.
    await leg(`${theme} 5f big`, async () => {
      await dismissToasts(page);
      await rowMenu(page, 'fonts');
      const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 5000 }), choose(page, 'upload-files')]);
      await ev(page, `window.__longTasks.splice(0); window.__toasts.splice(0); return 1;`);
      const t0 = Date.now();
      await chooser.accept([BIG]);
      const toast = await until<string>(
        page,
        `const t = window.__toasts.find((x) => (x.title ?? '').startsWith('Added')); return t ? t.title : null;`,
        120_000,
      );
      const uploadMs = Date.now() - t0;
      await pause(500);
      const tasks = await ev<number[]>(page, `return window.__longTasks.splice(0);`);
      measures[`${theme}.bigUpload`] = { uploadMs, longTasksMs: tasks, toast };
      console.log(`MEASURE ${theme} the 19.5 MiB WOFF2 upload: ${JSON.stringify(measures[`${theme}.bigUpload`])}`);
      check(
        `${theme}: the 19.5 MiB WOFF2 uploads, read in the worker: no long task over 100 ms`,
        toast?.startsWith('Added Raleway-Big.woff2') === true && tasks.every((ms) => ms <= 100),
        measures[`${theme}.bigUpload`],
      );
      await dismissToasts(page);
      const t1 = Date.now();
      await clickIn(page, '[role="treeitem"][data-path="fonts/Raleway-Big.woff2"]');
      const kind = await until<string>(
        page,
        `const v = __view(); if (!v || v.hidden || v.shadowRoot.querySelectorAll('dt').length === 0) return null; return v.shadowRoot.querySelector('.kind').textContent;`,
        10_000,
      );
      check(`${theme}: its view opens with its details (${Date.now() - t1} ms)`, kind?.startsWith('WOFF2 font') === true, kind);
      await clickIn(page, '[role="treeitem"][data-path="main.pathogen"]');
      await until(page, `return __doc().includes('Gear Works') ? 1 : null;`);
      await ev(
        page,
        `__cm().dom.querySelector('.cm-textlayer-btn').click(); const input = __cm().dom.querySelector('.cm-textlayer-editor .cm-textlayer-font-input'); input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); input.focus(); return 1;`,
      );
      const t2 = Date.now();
      const note = await until<string>(
        page,
        `const row = __cm().dom.querySelector('.cm-textlayer-font-file[data-path="fonts/Raleway-Big.woff2"] .cm-textlayer-font-note'); return row?.textContent.includes('weight') ? row.textContent : null;`,
        10_000,
      );
      check(`${theme}: the @font picker shows its weight at once (${Date.now() - t2} ms)`, !!note, note);
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
    });
    check(`${theme}: no page errors in the workspace`, errors.length === 0, errors);
    await page.close();
  }

  // Light only: the import card with a font, and the workspace it makes.
  await leg('import card', async () => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1320, height: 860 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
    await page.evaluateOnNewDocument(() => localStorage.setItem('pathogen-theme', 'light'));
    const zipPath = join(UPLOADS, 'badge.zip');
    const encode = (s: string): Uint8Array => new TextEncoder().encode(s);
    writeFileSync(
      zipPath,
      writeZip([
        { path: 'badge/main.pathogen', bytes: encode(MAIN) },
        { path: 'badge/parts/badge.pathogen', bytes: encode(BADGE) },
        { path: 'badge/data/sizes.json', bytes: encode('[4, 6, 8]\n') },
        { path: 'badge/fonts/Raleway-Bold.ttf', bytes: BOLD },
      ]),
    );
    await page.goto(`${PAGES_URL}/workspace/new`, { waitUntil: 'domcontentloaded' });
    const VIEW = `__deep('new-workspace-view').shadowRoot`;
    await until(page, `return ${VIEW}?.querySelector('.import-section') ? 1 : null;`);
    const [chooser] = await Promise.all([
      page.waitForFileChooser({ timeout: 5000 }),
      ev(page, `${VIEW}.querySelector('[data-project="zip"]').click(); return 1;`),
    ]);
    await chooser.accept([zipPath]);
    const rows = await until<string[]>(
      page,
      `const li = [...${VIEW}.querySelectorAll('.project-files li')];
       return li.length ? li.map((l) => [l.className, ...[...l.querySelectorAll('code, .badge-main, .kind, .new, .note')].map((e) => e.textContent.trim())].join(' ')) : null;`,
      30_000,
    );
    check(
      'the import card lists the font after the data file, with the "Aa"',
      JSON.stringify(rows) ===
        JSON.stringify([
          'program main.pathogen main',
          'module parts/badge.pathogen module',
          'data data/sizes.json data',
          'font fonts/Raleway-Bold.ttf font',
          'json pathogen.json new',
        ]),
      rows,
    );
    await page.screenshot({ path: `${SHOTS}/import-card-light.png` });
    await ev(page, `${VIEW}.querySelector('.primary-btn').click(); return 1;`);
    const slugId = await until<string>(page, `return location.pathname.startsWith('/workspace/') && location.pathname !== '/workspace/new' ? location.pathname.split('/')[2] : null;`, 60_000);
    const id = slugId?.split('--').at(-1) ?? '';
    if (id) made.push(id);
    const got = (await api('GET', `/workspace/${id}`)) as { files?: Record<string, { sha256?: string }> };
    check(
      'Create Workspace: the new workspace holds the font by its hash',
      got.files?.['fonts/Raleway-Bold.ttf']?.sha256 === sha(BOLD),
      got.files,
    );
    check('no page errors on the New Workspace page', errors.length === 0, errors);
    await page.close();
  });

  // Light only: trap 4, a font named like one the page uses (the editor's Inconsolata).
  await leg('trap 4', async () => {
    const MAIN4 = [
      '@font "./fonts/Inconsolata.ttf";',
      'define ViewBox(0, 0, 240, 90);',
      "define TextLayer('t') #{ font-family: Inconsolata; font-size: 30; }",
      "layer('t').apply { text(10, 40)`Gear Works` }",
      '',
    ].join('\n');
    const ws = await makeWorkspace(`Page font ${tag}`, { 'main.pathogen': MAIN4 }, { 'fonts/Inconsolata.ttf': BAUMANS });
    made.push(ws.id);
    const errors: string[] = [];
    const page = await openPage(browser, 'light', ws.slugId, errors).catch(async () => browser.newPage());
    await pause(1500);
    const RATIO = `(family) => { const c = document.createElement('canvas').getContext('2d'); c.font = '20px ' + family; return c.measureText('MMMMMMMM').width / c.measureText('iiiiiiii').width; }`;
    const before = await ev<number>(page, `await document.fonts.ready; return (${RATIO})('Inconsolata');`);
    await ev(page, `document.dispatchEvent(new CustomEvent('open-export', { bubbles: true, composed: true })); return 1;`);
    await pause(2500);
    const open = await ev<{ mono: number; shown: string[]; exported: string[]; shownRatio: number }>(
      page,
      `await document.fonts.ready; const r = ${RATIO}; const modal = __deep('export-modal');
       const shown = [...modal._svg.querySelectorAll('text[font-family], g[font-family]')].map((el) => el.getAttribute('font-family')).filter((f) => !/Inter|Baumans/.test(f));
       const exported = [...modal._prepareExportClone().querySelectorAll('text[font-family], g[font-family]')].map((el) => el.getAttribute('font-family')).filter((f) => !/Inter|Baumans/.test(f));
       return { mono: r('Inconsolata'), shown, exported, shownRatio: r(shown[0] ?? 'x') };`,
    );
    measures.trap4 = { before, ...open };
    check(
      'trap 4: with the export dialog open, the editor keeps its own Inconsolata; the dialog sets the text in the file (its page name); an export names Inconsolata',
      before === 1 && open.mono === 1 && /^pathogen-file-\d+$/.test(open.shown[0] ?? '') && open.shownRatio > 2 && open.exported[0] === 'Inconsolata',
      measures.trap4,
    );
    await page.screenshot({ path: `${SHOTS}/trap4-export-dialog-light.png` });
    check('trap 4: no page errors', errors.length === 0, errors);
    await page.close();
  });

  // The gallery's other screens, from the runs that made them.
  for (const [from, base] of [
    ['step5c', '1a-font-view'],
    ['step5e', '4a-font-picker'],
    ['step5e', '4b-textlayer-picker'],
  ] as const) {
    for (const theme of ['light', 'dark']) {
      copyFileSync(join(ROOT, 'project-docs/modules/verify/fonts', from, `${base}-${theme}.png`), join(SHOTS, `${base}-${theme}.png`));
    }
  }
} catch (err) {
  check('the run', false, (err as Error).stack ?? (err as Error).message);
} finally {
  for (const one of made) await api('DELETE', `/workspace/${one}`);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
  writeFileSync(RESULTS, `${JSON.stringify({ ran: new Date().toISOString(), failures, results, measures }, null, 2)}\n`);
}
console.log(failures === 0 ? 'All checks passed' : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
