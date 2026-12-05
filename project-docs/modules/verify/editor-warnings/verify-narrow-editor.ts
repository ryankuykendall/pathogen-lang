// The editor's boxes in a narrow editor (note 131; the code review's item 8).
// The hover box, the completion list and signature help now keep to the
// editor's width (playground/utils/cm-tooltip-space.ts). This checks that
// none of them is lost or cut off when the editor is narrow: a 1024 px
// window with the tree and the Console open, and a phone's width.
//
//   npm run dev:stack   (built with npm run build:website:dev)
//   npx tsx project-docs/modules/verify/editor-warnings/verify-narrow-editor.ts
//
// For each width: the completion list after `gear.`, signature help inside
// `circle(`, and the hover box on an underlined key. Each must be shown, with
// its left edge on the screen, and inside the editor when it fits there.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const here = dirname(fileURLToPath(import.meta.url));
const SHOTS = join(here, 'screens');
mkdirSync(SHOTS, { recursive: true });
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

const GEARS_JSON = `[
  { "name": "drive", "x": 55, "y": 50, "radius": 40, "teeth": 12 },
  { "name": "idler", "x": 120, "y": 50, "radius": 24, "teeth": 8 }
]
`;
const HEAD = `import gears from "./data/gears.json";

define ViewBox(0, 0, 200, 100);

for (gear in gears) {
  log(gear.name, gear.radus);
`;
const MAIN = `${HEAD}  circle(gear.x, gear.y, gear.radius);
}
`;

const INIT = `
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
`;
const PANE = `window.__find('code-editor-pane')`;
const toggle = (id: string): string => `window.__find('app-breadcrumb').shadowRoot.querySelector('#${id}')`;

const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-User-Id': ownerId, Connection: 'close' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text}`);
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

