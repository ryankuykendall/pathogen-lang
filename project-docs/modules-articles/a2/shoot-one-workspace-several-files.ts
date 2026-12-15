// The screenshots of "One Workspace, Several Files" (website/blog/one-workspace-several-files.md),
// light and dark, written to website/blog/images/ as the post names them.
//
// On the dev stack, as a throwaway owner (a session in the local D1, as the docs'
// own screenshot is taken: a snapshot needs an account). The workspace starts as
// the post's first sample, samples/post59/01-deck, and the script then does what
// the post does, in the post's order, through the workspace's own controls:
//
//   1  three-parts     the tree, a module in the editor, the ace in the preview
//   2  program-list    the program chip's list
//   3  add-menu        the + menu
//      (New program: the queen of hearts)
//   4  upload          Upload folder…: backs/, with a file that is left out
//      (New folder: parts)
//   5  move-menu       Move to…, with the line that says what will change
//   6  move-done       a card's import, rewritten, and the message with Undo
//      (the other module moved too; then every file is compared with the post's
//      second sample, 02-deck, which is the deck as the tour leaves it)
//   7  snapshot        a snapshot's page, its code open beside its file list
//   8  project-card    Download workspace, then the New Workspace page with the .zip
//   9  phone           the workspace on a phone, and its Files panel
//
// The account's name is in the site's header, so each shot is clipped below it.
// The workspaces and the account are deleted at the end.
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/a2/shoot-one-workspace-several-files.ts

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post59');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const SCRATCH = join(ROOT, 'tmp', 'modules-articles', 'a2');
const PREFIX = 'one-workspace-several-files';
const WIDTH = 1280;
const HEIGHT = 860;
const SCALE = 1.5;
// A phone's own height: in a shorter window the preview, under the editor, is cut off.
const PHONE = { width: 390, height: 844 };

const read = (path: string): string => readFileSync(join(SAMPLES, path), 'utf8');
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// The deck as the post begins: three cards and two modules, at the top.
const START: Record<string, string> = {
  'ace-of-spades.pathogen': read('01-deck/ace-of-spades.pathogen'),
  'seven-of-diamonds.pathogen': read('01-deck/seven-of-diamonds.pathogen'),
  'ten-of-clubs.pathogen': read('01-deck/ten-of-clubs.pathogen'),
  'suits.pathogen': read('01-deck/suits.pathogen'),
  'card.pathogen': read('01-deck/card.pathogen'),
};
const START_PROGRAMS = ['ace-of-spades.pathogen', 'seven-of-diamonds.pathogen', 'ten-of-clubs.pathogen'];
// The deck as the post ends: what every file should hold after the tour.
const END: Record<string, string> = {
  'ace-of-spades.pathogen': read('02-deck/ace-of-spades.pathogen'),
  'seven-of-diamonds.pathogen': read('02-deck/seven-of-diamonds.pathogen'),
  'ten-of-clubs.pathogen': read('02-deck/ten-of-clubs.pathogen'),
  'queen-of-hearts.pathogen': read('02-deck/queen-of-hearts.pathogen'),
  'backs/back.pathogen': read('02-deck/backs/back.pathogen'),
  'parts/suits.pathogen': read('02-deck/parts/suits.pathogen'),
  'parts/card.pathogen': read('02-deck/parts/card.pathogen'),
};
// The queen and the back as they are before the modules move into parts/.
const QUEEN = END['queen-of-hearts.pathogen'].replaceAll('"./parts/', '"./');
const BACK = END['backs/back.pathogen'].replaceAll('"../parts/', '"../');

// The folder that Upload folder… picks: the back, and a file a workspace doesn't hold.
const UPLOAD = join(SCRATCH, 'upload', 'backs');
rmSync(join(SCRATCH, 'upload'), { recursive: true, force: true });
mkdirSync(UPLOAD, { recursive: true });
writeFileSync(join(UPLOAD, 'back.pathogen'), BACK);
writeFileSync(join(UPLOAD, 'notes.txt'), 'Blue for this deck. Try a red back next.\n');
const DOWNLOADS = join(SCRATCH, 'downloads');

