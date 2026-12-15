// The screenshots of "Import an SVG and Take It Apart"
// (website/blog/import-an-svg-and-take-it-apart.md), light and dark, written to
// website/blog/images/ as the post names them.
//
// On the dev stack, as a throwaway owner (a session in the local D1: the API stores a
// workspace's files whole for an account). The workspace, "Paper bird", holds the two
// files of the post's sample samples/post63/03-poses: main.pathogen and art/bird.svg.
// The script then does what the post does, in the post's order, through the
// workspace's own controls:
//
//   1  svg-view      art/bird.svg open (clicked in the tree): the read-only SVG view
//                    where the editor would be: the picture, its size, viewBox and
//                    shapes, the import line, each id as a selector, the file's text
//   2  completion    main.pathogen open, and a line typed after the `let guide = …`
//                    line: `let part = bird.querySelector('#`. The completion list is
//                    open after the `#`, listing the file's ids, typed straight
//                    through. The shot is taken before the unfinished line's error
//                    shows, and checked.
//   3  no-match      that line finished with a misspelt id, `#wng`: the program still
//                    draws, the selector is underlined as a warning, the pointer rests
//                    on it so the hover says the warning, and the Console is open with
//                    the same warning as a warn row (--id=wnig misspells it another
//                    way, two edits from wing, which gets no "Did you mean")
//
// The account's name is in the site's header, so each shot is clipped below it, from
// the workspace's breadcrumb down (and the script stops if the name shows below that).
// The workspace and the account are deleted at the end, also when a step throws.
//
//   npm run dev:stack
//   npx tsx project-docs/modules-articles/a6/shoot-import-an-svg.ts
//   (--theme=light or --theme=dark takes one theme)

import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import puppeteer from 'puppeteer';

