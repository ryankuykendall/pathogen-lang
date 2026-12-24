// `obj.key = value` in the playground, on the dev site: what a person sees.
//
//   npm run dev:stack   (and npm run build:website:dev after any src/ change)
//   npx tsx project-docs/object-property-assignment/verify-playground.ts
//
// 1. A counting loop that writes with a dot draws what the command line draws.
// 2. `tally.length = 5`, a write to an enum and a write to a Point's property each show
//    their message in the error panel, with the line.
// 3. The page's own compiler, formatter and editor diagnostics (window.PathogenLang)
//    agree with the command line's: the same logs and messages, to the letter.
import puppeteer, { type Page } from 'puppeteer';

import { compile } from '../../src/index';

const PAGES_URL = 'http://localhost:3000';
const HEAD = 'define ViewBox(0, 0, 200, 100);\n';

const COUNTING = `${HEAD}let folds = ['mountain', 'valley', 'valley', 'mountain', 'valley'];
let tally = {
  mountains: 0,
};
for (fold in folds) {
  if (fold == 'mountain') {
    tally.mountains = tally.mountains + 1;
  } else {
    tally.valleys = isNull(tally.valleys) ? 1 : tally.valleys + 1;
  }
}
let rows = [
  {
    wide: 10,
  },
];
rows[0].wide = rows[0].wide * tally.valleys;
log(tally);
M 10 10
h calc(tally.mountains * 10)
v rows[0].wide
`;
const LENGTH = `${HEAD}let tally = {\n  a: 1,\n};\ntally.length = 5;\nM 10 10\nh 5\n`;
const ENUM = `${HEAD}enum Season { Spring = 'vernal', Summer = 'estival' }\nSeason.Spring = 'early';\nM 10 10\nh 5\n`;
const ENUM_BRACKET = `${HEAD}enum Season { Spring = 'vernal', Summer = 'estival' }\nSeason['Autumn'] = 'late';\nM 10 10\nh 5\n`;
const POINT = `${HEAD}let corner = Point(1, 2);\ncorner.x = 5;\nM 10 10\nh 5\n`;

/** What the command line's compiler says of a program: its path and logs, or its message. */
function here(source: string): { path: string | null; logs: string[]; said: string | null } {
  try {
    const result = compile(source);
    return {
      path: result.layers.map((layer) => ('data' in layer ? layer.data : '')).filter(Boolean).join(' | '),
      logs: result.logs.map((entry) => entry.parts.map((part) => part.value).join(' ')),
      said: null,
    };
  } catch (error) {
    return { path: null, logs: [], said: (error as Error).message };
  }
}

const encodeState = (code: string): string => btoa(encodeURIComponent(JSON.stringify({ code })));

interface Seen {
  pathData: string | null;
  errorPanelText: string | null;
  stale: boolean | null;
}

async function look(page: Page): Promise<Seen> {
  return page.evaluate(() => {
    const deepQuery = (root: Document | ShadowRoot | Element, selector: string): Element | null => {
      const direct = (root as Document).querySelector?.(selector);
      if (direct) return direct;
      for (const el of Array.from((root as Document).querySelectorAll?.('*') ?? [])) {
        if (el.shadowRoot) {
          const found = deepQuery(el.shadowRoot, selector);
          if (found) return found;
        }
      }
      return null;
    };
    const seen: { pathData: string | null; errorPanelText: string | null; stale: boolean | null } = { pathData: null, errorPanelText: null, stale: null };
    const container = deepQuery(document, '#preview-container');
    if (container) seen.stale = container.classList.contains('stale');
    const iframe = deepQuery(document, 'iframe') as HTMLIFrameElement | null;
    if (iframe?.contentDocument) {
      const ds = Array.from(iframe.contentDocument.querySelectorAll('path'))
        .map((p) => p.getAttribute('d') ?? '')
        .filter(Boolean);
      seen.pathData = ds.length > 0 ? ds.join(' | ') : null;
    }
    const panel = deepQuery(document, 'error-panel');
    if (panel?.shadowRoot && getComputedStyle(panel).display !== 'none') {
      const text = Array.from(panel.shadowRoot.children)
        .filter((child) => child.tagName !== 'STYLE')
        .map((child) => child.textContent ?? '')
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (text) seen.errorPanelText = text;
    }
    return seen;
  });
}