const d1 = (sql: string): void => {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  );
};
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `a2-${tag}`, token: `a2-${randomUUID()}`, handle: `a2${tag}` };

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Cookie: `pathogen_session=${OWNER.token}`, 'Content-Type': 'application/json' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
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
  window.__chip = () => window.__deep('program-chip').shadowRoot;
  window.__toast = () => window.__deep('app-toast').shadowRoot;`;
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
async function hover(page: Page, src: string): Promise<void> {
  const rect = await poll<{ x: number; y: number }>(
    page,
    `const el = ${src}; if (!el) return null; const r = el.getBoundingClientRect();
     return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`,
  );
  await page.mouse.move(rect.x, rect.y);
}
const row = (path: string): string => `__tree().querySelector('[role="treeitem"][data-path="${path}"]')`;
const item = (action: string): string => `__tree().querySelector('.menu [role="menuitem"][data-action="${action}"]')`;

/** Saved, and not drawing: the breadcrumb redraws on each, and a click across a redraw is lost. */
async function settled(page: Page): Promise<void> {
  await poll(page, `return ${store('saveStatus')} === 'saved' && ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await pause(400);
}

async function newPage(browser: Browser, theme: string, phone = false): Promise<Page> {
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
    // A message stays until it's closed, so a shot can be taken of it.
    document.addEventListener(
      'show-toast',
      (e) => {
        const detail = (e as CustomEvent<{ duration?: number }>).detail;
        if (detail) detail.duration = 0;
      },
      true,
    );
  }, theme);
  await page.setViewport(
    phone
      ? { ...PHONE, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : { width: WIDTH, height: HEIGHT, deviceScaleFactor: SCALE },
  );
  await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  return page;
}

