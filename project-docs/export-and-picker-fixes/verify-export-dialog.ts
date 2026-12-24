// The Export dialog's PDF settings, on the dev site, after the changes of 2026-12-24:
//
//   1. a note under "Bleed + crop marks" names the colour that fills the bleed
//      and the page around the artwork: the workspace's Background;
//   2. the size summary gives the file's page when it is larger than the trimmed one;
//   3. Page size shows its first choice whole;
//   4. a line says the file was written, and under what name;
//   5. the Margins field's stepper arrows are dark in the dark theme.
//
// The workspace is /workspace/scratch: nothing is saved. Pictures of the
// dialog's form, both themes, are written beside this file.
//
//   npx tsx project-docs/export-and-picker-fixes/verify-export-dialog.ts
//
// Needs `npm run dev:stack` and a fresh `npm run build:playground:dev`.
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const DOWNLOADS = join(ROOT, 'tmp', 'export-dialog-downloads');
const APP = 'http://localhost:3000';
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

const results: Array<{ name: string; ok: boolean; detail: string }> = [];
function check(name: string, ok: boolean, detail = ''): void {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `  [${detail}]` : ''}`);
}

const HELPERS = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };
  window.__modal = () => window.__deep('export-modal').shadowRoot;
  window.__flat = (el) => (el?.textContent ?? '').replace(/\\s+/g, ' ').trim();`;
const ev = async <T>(page: Page, src: string): Promise<T> => (await page.evaluate(`(async () => { ${HELPERS} ${src} })()`)) as T;
async function poll<T>(page: Page, src: string, ms = 30_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T>(page, src).catch(() => null);
    if (value) return value;
    await pause(200);
  }
  return null;
}
async function clickOn(page: Page, src: string, count = 1): Promise<void> {
  const at = await poll<{ x: number; y: number }>(page, `const el = ${src}; if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`, 15_000);
  if (!at) throw new Error(`never showed: ${src}`);
  await page.mouse.click(at.x, at.y, { count });
}

const CODE = "define ViewBox(0, 0, 297, 420);\nlet paper = PathLayer('paper') #{ fill: #f4f1ea; stroke: none; };\npaper.apply {\n  M 0 0\n  h 297\n  v 420\n  h -297\n  z\n}\nlet ring = PathLayer('ring') #{ fill: none; stroke: #1f3d36; stroke-width: 3; };\nring.apply {\n  circle(148.5, 210, 90);\n}\n";
const store = `(await import('/state/store.js')).store`;
const WHAT_TO_DO = 'If your drawing has its own background color, set Background to match before you export: it’s in the inspector’s Canvas section.';
const note =`__modal().querySelector('#pdf-page-fill-note')`;
const noteText = async (page: Page): Promise<string> => ev<string>(page, `const n = ${note}; return n.hidden ? '(hidden)' : __flat(n);`);
const summary = async (page: Page): Promise<string> => ev<string>(page, `return __flat(__modal().querySelector('#pdf-summary'));`);

async function setField(page: Page, id: string, value: string): Promise<void> {
  await clickOn(page, `__modal().querySelector('#${id}')`, 3);
  await page.keyboard.type(value, { delay: 20 });
  await page.keyboard.press('Tab');
  await pause(250);
}

async function openDialog(page: Page): Promise<void> {
  await ev(page, `document.dispatchEvent(new CustomEvent('open-export', { bubbles: true, composed: true })); return 1;`);
  const open = await poll(page, `return __deep('export-modal').classList.contains('open') && __modal().querySelector('.preview-area svg') ? 1 : null;`, 15_000);
  if (!open) throw new Error('the Export dialog never opened');
  await clickOn(page, `__modal().querySelector('.format-toggle button[data-format="pdf"]')`);
  await pause(300);
}
async function closeDialog(page: Page): Promise<void> {
  await clickOn(page, `__modal().querySelector('.cancel-btn')`);
  await poll(page, `return __deep('export-modal').classList.contains('open') ? null : 1;`, 5000);
}

async function formShot(page: Page, name: string): Promise<void> {
  const box = await ev<{ x: number; y: number; width: number; height: number }>(page, `const r = __modal().querySelector('.pdf-settings').getBoundingClientRect(); return { x: Math.max(0, r.left - 24), y: Math.max(0, r.top - 12), width: r.width + 48, height: Math.min(r.height + 24, innerHeight - Math.max(0, r.top - 12)) };`);
  await page.screenshot({ path: join(HERE, name), clip: box, captureBeyondViewport: false });
}

