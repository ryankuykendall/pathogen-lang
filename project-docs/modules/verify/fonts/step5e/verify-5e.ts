// Font files, build step 5e (note 110): the "Aa" pickers on the dev stack,
// signed in. The workspace (made through the API: the door is shut until 5g)
// holds main.pathogen (mockups v2's badge: an @font line for Raleway-Bold.ttf
// and two text layers), parts/kit.pathogen (a module loading the font from a
// folder), and two fonts: fonts/Raleway-Bold.ttf and
// fonts/Inconsolata-Regular.ttf.
//
// 1. The @font picker on a path line (mockup 4a): the list opens whole, the
//    file chosen; "In this workspace" with each file's path and own weight,
//    then "By family name" without the generic families. Choosing
//    Inconsolata writes its path and weight; one Undo puts the line back.
// 2. The text layer picker (mockup 4b): each font file by the name styles
//    use, "weight 700" for the one a line loads, "adds its @font line" for
//    the other, the generic families kept. Choosing Inconsolata-Regular
//    writes font-family and font-weight and adds its @font line after the
//    one there, nothing else; a size changed after it lands in the block;
//    Undo takes the size back, a second Undo both the pick's edits.
// 3. From parts/kit.pathogen, the @font picker writes `../fonts/…`.
// 4. Nothing is asked of Google Fonts with a path or a font file's name.
// Screenshots in both themes beside mockups v2 4a and 4b.
//
//   npm run dev:stack   (then npm run build:playground:dev after a change)
//   npx tsx project-docs/modules/verify/fonts/step5e/verify-5e.ts

import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const SHOTS = 'project-docs/modules/verify/fonts/step5e';
const RESULTS = `${SHOTS}/verify-5e-results.json`;
const pause = async (ms: number): Promise<void> => {
  await new Promise((r) => {
    setTimeout(r, ms);
  });
};
const results: { check: string; ok: boolean; detail?: unknown }[] = [];
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1200)}`}`);
  results.push({ check: label, ok, ...(ok || detail === undefined ? {} : { detail }) });
  if (!ok) failures++;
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
const OWNER = { id: `v5e-${tag}`, token: `v5e-${randomUUID()}`, handle: `v5e${tag}` };

