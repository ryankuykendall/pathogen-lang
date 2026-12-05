// SVG import, step 6 (note 118): SVG files in the served playground, against
// the dev API, with the real workers. Nothing here is mocked: the workspace is
// made through the API with the mockups' own file, and the page does the rest.
//
// 1. The workspace opens: its SVG file has its icon in the tree, and the main,
//    which imports it, draws (the compile reads the file in the worker).
// 2. The SVG file, opened: the SVG view in the editor's place, with the
//    mockup's words (screen 1a). The editor can't be typed in.
// 3. Back in the main: completion inside querySelector("…") lists the file's
//    ids (2a); hover on the import's name says what the file holds (2b); a
//    misspelled id stops the program with the selector's own message (2c).
// 4. An upload: a file that isn't SVG and one over 5 MB are left out with the
//    docs' reasons; a good one comes in, has its icon, and is saved (3a).
// 5. Replace: the same name, another shape: the preview redraws.
// 6. The page never read the SVG file: no long task from it, and the details
//    came from a worker.
//
// Each screen is shot light and dark beside its mockup's name, into
// step6-screens/.
//
//   npm run dev:stack   (built with npm run build:website:dev)
//   npx tsx project-docs/modules/verify/svg-import/verify-step6.ts

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const here = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(here, 'step6-screens');
const UPLOADS = join(process.cwd(), 'tmp', 'svg', 'upload');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ANON_KEY = 'pathogen-lang:userId';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

// The mockups' file and program (project-docs/modules/mockups-svg-v1/shoot.ts).
const PLATE = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="120mm" viewBox="0 0 210 120">
  <g id="cuts" fill="none" stroke="#1f2a44" stroke-width="1" transform="translate(10 10)">
    <rect id="outline" width="190" height="100" rx="8"/>
    <circle class="hole" cx="14" cy="14" r="4"/>
    <circle class="hole" cx="176" cy="14" r="4"/>
    <circle class="hole" cx="14" cy="86" r="4"/>
    <circle class="hole" cx="176" cy="86" r="4"/>
  </g>
  <g id="logo" transform="translate(105 60)">
    <path id="mark" fill="#e4572e" d="M0-26 7-9 26-9 11 3 17 22 0 11-17 22-11 3-26-9-7-9Z"/>
    <circle id="hub" fill="#fff" r="4"/>
  </g>
</svg>
`;
const MAIN = `// A mounting plate, drawn in another tool.
import plate from "./art/plate.svg";

define ViewBox(0, 0, 210, 120);

let outline = plate.querySelector("#outline").toPathBlock();
outline.drawTo(0, 0);
outline.offset(-3).drawTo(0, 0);

for (hole in plate.querySelectorAll(".hole")) {
  hole.toPathBlock().drawTo(0, 0);
}
`;
const MAIN_TYPING = `// A mounting plate, drawn in another tool.
import plate from "./art/plate.svg";

define ViewBox(0, 0, 210, 120);

let outline = plate.querySelector("`;
const MAIN_TYPO = MAIN.replace('"#outline"', '"#outlne"');
// For Replace: a program that draws the uploaded badge.
const MAIN_BADGE = `import badge from "./badge.svg";

define ViewBox(0, 0, 40, 40);
badge.toPathBlock().drawTo(0, 0);
`;

const results: { check: string; ok: boolean; detail?: unknown }[] = [];
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 900)}`}`);
  results.push({ check: label, ok, ...(ok ? {} : { detail }) });
  if (!ok) failures++;
};

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-User-Id': ownerId, Connection: 'close' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

const pause = async (ms: number): Promise<void> =>
  new Promise((r) => {
    setTimeout(r, ms);
  });

async function waitFor<T>(what: string, probe: () => Promise<T | null | false | undefined>, ms = 30_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await probe();
    if (value) return value;
    await pause(200);
  }
  console.log(`  (timed out waiting for ${what})`);
  return null;
}

