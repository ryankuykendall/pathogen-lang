// SVG import, step 6: the plan's three gates for a large file (note 118,
// "Gates"), in the served playground against the dev API, in headless Chrome:
//
// - Reading a 5 MB file: the time in the worker, recorded; and no long task
//   over 100 ms on the page.
// - Typing in a program that imports a 5 MB SVG file: no long task over 100 ms.
// - Opening a 5 MB file's SVG view: no long task over 100 ms.
//
// The file is 5.1 MB as the playground shows sizes (5,060,000 bytes; the limit is
// 5,242,880): 76,000 paths, each with an id and a class, on 76,000 lines. A
// workspace with only a small SVG file is the
// control: what the control shows is the page's own. Long tasks are the
// page's (PerformanceObserver, 50 ms and up).
//
// A file over 1 MB shows its picture when it's asked for (svg-file-view.ts,
// PICTURE_AT_ONCE_BYTES): the browser draws an SVG image on the page's own
// thread, and 60,000 shapes held it for 150 ms. What the ask costs is
// recorded here too; it isn't a gate.
//
//   npm run dev:stack   (built with npm run build:website:dev)
//   npx tsx project-docs/modules/verify/svg-import/verify-step6-gates.ts
//
// RUNS=1 runs each file once. PROFILE=1 prints what the click that opens the
// view is made of. WITHOUT_PICTURE=1 leaves every picture out.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const here = dirname(fileURLToPath(import.meta.url));
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ANON_KEY = 'pathogen-lang:userId';
const RUNS = Number(process.env.RUNS ?? 3);
const SCREENS = join(here, 'step6-screens');
/** Where PROFILE=1 keeps the browser's trace of the click: scratch, not kept. */
const TRACE = join(here, '..', '..', '..', '..', 'tmp', 'svg', 'view-trace.json');
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

const SVG = 'xmlns="http://www.w3.org/2000/svg"';
const SHAPES = 76_000;
const big = `<svg ${SVG} viewBox="0 0 600 600">\n<g id="all">\n${Array.from(
  { length: SHAPES },
  (_, i) => `<path id="shape-${i}" class="cut layer-${i % 40}" d="M${i % 600} ${Math.floor(i / 600)}l1 1l-1 1z"/>`,
).join('\n')}\n</g>\n</svg>\n`;
const small = `<svg ${SVG} viewBox="0 0 600 600">\n<g id="all">\n<path id="shape-0" class="cut" d="M0 0l1 1l-1 1z"/>\n</g>\n</svg>\n`;
const MAIN = `// Typing here.
import art from "./art/big.svg";

define ViewBox(0, 0, 600, 100);
let first = art.querySelector("#shape-0");
first.toPathBlock().drawTo(0, 0);
`;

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

async function waitFor<T>(what: string, probe: () => Promise<T | null | false | undefined>, ms = 60_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await probe();
    if (value) return value;
    await pause(200);
  }
  console.log(`  (timed out waiting for ${what})`);
  return null;
}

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
  window.__paths = () => {
    let n = 0;
    const walk = (root) => {
      n += root.querySelectorAll('path').length;
      for (const el of root.querySelectorAll('*')) {
        if (el.shadowRoot) walk(el.shadowRoot);
        if (el.tagName === 'IFRAME') { try { if (el.contentDocument) walk(el.contentDocument); } catch (e) {} }
      }
    };
    walk(document);
    return n;
  };
  // Each request for an SVG file's details: when it went to the worker and when its answer came.
  window.__svgReads = [];
  window.__svgAskedAt = [];
  const RealWorker = window.Worker;
  window.Worker = class extends RealWorker {
    constructor(url, options) {
      super(url, options);
      const sent = new Map();
      this.addEventListener('message', (event) => {
        const data = event.data;
        if (data && data.type === 'svgDetails' && sent.has(data.id)) {
          window.__svgReads.push(Math.round(performance.now() - sent.get(data.id)));
        }
      });
      this.__sent = sent;
    }
    postMessage(message, transfer) {
      if (message && message.type === 'svgDetails') {
        this.__sent.set(message.id, performance.now());
        window.__svgAskedAt.push(Math.round(performance.now()));
      }
      return super.postMessage(message, transfer);
    }
  };
  window.__longTasks = [];
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) window.__longTasks.push({ at: Math.round(entry.startTime), ms: Math.round(entry.duration) });
    }).observe({ entryTypes: ['longtask'] });
  } catch (e) {}