async function api(method: string, path: string, body?: unknown): Promise<Record<string, unknown>> {
  const raw = body instanceof Uint8Array;
  const res = await fetch(`${DEV_API}${path}`, {
    method,
    headers: {
      Cookie: `pathogen_session=${OWNER.token}`,
      'Content-Type': raw ? 'application/octet-stream' : 'application/json',
    },
    ...(body !== undefined ? { body: raw ? body : JSON.stringify(body) } : {}),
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
  window.__pane = () => __deep('code-editor-pane');
  window.__cm = () => __pane()._editor;
  window.__doc = () => __cm().state.doc.toString();
  window.__popup = () => __cm().dom.querySelector('.cm-textlayer-editor');
  window.__list = () => {
    const list = __popup()?.querySelector('.cm-textlayer-font-dropdown');
    if (!list) return null;
    return [...list.children].map((el) => el.classList.contains('cm-textlayer-font-heading')
      ? ['heading', el.textContent]
      : el.classList.contains('cm-textlayer-font-file')
        ? ['file', el.querySelector('.cm-textlayer-font-name').textContent, el.querySelector('.cm-textlayer-font-detail').textContent, el.classList.contains('is-active')]
        : ['family', el.textContent, el.classList.contains('is-active')]);
  };
  window.__open = (n, search) => {
    const buttons = __cm().dom.querySelectorAll('.cm-textlayer-btn');
    buttons[n].click();
    const input = __popup().querySelector('.cm-textlayer-font-input');
    if (search !== undefined) { input.value = search; input.dispatchEvent(new Event('input', { bubbles: true })); }
    input.focus();
    return input.value;
  };
  window.__pick = (name) => {
    const row = [...__popup().querySelectorAll('.cm-textlayer-font-item')].find((el) =>
      (el.querySelector('.cm-textlayer-font-name')?.textContent ?? el.textContent) === name);
    row.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    return 1;
  };
  window.__undo = () => __pane()._cmModules.commands.undo(__cm());
  window.__close = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function until<T>(page: Page, src: string, ms = 60_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T | null>(page, src).catch(() => null);
    if (value) return value;
    await pause(100);
  }
  return null;
}

const BOLD = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Bold.ttf')));
const MONO = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Inconsolata', 'Inconsolata-Regular.ttf')));
const MAIN = [
  "// A badge, set in the workspace's own font.",
  '@font "./fonts/Raleway-Bold.ttf" 700;',
  '',
  'define ViewBox(0, 0, 240, 90);',
  "define TextLayer('title') #{ font-family: Raleway-Bold; font-weight: 700; font-size: 34; fill: #1f2a44; text-anchor: middle; }",
  "define TextLayer('label') #{ font-family: sans-serif; font-size: 9; fill: #555; }",
  '',
  'rect(10, 10, 220, 70);',
  "layer('title').apply {",
  '  text(120, 57)`Gear Works`',
  '}',
  "layer('label').apply {",
  '  text(120, 74)`EST. 2026`',
  '}',
  '',
].join('\n');
const KIT = ['module;', '@font "../fonts/Raleway-Bold.ttf" 700;', '', 'export const size = 34;', ''].join('\n');
const GENERICS = ['sans-serif', 'serif', 'monospace', 'cursive'];

const now = Date.now();
d1(
  `INSERT INTO users (id, email, email_lower, handle, display_name, created_at, verified_at) VALUES ('${OWNER.id}', '${OWNER.id}@example.invalid', '${OWNER.id}@example.invalid', '${OWNER.handle}', 'Verify fonts 5e', ${now}, ${now}); ` +
    `INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES ('${OWNER.token}', '${OWNER.id}', ${now}, ${now + 3_600_000});`,
);
const made: string[] = [];
const browser = await puppeteer.launch({ headless: 'shell', args: ['--window-size=1320,860'] });
try {
  const created = await api('POST', '/workspace', {
    name: `Gear Works badge ${tag}`,
    files: { 'main.pathogen': { text: MAIN }, 'parts/kit.pathogen': { text: KIT } },
    folders: ['parts'],
    entryPoints: ['main.pathogen'],
  });
  const id = created.id as string;
  made.push(id);
  const fonts: Record<string, Uint8Array> = {
    'fonts/Raleway-Bold.ttf': BOLD,
    'fonts/Inconsolata-Regular.ttf': MONO,
  };
  for (const bytes of Object.values(fonts)) await api('PUT', `/workspace/${id}/font`, bytes);
  const rev = ((await api('GET', `/workspace/${id}`)) as { rev?: number }).rev ?? 0;
  const saved = await api('PUT', `/workspace/${id}`, {
    files: {
      'main.pathogen': { sha256: sha(MAIN) },
      'parts/kit.pathogen': { sha256: sha(KIT) },
      ...Object.fromEntries(Object.entries(fonts).map(([p, b]) => [p, { sha256: sha(b) }])),
    },
    folders: ['parts'],
    entryPoints: ['main.pathogen'],
    baseRev: rev,
  });
  check('the workspace holds main.pathogen, parts/kit.pathogen and two fonts', saved.status === 200, saved);
  const slugId = `${created.slug as string}--${id}`;

  for (const theme of ['light', 'dark'] as const) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1320, height: 860 });
    const errors: string[] = [];
    const google: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (r.url().includes('fonts.googleapis.com') || r.url().includes('fonts.gstatic.com')) google.push(r.url());
    });
    await page.setCookie({ name: 'pathogen_session', value: OWNER.token, domain: 'localhost', path: '/' });
    await page.evaluateOnNewDocument((t: string) => {
      localStorage.setItem('pathogen-theme', t);
    }, theme);
    await page.goto(`${PAGES_URL}/workspace/${slugId}`, { waitUntil: 'domcontentloaded' });
    await until(
      page,
      `const { store } = await import('/state/store.js'); return (store.get('renderedCode') ?? '').includes('Gear Works') && __cm()?.dom.querySelectorAll('.cm-textlayer-btn').length === 3 ? 1 : null;`,
      120_000,
    );

    // 1. The @font picker on the path line (mockup 4a).
    const opened = await ev<string>(page, `return __open(0);`);
    const atFont = await until<unknown[][]>(
      page,
      `const list = __list(); return list && list.filter((r) => r[0] === 'file' && r[2].includes('· weight')).length === 2 ? list : null;`,
    );
    const families = (atFont ?? []).filter((r) => r[0] === 'family').map((r) => r[1]);
    check(
      `${theme}: the @font picker on a path line: the list whole, the file chosen; each file's path and own weight; "By family name" without the generic families`,
      opened === '' &&
        JSON.stringify((atFont ?? []).slice(0, 4)) ===
          JSON.stringify([
            ['heading', 'In this workspace'],
            ['file', 'Inconsolata-Regular.ttf', './fonts/Inconsolata-Regular.ttf · weight 400', false],
            ['file', 'Raleway-Bold.ttf', './fonts/Raleway-Bold.ttf · weight 700', true],
            ['heading', 'By family name'],
          ]) &&
        families.length > 10 &&
        !families.some((f) => GENERICS.includes(f as string)),
      { opened, atFont: atFont?.slice(0, 8), generics: families.filter((f) => GENERICS.includes(f as string)) },
    );
    await pause(400);
    await page.screenshot({ path: `${SHOTS}/4a-font-picker-${theme}.png` });
    await ev(page, `return __pick('Inconsolata-Regular.ttf');`);
    const picked = await until<string>(
      page,
      `const line = __doc().split('\\n')[1]; return line.includes('Inconsolata') ? line : null;`,
    );
    await ev(page, `__undo(); return 1;`);
    const undone = await ev<string>(page, `return __doc();`);
    check(
      `${theme}: choosing Inconsolata writes its path and weight; one Undo puts the line back`,
      picked === '@font "./fonts/Inconsolata-Regular.ttf" 400;' && undone === MAIN,
      { picked, undoneSame: undone === MAIN },
    );
    await ev(page, `__close(); return 1;`);

    // 2. The text layer picker (mockup 4b): the title's, its family chosen.
    await ev(page, `return __open(1, '');`);
    const textLayer = await until<unknown[][]>(
      page,
      `const list = __list(); return list && list.some((r) => r[0] === 'file') && list.some((r) => r[0] === 'family') ? list : null;`,
    );
    const textFamilies = (textLayer ?? []).filter((r) => r[0] === 'family').map((r) => r[1]);
    check(
      `${theme}: the text layer picker: each file by the name styles use, "weight 700" for the one loaded, "adds its @font line" for the other; the generic families kept`,
      JSON.stringify((textLayer ?? []).slice(0, 4)) ===
        JSON.stringify([
          ['heading', 'In this workspace'],
          ['file', 'Inconsolata-Regular', './fonts/Inconsolata-Regular.ttf · adds its @font line', false],
          ['file', 'Raleway-Bold', './fonts/Raleway-Bold.ttf · weight 700', true],
          ['heading', 'By family name'],
        ]) && GENERICS.every((g) => textFamilies.includes(g)),
      textLayer?.slice(0, 8),
    );
    await pause(400);
    await page.screenshot({ path: `${SHOTS}/4b-textlayer-picker-${theme}.png` });
    await ev(page, `__close(); return 1;`);

    // The label's: Inconsolata-Regular chosen, its line added.
    await ev(page, `return __open(2, '');`);
    await until(page, `return __list()?.some((r) => r[0] === 'file') ? 1 : null;`);
    await ev(page, `return __pick('Inconsolata-Regular');`);
    const afterPick = await until<string>(page, `const d = __doc(); return d !== ${JSON.stringify(MAIN)} ? d : null;`);
    const expected = MAIN.replace(
      '@font "./fonts/Raleway-Bold.ttf" 700;',
      '@font "./fonts/Raleway-Bold.ttf" 700;\n@font "./fonts/Inconsolata-Regular.ttf" 400;',
    ).replace(
      '#{ font-family: sans-serif; font-size: 9; fill: #555; }',
      '#{ font-family: Inconsolata-Regular; font-size: 9; fill: #555; font-weight: 400; }',
    );
    check(
      `${theme}: choosing Inconsolata-Regular writes font-family and font-weight and adds its @font line after the one there, nothing else`,
      afterPick === expected,
      { afterPick },
    );
    // Apart in time, so the history keeps the two changes apart.
    await pause(800);
    await ev(
      page,
      `const size = __popup().querySelector('input.cm-textlayer-number'); size.value = '10'; size.dispatchEvent(new Event('input', { bubbles: true })); return 1;`,
    );
    const afterSize = await ev<string>(page, `return __doc();`);
    await ev(page, `__undo(); return 1;`);
    const undoSize = await ev<string>(page, `return __doc();`);
    await ev(page, `__undo(); return 1;`);
    const undoPick = await ev<string>(page, `return __doc();`);
    check(
      `${theme}: a size changed after it lands in the block; Undo takes the size back, a second Undo both the pick's edits`,
      afterSize === expected.replace('font-size: 9;', 'font-size: 10;') && undoSize === expected && undoPick === MAIN,
      { afterSize, undoSize: undoSize === expected, undoPick: undoPick === MAIN },
    );
    await ev(page, `__close(); return 1;`);

    // 3. From parts/kit.pathogen: `../fonts/…`.
    await ev(
      page,
      `__deep('file-tree').shadowRoot.querySelector('.row.file[data-path="parts/kit.pathogen"]').click(); return 1;`,
    );
    await until(
      page,
      `const { store } = await import('/state/store.js'); return store.get('openFile') === 'parts/kit.pathogen' && __cm().dom.querySelectorAll('.cm-textlayer-btn').length === 1 ? 1 : null;`,
    );
    await ev(page, `return __open(0);`);
    const kitList = await until<unknown[][]>(
      page,
      `const list = __list(); return list && list.filter((r) => r[0] === 'file' && r[2].includes('· weight')).length === 2 ? list : null;`,
    );
    await ev(page, `return __pick('Inconsolata-Regular.ttf');`);
    const kitLine = await until<string>(
      page,
      `const line = __doc().split('\\n')[1]; return line.includes('Inconsolata') ? line : null;`,
    );
    check(
      `${theme}: from parts/kit.pathogen, each file written ../fonts/…; choosing one writes that path`,
      JSON.stringify((kitList ?? []).slice(1, 3)) ===
        JSON.stringify([
          ['file', 'Inconsolata-Regular.ttf', '../fonts/Inconsolata-Regular.ttf · weight 400', false],
          ['file', 'Raleway-Bold.ttf', '../fonts/Raleway-Bold.ttf · weight 700', true],
        ]) && kitLine === '@font "../fonts/Inconsolata-Regular.ttf" 400;',
      { kitList: kitList?.slice(0, 3), kitLine },
    );
    await ev(page, `__undo(); __close(); return 1;`);

    // 4. Nothing asked of Google with a path or a font file's name.
    const leaked = google.filter((u) => /Raleway-Bold|Inconsolata-Regular|\.ttf|%2Ffonts|fonts%2F/i.test(u));
    check(`${theme}: nothing asked of Google Fonts with a path or a font file's name`, leaked.length === 0, {
      leaked,
      google: google.length,
    });
    check(`${theme}: no page errors`, errors.length === 0, errors);
    await page.close();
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