async function openWorkspace(page: Page, url: string): Promise<void> {
  await page.goto(url, { waitUntil: 'networkidle2' });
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
const toastText = (page: Page): Promise<string> =>
  ev<string>(page, `return [...__toast().querySelectorAll('.toast')].map((t) => t.textContent.replace(/\\s+/g, ' ').trim()).join(' || ');`);

async function tour(browser: Browser, theme: string, made: string[]): Promise<void> {
  const created = await api('POST', '/workspace', {
    name: 'Deck',
    files: Object.fromEntries(Object.entries(START).map(([path, text]) => [path, { text }])),
    folders: [],
    entryPoints: START_PROGRAMS,
  });
  if (!created.id) throw new Error(`the workspace wasn't made: ${JSON.stringify(created)}`);
  const id = created.id as string;
  made.push(id);
  const url = `${APP}/workspace/${created.slug as string}--${id}`;

  const page = await newPage(browser, theme);
  await openWorkspace(page, url);
  // The toggle remembers its state: open the tree only if it's closed.
  await ev(page, `const t = __deep('#files-toggle'); if (t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
  await poll(page, `return ${row('suits.pathogen')} ? 1 : null;`);

  // 1. The three parts: the module in the editor, the ace still in the preview.
  await ev(page, `${row('suits.pathogen')}.click(); return 1;`);
  await poll(page, `return __deep('code-editor-pane').activePath === 'suits.pathogen' ? 1 : null;`);
  await pause(1200);
  await shoot(page, 'three-parts', theme);

  // 2. The program list, its small drawings made.
  await ev(page, `if (__chip().querySelector('.list').hidden) __chip().querySelector('.pick').click(); return 1;`);
  await poll(
    page,
    `const rows = [...__chip().querySelectorAll('.prow')];
     return rows.length === 3 && rows.every((r) => !r.classList.contains('upd') && r.querySelector('.tile img')?.complete) ? 1 : null;`,
  );
  await pause(1200);
  await shoot(page, 'program-list', theme);
  await ev(page, `__chip().querySelector('.pick').click(); return 1;`);
  await poll(page, `return __chip().querySelector('.list').hidden ? 1 : null;`);

  // 3. The + menu, adding at the top (a file at the top is the one selected).
  await ev(page, `${row('ace-of-spades.pathogen')}.click(); return 1;`);
  await pause(500);
  await click(page, `__tree().querySelector('.add')`);
  await poll(page, `return ${item('new-program')} ? 1 : null;`);
  await pause(400);
  console.log(`${theme}: the + menu: ${await ev<string>(page, `return [...__tree().querySelectorAll('.menu [role="menuitem"] .label')].map((n) => n.textContent.trim()).join(', ');`)}`);
  await shoot(page, 'add-menu', theme);

  // New program: the queen of hearts.
  await click(page, item('new-program'));
  await poll(page, `return __tree().querySelector('.row.input input') ? 1 : null;`);
  await page.keyboard.type('queen-of-hearts');
  await page.keyboard.press('Enter');
  await poll(page, `return __deep('code-editor-pane').activePath === 'queen-of-hearts.pathogen' ? 1 : null;`);
  await pause(600);
  await ev(
    page,
    `const view = __deep('code-editor-pane')._editor;
     view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: ${JSON.stringify(QUEEN)} }, userEvent: 'input.paste' });
     return 1;`,
  );
  await settled(page);

  // 4. Upload folder…: backs/ comes in at the top; its notes.txt is left out, and the message says why.
  await click(page, `__tree().querySelector('.add')`);
  await poll(page, `return ${item('upload-folder')} ? 1 : null;`);
  const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 8000 }), click(page, item('upload-folder'))]);
  await chooser.accept([UPLOAD]);
  await poll(page, `return ${row('backs/back.pathogen')} && __toast().querySelector('.toast') ? 1 : null;`);
  await pause(900);
  console.log(`${theme}: the upload's message: ${await toastText(page)}`);
  await coversAccount(page, theme);
  await shoot(page, 'upload', theme, 'whole');
  await closeToasts(page);
  await settled(page);

  // New folder: parts, at the top.
  await ev(page, `${row('ace-of-spades.pathogen')}.click(); return 1;`);
  await pause(400);
  await click(page, `__tree().querySelector('.add')`);
  await poll(page, `return ${item('new-folder')} ? 1 : null;`);
  await click(page, item('new-folder'));
  await poll(page, `return __tree().querySelector('.row.input input') ? 1 : null;`);
  await page.keyboard.type('parts');
  await page.keyboard.press('Enter');
  await poll(page, `return ${row('parts')} ? 1 : null;`);
  await pause(500);

  // 5. Move to…: the menu's last line says what the move will change.
  const moveTo = async (path: string): Promise<void> => {
    await hover(page, row(path));
    await pause(200);
    await click(page, `${row(path)}.querySelector('.row-menu')`);
    await poll(page, `return ${item('move')} ? 1 : null;`);
    await click(page, item('move'));
    await poll(page, `return __tree().querySelector('.menu [role="menuitem"][data-folder="parts"]') ? 1 : null;`);
    await hover(page, `__tree().querySelector('.menu [role="menuitem"][data-folder="parts"]')`);
    await poll(page, `return __tree().querySelector('.menu .menu-foot:not([hidden])')?.textContent.includes('parts/') ? 1 : null;`);
  };
  await moveTo('suits.pathogen');
  await pause(400);
  console.log(`${theme}: Move to…: ${await ev<string>(page, `return __tree().querySelector('.menu .menu-foot').textContent.replace(/\\s+/g, ' ').trim();`)}`);
  await shoot(page, 'move-menu', theme);

  // 6. Moved: a card open in the editor shows its import rewritten, and the message has Undo.
  await click(page, `__tree().querySelector('.menu [role="menuitem"][data-folder="parts"]')`);
  await poll(page, `return ${row('parts/suits.pathogen')} && __toast().querySelector('.toast') ? 1 : null;`);
  await ev(page, `${row('ace-of-spades.pathogen')}.click(); return 1;`);
  await poll(page, `return __deep('code-editor-pane').activePath === 'ace-of-spades.pathogen' ? 1 : null;`);
  await pause(1200);
  console.log(`${theme}: the move's message: ${await toastText(page)}`);
  await coversAccount(page, theme);
  await shoot(page, 'move-done', theme, 'whole');
  await closeToasts(page);

  // The other module, the same way.
  await moveTo('card.pathogen');
  await click(page, `__tree().querySelector('.menu [role="menuitem"][data-folder="parts"]')`);
  await poll(page, `return ${row('parts/card.pathogen')} ? 1 : null;`);
  await pause(600);
  await closeToasts(page);
  await settled(page);

  // Every file now reads as the post's second sample does.
  const stored = await api('GET', `/workspace/${id}`);
  const files = (stored.files ?? {}) as Record<string, { text?: string }>;
  const paths = Object.keys(files).filter((p) => p !== 'pathogen.json').sort();
  const wanted = Object.keys(END).sort();
  if (paths.join() !== wanted.join()) throw new Error(`the workspace holds ${paths.join(', ')}; the sample holds ${wanted.join(', ')}`);
  for (const path of wanted) {
    if (files[path].text !== END[path]) throw new Error(`${path} differs from samples/post59/02-deck/${path}`);
  }
  console.log(`${theme}: the workspace's ${wanted.length} files match 02-deck; programs: ${JSON.stringify(stored.entryPoints)}`);

  // 7. A snapshot of the ace, then its page with the code open.
  await poll(page, `const b = __deep('#snapshot-btn'); return b && !b.disabled ? 1 : null;`);
  await ev(page, `__deep('#snapshot-btn').click(); return 1;`);
  await poll(page, `return document.querySelector('snapshot-popover')?.shadowRoot.querySelector('[data-act=save]') ? 1 : null;`);
  await pause(500);
  await ev(page, `document.querySelector('snapshot-popover').shadowRoot.querySelector('[data-act=save]').click(); return 1;`);
  await poll(page, `return document.querySelector('snapshot-popover')?.shadowRoot.querySelector('.done .title') ? 1 : null;`);
  const snapshots = await api('GET', `/workspace/${id}/snapshots`);
  const n = ((snapshots.snapshots ?? []) as { n: number }[])[0]?.n;
  if (!n) throw new Error(`no snapshot was saved: ${JSON.stringify(snapshots)}`);
  await page.goto(`${url}/snapshots/${n}`, { waitUntil: 'networkidle2' });
  const mw = `__deep('workspace-snapshots-view').shadowRoot.querySelector('mini-workspace')`;
  await poll(page, `return ${mw} ? 1 : null;`);
  await ev(page, `${mw}.setAttribute('code-open', ''); return 1;`);
  await poll(page, `return ${mw}.shadowRoot.querySelector('source-files')?.shadowRoot.querySelector('.cm-editor .cm-line') ? 1 : null;`);
  await pause(1500);
  await shoot(page, 'snapshot', theme);

  // 8. Download workspace, then a new workspace from the .zip: the page lists what will come in.
  await openWorkspace(page, url);
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  rmSync(DOWNLOADS, { recursive: true, force: true });
  mkdirSync(DOWNLOADS, { recursive: true });
  const cdp = await page.createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DOWNLOADS });
  await click(page, `__deep('app-breadcrumb').shadowRoot.querySelector('.menu-btn')`);
  await poll(page, `return __deep('app-breadcrumb').shadowRoot.querySelector('.menu-dropdown.open [data-action="download-workspace"]') ? 1 : null;`);
  await click(page, `__deep('app-breadcrumb').shadowRoot.querySelector('.menu-dropdown [data-action="download-workspace"]')`);
  let zip = '';
  for (let i = 0; i < 100 && !zip; i += 1) {
    zip = readdirSync(DOWNLOADS).find((f) => f.endsWith('.zip')) ?? '';
    if (!zip) await pause(200);
  }
  if (!zip) throw new Error('Download workspace gave no .zip');
  console.log(`${theme}: downloaded ${zip}`);
  await page.goto(`${APP}/workspace/new`, { waitUntil: 'networkidle2' });
  const view = `__deep('new-workspace-view').shadowRoot`;
  await poll(page, `return ${view}?.querySelector('[data-project="zip"]') ? 1 : null;`);
  const [picker] = await Promise.all([
    page.waitForFileChooser({ timeout: 8000 }),
    click(page, `${view}.querySelector('[data-project="zip"]')`),
  ]);
  await picker.accept([join(DOWNLOADS, zip)]);
  await poll(page, `const what = ${view}.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
  await pause(800);
  console.log(`${theme}: the card: ${await ev<string>(page, `return [...${view}.querySelectorAll('.project-files li')].map((li) => li.textContent.replace(/\\s+/g, ' ').trim()).join(' | ');`)}`);
  await ev(page, `${view}.querySelector('.import-section').scrollIntoView({ block: 'start' }); return 1;`);
  await pause(400);
  // The section, and the buttons under it: not the whole window, which is mostly empty page
  // on both sides, and would make the card's text half the size of the other shots'.
  const section = await ev<{ left: number; right: number; top: number; bottom: number }>(
    page,
    `const s = ${view}.querySelector('.import-section').getBoundingClientRect();
     const b = ${view}.querySelector('.primary-btn').getBoundingClientRect();
     return { left: Math.max(0, Math.round(s.left) - 32), right: Math.round(s.right) + 32,
       top: Math.max(0, Math.round(s.top) - 24), bottom: Math.round(b.bottom) + 28 };`,
  );
  await page.screenshot({
    path: fileOf('project-card', theme),
    clip: {
      x: section.left,
      y: section.top,
      width: Math.min(WIDTH, section.right) - section.left,
      height: Math.min(HEIGHT, section.bottom) - section.top,
    },
    captureBeyondViewport: false,
  });
  console.log(`${theme}: project-card`);
  await page.close();

  // 9. On a phone: the editor above the preview, then Files as a panel over them. Two shots, side by side.
  const phone = await newPage(browser, theme, true);
  await openWorkspace(phone, url);
  // The whole card in the small preview: Fit, in the zoom controls.
  const fit = await poll<{ x: number; y: number }>(
    phone,
    `const walk = (root) => {
       for (const el of root.querySelectorAll('*')) {
         if (el.tagName === 'BUTTON' && el.textContent.trim() === 'Fit') return el;
         if (el.shadowRoot) { const f = walk(el.shadowRoot); if (f) return f; }
       }
       return null;
     };
     const b = walk(__deep('svg-preview-pane').shadowRoot); if (!b) return null;
     const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`,
  );
  await phone.touchscreen.tap(fit.x, fit.y);
  await pause(900);
  const crop = async (): Promise<string> => {
    const top = await ev<number>(phone, `return Math.max(0, Math.round(__deep('app-breadcrumb').getBoundingClientRect().top));`);
    const shot = await phone.screenshot({
      clip: { x: 0, y: top, width: PHONE.width, height: PHONE.height - top },
      captureBeyondViewport: false,
      encoding: 'base64',
    });
    return `data:image/png;base64,${shot as string}|${PHONE.height - top}`;
  };
  const closed = await crop();
  const toggle = await poll<{ x: number; y: number }>(
    phone,
    `const r = __deep('#files-toggle').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`,
  );
  await phone.touchscreen.tap(toggle.x, toggle.y);
  await poll(phone, `return ${store('filesOpen')} ? 1 : null;`);
  await pause(900);
  const open = await crop();
  await phone.close();

  const [closedSrc, tall] = closed.split('|');
  const [openSrc] = open.split('|');
  const board = await browser.newPage();
  const gap = 36;
  const boardWidth = PHONE.width * 2 + gap * 3;
  const boardHeight = Number(tall) + gap * 2;
  await board.setViewport({ width: boardWidth, height: boardHeight, deviceScaleFactor: 2 });
  const ground = theme === 'dark' ? '#1c1917' : '#e7e5e4';
  const edge = theme === 'dark' ? '#44403c' : '#a8a29e';
  await board.setContent(
    `<body style="margin:0;background:${ground};display:flex;gap:${gap}px;padding:${gap}px;box-sizing:border-box">
       <img src="${closedSrc}" width="${PHONE.width}" height="${tall}" style="border-radius:14px;outline:1px solid ${edge}">
       <img src="${openSrc}" width="${PHONE.width}" height="${tall}" style="border-radius:14px;outline:1px solid ${edge}">
     </body>`,
    { waitUntil: 'load' },
  );
  await board.screenshot({ path: fileOf('phone', theme) });
  console.log(`${theme}: phone`);
  await board.close();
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
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
}
console.log('done');