`;

const WV = `window.__find('workspace-view')`;
const PANE = `${WV}.shadowRoot.querySelector('code-editor-pane')`;
const TREE = `window.__find('file-tree').shadowRoot`;
const VIEW = `${PANE}.shadowRoot.querySelector('svg-file-view')`;

interface Run {
  /** The worker's answer to the page's first ask about the file, in ms. */
  read: number[];
  /** Long tasks while the page loaded and first drew. */
  load: number[];
  typing: number[];
  view: number[];
  /** From the click on the file to its view drawn, in ms. */
  viewOpened: number;
  /** Each time the view wrote itself, in ms (those of 1 ms and up). */
  draws: number[];
  /** Whether the view opened with its picture, or with the button that asks for it. */
  pictureAtOnce: boolean;
  /** Long tasks after "Show the picture": the browser drawing the file. Recorded, not a gate. */
  askedPicture: number[];
  /** When each of the load's long tasks began, in ms from the page's start. */
  loadTasksAt: number[];
  /** When the page first asked a worker about the SVG file, in ms from the page's start. */
  fileFirstAskedAt: number | null;
}

async function click(page: Page, selector: string): Promise<void> {
  const at = (await page.evaluate(`(() => {
    const el = (${TREE}).querySelector(${JSON.stringify(selector)});
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)) as { x: number; y: number };
  await page.mouse.click(at.x, at.y);
}

