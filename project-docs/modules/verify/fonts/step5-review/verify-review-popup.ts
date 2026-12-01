// Font files, step 5's code review (note 110): the text layer picker's two
// fixes, on a scratch page of the dev stack (CodeMirror isn't installed for
// the unit tests).
//
// 1. A value typed by hand while the popup is open stays: a later change in
//    the popup writes only its own property (finding 4).
// 2. A block the compiler can't read (its last `;` missing): nothing is
//    written, and the popup says why (finding 5). (`font-size: 34 fill: red;`
//    is one declaration to the compiler, its value `34 fill: red`: the picker
//    replaces that value whole, as the compiler reads it.)
//
//   npm run dev:stack   (then npm run build:playground:dev after a change)
//   npx tsx project-docs/modules/verify/fonts/step5-review/verify-review-popup.ts

import { writeFileSync } from 'node:fs';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const SHOTS = 'project-docs/modules/verify/fonts/step5-review';
const results: { check: string; ok: boolean; detail?: unknown }[] = [];
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 900)}`}`);
  results.push({ check: label, ok, ...(detail === undefined ? {} : { detail }) });
  if (!ok) failures++;
};
const DEEP = `window.__deep = (sel, root = document) => { const f = root.querySelector(sel); if (f) return f;
  for (const el of root.querySelectorAll('*')) { if (el.shadowRoot) { const g = window.__deep(sel, el.shadowRoot); if (g) return g; } } return null; };
  window.__cm = () => __deep('code-editor-pane')._editor;
  window.__line = (n) => __cm().state.doc.line(n).text;
  window.__size = (v) => { const s = __cm().dom.querySelector('.cm-textlayer-editor input.cm-textlayer-number'); s.value = v; s.dispatchEvent(new Event('input', { bubbles: true })); };`;
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;

async function open(page: Page, line: string): Promise<void> {
  const source = [
    'define ViewBox(0, 0, 240, 90);',
    line,
    "layer('title').apply {",
    '  text(20, 57)`Gear Works`',
    '}',
    '',
  ].join('\n');
  const state = Buffer.from(encodeURIComponent(JSON.stringify({ code: source }))).toString('base64');
  await page.goto(`http://localhost:3000/workspace/scratch?state=${state}`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 300; i++) {
    const ready = await ev<boolean>(page, `return !!__cm()?.dom.querySelector('.cm-textlayer-btn');`).catch(
      () => false,
    );
    if (ready) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  await ev(page, `__cm().dom.querySelector('.cm-textlayer-btn').click(); return 1;`);
}

const browser = await puppeteer.launch({ headless: 'shell' });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1320, height: 860 });

  // 1. A value typed by hand while the popup is open.
  await open(page, "define TextLayer('title') #{ font-family: sans-serif; font-weight: 700; font-size: 34; }");
  await ev(page, `__size('40'); return 1;`);
  await ev(
    page,
    `const text = __line(2); const at = __cm().state.doc.line(2).from + text.indexOf('700');
     __cm().dispatch({ changes: { from: at, to: at + 3, insert: '800' } }); return 1;`,
  );
  await ev(page, `__size('41'); return 1;`);
  const line = await ev<string>(page, `return __line(2);`);
  const open1 = await ev<boolean>(page, `return !!__cm().dom.querySelector('.cm-textlayer-editor');`);
  check(
    'a weight typed by hand while the popup is open stays; the size the popup changes is written',
    line === "define TextLayer('title') #{ font-family: sans-serif; font-weight: 800; font-size: 41; }" && open1,
    { line, open1 },
  );

  // 2. A block the compiler can't read: its last declaration has no `;`.
  await open(page, "define TextLayer('title') #{ font-family: sans-serif; font-size: 34 }");
  const before = await ev<string>(page, `return __line(2);`);
  await ev(page, `__size('40'); return 1;`);
  const after = await ev<string>(page, `return __line(2);`);
  const notice = await ev<string | null>(
    page,
    `const n = __cm().dom.querySelector('.cm-textlayer-editor .cm-textlayer-notice'); return n && !n.hidden ? n.textContent : null;`,
  );
  check(
    'a block with a mistake: nothing is written, and the popup says why',
    after === before &&
      notice === 'This style block has a mistake, so the picker can’t change it. Fix the line its error names first.',
    { before, after, notice },
  );
  await page.screenshot({ path: `${SHOTS}/notice-light.png` });
} catch (err) {
  check('the run', false, (err as Error).stack ?? (err as Error).message);
} finally {
  await browser.close();
  writeFileSync(
    `${SHOTS}/verify-review-popup-results.json`,
    `${JSON.stringify({ ran: new Date().toISOString(), failures, results }, null, 2)}\n`,
  );
}
console.log(failures === 0 ? 'All checks passed' : `${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
