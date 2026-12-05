// Does the playground's editor underline a name a file doesn't have, before the
// value is used? docs/data-import.md "In the editor" says a key no item has is
// underlined "In VS Code and the playground", and docs/svg-import.md said the
// same of a selector that matches nothing (note 126, question 2). The language
// services give each as a warning; this asks the real page what it draws.
//
// Two workspaces on the dev stack, each a program that compiles without an
// error (the missing thing is read, never used):
//   - a JSON file, and `gears[0].radus` (the docs' own example: "data/gears.json
//     has no key radus. Did you mean radius?");
//   - an SVG file, and `plate.querySelector("#outlne")`.
// For each: the editor's warning and error marks, and the error panel. (That
// the language services give the warning for the same text is tested:
// tests/svg-import-editors.test.ts, tests/data-import-editors.test.ts. VS Code
// draws it: verify-step7-vscode.ts, C6.)
//
// Found 2026-12-04: the program draws, and the page marks nothing, for both.
//
//   npm run dev:stack   (built with npm run build:website:dev)
//   npx tsx project-docs/modules/verify/svg-import/probe-playground-warning-underlines.ts

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import puppeteer from 'puppeteer';

const here = dirname(fileURLToPath(import.meta.url));
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ANON_KEY = 'pathogen-lang:userId';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

const CASES = [
  {
    name: 'a key no item has',
    files: {
      'main.pathogen':
        'import gears from "./data/gears.json";\n\ndefine ViewBox(0, 0, 200, 100);\nlet size = gears[0].radus;\ncircle(50, 50, gears[0].radius);\n',
      'data/gears.json': '[\n  { "name": "drive", "x": 55, "y": 50, "radius": 40, "teeth": 12 }\n]\n',
    },
    expected: 'data/gears.json has no key radus. Did you mean radius?',
  },
  {
    name: 'a selector that matches nothing',
    files: {
      'main.pathogen':
        'import plate from "./art/plate.svg";\n\ndefine ViewBox(0, 0, 210, 120);\nlet outline = plate.querySelector("#outlne");\nplate.toPathBlock().drawTo(0, 0);\n',
      'art/plate.svg':
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 120">\n  <rect id="outline" x="10" y="10" width="190" height="100" rx="8"/>\n</svg>\n',
    },
    expected: 'art/plate.svg has no element with the id outlne. Did you mean outline?',
  },
];

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-User-Id': ownerId, Connection: 'close' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
}
const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};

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
`;
const PANE = `window.__find('workspace-view').shadowRoot.querySelector('code-editor-pane')`;

const made: string[] = [];
const found: Record<string, unknown>[] = [];
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1320, height: 860 } });
try {
  for (const probe of CASES) {
    const created = await api('POST', '/workspace', {
      name: `Underline probe: ${probe.name}`,
      files: Object.fromEntries(Object.entries(probe.files).map(([p, text]) => [p, { text }])),
      entryPoints: ['main.pathogen'],
    });
    const id = created.id as string;
    made.push(id);
    const page = await browser.newPage();
    await page.evaluateOnNewDocument(INIT);
    await page.evaluateOnNewDocument(
      `localStorage.setItem(${JSON.stringify(ANON_KEY)}, ${JSON.stringify(ownerId)}); localStorage.setItem('pathogen-theme', 'light');`,
    );
    await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    for (let i = 0; i < 300; i++) {
      const ready = (await page
        .evaluate(`!!(window.__find && window.__find('workspace-view') && ${PANE} && ${PANE}._editor) && window.__paths() > 0`)
        .catch(() => false)) as boolean;
      if (ready) break;
      await pause(200);
    }
    // Time for a second compile and any marks that follow it.
    await pause(3000);
    const seen = (await page.evaluate(`(() => {
      const pane = ${PANE};
      const root = pane.shadowRoot;
      const marks = (cls) => [...root.querySelectorAll('.' + cls)].map((el) => el.textContent.slice(0, 80));
      const panel = window.__find('workspace-view').shadowRoot.querySelector('error-panel');
      return {
        drew: window.__paths(),
        warningLines: marks('cm-warning-line'),
        warningMarks: marks('cm-warning-char'),
        errorLines: marks('cm-error-line'),
        errorMarks: marks('cm-error-char'),
        panelShown: !!panel && panel.classList.contains('visible'),
      };
    })()`)) as Record<string, unknown>;
    found.push({ case: probe.name, expectedWarning: probe.expected, ...seen });
    console.log(JSON.stringify({ case: probe.name, ...seen }, null, 2));
    await page.close();
  }
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
  await browser.close();
}
writeFileSync(
  join(here, 'probe-playground-warning-underlines-results.json'),
  `${JSON.stringify({ ran: new Date().toISOString(), found }, null, 2)}\n`,
);
