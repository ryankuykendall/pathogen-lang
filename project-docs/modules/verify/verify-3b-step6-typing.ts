// Phase 3b, step 6's typing gate (note 91, "Replaced the same day"; note 97),
// in the served playground against the dev API: a program that imports the
// largest CSV the playground holds (about 5 MB), typed into for real.
//
// 1. The page stays free while you type in the CSV: no long task over 100 ms
//    (one read of the file takes about 120 ms in Node). A small CSV, typed the
//    same way, is the control.
// 2. How soon after a pause the underline appears, and goes.
// 3. No late answer is ever shown: every answer the editor applies is for the
//    text it shows then.
// 4. For the user's decision (note 97): typing an import's hints in the
//    program, which reads the CSV on the page at each pause (from step 3).
//
//   npm run dev:stack
//   npx tsx project-docs/modules/verify/verify-3b-step6-typing.ts

import { writeFileSync } from 'node:fs';

import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const PAGES_URL = 'http://localhost:3000';
const DEV_API = 'http://localhost:8787';
const ANON_KEY = 'pathogen-lang:userId';
// Where the results go: step 6's file, or another (step 7 runs it again with the CSV highlighting).
const RESULTS = process.argv[2] ?? 'project-docs/modules/verify/verify-3b-step6-typing-results.json';
const ownerId = Array.from(
  { length: 21 },
  () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)],
).join('');

/** About `bytes` of short rows, the shape note 93's memory gate measured. */
function citiesCsv(bytes: number): { text: string; rows: number } {
  const lines = ['city,country,population,lat,lon'];
  let size = lines[0].length + 1;
  for (let i = 0; ; i++) {
    const line = `City${i},Norway,${10000 + (i % 90000)},${(59 + (i % 1000) / 1000).toFixed(3)},${(10 + (i % 500) / 100).toFixed(2)}`;
    if (size + line.length + 1 > bytes) break;
    lines.push(line);
    size += line.length + 1;
  }
  return { text: `${lines.join('\n')}\n`, rows: lines.length - 1 };
}

const BIG = citiesCsv(5_100_000);
const SMALL = citiesCsv(400);
const MAIN = [
  'import big from "./data/big.csv";',
  'import small from "./data/small.csv";',
  '',
  'define ViewBox(0, 0, 200, 100);',
  'circle(50, 50, 20);',
  'log(big.length, small.length);',
  '',
].join('\n');

const results: { check: string; ok: boolean; detail?: unknown }[] = [];
const measured: Record<string, unknown> = { bigBytes: BIG.text.length, bigRows: BIG.rows };
let failures = 0;
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(
    `${ok ? 'PASS' : 'FAIL'}: ${label}${detail === undefined ? '' : ` ${JSON.stringify(detail)?.slice(0, 600)}`}`,
  );
  results.push({ check: label, ok, ...(detail === undefined ? {} : { detail }) });
  if (!ok) failures++;
};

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

async function waitFor<T>(what: string, probe: () => Promise<T | null | false>, ms = 60_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await probe();
    if (value) return value;
    await pause(100);
  }
  console.log(`  (timed out waiting for ${what})`);
  return null;
}

// Long tasks, the page's keystrokes, and every answer the data check applies,
// with whether the text shown then has the mistake typed (line 2's cell count).
const INSTRUMENT = `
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
  window.__long = [];
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) window.__long.push({ start: e.startTime, duration: e.duration });
  }).observe({ type: 'longtask', buffered: true });
  window.__keys = [];
  document.addEventListener('keydown', () => window.__keys.push(performance.now()), true);
  // Each check the page sends its data checker's worker; __undoOnCheck, when set, runs once
  // right after the next one is sent, before its answer can come back.
  window.__checks = [];
  window.__undoOnCheck = null;
  const post = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function (message, transfer) {
    const sent = post.call(this, message, transfer);
    if (message && message.type === 'checkData') {
      window.__checks.push(performance.now());
      const undo = window.__undoOnCheck;
      window.__undoOnCheck = null;
      if (undo) queueMicrotask(undo);
    }
    return sent;
  };
`;

const WV = `window.__find('workspace-view')`;
const PANE = `${WV}.shadowRoot.querySelector('code-editor-pane')`;
const TREE = `window.__find('file-tree').shadowRoot`;

