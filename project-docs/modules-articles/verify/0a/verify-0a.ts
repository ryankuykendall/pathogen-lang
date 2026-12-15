// Step 0a (modules-articles notes 02 to 04): a blog sample with several files,
// end to end on the dev stack. The post is the temporary one setup.ts makes,
// built by the real blog build.
//
// 1. What the build wrote: the sample's files as a JSON child of its embed (the
//    program, the module, the table, the font by its address), without its
//    drawing or its licence text; the blog serves the font as bytes.
// 2. The embed on the static page, light and dark: the file's name and "4 files";
//    the name slides the files in as a drawer over the code; choosing a file
//    shows it and slides the drawer away; Escape and the shaded code close it;
//    a font shows its name and size. On a phone too.
// 3. A one-file sample, on the same page and on a published post: as before.
// 4. The app's own blog route shows the same files.
// 5. Open in Playground, signed in: the New Workspace page lists the files in
//    the project card, worded for a sample; Create Workspace makes the workspace
//    with every file, the font by its hash, and it draws with no error.
// 6. Open in Playground, signed out: what a reader without an account gets.
//
//   npm run dev:stack
//   (setup.ts, compile:samples -- --post=999, build:website:dev: see setup.ts)
//   npx tsx project-docs/modules-articles/verify/0a/verify-0a.ts

import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { BrowserContext, Page } from 'puppeteer';

const ROOT = process.cwd();
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const HERE = 'project-docs/modules-articles/verify/0a';
const RESULTS = `${HERE}/verify-0a-results.json`;
const POST = '/blog/zz-sample-files-check';
const SAMPLE = 'samples/post999/gear-train';
const FONT_URL = `/blog/${SAMPLE}/fonts/Baumans-Regular.ttf`;
const TITLE = 'Gear train: the kit draws, the table says where';

