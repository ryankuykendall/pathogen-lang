// The colour picker, on the dev site, after the two corrections in
// playground/utils/color-input-fixes.ts:
//
//   1. its sliders show its value, however the value arrived;
//   2. Escape in its field keeps a typed colour and shuts the picker.
//
// Three places: the wrapper <pathogen-color-input> on its own (every colour
// format), the inspector's Canvas > Background in a workspace, and a colour
// chip in the editor. No workspace is saved: the workspace is /workspace/scratch.
//
//   npx tsx project-docs/export-and-picker-fixes/verify-picker.ts
//
// Needs `npm run dev:stack` and a fresh `npm run build:playground:dev`.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const HERE = dirname(fileURLToPath(import.meta.url));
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
  window.__rgb = (css) => {
    const c = document.createElement('canvas'); c.width = c.height = 1;
    const g = c.getContext('2d'); g.clearRect(0, 0, 1, 1); g.fillStyle = '#000'; g.fillStyle = css; g.fillRect(0, 0, 1, 1);
    return [...g.getImageData(0, 0, 1, 1).data];
  };
  window.__picker = (el) => {
    const s = el.shadowRoot;
    const panel = s.querySelector('.panel');
    return {
      value: el.value,
      space: el.colorspace,
      open: panel.matches(':popover-open'),
      field: s.querySelector('.info').value,
      sliders: [...s.querySelectorAll('.control')].map((c) => (c.querySelector('label')?.textContent ?? '').trim() + '=' + c.querySelector('input[type=range]').value).join(' '),
      focus: s.activeElement ? s.activeElement.tagName.toLowerCase() + '.' + s.activeElement.className + (s.activeElement.type ? '[' + s.activeElement.type + ']' : '') : 'none',
    };
  };`;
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
  const at = await poll<{ x: number; y: number }>(page, `const el = ${src}; if (!el) return null; const r = el.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`, 15_000);
  if (!at) throw new Error(`never showed: ${src}`);
  await page.mouse.click(at.x, at.y, { count });
}
interface Picker {
  value: string;
  space: string;
  open: boolean;
  field: string;
  sliders: string;
  focus: string;
}
const far = (a: number[], b: number[]): number => Math.max(...a.slice(0, 3).map((v, i) => Math.abs(v - b[i])));

const browser = await puppeteer.launch({ headless: true });
const pageErrors: string[] = [];

// ── 1. The wrapper alone, in every colour format ────────────────────────────
{
  const page = await browser.newPage();
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.setViewport({ width: 1200, height: 900 });
  await page.goto(`${APP}/storybook`, { waitUntil: 'networkidle2' });
  await pause(400);

  const cases: Array<{ id: string; space?: string; first: string; sliders?: string; second: string; secondSliders?: string }> = [
    { id: 'hex', first: '#336699', sliders: 'R=20 G=40 B=60 A=100', second: '#cc3311', secondSliders: 'R=80 G=20 B=7 A=100' },
    { id: 'hex8', first: '#33669980', sliders: 'R=20 G=40 B=60 A=50', second: '#cc331140' },
    { id: 'rgb', space: 'srgb', first: 'rgb(51 102 153)', sliders: 'R=20 G=40 B=60 A=100', second: 'rgb(204, 51, 17)' },
    { id: 'hsl', space: 'hsl', first: 'hsl(210 50% 40%)', sliders: 'H=210 S=50 L=40 A=100', second: 'hsl(11 85% 43%)', secondSliders: 'H=11 S=85 L=43 A=100' },
    { id: 'oklch', space: 'oklch', first: 'oklch(50% 0.1 250)', sliders: 'L=50 C=25 H=250 A=100', second: 'oklch(0.55 0.2 30)', secondSliders: 'L=55 C=50 H=30 A=100' },
    { id: 'oklab', space: 'oklab', first: 'oklab(0.7 0.16 0.1)', sliders: 'L=70 A=0.16 B=0.1 A=100', second: 'oklab(0.5 -0.1 0.1)' },
    { id: 'p3', space: 'display-p3', first: 'color(display-p3 0.2 0.4 0.6)', sliders: 'R=20 G=40 B=60 A=100', second: 'color(display-p3 0.8 0.2 0.1)' },
    { id: 'named', first: 'tomato', second: 'teal' },
  ];
  let top = 30;
  for (const c of cases) {
    const host = `document.querySelector('#${c.id}')`;
    const inner = `${host}.shadowRoot.querySelector('color-input')`;
    await ev(page, `
      const host = document.createElement('pathogen-color-input');
      host.id = ${JSON.stringify(c.id)};
      host.setAttribute('compact', '');
      ${c.space ? `host.setAttribute('colorspace', ${JSON.stringify(c.space)});` : ''}
      host.setAttribute('value', ${JSON.stringify(c.first)});
      host.style.cssText = 'position:fixed;left:30px;top:${top}px;width:28px;height:28px;z-index:99999';
      document.body.appendChild(host);
      window['events_${c.id}'] = [];
      host.addEventListener('color-change', (e) => window['events_${c.id}'].push(e.detail.value));
      return 1;`);
    top += 36;
    await pause(250);
    const events = async (): Promise<string[]> => ev<string[]>(page, `const l = window['events_${c.id}']; window['events_${c.id}'] = []; return l;`);
    const state = async (): Promise<Picker> => ev<Picker>(page, `return __picker(${inner});`);
    const nudge = async (): Promise<void> => {
      await ev(page, `${inner}.shadowRoot.querySelector('.control input[type=range]').focus(); return 1;`);
      await page.keyboard.press('ArrowRight');
      await pause(350);
    };

    // a. As made: the picker opens showing its value.
    await events();
    await clickOn(page, host);
    await poll(page, `return ${inner}.shadowRoot.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 5000);
    await pause(300);
    let s = await state();
    check(`${c.id}: opening keeps the value's text and sends no change`, s.value === c.first && (await events()).length === 0, `${s.value}`);
    if (c.sliders) check(`${c.id}: the sliders show ${c.first}`, s.sliders === c.sliders, s.sliders);
    const before = await ev<number[]>(page, `return __rgb(${JSON.stringify(c.first)});`);
    await nudge();
    s = await state();
    let after = await ev<number[]>(page, `return __rgb(${JSON.stringify(s.value)});`);
    let sent = await events();
    check(`${c.id}: one step of the first slider moves the colour one step`, far(before, after) <= 16 && sent.length >= 1, `${c.first} → ${s.value}, ${far(before, after)} of 255 apart`);
    await page.keyboard.press('Escape');
    await poll(page, `return ${inner}.shadowRoot.querySelector('.panel').matches(':popover-open') ? null : 1;`, 5000);

    // b. A value set from outside while the picker is shut.
    await ev(page, `${host}.value = ${JSON.stringify(c.second)}; return 1;`);
    await pause(200);
    await events();
    await clickOn(page, host);
    await poll(page, `return ${inner}.shadowRoot.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 5000);
    await pause(300);
    s = await state();
    check(`${c.id}: a value set from outside is kept as given when the picker opens`, s.value === c.second && (await events()).length === 0, s.value);
    if (c.secondSliders) check(`${c.id}: the sliders show ${c.second}`, s.sliders === c.secondSliders, s.sliders);
    const second = await ev<number[]>(page, `return __rgb(${JSON.stringify(c.second)});`);
    await nudge();
    s = await state();
    after = await ev<number[]>(page, `return __rgb(${JSON.stringify(s.value)});`);
    check(`${c.id}: after that, one step of a slider moves the colour one step`, far(second, after) <= 16, `${c.second} → ${s.value}, ${far(second, after)} apart`);

    // c. A value set from outside while the picker is open.
    await ev(page, `${host}.value = ${JSON.stringify(c.first)}; return 1;`);
    await pause(300);
    s = await state();
    sent = await events();
    if (c.sliders) check(`${c.id}: set while open, the sliders follow`, s.sliders === c.sliders && s.value === c.first, `${s.value} | ${s.sliders}`);
    await page.keyboard.press('Escape');
    await poll(page, `return ${inner}.shadowRoot.querySelector('.panel').matches(':popover-open') ? null : 1;`, 5000);
    await pause(150);
  }

  // d. Typing in the field, then Escape.
  {
    const host = `document.querySelector('#hex')`;
    const inner = `${host}.shadowRoot.querySelector('color-input')`;
    const events = async (): Promise<string[]> => ev<string[]>(page, `const l = window['events_hex']; window['events_hex'] = []; return l;`);
    const state = async (): Promise<Picker> => ev<Picker>(page, `return __picker(${inner});`);
    await ev(page, `${host}.value = '#f5f5f5'; return 1;`);
    await pause(200);
    await clickOn(page, host);
    await poll(page, `return ${inner}.shadowRoot.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 5000);
    await pause(300);
    await events();
    await clickOn(page, `${inner}.shadowRoot.querySelector('.info')`, 3);
    await page.keyboard.type('#f4f1ea', { delay: 30 });
    await pause(300);
    let s = await state();
    let sent = await events();
    check('typing a colour applies it', s.value === '#f4f1ea' && sent[sent.length - 1] === '#f4f1ea', sent.join(', '));
    check('the sliders follow the typed colour', s.sliders === 'R=96 G=95 B=92 A=100' || s.sliders === 'R=96 G=94 B=92 A=100', s.sliders);
    await page.keyboard.press('Escape');
    await pause(400);
    s = await state();
    sent = await events();
    check('Escape in the field keeps the typed colour', s.value === '#f4f1ea' && sent.length === 0, `${s.value}; events after Escape: ${sent.join(', ') || 'none'}`);
    check('…and shuts the picker with that one press', !s.open);
    check('…and leaves the keyboard on the picker’s button', s.focus.startsWith('button.trigger'), s.focus);

    // Text that isn't a colour, then Escape.
    await clickOn(page, host);
    await poll(page, `return ${inner}.shadowRoot.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 5000);
    await pause(300);
    await clickOn(page, `${inner}.shadowRoot.querySelector('.info')`, 3);
    await page.keyboard.type('#12345', { delay: 30 });
    await pause(300);
    s = await state();
    const applied = s.value; // #1234 parses on the way, as a four-digit colour
    await events();
    await page.keyboard.press('Escape');
    await pause(400);
    s = await state();
    sent = await events();
    check('Escape with text that isn’t a colour keeps the last colour that was applied', s.value === applied && !s.open && sent.length === 0, `${s.value}; field "${s.field}"; events: ${sent.join(', ') || 'none'}`);
    check('…and the field reads that colour again', s.field === applied, s.field);

    // Enter, then Escape, as before.
    await clickOn(page, host);
    await poll(page, `return ${inner}.shadowRoot.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 5000);
    await pause(300);
    await clickOn(page, `${inner}.shadowRoot.querySelector('.info')`, 3);
    await page.keyboard.type('#f4f1ea', { delay: 30 });
    await page.keyboard.press('Enter');
    await pause(300);
    await page.keyboard.press('Escape');
    await pause(400);
    s = await state();
    check('Enter, then Escape still keeps the colour and shuts the picker', s.value === '#f4f1ea' && !s.open, s.value);

    // A click outside.
    await clickOn(page, host);
    await poll(page, `return ${inner}.shadowRoot.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 5000);
    await pause(300);
    await clickOn(page, `${inner}.shadowRoot.querySelector('.info')`, 3);
    await page.keyboard.type('#e8e0d0', { delay: 30 });
    await pause(200);
    await page.mouse.click(900, 700);
    await pause(400);
    s = await state();
    check('a click outside keeps the typed colour and shuts the picker', s.value === '#e8e0d0' && !s.open, s.value);
  }
  await page.close();
}

// ── 2. Canvas > Background in a workspace, and 3. a colour chip in the editor ──
{
  const page = await browser.newPage();
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('dialog', (d) => void d.dismiss().catch(() => {}));
  await page.setViewport({ width: 1400, height: 950 });
  const code = 'define ViewBox(0, 0, 200, 120);\nlet ink = #336699;\nlet wash = oklch(0.5 0.1 250);\nlet square = PathLayer(\'square\') #{ fill: ink; stroke: wash; };\nsquare.apply {\n  M 40 30\n  h 120\n  v 60\n  h -120\n  z\n}\n';
  const state = Buffer.from(encodeURIComponent(JSON.stringify({ code }))).toString('base64');
  await page.goto(`${APP}/workspace/scratch?state=${encodeURIComponent(state)}`, { waitUntil: 'domcontentloaded' }).catch(() => {});
  const store = `(await import('/state/store.js')).store`;
  await poll(page, `return __deep('.cm-content') && ${store}.get('compilationStatus') === 'idle' ? 1 : null;`, 40_000);
  await pause(1500);

  const canvas = `__deep('canvas-panel')`;
  const bg = `${canvas}.shadowRoot.querySelector('#bg')`;
  const inner = `${bg}.shadowRoot.querySelector('color-input')`;
  if (!(await ev<boolean>(page, `return !!${store}.get('inspectorOpen');`))) await clickOn(page, `__deep('#inspector-open-btn')`);
  await poll(page, `return ${canvas} && ${canvas}.getBoundingClientRect().width > 0 ? 1 : null;`, 10_000);
  await pause(600);
  const read = async (): Promise<Picker & { row: string; store: string }> =>
    ev(page, `return { ...__picker(${inner}), row: ${canvas}.shadowRoot.querySelector('.bg-value').textContent.trim(), store: String(${store}.get('background')) };`);

  let s = await read();
  const came = s.store;
  await clickOn(page, bg);
  await poll(page, `return ${inner}.shadowRoot.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 5000);
  await pause(400);
  s = await read();
  const cameRgb = await ev<number[]>(page, `return __rgb(${JSON.stringify(came)});`);
  const expected = `R=${Math.round((cameRgb[0] / 255) * 100)} G=${Math.round((cameRgb[1] / 255) * 100)} B=${Math.round((cameRgb[2] / 255) * 100)} A=100`;
  check(`Background: the picker opens with its sliders on the Background (${came})`, s.sliders === expected, `${s.sliders}, expected ${expected}`);
  await clickOn(page, `${inner}.shadowRoot.querySelector('.info')`, 3);
  await page.keyboard.type('#f4f1ea', { delay: 30 });
  await pause(500);
  s = await read();
  check('Background: a typed colour is the Background', s.store === '#f4f1ea' && s.row === '#f4f1ea', `store ${s.store}, row ${s.row}`);
  await page.keyboard.press('Escape');
  await pause(600);
  s = await read();
  check('Background: Escape keeps it and shuts the picker', s.store === '#f4f1ea' && s.row === '#f4f1ea' && !s.open, `store ${s.store}, row ${s.row}, ${s.open ? 'open' : 'shut'}`);
  await pause(1200);
  s = await read();
  check('Background: it is still the typed colour a second later', s.store === '#f4f1ea', s.store);

  // Steps of a slider, with the Canvas section echoing each colour back.
  await clickOn(page, bg);
  await poll(page, `return ${inner}.shadowRoot.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 5000);
  await pause(400);
  await ev(page, `${inner}.shadowRoot.querySelector('.control input[type=range]').focus(); return 1;`);
  const steps: string[] = [];
  let held = true;
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('ArrowLeft');
    await pause(350);
    s = await read();
    steps.push(s.store);
    held = held && s.focus.includes('[range]');
  }
  const cream = await ev<number[]>(page, `return __rgb('#f4f1ea');`);
  const ended = await ev<number[]>(page, `return __rgb(${JSON.stringify(s.store)});`);
  check('Background: three steps of a slider are three small changes', new Set(steps).size === 3 && far(cream, ended) <= 24, steps.join(' → '));
  check('Background: the slider keeps the keyboard through them (it isn’t rebuilt under the hand)', held, s.focus);
  await page.screenshot({ path: join(HERE, 'verify-picker-background.png'), captureBeyondViewport: false });
  await page.keyboard.press('Escape');
  await pause(400);

  // 3. A colour chip in the editor.
  const chip = `__deep('color-input.cm-color-chip')`;
  const hasChip = await poll(page, `return ${chip} ? 1 : null;`, 10_000);
  check('editor: a colour chip is there', !!hasChip);
  if (hasChip) {
    const codeNow = async (): Promise<string> => ev<string>(page, `return String(${store}.get('code'));`);
    await clickOn(page, `${chip}.shadowRoot.querySelector('.trigger')`);
    await poll(page, `return ${chip}.shadowRoot.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 5000);
    await pause(400);
    let c = await ev<Picker>(page, `return __picker(${chip});`);
    check('editor: the chip’s picker opens with its sliders on #336699', c.sliders === 'R=20 G=40 B=60 A=100', c.sliders);
    check('editor: opening it leaves the code as it was', (await codeNow()).includes('let ink = #336699;'));
    await clickOn(page, `${chip}.shadowRoot.querySelector('.info')`, 3);
    await page.keyboard.type('#aa5500', { delay: 40 });
    await pause(600);
    const typed = await codeNow();
    check('editor: a typed colour is written into the code', typed.includes('let ink = #aa5500;'), typed.split('\n')[1]);
    await page.keyboard.press('Escape');
    await pause(600);
    const kept = await codeNow();
    const open = await ev<boolean>(page, `const el = ${chip}; return !!el && el.shadowRoot.querySelector('.panel').matches(':popover-open');`);
    check('editor: Escape keeps it in the code and shuts the picker', kept.includes('let ink = #aa5500;') && !open, `${kept.split('\n')[1]}; ${open ? 'open' : 'shut'}`);
    c = await ev<Picker>(page, `return __picker(${chip});`);
    console.log('     the chip afterwards:', JSON.stringify(c));
  }
  await page.close();
}

check('no page errors', pageErrors.length === 0, pageErrors.join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
writeFileSync(join(HERE, 'verify-picker-results.json'), `${JSON.stringify({ ran: new Date().toISOString().slice(0, 10), passed: results.length - failed.length, of: results.length, results }, null, 2)}\n`);
console.log(`\n${results.length - failed.length} of ${results.length} passed`);
process.exit(failed.length ? 1 : 0);
