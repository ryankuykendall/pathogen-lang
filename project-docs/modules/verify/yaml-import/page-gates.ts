// YAML import, step 5: the gates measured in the real page (note 135, "Gates";
// note 136, answer 2). Run against the dev playground in Chrome:
//
//   npm run dev:stack   (built with build:website:dev)
//   npx tsx project-docs/modules/verify/yaml-import/page-gates.ts
//
// 1. The large-file size: the largest YAML file the page reads for the editors
//    (resolveModules, as workspace-modules.ts builds its graph) in under 100 ms,
//    for three shapes of file, cold (the first read in a page) and warm.
// 2. Reading a 5 MB file in the playground's worker (/dist/worker.worker.js, a
//    checkData request as the data checker sends): its time, and the worker's
//    heap at its highest, polled over the DevTools protocol while it reads.
// 3. The depth in a worker: nesting past our 100, and 100,000 deep, give our
//    message, never the engine's stack error.
// 4. Typing in a program that imports a 5 MB YAML file: long tasks on the page.
//
// It only talks to localhost, makes one throwaway workspace and deletes it.
// Writes step5-page-gates.md and step5-page-gates.json beside it.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import puppeteer from 'puppeteer';

import type { CDPSession, Page } from 'puppeteer';

const here = dirname(fileURLToPath(import.meta.url));
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const KB = 1000;
const MB = 1024 * 1024;
const pause = async (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const median = (values: number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

// ── Files of three shapes, `bytes` long ──
type Shape = 'list' | 'settings' | 'flow';
function fileOf(shape: Shape, bytes: number): string {
  const parts: string[] = [];
  let size = 0;
  for (let i = 0; size < bytes; i++) {
    const part =
      shape === 'list'
        ? `- name: part-${i}\n  x: ${i % 200}\n  y: ${(i * 7) % 100}\n  radius: ${4 + (i % 9)}\n  teeth: ${8 + (i % 5)}\n`
        : shape === 'settings'
          ? `${i % 40 === 0 ? `section-${i / 40}:\n` : ''}  key-${i}: a value of some words ${i}\n`
          : `- { name: part-${i}, size: ${i % 9}, tags: [a, b] }\n`;
    parts.push(part);
    size += part.length;
  }
  return parts.join('');
}

const ownerId = `yaml-gates-${Math.random().toString(36).slice(2, 12)}`;
async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-User-Id': ownerId, Connection: 'close' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text.slice(0, 300)}`);
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}

const FIND = `window.__find = (sel) => { const walk = (r) => { const hit = r.querySelector(sel); if (hit) return hit; for (const el of r.querySelectorAll('*')) { const inner = el.shadowRoot ? walk(el.shadowRoot) : null; if (inner) return inner; } return null; }; return walk(document); };`;

const browser = await puppeteer.launch({ headless: 'shell' });
const report: Record<string, unknown> = { date: new Date().toISOString() };

async function libraryPage(): Promise<Page> {
  const page = await browser.newPage();
  page.on('dialog', (d) => void d.accept());
  await page.evaluateOnNewDocument('window.__name = (f) => f;');
  // A small document of the site's own (same origin, for the worker), not the home page: thirty fresh
  // home pages, each with the blog's drawings, once brought the dev server down. The gate adds the
  // served bundle itself.
  await page.goto(`${PAGES_URL}/styles/theme.css`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.addScriptTag({ url: '/dist/index.global.js' });
  for (let i = 0; i < 150; i++) {
    if (await page.evaluate(`typeof window.PathogenLang?.resolveModules === 'function'`).catch(() => false)) return page;
    await pause(200);
  }
  throw new Error('the library never loaded on the page');
}

// ── 1. The large-file size ──
const SIZES_KB = [25, 50, 100, 150, 175, 200, 250, 300, 400, 500];
const SOURCE = 'import data from "./data/f.yaml";\nlog(data);\n';
const readTimes: { shape: Shape; kb: number; cold: number; warm: number }[] = [];
for (const shape of ['list', 'settings', 'flow'] as Shape[]) {
  for (const kb of SIZES_KB) {
    // A fresh page for each size: its first read is cold, as a file opened once is.
    const page = await libraryPage();
    const times = (await page.evaluate(
      async (text: string, source: string) => {
        const lib = (window as unknown as { PathogenLang: Record<string, (...args: unknown[]) => unknown> })
          .PathogenLang;
        const out: number[] = [];
        for (let run = 0; run < 6; run++) {
          // Each run a different text, so nothing is read from the loader's cache.
          const files = new Map([
            ['main.pathogen', source],
            ['data/f.yaml', `${text}# run ${run}\n`],
          ]);
          const host = lib.createMemoryProjectHost(files, { label: `gate-${run}` });
          const start = performance.now();
          const { errors } = (await lib.resolveModules(source, { host, entry: '/main.pathogen' })) as {
            errors: unknown[];
          };
          out.push(performance.now() - start);
          if (errors.length > 0) throw new Error(JSON.stringify(errors[0]));
        }
        return out;
      },
      fileOf(shape, kb * KB),
      SOURCE,
    )) as number[];
    readTimes.push({ shape, kb, cold: times[0], warm: median(times.slice(1)) });
    console.log(`read ${shape} ${kb} KB: cold ${times[0].toFixed(0)} ms, warm ${median(times.slice(1)).toFixed(0)} ms`);
    await page.close();
  }
}
report.readTimes = readTimes;

// ── 2 and 3. The worker ──
interface WorkerRun {
  what: string;
  bytes: number;
  ms: number;
  heapBeforeMb: number;
  heapPeakMb: number;
  heapAfterMb: number;
  heapKeptMb: number;
  samples: number;
  samplesWhileReading: number;
  answer: string;
}
async function inWorker(what: string, text: string): Promise<WorkerRun> {
  const page = await libraryPage();
  const created = new Promise<CDPSession>((resolve) => {
    page.once('workercreated', (worker) => resolve((worker as unknown as { client: CDPSession }).client));
  });
  await page.evaluate(`window.__worker = new Worker('/dist/worker.worker.js'); window.__answers = [];
    window.__worker.onmessage = (e) => window.__answers.push(e.data);`);
  const client = await created;
  await pause(1500);
  const heap = async (): Promise<number> =>
    ((await client.send('Runtime.getHeapUsage')) as { usedSize: number }).usedSize / MB;
  const before = await heap();
  let peak = before;
  let samples = 0;
  let samplesWhileReading = 0;
  let reading = true;
  const polling = (async () => {
    while (reading) {
      const used = await heap().catch(() => 0);
      samples += 1;
      if (reading) samplesWhileReading += 1;
      peak = Math.max(peak, used);
      await pause(5);
    }
  })();
  const started = Date.now();
  await page.evaluate(
    (t: string) =>
      (window as unknown as { __worker: Worker }).__worker.postMessage({
        id: 1,
        type: 'checkData',
        path: '/data/big.yaml',
        text: t,
        readings: [],
        imported: true,
      }),
    text,
  );
  await page.waitForFunction('window.__answers.length > 0', { timeout: 120_000, polling: 20 });
  const ms = Date.now() - started;
  reading = false;
  await polling;
  const answer = (await page.evaluate('JSON.stringify(window.__answers[0])')) as string;
  await pause(1000);
  const after = await heap();
  // What the worker keeps: the heap after a collection.
  await client.send('HeapProfiler.collectGarbage');
  const kept = await heap();
  await page.close();
  const run = {
    what,
    bytes: Buffer.byteLength(text),
    ms,
    heapBeforeMb: before,
    heapPeakMb: peak,
    heapAfterMb: after,
    heapKeptMb: kept,
    samples,
    samplesWhileReading,
    answer: answer.slice(0, 400),
  };
  console.log(`worker ${what}: ${ms} ms, heap ${before.toFixed(0)} → peak ${peak.toFixed(0)} MB (${samplesWhileReading} samples while reading)`);
  return run;
}

const workerRuns: WorkerRun[] = [];
for (let round = 0; round < 3; round++) {
  workerRuns.push(await inWorker('5 MB of short lines (a list)', fileOf('list', 5 * MB - 200)));
  workerRuns.push(await inWorker('5 MB of settings (one mapping per section)', fileOf('settings', 5 * MB - 200)));
}
const deep101 = Array.from({ length: 101 }, (_, i) => `${'  '.repeat(i)}a:`).join('\n') + ' 1\n';
workerRuns.push(await inWorker('nested 101 deep (block)', deep101));
workerRuns.push(await inWorker('nested 100,000 deep (flow)', `${'['.repeat(100_000)}${']'.repeat(100_000)}\n`));
report.workerRuns = workerRuns;

// ── 4. Typing in a program that imports a 5 MB YAML file ──
const MAIN = `// Parts, from a large catalogue.
import catalog from "./data/catalog.yaml";

define ViewBox(0, 0, 200, 100);

for (part in catalog.slice(0, 12)) {
  circle(part.x, part.y, part.radius);
}
`;
const made: string[] = [];
let typing: Record<string, unknown> = {};
try {
  const created = await api('POST', '/workspace', {
    name: 'YAML gates (throwaway)',
    files: { 'main.pathogen': { text: MAIN }, 'data/catalog.yaml': { text: fileOf('list', 5 * MB - 200) } },
    entryPoints: ['main.pathogen'],
  });
  made.push(created.id as string);
  const page = await browser.newPage();
  await page.setViewport({ width: 1320, height: 860 });
  page.on('dialog', (d) => void d.accept());
  await page.evaluateOnNewDocument('window.__name = (f) => f;');
  await page.evaluateOnNewDocument(FIND);
  await page.evaluateOnNewDocument(`window.__long = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__long.push({ start: e.startTime, ms: e.duration }); })
      .observe({ type: 'longtask', buffered: true });`);
  await page.evaluateOnNewDocument(
    `try { localStorage.setItem('pathogen-lang:userId', ${JSON.stringify(ownerId)}); } catch (e) {}`,
  );
  await page.goto(`${PAGES_URL}/workspace/${created.id as string}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(`!!(window.__find && window.__find('code-editor-pane')?._editor)`, { timeout: 60_000 });
  // Until the drawing shows: the first compile reads the file in the worker.
  await page.waitForFunction(`!!window.__find('svg-preview-pane')?.shadowRoot?.querySelector('path')`, {
    timeout: 120_000,
    polling: 200,
  });
  await pause(3000);
  const opening = (await page.evaluate('window.__long.slice()')) as { start: number; ms: number }[];
  const typedFrom = (await page.evaluate('performance.now()')) as number;
  await page.evaluate(`(() => { const editor = window.__find('code-editor-pane')._editor;
    editor.focus(); editor.dispatch({ selection: { anchor: editor.state.doc.length } }); })()`);
  await page.keyboard.type('// typing a comment, one key at a time, as a person does\n', { delay: 60 });
  await page.keyboard.type('circle(100, 50, 30);\n', { delay: 60 });
  await pause(4000);
  const all = (await page.evaluate('window.__long.slice()')) as { start: number; ms: number }[];
  const whileTyping = all.filter((task) => task.start >= typedFrom);
  const drawn = (await page.evaluate(
    `window.__find('svg-preview-pane').shadowRoot.querySelectorAll('path').length`,
  )) as number;
  typing = {
    openingLongTasks: opening.map((task) => Math.round(task.ms)),
    typingLongTasks: whileTyping.map((task) => Math.round(task.ms)),
    longestWhileTypingMs: whileTyping.reduce((most, task) => Math.max(most, task.ms), 0),
    pathsDrawn: drawn,
  };
  console.log('typing', JSON.stringify(typing));
  await page.close();

  // 5. A file just under the page's limit: the page reads it when an import line changes.
  const limit = 200 * KB;
  const near = fileOf('list', limit - 2 * KB);
  const nearWs = await api('POST', '/workspace', {
    name: 'YAML gates, near the limit (throwaway)',
    files: { 'main.pathogen': { text: MAIN.replace('catalog.yaml', 'near.yaml') }, 'data/near.yaml': { text: near } },
    entryPoints: ['main.pathogen'],
  });
  made.push(nearWs.id as string);
  const page2 = await browser.newPage();
  await page2.setViewport({ width: 1320, height: 860 });
  page2.on('dialog', (d) => void d.accept());
  await page2.evaluateOnNewDocument('window.__name = (f) => f;');
  await page2.evaluateOnNewDocument(FIND);
  await page2.evaluateOnNewDocument(`window.__long = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__long.push({ start: e.startTime, ms: e.duration }); })
      .observe({ type: 'longtask', buffered: true });`);
  await page2.evaluateOnNewDocument(`try { localStorage.setItem('pathogen-lang:userId', ${JSON.stringify(ownerId)}); } catch (e) {}`);
  await page2.goto(`${PAGES_URL}/workspace/${nearWs.id as string}`, { waitUntil: 'domcontentloaded' });
  await page2.waitForFunction(`!!(window.__find && window.__find('code-editor-pane')?._editor)`, { timeout: 60_000 });
  await page2.waitForFunction(`!!window.__find('svg-preview-pane')?.shadowRoot?.querySelector('path')`, { timeout: 120_000, polling: 200 });
  await pause(3000);
  const nearOpening = (await page2.evaluate('window.__long.slice()')) as { start: number; ms: number }[];
  const editFrom = (await page2.evaluate('performance.now()')) as number;
  // Type a second import line, one key at a time: each changes the import lines, so the graph is built again.
  await page2.evaluate(`(() => { const editor = window.__find('code-editor-pane')._editor;
    editor.focus(); editor.dispatch({ selection: { anchor: editor.state.doc.line(2).to } }); })()`);
  await page2.keyboard.type('\nimport again from "./data/near.yaml";', { delay: 60 });
  await pause(4000);
  const nearAll = (await page2.evaluate('window.__long.slice()')) as { start: number; ms: number }[];
  const nearEditing = nearAll.filter((task) => task.start >= editFrom);
  typing = {
    ...typing,
    nearLimitBytes: Buffer.byteLength(near),
    nearOpeningLongTasks: nearOpening.map((task) => Math.round(task.ms)),
    nearEditingLongTasks: nearEditing.map((task) => Math.round(task.ms)),
    nearLongestWhileEditingMs: nearEditing.reduce((most, task) => Math.max(most, task.ms), 0),
  };
  console.log('near the limit', JSON.stringify(typing));
  await page2.close();
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
}
report.typing = typing;
await browser.close();

// ── The report ──
const under = (shape: Shape, which: 'cold' | 'warm'): number => {
  const rows = readTimes.filter((row) => row.shape === shape);
  let largest = 0;
  for (const row of rows) if (row[which] < 100) largest = Math.max(largest, row.kb);
  return largest;
};
const lines = [
  '# YAML import, step 5: the gates in the real page',
  '',
  `${String(report.date).slice(0, 10)}, Chrome (puppeteer, headless shell) against the dev playground. Made by \`page-gates.ts\`; the numbers are in \`step5-page-gates.json\`.`,
  '',
  '## 1. How long the page takes to read a YAML file for the editors',
  '',
  'resolveModules on the page, as workspace-modules.ts builds the editors’ graph. Cold is the first read in a fresh page; warm the median of the next five.',
  '',
  '| Size | List: cold | List: warm | Settings: cold | Settings: warm | Flow: cold | Flow: warm |',
  '|---|---|---|---|---|---|---|',
  ...SIZES_KB.map((kb) => {
    const cell = (shape: Shape): string => {
      const row = readTimes.find((r) => r.shape === shape && r.kb === kb)!;
      return `${row.cold.toFixed(0)} ms | ${row.warm.toFixed(0)} ms`;
    };
    return `| ${kb} KB | ${cell('list')} | ${cell('settings')} | ${cell('flow')} |`;
  }),
  '',
  `Largest under 100 ms, warm: list ${under('list', 'warm')} KB, settings ${under('settings', 'warm')} KB, flow ${under('flow', 'warm')} KB. Cold: list ${under('list', 'cold')} KB, settings ${under('settings', 'cold')} KB, flow ${under('flow', 'cold')} KB.`,
  '',
  '## 2 and 3. The worker',
  '',
  '| File | Size | Time | Heap before | Heap at its highest | Heap a second after | Kept after a collection | Samples while reading | Answer |',
  '|---|---|---|---|---|---|---|---|---|',
  ...workerRuns.map(
    (run) =>
      `| ${run.what} | ${(run.bytes / MB).toFixed(2)} MB | ${run.ms.toLocaleString('en-US')} ms | ${run.heapBeforeMb.toFixed(0)} MB | ${run.heapPeakMb.toFixed(0)} MB | ${run.heapAfterMb.toFixed(0)} MB | ${run.heapKeptMb.toFixed(0)} MB | ${run.samplesWhileReading} | ${run.answer.replace(/\|/g, '\\|').slice(0, 160)} |`,
  ),
  '',
  '## 4 and 5. Typing in a program that imports a 5 MB YAML file; editing import lines beside one just under 200 KB',
  '',
  '```json',
  JSON.stringify(typing, null, 2),
  '```',
  '',
];
writeFileSync(join(here, 'step5-page-gates.md'), lines.join('\n'));
writeFileSync(join(here, 'step5-page-gates.json'), JSON.stringify(report, null, 2));
console.log(lines.join('\n'));
