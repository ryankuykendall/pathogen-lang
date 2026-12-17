// A built-in function named as a test is refused, the same on the command line and
// in the playground (2026-12-16; docs/syntax.md "Logical Operators").
//
//   npx tsx project-docs/modules-articles/verify/builtin-as-condition/verify-surfaces.ts
//
// Needs the dev stack on :3000 with the playground rebuilt after the change
// (npm run build, then npm run build:website:dev). The VS Code preview compiles with
// the same bundle (npm run build:vscode); it isn't opened here.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { Command } from 'commander';
import puppeteer, { type Page } from 'puppeteer';

const MESSAGE = '`PI` is a built-in function, so it always counts as true — call it: `PI()`';

// Each refused program, with the line its error names.
const REFUSED: [name: string, code: string, line: number][] = [
  ['if', 'define ViewBox(0, 0, 100, 100);\nif (PI) {\n  circle(50, 50, 20);\n}\n', 2],
  ['conditional', 'define ViewBox(0, 0, 100, 100);\nlet size = PI ? 20 : 10;\ncircle(50, 50, size);\n', 2],
  ['assert', 'define ViewBox(0, 0, 100, 100);\nassert(PI);\ncircle(50, 50, 20);\n', 2],
  ['case guard', "define ViewBox(0, 0, 100, 100);\nlet size = 3;\nswitch (size) {\n  case 3 where PI { circle(50, 50, 20); }\n}\n", 3],
  ['not', 'define ViewBox(0, 0, 100, 100);\nif (!PI) {\n  circle(50, 50, 20);\n}\n', 2],
];
// Called, or held in a variable, the same tests are fine and the circle is drawn.
const ALLOWED: [name: string, code: string][] = [
  ['if, called', 'define ViewBox(0, 0, 100, 100);\nif (PI() > 3) {\n  circle(50, 50, 20);\n}\n'],
  ['if, a variable that holds a built-in', 'define ViewBox(0, 0, 100, 100);\nlet after = sin;\nif (after) {\n  circle(50, 50, 20);\n}\n'],
];

let failures = 0;
function check(label: string, ok: boolean, detail?: unknown): void {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok || detail === undefined ? '' : `  ${JSON.stringify(detail)}`}`);
  if (!ok) failures++;
}

function cli(code: string, name: string): { status: number | null; out: string; err: string } {
  const dir = join(process.cwd(), 'tmp', 'builtin-as-condition', 'surfaces');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${name.replace(/[^a-z]+/g, '-')}.pathogen`);
  writeFileSync(file, code);
  const run = spawnSync('npx', ['tsx', 'src/cli.ts', file], { encoding: 'utf-8' });
  return { status: run.status, out: run.stdout, err: run.stderr };
}

async function playground(page: Page, code: string): Promise<{ error: string | null; arcs: number }> {
  const state = btoa(encodeURIComponent(JSON.stringify({ code })));
  await page.goto(`http://localhost:3000/workspace/scratch?state=${state}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  let got = { error: null as string | null, arcs: 0 };
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 500));
    got = await page.evaluate(() => {
      const deep = (root: Document | ShadowRoot, selector: string): Element | null => {
        const direct = root.querySelector(selector);
        if (direct) return direct;
        for (const el of Array.from(root.querySelectorAll('*'))) {
          if (el.shadowRoot) {
            const found = deep(el.shadowRoot, selector);
            if (found) return found;
          }
        }
        return null;
      };
      const panel = deep(document, 'error-panel');
      let error: string | null = null;
      if (panel?.shadowRoot && getComputedStyle(panel).display !== 'none') {
        // The whole panel's words: a message with `code` in it is spread over several elements.
        const text = Array.from(panel.shadowRoot.children)
          .filter((el) => el.tagName !== 'STYLE')
          .map((el) => el.textContent ?? '')
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (text) error = text;
      }
      const iframe = deep(document, 'iframe') as HTMLIFrameElement | null;
      const paths = Array.from(iframe?.contentDocument?.querySelectorAll('path') ?? []).map((p) => p.getAttribute('d') ?? '');
      return { error, arcs: paths.join(' ').split('a 20 20').length - 1 };
    });
    if (got.error || got.arcs > 0) break;
  }
  return got;
}

const program = new Command();
program
  .name('verify-surfaces')
  .description('Check the built-in-as-a-test refusal on the command line and in the playground.')
  .action(async () => {
    for (const [name, code, line] of REFUSED) {
      const run = cli(code, name);
      check(`[cli] ${name}: exit 1 with the message at line ${line}`, run.status === 1 && run.err.includes(`Line ${line}: ${MESSAGE}`), run);
    }
    for (const [name, code] of ALLOWED) {
      const run = cli(code, name);
      check(`[cli] ${name}: compiles and draws the circle`, run.status === 0 && run.out.includes('a 20 20'), run);
    }

    const browser = await puppeteer.launch({ headless: true, defaultViewport: { width: 1400, height: 1000 } });
    try {
      const page = await browser.newPage();
      page.on('dialog', (d) => void d.dismiss());
      await page.evaluateOnNewDocument(() => {
        (window as unknown as { __name?: <T>(fn: T) => T }).__name = <T>(fn: T): T => fn;
        try {
          localStorage.setItem('pathogen-lang:userId', 'e2e-builtin-as-condition');
        } catch {
          /* no storage */
        }
      });
      for (const [name, code, line] of REFUSED) {
        const got = await playground(page, code);
        check(`[playground] ${name}: the error panel has the message at line ${line}`, !!got.error && got.error.includes(MESSAGE) && got.error.includes(`${line}`), got);
      }
      for (const [name, code] of ALLOWED) {
        const got = await playground(page, code);
        check(`[playground] ${name}: draws the circle, no error`, !got.error && got.arcs === 2, got);
      }
    } finally {
      await browser.close();
    }
    console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) FAILED.`);
    process.exitCode = failures === 0 ? 0 : 1;
  });
program.parse();