let failures = 0;
let checks = 0;
function check(label: string, ok: boolean, detail?: unknown): void {
  checks++;
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : `  ${JSON.stringify(detail)?.slice(0, 700)}`}`);
  if (!ok) failures++;
}

/** A message without its "Line N, col M: " start, as the error panel shows it beside "Line N:". */
const detailOf = (message: string): string => message.replace(/^Line \d+(, col \d+)?: /, '');
const lineOf = (message: string): string => /^Line (\d+)/.exec(message)?.[1] ?? '?';

const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1400, height: 1000 } });
try {
  async function open(code: string): Promise<{ page: Page; seen: Seen }> {
    const page = await browser.newPage();
    page.on('dialog', (dialog) => void dialog.dismiss());
    await page.evaluateOnNewDocument(() => {
      (window as unknown as { __name?: <T>(fn: T) => T }).__name = <T>(fn: T): T => fn;
      try {
        localStorage.setItem('pathogen-lang:userId', 'e2e-dot-write');
      } catch {
        /* ignore */
      }
    });
    await page.goto(`${PAGES_URL}/workspace/scratch?state=${encodeState(code)}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    let seen: Seen = { pathData: null, errorPanelText: null, stale: null };
    for (let i = 0; i < 40; i++) {
      await new Promise((r) => setTimeout(r, 500));
      seen = await look(page);
      if (seen.errorPanelText || (seen.pathData && seen.stale === false)) break;
    }
    return { page, seen };
  }

  {
    const expected = here(COUNTING);
    check('the command line: the counting loop compiles, and logs {mountains: 2, valleys: 3}', expected.said === null && expected.logs[0] === '{mountains: 2, valleys: 3}' && expected.path === 'M 10 10 h 20 v 30', expected);
    const { page, seen } = await open(COUNTING);
    check('the playground draws the same path, with no error panel', seen.errorPanelText === null && seen.pathData !== null && seen.pathData.includes(expected.path ?? 'none'), seen);

    const bundle = await page.evaluate(
      (sources: Record<string, string>) => {
        const lang = (window as unknown as { PathogenLang: any }).PathogenLang;
        const said: Record<string, string | null> = {};
        const logs: Record<string, string[]> = {};
        for (const [name, source] of Object.entries(sources)) {
          try {
            const result = lang.compile(source);
            said[name] = null;
            logs[name] = result.logs.map((entry: { parts: Array<{ value: string }> }) => entry.parts.map((part) => part.value).join(' '));
          } catch (error) {
            said[name] = (error as Error).message;
          }
        }
        const doc = new lang.StringTextDocument(sources.counting);
        const edits = lang.formatDocument(doc);
        const diagnostics = lang.getDiagnostics(doc).map((d: { message: string }) => d.message);
        return { said, logs, formattedSame: edits.length === 0, formatted: edits[0]?.newText ?? null, diagnostics };
      },
      { counting: COUNTING, length: LENGTH, enumDot: ENUM, enumBracket: ENUM_BRACKET, point: POINT },
    );
    check("the page's compiler logs what the command line logs", JSON.stringify(bundle.logs.counting) === JSON.stringify(expected.logs), bundle.logs);
    for (const [name, source] of Object.entries({ length: LENGTH, enumDot: ENUM, enumBracket: ENUM_BRACKET, point: POINT })) {
      const said = here(source).said;
      check(`the page's compiler gives the command line's message to the letter (${name}): ${said}`, said !== null && bundle.said[name] === said, bundle.said[name]);
    }
    check("the page's formatter leaves the dot writes as written", bundle.formattedSame, bundle.formatted);
    check("the page's editor diagnostics have nothing to say of them", bundle.diagnostics.length === 0, bundle.diagnostics);
    await page.close();
  }

  for (const [label, source] of [
    ['tally.length = 5', LENGTH],
    ["Season.Spring = 'early' on an enum", ENUM],
    ["Season['Autumn'] = 'late' on an enum", ENUM_BRACKET],
    ['corner.x = 5 on a Point', POINT],
  ] as const) {
    const said = here(source).said ?? '';
    const { page, seen } = await open(source);
    check(
      `${label}: the error panel shows the message, on line ${lineOf(said)}`,
      said !== '' && !!seen.errorPanelText?.includes(detailOf(said)) && new RegExp(`Line ${lineOf(said)}\\b`).test(seen.errorPanelText ?? ''),
      { said, seen },
    );
    await page.close();
  }
} finally {
  await browser.close();
}

console.log(failures === 0 ? `\nAll ${checks} checks passed.` : `\n${failures} of ${checks} check(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
