// YAML import, step 5: the page's large-file rule, checked where it bites
// (follows page-gates.ts). A program imports a YAML file just under the
// limit; typing a second import line of it makes the page build the editors'
// graph again, which reads the file. This times each resolveModules on the
// page (wrapped, so the read is seen, not assumed) and records the long tasks.
//
//   npx tsx project-docs/modules/verify/yaml-import/page-gates-near.ts [limitKB]
//
// Against the dev playground (npm run dev:stack, built with build:website:dev).
// Writes step5-page-gates-near.json beside it.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import puppeteer from 'puppeteer';

const here = dirname(fileURLToPath(import.meta.url));
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const limitKb = Number(process.argv[2] ?? '200');
const pause = async (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

function listOf(bytes: number): string {
  const parts: string[] = [];
  let size = 0;
  for (let i = 0; size < bytes; i++) {
    const part = `- name: part-${i}\n  x: ${i % 200}\n  y: ${(i * 7) % 100}\n  radius: ${4 + (i % 9)}\n  teeth: ${8 + (i % 5)}\n`;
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
// Wrap resolveModules as soon as the library defines it, to time each build of the editors' graph.
const WRAP = `window.__builds = [];
  (function wrap() {
    const lib = window.PathogenLang;
    if (!lib || typeof lib.resolveModules !== 'function') { setTimeout(wrap, 5); return; }
    const original = lib.resolveModules;
    // The bundle's exports are getters, so the global is replaced by a copy with the wrapped function.
    window.PathogenLang = { ...lib };
    window.PathogenLang.resolveModules = async (...args) => {
      const start = performance.now();
      const out = await original(...args);
      const yaml = [...(out.graph?.data?.values() ?? [])].filter((f) => /\\.ya?ml$/.test(f.path));
      window.__builds.push({ start, ms: performance.now() - start, read: yaml.map((f) => f.notRead ? 'not read' : 'read') });
      return out;
    };
  })();`;

const MAIN = `// Parts, from a catalogue.
import catalog from "./data/near.yaml";

define ViewBox(0, 0, 200, 100);

for (part in catalog.slice(0, 12)) {
  circle(part.x, part.y, part.radius);
}
`;

const browser = await puppeteer.launch({ headless: 'shell' });
const made: string[] = [];
const runs: Record<string, unknown>[] = [];
try {
  for (const kb of [limitKb - 2, limitKb + 10]) {
    const near = listOf(kb * 1000);
    const ws = await api('POST', '/workspace', {
      name: `YAML gates, ${kb} KB (throwaway)`,
      files: { 'main.pathogen': { text: MAIN }, 'data/near.yaml': { text: near } },
      entryPoints: ['main.pathogen'],
    });
    made.push(ws.id as string);
    const page = await browser.newPage();
    await page.setViewport({ width: 1320, height: 860 });
    page.on('dialog', (d) => void d.accept());
    await page.evaluateOnNewDocument('window.__name = (f) => f;');
    await page.evaluateOnNewDocument(FIND);
    await page.evaluateOnNewDocument(WRAP);
    await page.evaluateOnNewDocument(`window.__long = [];
      new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__long.push({ start: e.startTime, ms: e.duration }); })
        .observe({ type: 'longtask', buffered: true });`);
    await page.evaluateOnNewDocument(`try { localStorage.setItem('pathogen-lang:userId', ${JSON.stringify(ownerId)}); } catch (e) {}`);
    await page.goto(`${PAGES_URL}/workspace/${ws.id as string}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(`!!(window.__find && window.__find('code-editor-pane')?._editor)`, { timeout: 60_000 });
    await page.waitForFunction(`!!window.__find('svg-preview-pane')?.shadowRoot?.querySelector('path')`, {
      timeout: 120_000,
      polling: 200,
    });
    await pause(3000);
    const editFrom = (await page.evaluate('performance.now()')) as number;
    await page.evaluate(`(() => { const editor = window.__find('code-editor-pane')._editor;
      editor.focus(); editor.dispatch({ selection: { anchor: editor.state.doc.line(2).to } }); })()`);
    await page.keyboard.type('\nimport again from "./data/near.yaml";', { delay: 60 });
    await pause(4000);
    const builds = (await page.evaluate('window.__builds.slice()')) as { start: number; ms: number; read: string[] }[];
    const long = (await page.evaluate('window.__long.slice()')) as { start: number; ms: number }[];
    const run = {
      bytes: Buffer.byteLength(near),
      buildsOpening: builds.filter((b) => b.start < editFrom).map((b) => ({ ms: Math.round(b.ms), read: b.read })),
      buildsEditing: builds.filter((b) => b.start >= editFrom).map((b) => ({ ms: Math.round(b.ms), read: b.read })),
      longTasksOpening: long.filter((t) => t.start < editFrom).map((t) => Math.round(t.ms)),
      longTasksEditing: long.filter((t) => t.start >= editFrom).map((t) => Math.round(t.ms)),
    };
    console.log(JSON.stringify(run));
    runs.push(run);
    await page.close();
  }
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
  await browser.close();
}
writeFileSync(
  join(here, 'step5-page-gates-near.json'),
  JSON.stringify({ date: new Date().toISOString(), limitKb, runs }, null, 2),
);