const browser = await puppeteer.launch({ headless: true });
const pageErrors: string[] = [];
for (const theme of ['light', 'dark']) {
  console.log(`\n=== ${theme} ===`);
  const page = await browser.newPage();
  page.on('pageerror', (e) => pageErrors.push(`${theme}: ${e.message}`));
  page.on('dialog', (d) => void d.dismiss().catch(() => {}));
  // The save dialog can't be answered in a headless browser: without it the
  // Export dialog downloads the file under the name it suggests.
  await page.evaluateOnNewDocument((t) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* no storage on about:blank */
    }
    delete (window as unknown as Record<string, unknown>).showSaveFilePicker;
    delete (Window.prototype as unknown as Record<string, unknown>).showSaveFilePicker;
  }, theme);
  await page.setViewport({ width: 1400, height: 1300, deviceScaleFactor: 2 });
  const state = Buffer.from(encodeURIComponent(JSON.stringify({ code: CODE }))).toString('base64');
  await page.goto(`${APP}/workspace/scratch?state=${encodeURIComponent(state)}`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  await poll(page, `return __deep('.cm-content') && ${store}.get('compilationStatus') === 'idle' ? 1 : null;`, 40_000);
  await pause(1500);
  const shown = await ev<string>(page, `return document.documentElement.dataset.theme ?? '(none)';`);
  check(`${theme}: the page is in the ${theme} theme`, shown === theme, shown);
  const background = await ev<string>(page, `return String(${store}.get('background'));`);
  const size = await ev<string>(page, `return ${store}.get('width') + ' × ' + ${store}.get('height');`);
  if (size !== '297 × 420') throw new Error(`the test drawing is ${size}, not 297 × 420: did it compile?`);

  await openDialog(page);

  // 3. Page size shows its first choice whole.
  const select = await ev<{ text: string; needs: number; room: number }>(
    page,
    `const s = __modal().querySelector('#pdf-page-size'); const cs = getComputedStyle(s);
     const g = document.createElement('canvas').getContext('2d'); g.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
     const text = s.options[s.selectedIndex].textContent;
     return { text, needs: Math.ceil(g.measureText(text).width), room: Math.floor(s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 20) };`,
  );
  check(`${theme}: Page size has room for "${select.text}"`, select.needs <= select.room, `${select.needs} px of text in ${select.room} px`);

  // 1 and 2, as the dialog comes: inches, margins 0.5, bleed ticked.
  let said = await noteText(page);
  check(`${theme}: with margins and a bleed, the note names both and the Background`, said === `The space around your artwork and the bleed, the strip a print shop trims off, are filled with the workspace’s Background, ${background}. ${WHAT_TO_DO}`, said);
  const swatch = await ev<{ swatch: string; expected: string }>(page, `const el = ${note}.querySelector('.fill-swatch'); const probe = document.createElement('span'); probe.style.background = ${JSON.stringify(background)}; document.body.appendChild(probe); const expected = getComputedStyle(probe).backgroundColor; probe.remove(); return { swatch: getComputedStyle(el).backgroundColor, expected };`);
  check(`${theme}: its swatch is the Background's colour`, swatch.swatch === swatch.expected, `${swatch.swatch} for ${background}`);
  let line = await summary(page);
  check(`${theme}: the summary gives the file's page`, /With the bleed and crop marks, the file’s page is [\d.]+ × [\d.]+ in\.$/.test(line), line);

  // The part 8 poster: centimetres, 29.7 wide, no margins.
  await ev(page, `const u = __modal().querySelector('#pdf-unit'); u.value = 'cm'; u.dispatchEvent(new Event('change', { bubbles: true })); return 1;`);
  await pause(250);
  await setField(page, 'pdf-art-w', '29.7');
  await setField(page, 'pdf-margin', '0');
  said = await noteText(page);
  check(`${theme}: with no margins, the note names the bleed alone, and says what a bleed is`, said === `The bleed, the strip a print shop trims off, is filled with the workspace’s Background, ${background}. ${WHAT_TO_DO}`, said);
  line = await summary(page);
  check(`${theme}: the A3 poster's summary`, line === 'Artwork 297 × 420 units prints at 29.7 × 42 cm — page 29.7 × 42 cm with margins. With the bleed and crop marks, the file’s page is 31.57 × 43.87 cm.', line);
  await clickOn(page, `__modal().querySelector('#pdf-summary')`);
  await pause(200);
  await formShot(page, `export-dialog-${theme}.png`);

  // 5. The Margins field with the caret in it.
  await clickOn(page, `__modal().querySelector('#pdf-margin')`);
  await pause(300);
  const scheme = await ev<string>(page, `return getComputedStyle(__modal().querySelector('#pdf-margin')).colorScheme;`);
  check(`${theme}: the Margins field draws its arrows for the ${theme} theme`, scheme === theme, scheme);
  const marginBox = await ev<{ x: number; y: number; width: number; height: number }>(page, `const r = __modal().querySelector('#pdf-margin').closest('.pdf-row').getBoundingClientRect(); return { x: r.left - 8, y: r.top - 8, width: r.width + 16, height: r.height + 16 };`);
  await page.mouse.move(marginBox.x + marginBox.width - 40, marginBox.y + marginBox.height / 2);
  await pause(200);
  await page.screenshot({ path: join(HERE, `export-dialog-margins-${theme}.png`), clip: marginBox, captureBeyondViewport: false });

  // 4. A download says so.
  const into = join(DOWNLOADS, theme);
  if (existsSync(into)) rmSync(into, { recursive: true });
  mkdirSync(into, { recursive: true });
  const cdp = await browser.target().createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: into, eventsEnabled: true });
  const before = await ev<string>(page, `return __flat(__modal().querySelector('.export-done'));`);
  check(`${theme}: no "written" line before a download`, before === '', before);
  await clickOn(page, `__modal().querySelector('.download-btn')`);
  const done = await poll<string>(page, `return __flat(__modal().querySelector('.export-done')) || null;`, 90_000);
  await pause(800);
  const files = readdirSync(into).filter((f) => f.endsWith('.pdf'));
  check(`${theme}: after the download a line names the file`, !!done && files.length === 1 && done === `Downloaded ${files[0]}.`, `"${done}"; in the folder: ${files.join(', ') || 'nothing'}`);
  if (files[0]) console.log(`     ${files[0]}: ${statSync(join(into, files[0])).size} bytes`);
  const still = await ev<{ open: boolean; button: string; colour: string }>(page, `return { open: __deep('export-modal').classList.contains('open'), button: __flat(__modal().querySelector('.download-btn')), colour: getComputedStyle(__modal().querySelector('.export-done')).color };`);
  check(`${theme}: the dialog is still open, its button ready again`, still.open && still.button.startsWith('Download PDF'), `${still.button}; the line's colour ${still.colour}`);
  const formBox = await ev<{ x: number; y: number; width: number; height: number }>(page, `const d = __modal().querySelector('.export-done'); d.scrollIntoView({ block: 'end' }); const r = d.getBoundingClientRect(); const a = __modal().querySelector('.form-actions').getBoundingClientRect(); return { x: a.left - 8, y: r.top - 60, width: a.width + 16, height: a.bottom - r.top + 68 };`);
  await page.screenshot({ path: join(HERE, `export-dialog-written-${theme}.png`), clip: formBox, captureBeyondViewport: false });

  // Bleed off, no margins: the artwork is the page, and the note has nothing to say.
  await clickOn(page, `__modal().querySelector('#pdf-print-prep')`);
  await pause(250);
  said = await noteText(page);
  check(`${theme}: with no bleed and no margins, there is no note`, said === '(hidden)', said);
  line = await summary(page);
  check(`${theme}: …and the summary is the trimmed page alone`, line === 'Artwork 297 × 420 units prints at 29.7 × 42 cm — page 29.7 × 42 cm with margins.', line);
  await setField(page, 'pdf-margin', '1');
  said = await noteText(page);
  check(`${theme}: with margins and no bleed, the note names the space around the artwork`, said === `The space around your artwork is filled with the workspace’s Background, ${background}. ${WHAT_TO_DO}`, said);

  // Another format takes the "written" line away.
  await clickOn(page, `__modal().querySelector('.format-toggle button[data-format="svg"]')`);
  await pause(200);
  check(`${theme}: choosing another format takes the "written" line away`, (await ev<string>(page, `return __flat(__modal().querySelector('.export-done'));`)) === '');
  await clickOn(page, `__modal().querySelector('.format-toggle button[data-format="pdf"]')`);
  await pause(200);
  await clickOn(page, `__modal().querySelector('#pdf-print-prep')`);
  await setField(page, 'pdf-margin', '0');

  // Escape in the dialog's own colour picker (Advanced Export Settings > Grid Color):
  // the picker shuts, with the typed colour kept, and the dialog stays open.
  const isOpen = (): Promise<boolean> => ev<boolean>(page, `return __deep('export-modal').classList.contains('open');`);
  const grid = `__modal().querySelector('#export-grid-color')`;
  const gridPicker = `${grid}.shadowRoot.querySelector('color-input')`;
  const pickerOpen = (): Promise<boolean> => ev<boolean>(page, `return ${gridPicker}.shadowRoot.querySelector('.panel').matches(':popover-open');`);
  await ev(page, `__modal().querySelector('.advanced-settings').open = true; return 1;`);
  await pause(200);
  await clickOn(page, grid);
  await poll(page, `return ${gridPicker}.shadowRoot.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 5000);
  await pause(300);
  await clickOn(page, `${gridPicker}.shadowRoot.querySelector('.info')`, 3);
  await page.keyboard.type('#aa5500', { delay: 30 });
  await pause(300);
  await page.keyboard.press('Escape');
  await pause(500);
  const gridValue = await ev<string>(page, `return ${grid}.value;`);
  check(`${theme}: Escape in the Grid Color picker's field shuts the picker, keeps the colour, and leaves the dialog open`, (await isOpen()) && !(await pickerOpen()) && gridValue === '#aa5500', `dialog ${(await isOpen()) ? 'open' : 'shut'}, picker ${(await pickerOpen()) ? 'open' : 'shut'}, grid colour ${gridValue}`);
  await clickOn(page, grid);
  await poll(page, `return ${gridPicker}.shadowRoot.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 5000);
  await pause(300);
  await ev(page, `${gridPicker}.shadowRoot.querySelector('.control input[type=range]').focus(); return 1;`);
  await page.keyboard.press('Escape');
  await pause(500);
  check(`${theme}: Escape on one of its sliders shuts the picker and leaves the dialog open`, (await isOpen()) && !(await pickerOpen()), `dialog ${(await isOpen()) ? 'open' : 'shut'}, picker ${(await pickerOpen()) ? 'open' : 'shut'}`);
  await page.keyboard.press('Escape');
  await poll(page, `return __deep('export-modal').classList.contains('open') ? null : 1;`, 5000);
  check(`${theme}: with the picker shut, the next Escape shuts the dialog`, !(await isOpen()));

  // A Background that paints nothing.
  await ev(page, `${store}.set('background', 'transparent'); return 1;`);
  await pause(300);
  await openDialog(page);
  said = await noteText(page);
  check(`${theme}: a transparent Background: the note says the bleed is bare paper, and what to do`, said === `The workspace’s Background is transparent, so the bleed, the strip a print shop trims off, is left as bare paper. ${WHAT_TO_DO}`, said);
  check(`${theme}: …with no swatch`, await ev<boolean>(page, `return ${note}.querySelector('.fill-color').hidden;`));
  await closeDialog(page);

  // A Background in another notation is shown as the workspace holds it.
  await ev(page, `${store}.set('background', 'oklch(96% 0.01 90)'); return 1;`);
  await pause(300);
  await openDialog(page);
  said = await noteText(page);
  check(`${theme}: an oklch Background is named as the workspace holds it`, said.startsWith('The bleed, the strip a print shop trims off, is filled with the workspace’s Background, oklch(96% 0.01 90).'), said);
  await closeDialog(page);
  await page.close();
}

check('no page errors', pageErrors.length === 0, pageErrors.join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
writeFileSync(join(HERE, 'verify-export-dialog-results.json'), `${JSON.stringify({ ran: new Date().toISOString().slice(0, 10), passed: results.length - failed.length, of: results.length, results }, null, 2)}\n`);
console.log(`\n${results.length - failed.length} of ${results.length} passed`);
process.exit(failed.length ? 1 : 0);