const results: { width: number; check: string; ok: boolean; detail?: unknown }[] = [];
function check(width: number, name: string, ok: boolean, detail?: unknown): void {
  results.push({ width, check: name, ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} [${width} px] ${name}  ${JSON.stringify(detail)}`);
}

interface Box {
  shown: boolean;
  left: number;
  right: number;
  width: number;
  editorLeft: number;
  editorRight: number;
  window: number;
}

/** A box of the editor, by its class: where it is, and where the editor and the window end. */
async function box(page: Page, selector: string): Promise<Box | null> {
  const read = async (): Promise<Box | null> =>
    (await page.evaluate(`(() => {
      const view = ${PANE}._editor;
      const tip = view.dom.querySelector(${JSON.stringify(selector)});
      if (!tip) return null;
      const outer = tip.closest('.cm-tooltip') || tip;
      const r = outer.getBoundingClientRect();
      const e = view.dom.getBoundingClientRect();
      const style = getComputedStyle(outer);
      return {
        shown: r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && style.display !== 'none',
        left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width),
        editorLeft: Math.round(e.left), editorRight: Math.round(e.right), window: window.innerWidth,
      };
    })()`)) as Box | null;
  for (let i = 0; i < 40; i++) {
    const found = await read();
    if (found?.shown) {
      // CodeMirror places a box a frame after it makes it.
      await pause(300);
      return read();
    }
    await pause(150);
  }
  return null;
}

/** Shown, its left edge on the screen and not before the editor's, and inside the editor when it's no wider than it. */
function placed(b: Box | null): boolean {
  if (!b || !b.shown) return false;
  const fits = b.width <= b.editorRight - b.editorLeft;
  const inside = b.left >= b.editorLeft - 3 && b.right <= b.editorRight + 3;
  return b.left >= 0 && b.left >= b.editorLeft - 3 && (!fits || inside);
}

/** The editor's text set, the cursor at its end, then `last` typed as a person types it. */
async function typeAfter(page: Page, text: string, last: string): Promise<void> {
  await page.evaluate(`(() => {
    const view = ${PANE}._editor;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: ${JSON.stringify(text)} }, selection: { anchor: ${text.length} } });
    view.focus();
  })()`);
  await pause(300);
  await page.keyboard.type(last);
}

const browser = await puppeteer.launch({ headless: true });
const made: string[] = [];
const shots: string[] = [];
try {
  for (const [width, height, panes] of [
    [1024, 768, true],
    [390, 800, false],
  ] as const) {
    // A workspace of its own: the typing below is saved, and the next width must start from the program as written.
    const created = await api('POST', '/workspace', {
      name: 'Gear train',
      files: { 'main.pathogen': { text: MAIN }, 'data/gears.json': { text: GEARS_JSON } },
      entryPoints: ['main.pathogen'],
    });
    made.push(created.id as string);
    const page = await browser.newPage();
    await page.setViewport({ width, height });
    page.on('dialog', (d) => void d.accept());
    await page.evaluateOnNewDocument(INIT);
    await page.evaluateOnNewDocument(
      `try { localStorage.setItem('pathogen-lang:userId', ${JSON.stringify(ownerId)}); localStorage.setItem('pathogen-theme', 'light'); } catch (e) {}`,
    );
    await page.goto(`${PAGES_URL}/workspace/${created.id as string}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    for (let i = 0; i < 100; i++) {
      if (await page.evaluate(`!!(window.__find && ${PANE} && ${PANE}._editor)`).catch(() => false)) break;
      await pause(200);
    }
    if (panes) {
      for (const button of ['files-toggle', 'console-toggle']) {
        const there = await page.evaluate(`!!${toggle(button)}`);
        if (!there) continue;
        const pressed = await page.evaluate(`${toggle(button)}.getAttribute('aria-pressed') === 'true'`);
        if (!pressed) await page.evaluate(`${toggle(button)}.click()`);
        await pause(300);
      }
    }
    await pause(3500);
    const editor = (await page.evaluate(`(() => { const r = ${PANE}._editor.dom.getBoundingClientRect(); return Math.round(r.width); })()`)) as number;
    console.log(`-- ${width} px window: the editor is ${editor} px wide`);

    // The hover box on the underlined key.
    const at = (await page.evaluate(`(() => {
      const el = ${PANE}._editor.dom.querySelector('.cm-warning-char');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`)) as { x: number; y: number } | null;
    if (at) {
      await page.mouse.move(at.x - 30, at.y + 50);
      await page.mouse.move(at.x - 2, at.y, { steps: 3 });
      await page.mouse.move(at.x, at.y, { steps: 3 });
    }
    const hover = await box(page, '.cm-tooltip-hover .cm-hover-tooltip');
    check(width, 'the hover box on the underlined key is shown, on the screen', placed(hover), hover);
    await page.screenshot({ path: join(SHOTS, `narrow-${width}-hover.png`) });
    shots.push(`narrow-${width}-hover.png`);
    await page.mouse.move(5, height - 5);
    await pause(400);

    // The completion list after `gear.`
    await typeAfter(page, `${HEAD}  circle(gear`, '.');
    const list = await box(page, '.cm-tooltip-autocomplete');
    check(width, 'the completion list after gear. is shown, on the screen', placed(list), list);
    await page.screenshot({ path: join(SHOTS, `narrow-${width}-completion.png`) });
    shots.push(`narrow-${width}-completion.png`);
    await page.keyboard.press('Escape');

    // Signature help inside circle(
    await typeAfter(page, `${HEAD}  circle`, '(');
    const signature = await box(page, '.cm-signature-help');
    check(width, 'signature help inside circle( is shown, on the screen', placed(signature), signature);
    await page.screenshot({ path: join(SHOTS, `narrow-${width}-signature.png`) });
    shots.push(`narrow-${width}-signature.png`);

    await page.waitForNetworkIdle({ idleTime: 500, timeout: 15_000 }).catch(() => {});
    await page.goto('about:blank').catch(() => {});
    await page.close();
  }
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
writeFileSync(
  join(here, 'verify-narrow-editor-results.json'),
  `${JSON.stringify({ ran: new Date().toISOString(), passed: results.length - failed.length, of: results.length, shots, results }, null, 2)}\n`,
);
console.log(`\n${results.length - failed.length} of ${results.length} passed`);
if (failed.length > 0) process.exitCode = 1;
