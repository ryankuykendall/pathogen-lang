// The calc() rule in the playground, on the dev site: what a person sees.
//
//   npm run dev:stack   (and npm run build:website:dev after any src/ change)
//   npx tsx project-docs/calc-strictness/verify-playground.ts
//
// 1. `calc(a << b)` in a let: the error panel shows the rule's message, with its line.
// 2. The same in a function nothing calls: the same.
// 3. `calc((a << b).length)` in a path command: draws, no error panel.
// 4. The chain with no calc(): draws.
// 5. The page's own compiler and formatter (window.PathogenLang) agree with the command
//    line's: the message to the letter, and Format Document keeps `(a << b).length`.
import puppeteer, { type Page } from 'puppeteer';

import { calcNotANumberMessage, MERGE_IN_CALC_MESSAGE } from '../../src/calc-messages';

const PAGES_URL = 'http://localhost:3000';
const HEAD = 'define ViewBox(0, 0, 200, 100);\nlet a = @{\n  h 50\n};\nlet b = @{\n  v 30\n};\n';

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
      // Every word the panel shows, in order: the message's backticks are their
      // own elements, so a leaf-by-leaf read would miss the text around them.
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
function check(label: string, ok: boolean, detail?: unknown): void {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : `  ${JSON.stringify(detail)?.slice(0, 600)}`}`);
  if (!ok) failures++;
}

const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1400, height: 1000 } });
try {
  async function open(code: string): Promise<{ page: Page; seen: Seen }> {
    const page = await browser.newPage();
    page.on('dialog', (dialog) => void dialog.dismiss());
    await page.evaluateOnNewDocument(() => {
      (window as unknown as { __name?: <T>(fn: T) => T }).__name = <T>(fn: T): T => fn;
      try {
        localStorage.setItem('pathogen-lang:userId', 'e2e-calc-merge');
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
    const { page, seen } = await open(`${HEAD}let c = calc(a << b);\nM 10 10\nc.draw();\n`);
    check('calc(a << b) in a let: the error panel shows the rule', !!seen.errorPanelText?.includes("'<<' can't be an operator in calc()"), seen);
    check('… with the whole message', !!seen.errorPanelText?.includes(MERGE_IN_CALC_MESSAGE), seen.errorPanelText);
    check('… and its line, 8', /\b8\b/.test(seen.errorPanelText ?? ''), seen.errorPanelText);
    await page.close();
  }
  {
    const { page, seen } = await open(`${HEAD}fn both() {\n  return calc(a << b);\n}\nM 10 10\nh 5\n`);
    check('the same in a function nothing calls', !!seen.errorPanelText?.includes(MERGE_IN_CALC_MESSAGE), seen);
    await page.close();
  }
  // The report of 2026-12-21: an evaluator error with no position was shown on line 1.
  // `shape << size` on line 15 has no calc() for the rules to catch, so it still fails
  // while running, and must say line 15 (note 05).
  {
    // HEAD is 7 lines, 6 spacers make 13, `let size` is 14, and the merge is on 15.
    const filler = Array.from({ length: 6 }, (_, i) => `// spacer ${i + 1}`).join('\n');
    const { page, seen } = await open(`${HEAD}${filler}\nlet size = 3;\nlet both = a << size;\nM 10 10\nh 5\n`);
    check(
      'a << size on line 15, where the two don’t merge: the error panel says line 15, not line 1',
      !!seen.errorPanelText?.includes('Operator << requires matching operand types') && /Line 15\b/.test(seen.errorPanelText ?? '') && !/Line 1\b(?!\d)/.test(seen.errorPanelText ?? ''),
      seen,
    );
    await page.close();
  }
  // The second rule: calc() works out a number or an angle.
  {
    const { page, seen } = await open(`${HEAD}let wide = 120;\nlet fits = calc(wide > 100);\nM 10 10\nh 5\n`);
    check('calc(wide > 100): the error panel says it gives true or false, found by reading, on line 9', !!seen.errorPanelText?.includes(calcNotANumberMessage('true or false')) && /\b9\b/.test(seen.errorPanelText ?? ''), seen);
    await page.close();
  }
  {
    const { page, seen } = await open(`${HEAD}let sizes = [10, 20];\nlet half = calc(sizes);\nM 10 10\nh 5\n`);
    check('calc(sizes), a list by name: the error panel says it gives a list, found while running, on line 9', !!seen.errorPanelText?.includes(calcNotANumberMessage('a list')) && /\b9\b/.test(seen.errorPanelText ?? ''), seen);
    await page.close();
  }
  {
    const { page, seen } = await open(`${HEAD}let wide = 120;\nlet isWide = wide > 100;\nM 10 10\nh calc(isWide)\n`);
    check('h calc(isWide), a boolean in a path argument: an error, not h 1', !!seen.errorPanelText?.includes(calcNotANumberMessage('true or false')), seen);
    await page.close();
  }
  {
    const { page, seen } = await open(`${HEAD}let wide = 120;\nlet isWide = wide > 100;\nM 10 10\nh calc(isWide ? 1 : 0)\nv calc(wide > 100 ? 8 : 4)\n`);
    check('a ternary that chooses a number draws: M 10 10 h 1 v 8', seen.errorPanelText === null && !!seen.pathData?.includes('M 10 10 h 1 v 8'), seen);
    await page.close();
  }
  {
    const { page, seen } = await open(`${HEAD}M 10 10\nh calc((a << b).length)\n`);
    check('calc((a << b).length) draws, with no error panel', seen.errorPanelText === null && !!seen.pathData?.includes('M 10 10 h 80'), seen);
    await page.close();
  }
  {
    const { page, seen } = await open(`${HEAD}let c = a << b << a;\nM 10 10\nc.draw();\n`);
    check('the chain with no calc() draws', seen.errorPanelText === null && !!seen.pathData?.includes('M 10 10 h 50 v 30 h 50'), seen);

    const bundle = await page.evaluate((head: string) => {
      const lang = (window as unknown as { PathogenLang: any }).PathogenLang;
      let said = '';
      try {
        lang.compile(`${head}let c = calc(a << b);`);
      } catch (error) {
        said = (error as Error).message;
      }
      const source = `${head}let n = (a << b).length;\nM 10 10\nh calc((a << b).length)\n`;
      const doc = new lang.StringTextDocument(source);
      const edits = lang.formatDocument(doc);
      const formatted = edits.length === 0 ? source : edits[0].newText;
      const diagnostics = lang.getDiagnostics(new lang.StringTextDocument(`${head}let c = calc(a << b);`)).map((d: { message: string; range: { start: { line: number } } }) => `${d.range.start.line + 1}: ${d.message}`);
      return { said, formattedSame: formatted === source, formatted, diagnostics };
    }, HEAD);
    check("the page's compiler gives the message to the letter", bundle.said === `Parse error at line 8, column 14: ${MERGE_IN_CALC_MESSAGE}`, bundle.said);
    check("the page's editor diagnostics give it too, on line 8", bundle.diagnostics.length === 1 && bundle.diagnostics[0] === `8: ${MERGE_IN_CALC_MESSAGE}`, bundle.diagnostics);
    check("the page's formatter keeps (a << b).length", bundle.formattedSame, bundle.formatted);
    await page.close();
  }
} finally {
  await browser.close();
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) FAILED.`);
process.exit(failures === 0 ? 0 : 1);