const FIND = `
  window.__name = (f) => f;
  window.__find = (sel) => {
    const walk = (root) => {
      const hit = root.querySelector(sel);
      if (hit) return hit;
      for (const el of root.querySelectorAll('*')) {
        const inner = el.shadowRoot ? walk(el.shadowRoot) : null;
        if (inner) return inner;
      }
      return null;
    };
    return walk(document);
  };
  window.__paths = () => {
    const out = [];
    const walk = (root) => {
      for (const p of root.querySelectorAll('path')) out.push(p.getAttribute('d') || '');
      for (const el of root.querySelectorAll('*')) {
        if (el.shadowRoot) walk(el.shadowRoot);
        if (el.tagName === 'IFRAME') { try { if (el.contentDocument) walk(el.contentDocument); } catch (e) {} }
      }
    };
    walk(document);
    return out;
  };
  // Every worker the page starts, and each message that asks for an SVG file's details.
  window.__workers = [];
  window.__svgAsked = 0;
  const RealWorker = window.Worker;
  window.Worker = class extends RealWorker {
    constructor(url, options) {
      super(url, options);
      window.__workers.push(String(url));
    }
    postMessage(message, transfer) {
      if (message && message.type === 'svgDetails') window.__svgAsked += 1;
      return super.postMessage(message, transfer);
    }
  };
  // Long tasks on the page (50 ms and up), with when they happened.
  window.__longTasks = [];
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__longTasks.push(Math.round(entry.duration));
    }).observe({ entryTypes: ['longtask'] });
  } catch (e) {}
`;

const WV = `window.__find('workspace-view')`;
const PANE = `${WV}.shadowRoot.querySelector('code-editor-pane')`;
const TREE = `window.__find('file-tree').shadowRoot`;
const VIEW = `${PANE}.shadowRoot.querySelector('svg-file-view')`;