/** `shots`: also keep the large file's view as screens, in that theme (4a as it opens, 4b with its picture asked for). */
async function measure(file: string, made: string[], shots?: 'light' | 'dark'): Promise<Run> {
  const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1320, height: 860 } });
  try {
    const page = await browser.newPage();
    page.on('dialog', (d) => void d.accept());
    await page.evaluateOnNewDocument(INIT);
    await page.evaluateOnNewDocument(
      (key: string, value: string, theme: string) => {
        localStorage.setItem(key, value);
        localStorage.setItem('pathogen-theme', theme);
      },
      ANON_KEY,
      ownerId,
      shots ?? 'light',
    );
    const created = await api('POST', '/workspace', {
      name: 'Large SVG file',
      files: { 'main.pathogen': { text: MAIN } },
      entryPoints: ['main.pathogen'],
    });
    const id = created.id as string;
    made.push(id);
    // The large file goes up by itself, then the save names it: as the playground sends a large file.
    const stored = await fetch(`${DEV_API}/workspace/${id}/file`, {
      method: 'PUT',
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-User-Id': ownerId },
      body: file,
    });
    const { sha256 } = (await stored.json()) as { sha256?: string };
    if (!stored.ok || !sha256) throw new Error(`the file wasn't stored (${stored.status}): is it over the limit?`);
    await api('PUT', `/workspace/${id}`, {
      files: { 'main.pathogen': { text: MAIN }, 'art/big.svg': { sha256 } },
      entryPoints: ['main.pathogen'],
    });

    await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await waitFor('the editor', async () => page.evaluate(`!!(window.__find && ${WV} && ${PANE} && ${PANE}._editor)`));
    await waitFor('the files toggle', async () =>
      page.evaluate(`!!window.__find('app-breadcrumb')?.shadowRoot?.querySelector('#files-toggle')`),
    );
    const open = await page.evaluate(
      `window.__find('app-breadcrumb').shadowRoot.querySelector('#files-toggle').getAttribute('aria-pressed') === 'true'`,
    );
    if (!open) await page.evaluate(`window.__find('app-breadcrumb').shadowRoot.querySelector('#files-toggle').click()`);
    await waitFor('the tree', async () => page.evaluate(`!!${TREE}.querySelector('[data-path="art/big.svg"]')`));
    await waitFor('the drawing', async () => ((await page.evaluate('window.__paths()')) as number) > 0);
    await waitFor('the file’s details', async () => ((await page.evaluate('window.__svgReads.length')) as number) > 0);
    await pause(3000);
    // Each time the view writes itself, and how long that took: what a long task is made of.
    // WITHOUT_PICTURE=1 leaves the <img> out, to tell the browser's drawing of the file from the view's own work.
    await page.evaluate(`(() => {
      const proto = customElements.get('svg-file-view').prototype;
      const draw = proto._draw;
      window.__draws = [];
      proto._draw = function () {
        const start = performance.now();
        draw.call(this);
        const ms = Math.round(performance.now() - start);
        if (ms > 0) window.__draws.push(ms);
      };
      if (${JSON.stringify(process.env.WITHOUT_PICTURE === '1')}) proto._picture = () => null;
    })()`);
    const tasks = async (): Promise<{ at: number; ms: number }[]> =>
      (await page.evaluate('window.__longTasks')) as { at: number; ms: number }[];
    const now = async (): Promise<number> => (await page.evaluate('performance.now()')) as number;
    const loadEnd = await now();

    // Typing: three bursts of ten keys in the program's comment, 100 ms apart, with pauses that let it redraw.
    await page.evaluate(`(() => {
      const view = ${PANE}._editor;
      view.dispatch({ selection: { anchor: view.state.doc.line(1).to } });
      view.focus();
    })()`);
    for (let burst = 0; burst < 3; burst++) {
      for (let key = 0; key < 10; key++) {
        await page.keyboard.type('x');
        await pause(100);
      }
      await pause(1500);
    }
    await pause(1500);
    const typingEnd = await now();

    // The SVG view. PROFILE=1 records what the page does from the click: the browser's own
    // work by kind (a trace) and the script's by function (a CPU profile), longest first.
    const profiling = process.env.PROFILE === '1';
    const cdp = profiling ? await page.createCDPSession() : null;
    if (cdp) {
      await page.tracing.start({ path: TRACE, categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] });
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
      await cdp.send('Profiler.start');
    }
    const clicked = await now();
    await click(page, '.row.file[data-path="art/big.svg"]');
    await waitFor('the SVG view', async () =>
      page.evaluate(`!!(${VIEW}) && !(${VIEW}).hidden && (${VIEW}).shadowRoot.querySelectorAll('.chip').length > 0`),
    );
    const drawn = await now();
    const pictureDrawn = async (): Promise<boolean> =>
      (await page.evaluate(
        `(() => { const img = (${VIEW}).shadowRoot.querySelector('.picture img'); return !!img && img.complete; })()`,
      )) as boolean;
    const asks = (await page.evaluate(`!!(${VIEW}).shadowRoot.querySelector('button.show-picture')`)) as boolean;
    // The picture's own drawing, which the browser does after the view is on the page.
    if (!asks && process.env.WITHOUT_PICTURE !== '1') await waitFor('the picture', pictureDrawn);
    await pause(2500);
    const viewEnd = await now();
    if (shots) await page.screenshot({ path: join(SCREENS, `4a-large-file-${shots}.png`) });
    if (asks) {
      await page.evaluate(`(${VIEW}).shadowRoot.querySelector('button.show-picture').click()`);
      await waitFor('the picture, asked for', pictureDrawn);
      await pause(2500);
      if (shots) await page.screenshot({ path: join(SCREENS, `4b-large-file-picture-${shots}.png`) });
    }
    if (cdp) {
      const { profile } = await cdp.send('Profiler.stop');
      await page.tracing.stop();
      const self = new Map<number, number>();
      (profile.samples ?? []).forEach((node, i) => self.set(node, (self.get(node) ?? 0) + (profile.timeDeltas?.[i] ?? 0)));
      const byFunction = new Map<string, number>();
      for (const node of profile.nodes) {
        const { functionName, url, lineNumber } = node.callFrame;
        const where = `${functionName || '(anonymous)'} ${url.slice(url.lastIndexOf('/') + 1)}:${lineNumber + 1}`;
        byFunction.set(where, (byFunction.get(where) ?? 0) + (self.get(node.id) ?? 0) / 1000);
      }
      console.log('  script, by function (ms of its own):');
      for (const [where, ms] of [...byFunction].sort((a, b) => b[1] - a[1]).slice(0, 25)) {
        if (ms >= 2) console.log(`    ${ms.toFixed(1).padStart(7)}  ${where}`);
      }
      // The same as a tree of calls: each with all it calls, 4 ms and up.
      const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
      const whole = (id: number): number =>
        (self.get(id) ?? 0) / 1000 + (nodes.get(id)!.children ?? []).reduce((sum, child) => sum + whole(child), 0);
      const show = (id: number, depth: number): void => {
        const node = nodes.get(id)!;
        const ms = whole(id);
        const { functionName, url, lineNumber } = node.callFrame;
        if (functionName === '(idle)' || functionName === '(program)' || ms < 4) return;
        if (functionName !== '(root)') {
          console.log(`    ${ms.toFixed(1).padStart(7)}  ${'  '.repeat(depth)}${functionName || '(anonymous)'} ${url.slice(url.lastIndexOf('/') + 1)}:${lineNumber + 1}`);
        }
        for (const child of node.children ?? []) show(child, functionName === '(root)' ? 0 : depth + 1);
      };
      console.log('  script, as calls (ms with all each calls):');
      show(profile.nodes[0].id, 0);
      const trace = JSON.parse(readFileSync(TRACE, 'utf8')) as {
        traceEvents: { name: string; ph: string; dur?: number; ts: number; args?: { data?: Record<string, unknown> } }[];
      };
      console.log('  the browser, by event (ms, 4 and up):');
      const events = trace.traceEvents.filter((e) => e.ph === 'X' && (e.dur ?? 0) >= 4000).sort((a, b) => a.ts - b.ts);
      const first = events[0]?.ts ?? 0;
      for (const e of events) {
        const data = e.args?.data ?? {};
        const about = [data.functionName, data.type, data.url, data.timerId].filter((v) => v !== undefined && v !== '').join(' ');
        console.log(`    +${((e.ts - first) / 1000).toFixed(0).padStart(5)}  ${((e.dur ?? 0) / 1000).toFixed(1).padStart(7)}  ${e.name} ${String(about).slice(0, 110)}`);
      }
    }
    const all = await tasks();
    const within = (from: number, to: number): number[] => all.filter((t) => t.at >= from && t.at < to).map((t) => t.ms);
    const run: Run = {
      read: (await page.evaluate('window.__svgReads')) as number[],
      load: within(0, loadEnd),
      typing: within(loadEnd, typingEnd),
      view: within(typingEnd, viewEnd),
      viewOpened: Math.round(drawn - clicked),
      draws: (await page.evaluate('window.__draws')) as number[],
      pictureAtOnce: !asks,
      askedPicture: within(viewEnd, Infinity),
      // When the load's long tasks began, and when the page first asked a worker about the file: a task
      // that began before the file was on the page can't be the file's.
      loadTasksAt: all.filter((t) => t.at < loadEnd).map((t) => t.at),
      fileFirstAskedAt: ((await page.evaluate('window.__svgAskedAt')) as number[])[0] ?? null,
    };
    await page.waitForNetworkIdle({ idleTime: 500, timeout: 15_000 }).catch(() => undefined);
    await page.goto('about:blank').catch(() => undefined);
    return run;
  } finally {
    await browser.close();
  }
}

