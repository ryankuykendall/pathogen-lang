// Font files, build step 3e (note 108): the carriers' UI as built, shot light and
// dark for the gallery beside mockups v1 3a and 3b. Nothing is drawn by hand:
// - 3a: the storybook page's <source-files>, given what View source gives it, the
//   served detail-source-files.js mapping of a source.json answer that withholds
//   the font (its size only);
// - owner: the same viewer, given the snapshots page's mapping of a font the
//   owner's answer sends by hash (the snapshots page and the review screen);
// - 3b: a workspace the dev API stores as Open as new workspace makes it (the
//   program, its font left out), with the toast the copy shows, made by the
//   served new-workspace-view.js's own fontsLeftOutToast. The @font line's error
//   comes with step 4, when compiles learn font files.
//
//   npm run dev:stack            (built with npm run build:playground:dev)
//   npx tsx project-docs/modules/verify/fonts/step3e/shoot-3e.ts

import { statSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const root = process.cwd();
const DIR = join(root, 'project-docs', 'modules', 'verify', 'fonts', 'step3e');
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const FONT_SIZE = statSync(join(root, 'fonts', 'Raleway', 'Raleway-Bold.ttf')).size;
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

// The mockups' program (mockups-fonts-v1/shoot.ts MAIN_SHOWN).
const MAIN = `// A badge, set in the workspace's own font.
@font "./fonts/Raleway-Bold.ttf" 700;

define ViewBox(0, 0, 240, 90);
define TextLayer('title') #{ font-family: Raleway-Bold; font-weight: 700; font-size: 34; fill: #1f2a44; text-anchor: middle; }

rect(10, 10, 220, 70);
layer('title').apply {
  text(120, 57)\`Gear Works\`
}
`;

const FIND = `window.__find = (sel) => { const walk = (r) => { const hit = r.querySelector(sel); if (hit) return hit; for (const el of r.querySelectorAll('*')) { const inner = el.shadowRoot ? walk(el.shadowRoot) : null; if (inner) return inner; } return null; }; return walk(document); };`;

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const errors: string[] = [];
const shots: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell' });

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

async function newPage(theme: string): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({ width: 1320, height: 860, deviceScaleFactor: 1 });
  page.on('dialog', (d) => void d.accept());
  page.on('pageerror', (e) => {
    if (page.url() !== 'about:blank') errors.push(`${theme}: ${String(e)}`);
  });
  await page.evaluateOnNewDocument('window.__name = (f) => f;');
  await page.evaluateOnNewDocument(FIND);
  await page.evaluateOnNewDocument(
    (owner: string, t: string) => {
      localStorage.setItem('pathogen-lang:userId', owner);
      localStorage.setItem('pathogen-theme', t);
    },
    ownerId,
    theme,
  );
  return page;
}

async function poll(page: Page, expr: string, tries = 150): Promise<boolean> {
  for (let i = 0; i < tries; i++) {
    if (await page.evaluate(expr)) return true;
    await wait(200);
  }
  return false;
}

async function closePage(page: Page): Promise<void> {
  await page.waitForNetworkIdle({ idleTime: 500, timeout: 15_000 }).catch(() => {});
  await page.goto('about:blank').catch(() => {});
  await page.close();
}

async function shot(page: Page, name: string, theme: string): Promise<void> {
  await page.screenshot({ path: join(DIR, `${name}-${theme}.png`) });
  shots.push(`${name}-${theme}.png`);
}

/** The storybook page's viewer, replaced by one given `files` through a served mapping. */
async function viewer(page: Page, mapping: 'view-source' | 'owner'): Promise<string> {
  await page.goto(`${PAGES_URL}/storybook/source-files`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  if (!(await poll(page, `!!customElements.get('source-files') && !!window.PathogenLang`))) {
    throw new Error('source-files never loaded');
  }
  await wait(1500);
  return page.evaluate(
    async (main: string, size: number, which: string) => {
      const find = (window as any).__find;
      const engine = (window as any).PathogenLang;
      const old = find('source-files');
      const holder = old?.parentElement ?? document.body;
      document.querySelectorAll('source-files').forEach((n) => n.remove());
      find('source-files')?.remove();
      const answer = {
        files: {
          'main.pathogen': { sha256: 'a'.repeat(64), size: main.length, text: main },
          'fonts/Raleway-Bold.ttf':
            which === 'view-source'
              ? { size, withheld: true }
              : { sha256: 'f'.repeat(64), size, deferred: true },
        },
        folders: [],
        entryPoints: ['main.pathogen'],
        contentHash: '',
        program: 'main.pathogen',
      };
      let files: any;
      if (which === 'view-source') {
        const { arrivedFiles } = await import('/utils/detail-source-files.js' as string);
        files = arrivedFiles(answer, engine, 'fonts/Raleway-Bold.ttf');
      } else {
        const { snapshotViewerFiles } = await import('/utils/snapshot-viewer-files.js' as string);
        files = snapshotViewerFiles(answer, engine).viewer;
      }
      const el = document.createElement('source-files') as any;
      el.files = files.files;
      el.folders = files.folders;
      el.main = files.main;
      el.open = 'fonts/Raleway-Bold.ttf';
      el.style.cssText =
        'display: flex; height: 340px; width: 100%; max-width: 720px; border: 1px solid var(--border-color); border-radius: 8px; overflow: hidden;';
      holder.appendChild(el);
      await el.activate();
      return el.shadowRoot.querySelector('.fontinfo')?.textContent ?? '';
    },
    MAIN,
    FONT_SIZE,
    mapping,
  );
}

const said: Record<string, string> = {};
let id = '';
try {
  // The copy as Open as new workspace makes it: the program, its font left out.
  const created = await api('POST', '/workspace', {
    name: 'Gear Works badge (Copy)',
    files: { 'main.pathogen': { text: MAIN } },
    entryPoints: ['main.pathogen'],
  });
  id = created.id as string;

  for (const theme of ['light', 'dark']) {
    {
      const page = await newPage(theme);
      said[`3a-${theme}`] = await viewer(page, 'view-source');
      await wait(400);
      await shot(page, '3a-view-source-font', theme);
      said[`owner-${theme}`] = await viewer(page, 'owner');
      await wait(400);
      await shot(page, 'owner-font', theme);
      await closePage(page);
    }
    {
      const page = await newPage(theme);
      await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      if (!(await poll(page, `!!(window.__find && window.__find('code-editor-pane')?._editor)`))) {
        throw new Error('the editor never loaded');
      }
      await wait(3500);
      said[`3b-${theme}`] = await page.evaluate(async () => {
        const { fontsLeftOutToast } = await import('/components/views/new-workspace-view.js' as string);
        const detail = fontsLeftOutToast(['fonts/Raleway-Bold.ttf']);
        document.dispatchEvent(new CustomEvent('show-toast', { detail: { ...detail, duration: 600000 } }));
        return JSON.stringify(detail);
      });
      await wait(600);
      await shot(page, '3b-copy-without-fonts', theme);
      await closePage(page);
    }
  }
} finally {
  if (id) await api('DELETE', `/workspace/${id}`).catch((e) => errors.push(String(e)));
  await browser.close();
}
console.log(JSON.stringify(said, null, 2));
if (errors.length) console.error(errors.join('\n'));
console.log(`ok: ${shots.length} screenshots`);