const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};
const results: { check: string; ok: boolean; detail?: unknown }[] = [];
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1400)}`}`);
  results.push({ check: label, ok, ...(detail === undefined ? {} : { detail }) });
  if (!ok) failures++;
};
const note = (label: string, detail: unknown): void => {
  console.log(`NOTE: ${label} ${JSON.stringify(detail)?.slice(0, 1400)}`);
  results.push({ check: `NOTE: ${label}`, ok: true, detail });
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
const OWNER = { id: `v0a-${tag}`, token: `v0a-${randomUUID()}`, handle: `v0a${tag}` };
const BAUMANS = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Baumans', 'Baumans-Regular.ttf')));
const source = (path: string): string => readFileSync(join(ROOT, HERE, 'sample', path), 'utf-8');
const MAIN = source('main.pathogen');
const GEARS = source('parts/gears.pathogen');
const SIZES = source('data/sizes.csv');

async function api(method: string, path: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${DEV_API}${path}`, { method, headers: { Cookie: `pathogen_session=${OWNER.token}` } });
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
  window.__deepAll = (sel, root = document, out = []) => {
    out.push(...root.querySelectorAll(sel));
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) window.__deepAll(sel, el.shadowRoot, out);
    return out;
  };
  // The embeds, in the post's order: the several-file sample, then the one-file sample.
  window.__embed = (i) => window.__deepAll('mini-workspace')[i];
  window.__viewer = (i) => window.__embed(i)?.shadowRoot?.querySelector('source-files')?.shadowRoot ?? null;`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function until<T>(page: Page, src: string, ms = 60_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T | null>(page, src).catch(() => null);
    if (value) return value;
    await pause(150);
  }
  return null;
}

/** The drawer's state, measured: where it is against its panel, and what the button says. */
const DRAWER = `
  const root = __viewer(0);
  const box = root.querySelector('.root').getBoundingClientRect();
  const drawer = root.querySelector('.drawer');
  const rect = drawer.getBoundingClientRect();
  return {
    open: root.querySelector('.root').classList.contains('open'),
    inert: drawer.hasAttribute('inert'),
    expanded: root.querySelector('.menu').getAttribute('aria-expanded'),
    // In place: its left edge on the panel's. Away: wholly left of the panel.
    inPlace: Math.abs(rect.left - box.left) < 1,
    away: rect.right <= box.left + 1,
    visible: getComputedStyle(drawer).visibility,
    width: Math.round(rect.width),
    shade: Number(getComputedStyle(root.querySelector('.shade')).opacity),
    name: root.querySelector('.menu .p').textContent,
    count: root.querySelector('.menu .count').textContent,
    first: root.querySelector('.cm-editor .cm-line')?.textContent ?? root.querySelector('.fallback code')?.textContent?.split('\\n')[0] ?? '',
    focus: root.activeElement?.className ?? root.activeElement?.tagName ?? null,
  };`;
interface DrawerState {
  open: boolean;
  inert: boolean;
  expanded: string;
  inPlace: boolean;
  away: boolean;
  visible: string;
  width: number;
  shade: number;
  name: string;
  count: string;
  first: string;
  focus: string | null;
}
const drawerState = async (page: Page): Promise<DrawerState> => ev<DrawerState>(page, DRAWER);
const pressMenu = async (page: Page): Promise<void> => {
  await ev(page, `__viewer(0).querySelector('.menu').click(); return 1;`);
  await pause(450);
};
const choose = async (page: Page, path: string): Promise<void> => {
  await ev(page, `__viewer(0).querySelector('.drawer [data-path="${path}"]').click(); return 1;`);
  await pause(450);
};

async function postPage(context: BrowserContext, theme: string, phone = false): Promise<Page> {
  const page = await context.newPage();
  await page.setViewport(
    phone ? { width: 390, height: 844, deviceScaleFactor: 2 } : { width: 1320, height: 900, deviceScaleFactor: 1 },
  );
  await page.evaluateOnNewDocument((t: string) => localStorage.setItem('pathogen-theme', t), theme);
  await page.goto(`${PAGES_URL}${POST}`, { waitUntil: 'networkidle2' });
  await until(page, `return __viewer(0)?.querySelector('.cm-editor .cm-line') ? 1 : null;`, 30_000);
  await ev(page, `__embed(0).scrollIntoView({ block: 'center' }); return 1;`);
  await pause(400);
  return page;
}

const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'Verify 0a', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);
const made: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell', args: ['--window-size=1320,900'] });
try {
  // ── 1. What the build wrote ─────────────────────────────────────────
  {
    const html = await (await fetch(`${PAGES_URL}${POST}`)).text();
    const child = /<script type="application\/json" data-sample-files>([\s\S]*?)<\/script>/.exec(html);
    const islands = html.split('data-sample-files').length - 1;
    const sample = child ? (JSON.parse(child[1]) as Record<string, unknown>) : null;
    check('the static page holds the sample’s files as one JSON child, on the several-file sample only', islands === 1, {
      islands,
    });
    check(
      'the files: the program, the module, the table, with their texts and kinds; the font by its address and size',
      JSON.stringify(sample) ===
        JSON.stringify({
          program: 'main.pathogen',
          main: 'main.pathogen',
          files: [
            { path: 'data/sizes.csv', text: SIZES, kind: 'data' },
            { path: 'main.pathogen', text: MAIN, kind: 'program' },
            { path: 'parts/gears.pathogen', text: GEARS, kind: 'library' },
          ],
          fonts: [{ path: 'fonts/Baumans-Regular.ttf', url: FONT_URL, size: BAUMANS.byteLength }],
        }),
      sample,
    );
    check(
      'left out: the program’s own drawing (main.svg), the licence text and the preview picture',
      !!child && !/main\.svg|OFL\.txt|previews/.test(child[1]),
    );
    const res = await fetch(`${PAGES_URL}${FONT_URL}`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    check(
      `the blog serves the sample's font as its bytes (${res.headers.get('content-type')})`,
      res.status === 200 && sha(bytes) === sha(BAUMANS),
      { status: res.status, size: bytes.byteLength },
    );
  }

  // ── 2. The embed, on the static page ────────────────────────────────
  for (const theme of ['light', 'dark']) {
    const context = await browser.createBrowserContext();
    const page = await postPage(context, theme);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    const closed = await drawerState(page);
    const link = await ev<boolean>(page, `return !__embed(0).shadowRoot.querySelector('.playground-link').hidden;`);
    check(
      `[${theme}] closed: the file's name and "4 files"; the drawer away, hidden and inert; the ↗ shows`,
      closed.name === 'main.pathogen' &&
        closed.count === '4 files' &&
        !closed.open &&
        closed.inert &&
        closed.away &&
        closed.visible === 'hidden' &&
        closed.shade === 0 &&
        closed.first.startsWith('// Gear train') &&
        link,
      { closed, link },
    );
    await (await page.$('mini-workspace'))!.screenshot({ path: `${HERE}/1a-closed-${theme}.png` });

    await pressMenu(page);
    const open = await drawerState(page);
    const rows = await ev<string[]>(
      page,
      `return [...__viewer(0).querySelectorAll('.drawer .row')].map((r) => r.textContent.trim());`,
    );
    check(
      `[${theme}] the name slides the files in over the code: the drawer on the panel's left edge, 204 px, the code shaded`,
      open.open &&
        !open.inert &&
        open.inPlace &&
        open.visible === 'visible' &&
        open.width === 204 &&
        open.shade === 1 &&
        open.expanded === 'true',
      open,
    );
    check(
      `[${theme}] its rows: the workspace tree's order, a font among them; the keyboard is on the shown file's row`,
      JSON.stringify(rows) ===
        JSON.stringify(['data', 'sizes.csv', 'fonts', 'Baumans-Regular.ttf', 'parts', 'gears.pathogen', 'main.pathogen']) &&
        (open.focus ?? '').includes('active'),
      { rows, focus: open.focus },
    );
    await (await page.$('mini-workspace'))!.screenshot({ path: `${HERE}/1b-drawer-open-${theme}.png` });

    await choose(page, 'parts/gears.pathogen');
    const module = await drawerState(page);
    check(
      `[${theme}] choosing the module shows it, slides the drawer away, and gives the keyboard back to the name`,
      !module.open &&
        module.away &&
        module.visible === 'hidden' &&
        module.name === 'parts/gears.pathogen' &&
        module.first.startsWith('// A gear') &&
        (module.focus ?? '').startsWith('menu'),
      module,
    );
    await (await page.$('mini-workspace'))!.screenshot({ path: `${HERE}/1c-module-${theme}.png` });

    await pressMenu(page);
    await choose(page, 'data/sizes.csv');
    const table = await drawerState(page);
    check(`[${theme}] the table shows as it is`, table.first === 'name,x,y,radius,teeth' && !table.open, table);

    await pressMenu(page);
    await choose(page, 'fonts/Baumans-Regular.ttf');
    const font = await ev<{ info: string; copyOff: boolean }>(
      page,
      `const root = __viewer(0);
       return { info: root.querySelector('.fontinfo').textContent.trim(), copyOff: root.querySelector('.menu-row .cp').disabled };`,
    );
    check(
      `[${theme}] the font shows its name and size, with nothing to copy`,
      /^Baumans-Regular\.ttf · [\d.]+ KB A font file: it has no text to show here\.$/.test(font.info) && font.copyOff,
      font,
    );
    await (await page.$('mini-workspace'))!.screenshot({ path: `${HERE}/1d-font-${theme}.png` });

    await pressMenu(page);
    await page.keyboard.press('Escape');
    await pause(450);
    const escaped = await drawerState(page);
    await pressMenu(page);
    // A real press on the shaded code, to the right of the drawer.
    const spot = await ev<{ x: number; y: number }>(
      page,
      `const r = __viewer(0).querySelector('.shade').getBoundingClientRect(); return { x: r.right - 30, y: r.top + 60 };`,
    );
    await page.mouse.click(spot.x, spot.y);
    await pause(450);
    const shaded = await drawerState(page);
    check(
      `[${theme}] Escape and a press on the shaded code close it, the file unchanged`,
      !escaped.open && escaped.away && !shaded.open && shaded.away && shaded.name === 'fonts/Baumans-Regular.ttf',
      { escaped, shaded },
    );

    // ── 3. The one-file sample below it ───────────────────────────────
    const one = await ev<{ menu: boolean; drawer: boolean; copy: string | null; link: boolean; first: string }>(
      page,
      `const root = __viewer(1);
       return {
         menu: !!root.querySelector('.menu'), drawer: !!root.querySelector('.drawer'),
         copy: root.querySelector('.float .cp')?.getAttribute('aria-label') ?? null,
         link: !__embed(1).shadowRoot.querySelector('.playground-link').hidden,
         first: root.querySelector('.cm-editor .cm-line')?.textContent ?? root.querySelector('.fallback code')?.textContent ?? '',
       };`,
    );
    check(
      `[${theme}] the one-file sample beside it is as before: the code alone, "Copy the code", the ↗`,
      !one.menu && !one.drawer && one.copy === 'Copy the code' && one.link && one.first.startsWith('// One ring'),
      one,
    );
    check(`[${theme}] no page errors on the post`, errors.length === 0, errors);

    // A phone.
    const phone = await postPage(context, theme, true);
    await pressMenu(phone);
    const small = await drawerState(phone);
    const fits = await ev<boolean>(
      phone,
      `const root = __viewer(0); const box = root.querySelector('.root').getBoundingClientRect();
       const d = root.querySelector('.drawer').getBoundingClientRect();
       return d.left >= box.left - 1 && d.right <= box.right && d.top >= box.top && d.bottom <= box.bottom + 1;`,
    );
    // The panel is short here, so the list scrolls: the shown file's row must be in view.
    const rowInView = await ev<boolean>(
      phone,
      `const d = __viewer(0).querySelector('.drawer'); const box = d.getBoundingClientRect();
       const row = d.querySelector('[aria-selected="true"]').getBoundingClientRect();
       return row.top >= box.top - 1 && row.bottom <= box.bottom + 1;`,
    );
    check(
      `[${theme}] on a phone: the same drawer, inside the code panel, the shown file's row in view`,
      small.open && small.inPlace && fits && rowInView,
      { small, fits, rowInView },
    );
    await (await phone.$('mini-workspace'))!.screenshot({ path: `${HERE}/1e-phone-${theme}.png` });
    await context.close();
  }

  // A published post's one-file sample.
  {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width: 1320, height: 900 });
    await page.goto(`${PAGES_URL}/blog/heading-turn`, { waitUntil: 'networkidle2' });
    await until(page, `return __viewer(0)?.querySelector('.cm-editor .cm-line') ? 1 : null;`, 30_000);
    const published = await ev<{ menu: boolean; copy: string | null; link: boolean; island: boolean }>(
      page,
      `const root = __viewer(0);
       return {
         menu: !!root.querySelector('.menu'),
         copy: root.querySelector('.float .cp')?.getAttribute('aria-label') ?? null,
         link: !__embed(0).shadowRoot.querySelector('.playground-link').hidden,
         island: !!__embed(0).querySelector('script[data-sample-files]'),
       };`,
    );
    check(
      'a published post (heading-turn): its sample is as before',
      !published.menu && published.copy === 'Copy the code' && published.link && !published.island,
      published,
    );
    await context.close();
  }

  // ── 4. The app's own blog route ─────────────────────────────────────
  {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width: 1320, height: 900 });
    await page.goto(`${PAGES_URL}/workspaces`, { waitUntil: 'domcontentloaded' });
    await until(page, `return __deep('app-shell') ? 1 : null;`, 30_000);
    await ev(
      page,
      `const { navigateTo } = await import('/utils/router.js'); navigateTo('/blog/:slug', { params: { slug: 'zz-sample-files-check' } }); return 1;`,
    );
    const inApp = await until<{ files: string[]; picker: string; inApp: boolean }>(
      page,
      `const view = __deep('blog-post-view'); const mw = view?.shadowRoot?.querySelector('mini-workspace');
       const viewer = mw?.shadowRoot?.querySelector('source-files');
       if (!viewer || viewer.files.length < 2) return null;
       return { files: viewer.files.map((f) => f.path + ':' + f.kind), picker: viewer.picker, inApp: !!view };`,
      30_000,
    );
    check(
      'the app’s own blog route: the same four files in the panel, with the drawer',
      JSON.stringify(inApp?.files) ===
        JSON.stringify([
          'data/sizes.csv:data',
          'main.pathogen:program',
          'parts/gears.pathogen:library',
          'fonts/Baumans-Regular.ttf:font',
        ]) && inApp?.picker === 'drawer',
      inApp,
    );
    await context.close();
  }

  // ── 5 and 6. Open in Playground ─────────────────────────────────────
  for (const who of ['signed in', 'signed out'] as const) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width: 1320, height: 900 });
    if (who === 'signed in') {
      await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
    }
    await page.goto(`${PAGES_URL}${POST}`, { waitUntil: 'networkidle2' });
    await until(page, `return __viewer(0)?.querySelector('.cm-editor .cm-line') ? 1 : null;`, 30_000);
    const opened = context.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 15_000 });
    await ev(page, `__embed(0).shadowRoot.querySelector('.playground-link').click(); return 1;`);
    const next = (await (await opened).page())!;
    await next.setViewport({ width: 1320, height: 1100 });
    const errors: string[] = [];
    next.on('pageerror', (e) => errors.push(e.message));
    const view = `__deep('new-workspace-view').shadowRoot`;
    await until(
      next,
      `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`,
      30_000,
    );
    const card = await ev<Record<string, unknown>>(
      next,
      `const root = ${view}; const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
       return {
         subtitle: text(root.querySelector('.subtitle')), heading: text(root.querySelector('.import-section h2')),
         title: text(root.querySelector('.project-head b')), what: text(root.querySelector('.project-head .what')),
         rows: [...root.querySelectorAll('.project-files li')].map(text),
         foot: text(root.querySelector('.project-foot')).slice(0, 61),
         again: !!root.querySelector('[data-project="again"]'), template: !!root.querySelector('#template'),
         leftOut: text(root.querySelector('.left-out')),
         name: root.querySelector('#name').value, description: root.querySelector('#description').value,
       };`,
    );
    check(
      `[${who}] the New Workspace page lists the sample's files in the project card, worded for a sample`,
      JSON.stringify(card) ===
        JSON.stringify({
          subtitle: 'Create a workspace from a blog sample',
          heading: 'From the blog',
          title: TITLE,
          what: '4 files in 3 folders',
          // A tree since note 05 (2026-12-12; verify/card-tree checks it in full). The run of note 04
          // had each file by its whole path, by kind; this list hasn't been run since the change.
          rows: [
            'data',
            'sizes.csvdata',
            'fonts',
            'Baumans-Regular.ttffont',
            'parts',
            'gears.pathogenmodule',
            'main.pathogenmain',
            'pathogen.jsonnew',
          ],
          foot: 'This sample has no pathogen.json, so the workspace writes one',
          again: false,
          template: false,
          leftOut: '',
          name: TITLE,
          description: 'Three gears from one table. The module draws a gear; data/sizes.csv says where each one goes.',
        }),
      card,
    );
    if (who === 'signed in') {
      for (const theme of ['light', 'dark']) {
        await next.evaluate((t: string) => {
          document.documentElement.setAttribute('data-theme', t);
          document.documentElement.setAttribute('data-active-theme', t);
        }, theme);
        await pause(250);
        await next.screenshot({ path: `${HERE}/2a-new-workspace-${theme}.png`, fullPage: true });
      }
      await next.evaluate(() => {
        document.documentElement.setAttribute('data-theme', 'light');
        document.documentElement.setAttribute('data-active-theme', 'light');
      });
    }

    await ev(next, `${view}.querySelector('.primary-btn').click(); return 1;`);
    const slugId = await until<string>(
      next,
      `return /^\\/workspace\\/[^/]+$/.test(location.pathname) && location.pathname !== '/workspace/new' ? location.pathname.split('/')[2] : null;`,
      40_000,
    );
    if (who === 'signed out') {
      const said = await ev<Record<string, unknown>>(
        next,
        `const root = __deep('new-workspace-view')?.shadowRoot; const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
         return { path: location.pathname, submitError: text(root?.querySelector('.submit-error, .error-banner, [role="alert"]')), authModal: !!__deep('auth-modal[open], auth-modal .open') };`,
      );
      note('signed out, after Create Workspace', { slugId, ...said });
      if (!slugId) {
        await next.screenshot({ path: `${HERE}/3-signed-out-after-create.png` });
        await context.close();
        continue;
      }
    }
    const id = slugId?.split('--').at(-1) ?? '';
    const drawn = await until<{ error: unknown; paths: number; tree: string[] }>(
      next,
      `const { store } = await import('/state/store.js');
       const code = store.get('renderedCode') ?? '';
       if (!code.includes('./parts/gears.pathogen')) return null;
       const doc = __deep('svg-preview-pane')?.shadowRoot.querySelector('iframe')?.contentDocument;
       const paths = doc?.querySelectorAll('path').length ?? 0;
       if (!paths && !store.get('compilationError')) return null;
       const tree = __deepAll('file-tree [data-path], file-tree .row[data-path]').map((r) => r.getAttribute('data-path'));
       return { error: store.get('compilationError') ?? null, paths, tree };`,
      90_000,
    );
    if (who === 'signed in') {
      if (id) made.push(id);
      const got = (await api('GET', `/workspace/${id}`)) as {
        files?: Record<string, { sha256?: string }>;
        entryPoints?: string[];
      };
      check(
        '[signed in] Create Workspace makes it with every file, the font named by its hash, main.pathogen the main',
        JSON.stringify(Object.keys(got.files ?? {}).sort()) ===
          JSON.stringify(['data/sizes.csv', 'fonts/Baumans-Regular.ttf', 'main.pathogen', 'parts/gears.pathogen']) &&
          got.files?.['fonts/Baumans-Regular.ttf']?.sha256 === sha(BAUMANS) &&
          got.files?.['main.pathogen']?.sha256 === sha(MAIN) &&
          got.files?.['parts/gears.pathogen']?.sha256 === sha(GEARS) &&
          got.files?.['data/sizes.csv']?.sha256 === sha(SIZES) &&
          JSON.stringify(got.entryPoints) === JSON.stringify(['main.pathogen']),
        got,
      );
    }
    // Two layers: the three gears as one path, and the title's glyphs from the font file.
    check(
      `[${who}] the workspace draws the sample with no error: the gears and the title from the font file`,
      !!drawn && drawn.error === null && drawn.paths >= 2,
      drawn,
    );
    await pause(600);
    await next.screenshot({ path: `${HERE}/3-workspace-${who.replace(' ', '-')}.png` });
    check(`[${who}] no page errors`, errors.length === 0, errors);
    await context.close();
  }
} catch (err) {
  check('the run', false, (err as Error).stack ?? (err as Error).message);
} finally {
  for (const one of made) await api('DELETE', `/workspace/${one}`);
  d1(`DELETE FROM sessions WHERE token = '${OWNER.token}'; DELETE FROM users WHERE id = '${OWNER.id}';`);
  await Promise.race([browser.close(), pause(10_000)]);
  writeFileSync(RESULTS, `${JSON.stringify({ ran: new Date().toISOString(), failures, results }, null, 2)}\n`);
}
console.log(failures === 0 ? 'All checks passed' : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