import type { Browser, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const SAMPLE = join(ROOT, 'website', 'blog', 'samples', 'post63', '03-poses');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const SCRATCH = join(ROOT, 'tmp', 'modules-articles', 'a6');
const PREFIX = 'import-an-svg-and-take-it-apart';
const WIDTH = 1280;
const HEIGHT = 860;
const SCALE = 1.5;
const NAME = 'Paper bird';
const ART = 'art/bird.svg';
const IDS = ['bird', 'tail', 'body', 'beak', 'wing', 'eye', 'shoulder'];

const MAIN = readFileSync(join(SAMPLE, 'main.pathogen'), 'utf8');
const BIRD = readFileSync(join(SAMPLE, 'art', 'bird.svg'), 'utf8');
// The line the new one is typed after, what is typed, and how it ends.
const AFTER = `let guide = bird.querySelector('#shoulder').boundingBox();`;
// Typed as far as the quote, then (after Escape) the `#`. The editor closes the quote and
// the bracket as they're typed.
const TYPED = `let part = bird.querySelector('`;
const AT_HASH = `let part = bird.querySelector('#')`;
// The misspelt id. A warning names the nearest id ("Did you mean wing?") only when it's
// within a third of the typed name's length, and at least one edit: "wnig" is two edits
// from "wing", so its warning names none; --id=wng (one edit) gets one that does.
const MISSPELT = process.argv.find((a) => a.startsWith('--id='))?.slice('--id='.length) ?? 'wng';
if (!/^[a-z]+$/.test(MISSPELT)) throw new Error(`--id takes letters only: "${MISSPELT}"`);
const FINISHED = `let part = bird.querySelector('#${MISSPELT}');`;
if (!MAIN.includes(AFTER)) throw new Error(`main.pathogen has no line "${AFTER}"`);

const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const d1 = (sql: string): void => {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'execute', 'svg-path-extended-users', '--local', '--persist-to=../.wrangler/state', '--command', sql],
    { cwd: 'api', stdio: ['pipe', 'pipe', 'inherit'] },
  );
};
const tag = randomUUID().slice(0, 8);
const OWNER = { id: `a6-${tag}`, token: `a6-${randomUUID()}`, handle: `a6${tag}` };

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
  window.__pane = () => window.__deep('code-editor-pane');
  window.__cm = () => window.__pane()._editor;
  window.__svgView = () => window.__pane().shadowRoot.querySelector('svg-file-view');
  window.__flat = (el) => (el?.textContent ?? '').replace(/\\s+/g, ' ').trim();
  window.__panel = () => {
    const panel = window.__deep('error-panel');
    if (!panel || !panel.classList.contains('visible')) return '';
    return [...panel.shadowRoot.children].filter((n) => n.tagName !== 'STYLE').map((n) => n.textContent).join(' ').replace(/\\s+/g, ' ').trim() || 'visible';
  };
  window.__list = () => [...window.__cm().dom.querySelectorAll('.cm-tooltip-autocomplete li')].map((li) => ({
    label: li.querySelector('.cm-completionLabel')?.textContent ?? '',
    detail: (li.querySelector('.cm-completionDetail')?.textContent ?? '').trim(),
    chosen: li.getAttribute('aria-selected') === 'true',
  }));`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function poll<T>(page: Page, src: string, ms = 30_000, every = 150): Promise<T> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T | null>(page, src).catch(() => null);
    if (value) return value;
    await pause(every);
  }
  throw new Error(`timed out: ${src.slice(0, 160)}`);
}
const store = (key: string): string => `(await import('/state/store.js')).store.get('${key}')`;

/** A real click at the middle of an element. */
async function click(page: Page, src: string): Promise<void> {
  const rect = await poll<{ x: number; y: number }>(
    page,
    `const el = ${src}; if (!el) return null; const r = el.getBoundingClientRect();
     return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`,
  );
  await page.mouse.click(rect.x, rect.y);
}
const row = (path: string): string => `__tree().querySelector('[role="treeitem"][data-path="${path}"]')`;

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

async function newPage(browser: Browser, theme: string): Promise<Page> {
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
  }, theme);
  await page.setViewport({ width: WIDTH, height: HEIGHT, deviceScaleFactor: SCALE });
  await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
  return page;
}

async function openWorkspace(page: Page, url: string): Promise<void> {
  await go(page, url);
  await poll(page, `return __deep('file-tree') && __deep('#files-toggle') ? 1 : null;`);
  await poll(page, `return ${store('renderedFiles')} ? 1 : null;`, 60_000);
  await pause(1500);
}

/**
 * The share of a box's pixels that differ between two shots of the same clip. The box is
 * in the window's CSS pixels; the shots start `top` below the window's top.
 */
function differing(a: Uint8Array, b: Uint8Array, box: number[], top: number): number {
  const one = PNG.sync.read(Buffer.from(a));
  const two = PNG.sync.read(Buffer.from(b));
  if (one.width !== two.width || one.height !== two.height) return 1;
  const x0 = Math.max(0, Math.ceil(box[0] * SCALE));
  const x1 = Math.min(one.width, Math.floor(box[2] * SCALE));
  const y0 = Math.max(0, Math.ceil((box[1] - top) * SCALE));
  const y1 = Math.min(one.height, Math.floor((box[3] - top) * SCALE));
  let differ = 0;
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const i = (y * one.width + x) * 4;
      if (
        Math.abs(one.data[i] - two.data[i]) > 8 ||
        Math.abs(one.data[i + 1] - two.data[i + 1]) > 8 ||
        Math.abs(one.data[i + 2] - two.data[i + 2]) > 8
      ) {
        differ += 1;
      }
    }
  }
  const all = Math.max(1, (x1 - x0) * (y1 - y0));
  return differ / all;
}

const fileOf = (name: string, theme: string): string =>
  join(IMAGES, `${PREFIX}-${name}${theme === 'dark' ? '.dark' : ''}.png`);

/**
 * The workspace, from its breadcrumb down, within the window (a capture past it resizes
 * the page and closes menus). Stops if the account's name is anywhere in what's shot.
 */
async function shoot(page: Page, name: string, theme: string): Promise<void> {
  const top = await ev<number>(page, `return Math.max(0, Math.round(__deep('app-breadcrumb').getBoundingClientRect().top));`);
  const png = await page.screenshot({ clip: { x: 0, y: top, width: WIDTH, height: HEIGHT - top }, captureBeyondViewport: false });
  await keep(page, name, theme, top, png);
}

/** Write a shot taken from `top` down, once the account's name is known not to be in it. */
async function keep(page: Page, name: string, theme: string, top: number, png: Uint8Array): Promise<void> {
  const named = await ev<string>(
    page,
    `const walk = (root, out = []) => {
       for (const el of root.querySelectorAll('*')) {
         if (el.shadowRoot) walk(el.shadowRoot, out);
         if (el.children.length === 0 && el.textContent.includes('${OWNER.handle}')) out.push(el);
       }
       return out;
     };
     return walk(document)
       .map((el) => el.getBoundingClientRect())
       .filter((r) => r.width && r.height && r.bottom > ${top})
       .map((r) => Math.round(r.left) + ',' + Math.round(r.top))
       .join(' ');`,
  );
  if (named) throw new Error(`${theme}: ${name}: the account's name is in the shot, at ${named}`);
  writeFileSync(fileOf(name, theme), png);
  console.log(`${theme}: ${name} shot`);
}