async function click(page: Page, root: string, selector: string): Promise<void> {
  const at = (await page.evaluate(`(() => {
    const el = (${root}).querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)) as { x: number; y: number } | null;
  if (!at) throw new Error(`nothing at ${selector}`);
  await page.mouse.click(at.x, at.y);
  await pause(400);
}

/** The editor's text replaced as typing would (a change the workspace hears), the cursor at its end. */
async function setText(page: Page, text: string): Promise<void> {
  await page.evaluate(`(() => {
    const view = ${PANE}._editor;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: ${JSON.stringify(text)} },
      selection: { anchor: ${text.length} },
      userEvent: 'input.type',
    });
    view.focus();
  })()`);
}

const panelText = async (page: Page): Promise<string> =>
  (await page.evaluate(`(() => {
    const panel = ${WV}.shadowRoot.querySelector('error-panel');
    if (!panel || !panel.classList.contains('visible')) return '';
    // Everything it says, but its styles: a message's words sit beside its "Line 6" link, in one element.
    return [...panel.shadowRoot.children]
      .filter((n) => n.tagName !== 'STYLE')
      .map((n) => n.textContent)
      .join(' ')
      .replace(/\\s+/g, ' ')
      .trim();
  })()`)) as string;

const viewText = async (page: Page, selector: string): Promise<string[]> =>
  (await page.evaluate(
    `[...(${VIEW}).shadowRoot.querySelectorAll(${JSON.stringify(selector)})].map((el) => el.textContent.replace(/\\s+/g, ' ').trim())`,
  )) as string[];

const toastText = async (page: Page): Promise<string> =>
  (await page.evaluate(`(() => {
    const toast = window.__find('app-toast');
    return toast ? (toast.shadowRoot ?? toast).textContent.replace(/\\s+/g, ' ').trim() : '';
  })()`)) as string;

const made: string[] = [];
const shots: string[] = [];

async function run(theme: 'light' | 'dark', full: boolean): Promise<void> {
  const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1320, height: 860 } });
  try {
    const page = await browser.newPage();
    page.on('dialog', (d) => void d.accept());
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    await page.evaluateOnNewDocument(FIND);
    await page.evaluateOnNewDocument(
      (key: string, value: string, t: string) => {
        localStorage.setItem(key, value);
        localStorage.setItem('pathogen-theme', t);
      },
      ANON_KEY,
      ownerId,
      theme,
    );
    const shot = async (name: string): Promise<void> => {
      await page.screenshot({ path: join(SHOTS, `${name}-${theme}.png`) });
      shots.push(`${name}-${theme}.png`);
    };

    const created = await api('POST', '/workspace', {
      name: 'Mounting plate',
      files: { 'main.pathogen': { text: MAIN }, 'art/plate.svg': { text: PLATE } },
      entryPoints: ['main.pathogen'],
    });
    const id = created.id as string;
    made.push(id);
    await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitFor('the editor', async () => page.evaluate(`!!(window.__find && ${WV} && ${PANE} && ${PANE}._editor)`));
    await waitFor('the files toggle', async () =>
      page.evaluate(`!!window.__find('app-breadcrumb')?.shadowRoot?.querySelector('#files-toggle')`),
    );
    const open = await page.evaluate(
      `window.__find('app-breadcrumb').shadowRoot.querySelector('#files-toggle').getAttribute('aria-pressed') === 'true'`,
    );
    if (!open) await page.evaluate(`window.__find('app-breadcrumb').shadowRoot.querySelector('#files-toggle').click()`);
    await waitFor('the tree', async () => page.evaluate(`!!${TREE}.querySelector('[data-path="art/plate.svg"]')`));

    // 1. The tree and the drawing.
    const row = (await page.evaluate(`(() => {
      const row = ${TREE}.querySelector('.row.file[data-path="art/plate.svg"]');
      return { classes: row.className, icon: row.querySelector('.icon').innerHTML.includes('M5 18C5 8 19 16 19 6') };
    })()`)) as { classes: string; icon: boolean };
    if (full) check('the tree: art/plate.svg is an SVG file, with its own icon', /\bsvg\b/.test(row.classes) && row.icon, row);
    // The rounded rect's outline, twice (itself and its offset), and four holes: the program drew from the file.
    const drew = await waitFor('the drawing', async () => {
      const paths = (await page.evaluate('window.__paths()')) as string[];
      const all = paths.join(' ');
      return all.includes('a 8 8') && all.includes('a 4 4') ? paths.length : null;
    });
    if (full) check('the main, which imports the SVG file, draws', drew !== null, await panelText(page));
    if (full) check('no error panel', (await panelText(page)) === '', await panelText(page));
    await pause(3000);

    // 2. The SVG view.
    await click(page, TREE, '.row.file[data-path="art/plate.svg"]');
    await waitFor('the SVG view', async () =>
      page.evaluate(`!!(${VIEW}) && !(${VIEW}).hidden && (${VIEW}).shadowRoot.querySelectorAll('.chip').length > 0`),
    );
    if (full) {
      check('the SVG view shows in the editor’s place', (await page.evaluate(`(${PANE}).shadowRoot.querySelector('#editor-container').hidden`)) === true);
      check('its kind line', (await viewText(page, '.kind'))[0] === 'SVG file · 678 B · can’t be edited here', await viewText(page, '.kind'));
      const facts = await viewText(page, 'dl.facts dd');
      check('its size, viewBox and shapes (mockup 1a)', JSON.stringify(facts) === JSON.stringify(['210mm × 120mm', '0 0 210 120', '7: 1 rect, 5 circles, 1 path']), facts);
      check('the import line', (await viewText(page, '.code'))[0] === 'import plate from "./art/plate.svg";', await viewText(page, '.code'));
      const chips = await viewText(page, '.chip');
      check(
        'each id and class as a selector, with what it is (mockup 1a)',
        JSON.stringify(chips) === JSON.stringify(['#cuts group · 5 shapes', '#outline rect', '#logo group · 2 shapes', '#mark path', '#hub circle', '.hole 4 circles']),
        chips,
      );
      const picture = (await page.evaluate(`(() => {
        const img = (${VIEW}).shadowRoot.querySelector('.picture img');
        return img ? { src: img.src.slice(0, 5), drawn: img.naturalWidth > 0 } : null;
      })()`)) as { src: string; drawn: boolean } | null;
      check('the picture is an image of the file, and it drew', picture?.src === 'blob:' && picture.drawn, picture);
      check('the file’s text, every line', (await page.evaluate(`(${VIEW}).shadowRoot.querySelectorAll('.source .line').length`)) === 14);
      const tab = (await page.evaluate(`(() => {
        const tab = window.__find('editor-tabs').shadowRoot.querySelector('.tab[data-path="art/plate.svg"]');
        return tab ? { classes: tab.className, label: tab.querySelector('.label').textContent } : null;
      })()`)) as { classes: string; label: string } | null;
      check('its tab keeps its extension and has its icon', !!tab && /\bsvg\b/.test(tab.classes) && tab.label === 'plate.svg', tab);
      // The tab bar's copy button copies the file's text (the editor holds none of it: the code review, step 6).
      const copied = (await page.evaluate(`(async () => {
        const texts = [];
        const real = navigator.clipboard.writeText.bind(navigator.clipboard);
        navigator.clipboard.writeText = async (text) => { texts.push(text); };
        window.__find('editor-tabs').shadowRoot.querySelector('.copy-cell .copy').click();
        await new Promise((r) => setTimeout(r, 300));
        navigator.clipboard.writeText = real;
        return texts;
      })()`)) as string[];
      check('the tab bar’s copy button copies the file’s text', copied.length === 1 && copied[0] === PLATE, copied.map((t) => t.length));
      // Typing does nothing: the editor holds no file.
      await page.keyboard.type('zzz');
      const stored = (await api('GET', `/workspace/${id}`)).files as Record<string, { text?: string }>;
      check('typing changes nothing: the file is as it was', stored['art/plate.svg'].text === PLATE);
      const svgAsked = (await page.evaluate('window.__svgAsked')) as number;
      check('its details came from a worker', svgAsked >= 1, svgAsked);
    }
    await shot('1a-svg-view');

    // 3. Back in the main.
    await click(page, TREE, '.row.file[data-path="main.pathogen"]');
    await waitFor('main in the editor', async () => page.evaluate(`${PANE}._editor.state.doc.toString() === ${JSON.stringify(MAIN)}`));
    // 2a: typing `#` inside querySelector("…").
    await setText(page, MAIN_TYPING);
    await page.keyboard.type('#');
    const options = await waitFor('the completion list', async () => {
      const rows = (await page.evaluate(
        `[...(${PANE}).shadowRoot.querySelectorAll('.cm-tooltip-autocomplete li')].map((li) => (li.querySelector('.cm-completionLabel')?.textContent ?? '') + ' ' + (li.querySelector('.cm-completionDetail')?.textContent ?? '').trim())`,
      )) as string[];
      return rows.length > 0 ? rows : null;
    }, 8000);
    if (full) {
      check(
        'completion inside querySelector("#…") lists the file’s ids, in its order, with what each is (mockup 2a)',
        JSON.stringify(options) === JSON.stringify(['#cuts group · 5 shapes', '#outline rect', '#logo group · 2 shapes', '#mark path', '#hub circle']),
        options,
      );
    }
    await shot('2a-selector-completion');
    await page.keyboard.press('Escape');

    // 2b: hover on the import's name.
    await setText(page, MAIN);
    await pause(1500);
    const at = (await page.evaluate(`(() => {
      const view = ${PANE}._editor;
      const pos = view.state.doc.toString().indexOf('import plate') + 9;
      const c = view.coordsAtPos(pos);
      return { x: c.left + 2, y: (c.top + c.bottom) / 2 };
    })()`)) as { x: number; y: number };
    await page.mouse.move(at.x - 30, at.y + 40);
    await page.mouse.move(at.x, at.y, { steps: 6 });
    const hover = await waitFor('the hover', async () =>
      page.evaluate(`(() => {
        const tip = (${PANE}).shadowRoot.querySelector('.cm-tooltip-hover, .cm-tooltip.cm-tooltip-hover');
        return tip ? tip.textContent.replace(/\\s+/g, ' ').trim() : null;
      })()`),
    8000);
    if (full) check('hover on the import’s name says what the file holds (mockup 2b)', typeof hover === 'string' && hover.includes('art/plate.svg · viewBox 0 0 210 120 · 7 shapes · ids: cuts, outline, logo, mark, hub'), hover);
    await shot('2b-hover');
    await page.mouse.move(900, 500);

    // 2c: a misspelled id.
    await setText(page, MAIN_TYPO);
    const said = await waitFor('the error', async () => {
      const text = await panelText(page);
      return text.includes('matched nothing') ? text : null;
    });
    if (full) check(
      'a misspelled id stops the program with the selector’s message (mockup 2c)',
      typeof said === 'string' && said.includes('querySelector("#outlne") matched nothing in art/plate.svg, so there\'s no element to read. Did you mean #outline?'),
      said,
    );
    await shot('2c-no-match');
    await setText(page, MAIN);
    await waitFor('the drawing again', async () => (await panelText(page)) === '');

    // 4. An upload: one that isn't SVG, one too large, one good.
    const input = await page.evaluateHandle(`${TREE}.querySelector('input.pick-files')`);
    await (input as unknown as { uploadFile: (...paths: string[]) => Promise<void> }).uploadFile(
      join(UPLOADS, 'badge.svg'),
      join(UPLOADS, 'notes.svg'),
      join(UPLOADS, 'map.svg'),
    );
    const toast = await waitFor('the toast', async () => {
      const text = await toastText(page);
      return text.includes('Not added') ? text : null;
    });
    if (full) {
      check('the upload says what came in', typeof toast === 'string' && toast.includes('Added badge.svg'), toast);
      check('a file that isn’t SVG is left out, in the docs’ words', typeof toast === 'string' && toast.includes('notes.svg isn’t an SVG file: its first element is <html>, not <svg>.') || (typeof toast === 'string' && toast.includes("notes.svg isn't an SVG file: its first element is <html>, not <svg>.")), toast);
      check('one over 5 MB is left out, in the docs’ words', typeof toast === 'string' && toast.includes('map.svg: 8.2 MB, more than the 5 MB an SVG file can be in a workspace.'), toast);
      const badgeRow = (await page.evaluate(`${TREE}.querySelector('.row.file[data-path="badge.svg"]')?.className ?? ''`)) as string;
      check('the new file is in the tree as an SVG file', /\bsvg\b/.test(badgeRow), badgeRow);
    }
    await shot('3a-upload-message');
    if (full) {
      // Saved: the server holds it, as text, and the program list is as it was.
      const saved = await waitFor('the save', async () => {
        const now = await api('GET', `/workspace/${id}`);
        const files = now.files as Record<string, { text?: string }>;
        return files['badge.svg'] ? now : null;
      }, 60_000);
      check('saved: the server holds the uploaded SVG file', saved !== null);
      check('and it is not a program', JSON.stringify(saved?.entryPoints) === JSON.stringify(['main.pathogen']), saved?.entryPoints);
    }

    // 5. Replace: the badge uploaded above (at the top of the workspace), drawn by the main, then
    //    uploaded again with another radius. The preview redraws from the new file.
    if (full) {
      await click(page, TREE, '.row.file[data-path="main.pathogen"]');
      await waitFor('main in the editor', async () => page.evaluate(`${PANE}._editor.state.doc.toString() === ${JSON.stringify(MAIN)}`));
      await setText(page, MAIN_BADGE);
      const first = await waitFor('the badge drawn', async () =>
        ((await page.evaluate('window.__paths()')) as string[]).join(' ').includes('a 18 18'),
      );
      check('a program that imports the uploaded file draws it', first === true, await panelText(page));
      const again = await page.evaluateHandle(`${TREE}.querySelector('input.pick-files')`);
      await (again as unknown as { uploadFile: (...paths: string[]) => Promise<void> }).uploadFile(join(UPLOADS, 'v2', 'badge.svg'));
      // The question sits beside the taken name's row, in a prompt of its own (components/clash-prompt.ts).
      const PROMPT = `${TREE}.querySelector('clash-prompt').shadowRoot`;
      const asked = await waitFor('the question about the taken name', async () =>
        page.evaluate(`(() => {
          const box = ${PROMPT}.querySelector('[role="alertdialog"]');
          return box ? box.textContent.replace(/\\s+/g, ' ').trim() : null;
        })()`),
      10_000);
      check('a file of the same name asks what to do', typeof asked === 'string' && asked.includes('Replace'), asked);
      if (asked) {
        await page.evaluate(`${PROMPT}.querySelector('button[data-choice="replace"]').click()`);
        const redrawn = await waitFor('the redraw', async () => {
          const all = ((await page.evaluate('window.__paths()')) as string[]).join(' ');
          return all.includes('a 9 9') && !all.includes('a 18 18');
        }, 20_000);
        check('Replace redraws the program that imports the file', redrawn === true, await panelText(page));
      }
    }

    // 6. The page's own work.
    if (full) {
      const longTasks = (await page.evaluate('window.__longTasks')) as number[];
      const workers = (await page.evaluate('window.__workers')) as string[];
      check('workers did the reading', workers.length >= 2, workers);
      console.log(`  long tasks on the page (ms): ${JSON.stringify(longTasks)}`);
      check('no page errors', pageErrors.length === 0, pageErrors);
    }
    await page.waitForNetworkIdle({ idleTime: 500, timeout: 15_000 }).catch(() => undefined);
    await page.goto('about:blank').catch(() => undefined);
  } finally {
    await browser.close();
  }
}

mkdirSync(SHOTS, { recursive: true });
mkdirSync(join(UPLOADS, 'v2'), { recursive: true });
writeFileSync(
  join(UPLOADS, 'v2', 'badge.svg'),
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle id="rim" cx="20" cy="20" r="9"/></svg>\n',
);
writeFileSync(
  join(UPLOADS, 'badge.svg'),
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle id="rim" cx="20" cy="20" r="18"/></svg>\n',
);
writeFileSync(join(UPLOADS, 'notes.svg'), '<html>\n  <body>Notes about the plate</body>\n</html>\n');
writeFileSync(
  join(UPLOADS, 'map.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg"><title>${'x'.repeat(Math.round(8.15 * 1024 * 1024))}</title></svg>\n`,
);

try {
  await run('light', true);
  await run('dark', false);
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
}
writeFileSync(join(here, 'verify-step6-results.json'), `${JSON.stringify({ results, shots }, null, 2)}\n`);
console.log(`\n${results.length - failures} of ${results.length} checks passed; ${shots.length} screens in ${SHOTS}`);
if (failures > 0) process.exitCode = 1;