const made: string[] = [];
const runs: { file: string; bytes: number; runs: Run[] }[] = [];
try {
  for (const [name, file] of [
    // In the units the playground shows a file's size in (1 MB = 1,000,000 bytes).
    [`a ${(Buffer.byteLength(big) / 1e6).toFixed(1)} MB file of ${SHAPES.toLocaleString('en-US')} shapes`, big],
    ['the control: a small file', small],
  ] as const) {
    const each: Run[] = [];
    for (let i = 0; i < RUNS; i++) {
      const run = await measure(file, made, file === big && i === 0 ? 'light' : undefined);
      console.log(`${name}, run ${i + 1}: ${JSON.stringify(run)}`);
      each.push(run);
    }
    runs.push({ file: name, bytes: Buffer.byteLength(file), runs: each });
  }
  // The large file's screens in the dark theme: not a measurement.
  if (process.env.PROFILE !== '1') await measure(big, made, 'dark');
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
}

const worst = (tasks: number[][]): number => Math.max(0, ...tasks.flat());
const summary = runs.map((r) => ({
  file: r.file,
  megabytes: Number((r.bytes / 1e6).toFixed(2)),
  viewWroteItselfMs: r.runs.map((run) => run.draws),
  readInWorkerMs: r.runs.map((run) => run.read[0] ?? null),
  longestTaskWhileLoadingMs: worst(r.runs.map((run) => run.load)),
  longestTaskWhileTypingMs: worst(r.runs.map((run) => run.typing)),
  longestTaskOpeningTheViewMs: worst(r.runs.map((run) => run.view)),
  viewOpenedMs: r.runs.map((run) => run.viewOpened),
  pictureAtOnce: r.runs.every((run) => run.pictureAtOnce),
  longestTaskShowingThePictureWhenAskedMs: worst(r.runs.map((run) => run.askedPicture)),
}));
writeFileSync(join(here, 'verify-step6-gates-results.json'), `${JSON.stringify({ summary, runs }, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
const large = summary[0];
const failed = large.longestTaskWhileTypingMs > 100 || large.longestTaskOpeningTheViewMs > 100;
console.log(failed ? 'A GATE FAILED: a long task over 100 ms.' : 'The typing and SVG-view gates hold: no long task over 100 ms.');
if (failed) process.exitCode = 1;