/** No error panel and no error: a shot of a drawing shows it drawn. */
async function drawnClean(page: Page, theme: string, what: string): Promise<void> {
  const state = await ev<{ error: string | null; panel: string }>(
    page,
    `const s = (await import('/state/store.js')).store; return { error: s.get('error'), panel: __panel() };`,
  );
  if (state.error || state.panel) throw new Error(`${theme}: ${what}: an error is showing: ${JSON.stringify(state)}`);
}

/** How many shapes the preview holds: the program drew. */
async function previewShapes(page: Page): Promise<number> {
  return poll<number>(
    page,
    `const doc = __deep('svg-preview-pane')._iframeDoc; const n = doc ? doc.querySelectorAll('#preview path').length : 0; return n || null;`,
    60_000,
  );
}

async function tour(browser: Browser, theme: string, made: string[]): Promise<void> {
  const created = await api('POST', '/workspace', {
    name: NAME,
    files: { 'main.pathogen': { text: MAIN }, [ART]: { text: BIRD } },
    folders: [],
    entryPoints: ['main.pathogen'],
  });
  if (!created.id) throw new Error(`the workspace wasn't made: ${JSON.stringify(created)}`);
  const id = created.id as string;
  made.push(id);
  const stored = ((await api('GET', `/workspace/${id}`)).files ?? {}) as Record<string, { text?: string }>;
  if (stored['main.pathogen']?.text !== MAIN || stored[ART]?.text !== BIRD) {
    throw new Error(`the workspace as stored differs from the sample: ${Object.keys(stored).join(', ')}`);
  }
  const url = `${APP}/workspace/${created.slug as string}--${id}`;

  const page = await newPage(browser, theme);
  await openWorkspace(page, url);
  // The toggles remember their state: the tree open, the Console shut.
  await ev(page, `const t = __deep('#files-toggle'); if (t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
  await ev(page, `const t = __deep('#console-toggle'); if (t.getAttribute('aria-pressed') === 'true') t.click(); return 1;`);
  await poll(page, `return ${row('main.pathogen')} ? 1 : null;`);
  await ev(page, `const r = ${row('art')}; if (r && r.getAttribute('aria-expanded') === 'false') r.click(); return 1;`);
  await poll(page, `return ${row(ART)} ? 1 : null;`);
  // Nothing has changed yet, so nothing is saved: drawn is enough.
  await poll(page, `return ${store('compilationStatus')} === 'idle' ? 1 : null;`, 60_000);
  await pause(400);
  await drawnClean(page, theme, 'the sample as it is');
  console.log(`${theme}: the sample drew ${await previewShapes(page)} paths`);
  console.log(`${theme}: the tree: ${await ev<string>(page, `return [...__tree().querySelectorAll('[role="treeitem"]')].map((r) => r.dataset.path).join(', ');`)}`);

  // 1. The SVG file, opened: read-only, where the editor would be.
  await click(page, row(ART));
  const view = await poll<Record<string, unknown>>(
    page,
    `const v = __svgView(); if (!v || v.hidden) return null;
     const r = v.shadowRoot;
     const img = r.querySelector('.picture img');
     if (!r.querySelector('.chip') || !img || !img.complete || !img.naturalWidth) return null;
     return {
       region: r.querySelector('.in').getAttribute('aria-label'),
       kind: __flat(r.querySelector('.kind')),
       problem: __flat(r.querySelector('.error')),
       picture: r.querySelector('.picture').getAttribute('aria-label') + ' (' + img.naturalWidth + 'x' + img.naturalHeight + ')',
       facts: [...r.querySelectorAll('dt')].map((dt) => [dt.textContent, __flat(dt.nextElementSibling)]),
       headings: [...r.querySelectorAll('h3')].map((h) => h.textContent),
       importLine: __flat(r.querySelector('.use .code')),
       buttons: [...r.querySelectorAll('button')].map((b) => b.title || __flat(b)),
       chips: [...r.querySelectorAll('.chip')].map((c) => __flat(c)),
       notes: [...r.querySelectorAll('.note')].map((n) => __flat(n)),
       sourceLabel: r.querySelector('.source').getAttribute('aria-label'),
       sourceLines: r.querySelectorAll('.source .line').length,
       firstLine: __flat(r.querySelector('.source .line .text')),
       editorHidden: __pane().shadowRoot.querySelector('#editor-container')?.hidden,
     };`,
    60_000,
  );
  console.log(`${theme}: the SVG view: ${JSON.stringify(view)}`);
  if (view.problem) throw new Error(`${theme}: the SVG view says a problem: ${JSON.stringify(view)}`);
  const chips = view.chips as string[];
  for (const name of IDS) {
    if (!chips.some((chip) => chip.startsWith(`#${name}`))) throw new Error(`${theme}: the SVG view has no #${name}: ${chips.join(' | ')}`);
  }
  console.log(`${theme}: the tabs and the path: ${await ev<string>(page, `return [...__deep('editor-tabs').shadowRoot.querySelectorAll('.tab')].map((t) => __flat(t.querySelector('.label')) + (t.classList.contains('active') ? ' (open)' : '')).join(', ') + ' | ' + __flat(__deep('app-breadcrumb').shadowRoot.querySelector('nav, .crumbs') ?? __deep('app-breadcrumb').shadowRoot);`)}`);
  await pause(600);
  await drawnClean(page, theme, 'the SVG file open');
  await shoot(page, 'svg-view', theme);

  // 2. Back in the program: a line typed after the guide's, as far as the `#`.
  await click(page, row('main.pathogen'));
  await poll(page, `return __pane().activePath === 'main.pathogen' && __svgView()?.hidden !== false && __cm().state.doc.toString() === ${JSON.stringify(MAIN)} ? 1 : null;`);
  await pause(600);
  // A click past the end of the guide's line puts the caret at its end.
  const end = await ev<{ x: number; y: number; to: number }>(
    page,
    `const view = __cm(); const to = view.state.doc.toString().indexOf(${JSON.stringify(AFTER)}) + ${AFTER.length};
     const c = view.coordsAtPos(to); return { x: c.right + 24, y: (c.top + c.bottom) / 2, to };`,
  );
  await page.mouse.click(end.x, end.y);
  await poll(page, `const view = __cm(); return view.hasFocus && view.state.selection.main.head === ${end.to} ? 1 : null;`, 5000);
  // The pointer off the code, so nothing of its own shows there.
  await page.mouse.move(WIDTH - 6, HEIGHT - 6);
  await page.keyboard.press('Enter');
  await settled(page);
  await drawnClean(page, theme, 'the new, empty line');
  // The page compiles 150 ms after the last key, and an unfinished line is an error: its
  // panel at the foot of the editor, and the drawing greyed as stale. The list of ids opens
  // before that, and the shot is taken then. Whether the error got into a shot is read
  // from the shot itself: the drawing, and the place the panel takes, are compared with a
  // shot of the empty line. One the error got into is taken again, from the empty line;
  // the last try is kept either way, and the log says which.
  const lineNow = `const view = __cm(); const line = view.state.doc.lineAt(view.state.selection.main.head);`;
  const top = await ev<number>(page, `return Math.max(0, Math.round(__deep('app-breadcrumb').getBoundingClientRect().top));`);
  const clip = { x: 0, y: top, width: WIDTH, height: HEIGHT - top };
  const TRIES = 8;
  for (let attempt = 1; ; attempt += 1) {
    const empty = await page.screenshot({ clip, captureBeyondViewport: false });
    // The keys come sooner than a compile waits, typed straight through as a person types
    // them. (Until 2026-12-14 the bracket's list of every keyword stayed open through the
    // quote and the `#` and buried the ids, and this script pressed Escape before the `#`.
    // The legacy completion source now offers nothing inside a quoted string, so the ids
    // show; the poll below throws if they don't, which makes this the check of that fix.)
    await page.keyboard.type(TYPED, { delay: 20 });
    await page.keyboard.type('#');
    const typedAt = Date.now();
    const list = await poll<{ label: string; detail: string; chosen: boolean }[]>(
      page,
      `const rows = __list(); const tip = __cm().dom.querySelector('.cm-tooltip-autocomplete');
       return rows.some((r) => r.label === '#wing') && !tip.classList.contains('cm-tooltip-autocomplete-disabled') ? rows : null;`,
      4000,
      10,
    );
    const listAt = Date.now() - typedAt;
    const png = await page.screenshot({ clip, captureBeyondViewport: false });
    const shotAt = Date.now() - typedAt;
    const after = await ev<{ line: string; rows: number; box: number[]; info: string }>(
      page,
      `${lineNow} const tip = view.dom.querySelector('.cm-tooltip-autocomplete');
       const b = tip ? tip.getBoundingClientRect() : null;
       return {
         line: line.text,
         rows: __list().length,
         box: b ? [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] : [],
         info: __flat(view.dom.querySelector('.cm-completionInfo')),
       };`,
    );
    // The error comes: where its panel is, and where the drawing is.
    const places = await poll<{ panel: number[]; drawing: number[]; says: string }>(
      page,
      `const says = __panel(); if (!says) return null;
       const box = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
       return { panel: box(__deep('error-panel')), drawing: box(__deep('svg-preview-pane')), says };`,
      10_000,
    );
    const errorAt = Date.now() - typedAt;
    const changed = [places.panel, places.drawing].map((box) => differing(empty, png, box, top));
    const clean = changed.every((share) => share < 0.001);
    console.log(`${theme}: try ${attempt}: the ids' list opened ${listAt} ms after the #, the shot was back at ${shotAt} ms, the error ("${places.says}") was seen at ${errorAt} ms; of the shot, ${(changed[0] * 100).toFixed(2)}% of the panel's place and ${(changed[1] * 100).toFixed(2)}% of the drawing differ from the empty line's: ${clean ? 'no error in the shot' : 'the error is in the shot'}`);
    if (after.box[3] > places.panel[1] && after.box[0] < places.panel[2] && after.box[2] > places.panel[0]) {
      console.log(`${theme}: NOTE: the error panel, when it shows, covers part of the list (${after.box.join(',')} against ${places.panel.map(Math.round).join(',')})`);
    }
    if (after.line !== AT_HASH) throw new Error(`${theme}: the typed line reads "${after.line}"`);
    if (after.rows === 0) throw new Error(`${theme}: the completion list had closed by the time of the shot`);
    for (const name of IDS) {
      if (!list.some((r) => r.label === `#${name}`)) throw new Error(`${theme}: the list has no #${name}: ${JSON.stringify(list)}`);
    }
    if (after.box[3] > HEIGHT) throw new Error(`${theme}: the list runs past the window: ${after.box.join(',')}`);
    if (clean || attempt === TRIES) {
      console.log(`${theme}: the completion list: ${JSON.stringify(list)} | its box: ${after.box.join(',')} | beside it: "${after.info}"`);
      if (!clean) console.log(`${theme}: NOTE: the completion shot shows the unfinished line's error (${TRIES} tries)`);
      await keep(page, 'completion', theme, top, png);
      break;
    }
    // Again, from the empty line.
    await page.keyboard.press('Escape');
    await page.keyboard.press('End');
    await page.keyboard.down('Shift');
    await page.keyboard.press('Home');
    await page.keyboard.up('Shift');
    await page.keyboard.press('Backspace');
    await poll(page, `${lineNow} return line.text === '' ? 1 : null;`, 4000);
    await settled(page);
    await drawnClean(page, theme, 'the line emptied');
  }

  // 3. The line finished with a misspelt id. Escape shuts the list; the rest is typed.
  await page.keyboard.press('Escape');
  await poll(page, `return __list().length === 0 ? 1 : null;`, 5000);
  await page.keyboard.type(MISSPELT);
  await page.keyboard.press('Escape');
  // The editor closes a quote and a bracket as they're typed: only what's missing is typed.
  const sofar = await ev<{ line: string; after: string }>(
    page,
    `const view = __cm(); const head = view.state.selection.main.head; const line = view.state.doc.lineAt(head);
     return { line: line.text, after: line.text.slice(head - line.from) };`,
  );
  await page.keyboard.press('End');
  const rest = FINISHED.slice(sofar.line.length);
  if (!FINISHED.startsWith(sofar.line)) throw new Error(`${theme}: the typed line reads "${sofar.line}"`);
  await page.keyboard.type(rest);
  console.log(`${theme}: after "${MISSPELT}" the line read "${sofar.line}" (the editor had closed "${sofar.after}"); typed "${rest}"`);
  const wanted = MAIN.replace(AFTER, `${AFTER}\n${FINISHED}`);
  const now = await ev<string>(page, `return __cm().state.doc.toString();`);
  if (now !== wanted) throw new Error(`${theme}: the program isn't the sample with the one line added`);
  await poll(page, `return (${store('renderedCode')} ?? '').includes('#${MISSPELT}') ? 1 : null;`, 60_000);
  await settled(page);
  await drawnClean(page, theme, 'the misspelt id');
  console.log(`${theme}: with the misspelt id, the preview holds ${await previewShapes(page)} paths`);

  // The Console open: the warning is its warn row.
  await ev(page, `const t = __deep('#console-toggle'); if (t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
  const rows = await poll<{ warn: boolean; text: string; parts: string[] }[]>(
    page,
    `const pane = __deep('console-pane'); if (!pane) return null;
     const rows = [...(pane.shadowRoot || pane).querySelectorAll('log-entry')].map((el) => {
       // Each piece of a row as the DOM has it (the chip's "warn" is drawn in capitals).
       const parts = [...(el.shadowRoot || el).querySelectorAll('*')].filter((n) => n.children.length === 0 && n.tagName !== 'STYLE' && n.textContent.trim()).map((n) => n.textContent.trim());
       return { warn: el.classList.contains('warn'), text: parts.join(' '), parts };
     });
     return rows.some((r) => r.warn && r.text.includes(${JSON.stringify(MISSPELT)})) ? rows : null;`,
  );
  if (rows.filter((r) => r.warn).length !== 1) throw new Error(`${theme}: the Console has more than the one warning: ${JSON.stringify(rows)}`);
  console.log(`${theme}: the Console's rows: ${JSON.stringify(rows)}`);
  console.log(`${theme}: the Console's heading: ${await ev<string>(page, `const pane = __deep('console-pane'); return __flat((pane.shadowRoot || pane).querySelector('.header, header, h2, h3')) ;`)}`);
  await settled(page);
  await pause(800);

  // The underline, and the pointer resting on it.
  const mark = await poll<{ x: number; y: number; text: string; line: number; decoration: string }>(
    page,
    `const view = __cm();
     const marks = [...view.dom.querySelectorAll('.cm-warning-char')];
     if (!marks.length) return null;
     const r = marks[0].getBoundingClientRect();
     const style = getComputedStyle(marks[0]);
     return {
       x: r.left + Math.min(r.width / 2, 14), y: r.top + r.height / 2,
       text: marks.map((m) => m.textContent).join(''),
       line: view.state.doc.lineAt(view.posAtDOM(marks[0])).number,
       decoration: style.textDecorationLine + ' ' + style.textDecorationStyle,
     };`,
  );
  console.log(`${theme}: underlined: "${mark.text}" on line ${mark.line} (${mark.decoration})`);
  if (mark.text !== `#${MISSPELT}`) throw new Error(`${theme}: the underline covers "${mark.text}", not #${MISSPELT}`);
  if (await ev<number>(page, `return __cm().dom.querySelectorAll('.cm-error-char').length;`)) throw new Error(`${theme}: the editor marks an error`);
  await page.mouse.move(mark.x - 40, mark.y + 60);
  await pause(100);
  await page.mouse.move(mark.x - 3, mark.y, { steps: 3 });
  await page.mouse.move(mark.x, mark.y, { steps: 3 });
  await poll(page, `return __cm().dom.querySelector('.cm-tooltip-hover .cm-hover-tooltip') ? 1 : null;`, 8000);
  // CodeMirror places a box a frame after it makes it.
  await pause(400);
  const hover = await ev<{ warnings: string[]; info: string | null; all: string; box: number[]; editor: number[]; console: number[] }>(
    page,
    `const view = __cm(); const tip = view.dom.querySelector('.cm-tooltip-hover .cm-hover-tooltip');
     const b = tip.closest('.cm-tooltip').getBoundingClientRect(); const e = view.dom.getBoundingClientRect();
     const c = __deep('console-pane').getBoundingClientRect();
     const info = tip.querySelector('.cm-hover-info');
     return {
       warnings: [...tip.querySelectorAll('.cm-hover-warning')].map((el) => el.textContent),
       info: info ? info.textContent : null,
       all: __flat(tip),
       box: [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)],
       editor: [Math.round(e.left), Math.round(e.right)],
       console: [Math.round(c.left), Math.round(c.top), Math.round(c.right), Math.round(c.bottom)],
     };`,
  );
  console.log(`${theme}: the hover: ${JSON.stringify(hover)}`);
  if (!hover.all.includes(MISSPELT)) throw new Error(`${theme}: the hover doesn't name ${MISSPELT}: ${hover.all}`);
  if (hover.box[0] < 0 || hover.box[2] > WIDTH || hover.box[3] > HEIGHT) throw new Error(`${theme}: the hover runs past the window: ${hover.box.join(',')}`);
  if (hover.console[2] - hover.console[0] < 100 || hover.console[2] > WIDTH) throw new Error(`${theme}: the Console isn't in the window: ${hover.console.join(',')}`);
  await drawnClean(page, theme, 'the hover');
  await shoot(page, 'no-match', theme);
  await page.mouse.move(WIDTH - 6, HEIGHT - 6);
  await pause(300);
  await settled(page);
  await page.close();

  const gone = await api('DELETE', `/workspace/${id}`);
  if (gone.status === 200) made.splice(made.indexOf(id), 1);
}

mkdirSync(IMAGES, { recursive: true });
mkdirSync(SCRATCH, { recursive: true });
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
  let n = 0;
  for (const page of await browser.pages()) {
    if (page.url() === 'about:blank') continue;
    n += 1;
    await page.screenshot({ path: join(SCRATCH, `failed-${n}.png`), captureBeyondViewport: false }).catch(() => undefined);
  }
  console.log(`failed: ${n} page(s) shot to tmp/modules-articles/a6/failed-*.png`);
  throw err;
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
}

// Each shot's two versions are the same size, as the blog's build asks.
const sizeOf = (path: string): string => {
  const png = readFileSync(path);
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
};
for (const name of ['svg-view', 'completion', 'no-match']) {
  const light = fileOf(name, 'light');
  const dark = fileOf(name, 'dark');
  if (!existsSync(light) || !existsSync(dark)) throw new Error(`${name}: a version is missing (run both themes once)`);
  console.log(`${PREFIX}-${name}: ${sizeOf(light)}`);
  if (sizeOf(light) !== sizeOf(dark)) throw new Error(`${name}: light is ${sizeOf(light)}, dark is ${sizeOf(dark)}`);
}
console.log('done');