async function open(page: Page, path: string, length: number): Promise<void> {
  const at = (await page.evaluate(`(() => {
    const r = ${TREE}.querySelector('.row.file[data-path="${path}"]').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)) as { x: number; y: number };
  await page.mouse.click(at.x, at.y);
  await waitFor(`${path} in the editor`, async () => page.evaluate(`${PANE}._editor?.state.doc.length === ${length}`));
}

/** Put the cursor at the end of a line and focus the editor. */
async function cursorAtEndOf(page: Page, line: number): Promise<void> {
  await page.evaluate(`(() => {
    const view = ${PANE}._editor;
    const end = view.state.doc.line(${line}).to;
    view.dispatch({ selection: { anchor: end } });
    view.focus();
  })()`);
}

/** Record every answer the data check applies: when, how many mistakes, and line 2's cell count then. */
async function watchAnswers(page: Page): Promise<void> {
  await page.evaluate(`(() => {
    const pane = ${PANE};
    window.__answers = [];
    if (pane.__watched) return;
    pane.__watched = true;
    const apply = pane._markDataMistakes.bind(pane);
    pane._markDataMistakes = (editor, outcome) => {
      window.__answers.push({
        at: performance.now(),
        mistakes: outcome.mistakes.length,
        cells: editor.state.doc.line(2).text.split(',').length,
        readMs: outcome.readMs,
      });
      return apply(editor, outcome);
    };
  })()`);
}

interface Long {
  start: number;
  duration: number;
}

async function longTasksSince(page: Page, from: number): Promise<Long[]> {
  return ((await page.evaluate('window.__long')) as Long[]).filter((t) => t.start >= from);
}

const now = async (page: Page): Promise<number> => (await page.evaluate('performance.now()')) as number;

/** Three bursts of ten digits, 100 ms apart, with 1.5 s pauses: digits keep every cell a number. */
async function typeBursts(page: Page): Promise<void> {
  for (let burst = 0; burst < 3; burst++) {
    await page.keyboard.type('1234567890', { delay: 100 });
    await pause(1500);
  }
}

const summary = (tasks: Long[]): { count: number; longest: number; total: number } => ({
  count: tasks.length,
  longest: Math.round(Math.max(0, ...tasks.map((t) => t.duration))),
  total: Math.round(tasks.reduce((sum, t) => sum + t.duration, 0)),
});

const made: string[] = [];
const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1320, height: 860 } });
try {
  const page = await browser.newPage();
  page.on('dialog', (d) => void d.accept());
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  const compileTimes: number[] = [];
  page.on('console', (msg) => {
    const m = /^Compile time: ([\d.]+)ms/.exec(msg.text());
    if (m) compileTimes.push(Number(m[1]));
  });
  await page.evaluateOnNewDocument(INSTRUMENT);
  await page.evaluateOnNewDocument(
    (key: string, value: string) => {
      localStorage.setItem(key, value);
      localStorage.setItem('pathogen-theme', 'light');
    },
    ANON_KEY,
    ownerId,
  );
  const created = await api('POST', '/workspace', {
    name: '3b step 6 typing gate',
    files: {
      'main.pathogen': { text: MAIN },
      'data/big.csv': { text: BIG.text },
      'data/small.csv': { text: SMALL.text },
    },
    entryPoints: ['main.pathogen'],
  });
  const id = created.id as string;
  check(`the dev API holds a ${(BIG.text.length / 1e6).toFixed(2)} MB CSV (${BIG.rows} rows)`, typeof id === 'string');
  made.push(id);

  await page.goto(`${PAGES_URL}/workspace/${id}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await waitFor('the editor', async () => page.evaluate(`!!${PANE}?._editor`));
  const drawn = await waitFor('the first drawing', async () =>
    page.evaluate(
      `${WV}.shadowRoot.querySelector('svg-preview-pane') && document.body.innerHTML !== '' && window.__find('svg-preview-pane')?.shadowRoot?.querySelector('iframe') !== null`,
    ),
  );
  await waitFor('the first compile', async () => compileTimes.length > 0);
  check('the program compiles with the 5 MB CSV', drawn !== null && compileTimes.length > 0, { compileTimes });

  // 1a. The control: a small CSV.
  await open(page, 'data/small.csv', SMALL.text.length);
  await pause(1000);
  await cursorAtEndOf(page, 2);
  let from = await now(page);
  await typeBursts(page);
  const control = summary(await longTasksSince(page, from));
  measured.control = control;

  // 1b. The 5 MB CSV, typed the same way.
  await open(page, 'data/big.csv', BIG.text.length);
  await watchAnswers(page);
  await waitFor(
    'the first check',
    async () => ((await page.evaluate('window.__answers.length')) as number) > 0,
    30_000,
  );
  // Opening a file builds its editor state: wait for that to pass before measuring typing.
  await pause(1500);
  await cursorAtEndOf(page, 2);
  compileTimes.length = 0;
  from = await now(page);
  await typeBursts(page);
  const big = summary(await longTasksSince(page, from));
  measured.typingBig = big;
  measured.compileTimesWhileTyping = compileTimes.map(Math.round);
  check('typing in the 5 MB CSV: no long task over 100 ms on the page', big.longest <= 100, { big, control });
  const answers = (await page.evaluate('window.__answers')) as { readMs: number }[];
  measured.checkReadMs = answers.map((a) => Math.round(a.readMs));

  // 2. A cell too many on line 2: how soon the underline comes after the last key, and goes after the fix.
  await page.evaluate('window.__answers = []');
  await cursorAtEndOf(page, 2);
  await page.keyboard.type(',9', { delay: 100 });
  const typedAt = (await page.evaluate('window.__keys.at(-1)')) as number;
  const marked = await waitFor(
    'the underline',
    async () => {
      const a = (await page.evaluate('window.__answers')) as { at: number; mistakes: number }[];
      return a.find((x) => x.mistakes > 0) ?? null;
    },
    15_000,
  );
  const underlineMs = marked ? Math.round(marked.at - typedAt) : null;
  measured.underlineAfterPauseMs = underlineMs;
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  const fixedAt = (await page.evaluate('window.__keys.at(-1)')) as number;
  const cleared = await waitFor(
    'the underline to go',
    async () => {
      const a = (await page.evaluate('window.__answers')) as { at: number; mistakes: number }[];
      const last = a.at(-1);
      return last && last.at > fixedAt && last.mistakes === 0 ? last : null;
    },
    15_000,
  );
  measured.clearedAfterFixMs = cleared ? Math.round(cleared.at - fixedAt) : null;
  check(
    'a cell too many is underlined after the pause, and the fix clears it',
    underlineMs !== null && cleared !== null,
    { underlineMs, clearedMs: measured.clearedAfterFixMs },
  );
  const markedLine = (await page.evaluate(`(() => {
    const root = ${PANE}.shadowRoot;
    return root.querySelectorAll('.cm-error-line').length;
  })()`)) as number;
  check('no mark left after the fix', markedLine === 0, markedLine);

  // 3. A late answer: the mistake typed, its check sent, and the mistake taken back while the
  //    worker reads, five times. Each such answer comes back for a text no longer shown.
  await page.evaluate('window.__answers = []');
  const checksBefore = (await page.evaluate('window.__checks.length')) as number;
  const rounds = 5;
  for (let i = 0; i < rounds; i++) {
    await cursorAtEndOf(page, 2);
    // Taken back on the page the moment the check for the mistake is sent: its answer is always late.
    await page.evaluate(`window.__undoOnCheck = () => {
      const view = ${PANE}._editor;
      const line = view.state.doc.line(2);
      view.dispatch({ changes: { from: line.to - 2, to: line.to } });
    }`);
    await page.keyboard.type(',9', { delay: 20 });
    await pause(2500);
  }
  const rapid = (await page.evaluate('window.__answers')) as { mistakes: number; cells: number }[];
  const checks = ((await page.evaluate('window.__checks.length')) as number) - checksBefore;
  const undone = (await page.evaluate(`${PANE}._editor.state.doc.line(2).text.split(',').length`)) as number;
  const marksLeft = (await page.evaluate(`${PANE}.shadowRoot.querySelectorAll('.cm-error-line').length`)) as number;
  measured.lateAnswers = { rounds, checksSent: checks, answersShown: rapid.length };
  // Each round: the mistake's check (its answer late, dropped), then the text taken back (shown, nothing marked).
  check(
    'a late answer is never shown: each mistake taken back while its check was out marks nothing',
    checks === rounds * 2 &&
      rapid.length === rounds &&
      rapid.every((a) => a.mistakes === 0 && a.cells === 5) &&
      undone === 5 &&
      marksLeft === 0,
    { checks, shown: rapid, marksLeft },
  );

  // 4. For the decision: typing an import's hints in the program reads the CSV on the page at each pause.
  await open(page, 'main.pathogen', MAIN.length);
  await pause(2000);
  await page.evaluate(`(() => {
    const view = ${PANE}._editor;
    const line = view.state.doc.line(1);
    view.dispatch({ selection: { anchor: line.to - 1 } });
    view.focus();
  })()`);
  from = await now(page);
  // Not `skip: 0`: a hint at its default is the same reading as none. The editor closes `{` and `"`
  // itself, so the arrow steps over the closing quote. Two pauses with new hints: two re-reads.
  for (const part of [' with {', ' comment: "#', 'ArrowRight', ', skip: 1']) {
    if (part === 'ArrowRight') await page.keyboard.press('ArrowRight');
    else await page.keyboard.type(part, { delay: 100 });
    await pause(1500);
  }
  measured.hintsTyped = (await page.evaluate(`${PANE}._editor.state.doc.line(1).text`)) as string;
  const hints = summary(await longTasksSince(page, from));
  measured.typingHintsInProgram = hints;
  console.log(`  typing an import's hints (for the decision): ${JSON.stringify(hints)}`);

  check('no page errors', pageErrors.length === 0, pageErrors.length > 0 ? pageErrors : undefined);
} catch (err) {
  check('the run', false, (err as Error).message);
} finally {
  for (const id of made) await api('DELETE', `/workspace/${id}`).catch(() => undefined);
  await browser.close();
}

console.log(`\nMeasured: ${JSON.stringify(measured, null, 2)}`);
writeFileSync(RESULTS, `${JSON.stringify({ date: new Date().toISOString(), measured, results }, null, 2)}\n`);
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exitCode = failures ? 1 : 0;
