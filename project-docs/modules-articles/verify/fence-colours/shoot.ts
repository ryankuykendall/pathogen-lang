// Pictures of data code blocks on the dev site, before and after the blog got the
// docs' list of fence languages (scripts/lib/fence-languages.ts, 2026-12-16).
//
//   npx tsx project-docs/modules-articles/verify/fence-colours/shoot.ts --label before
//   npx tsx project-docs/modules-articles/verify/fence-colours/shoot.ts --label after
//
// Needs the dev stack on :3000 and a website build (npm run build:website:dev).
// Writes <label>-<block>-<theme>.png beside this file, and prints, for each block,
// how many coloured pieces it has of each kind.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Command } from 'commander';
import puppeteer from 'puppeteer';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = 'http://localhost:3000';

// Each block: a page, and the code block on it (the first of its language).
const BLOCKS = [
  { name: 'blog-yaml', path: '/blog/a-weaving-draft-is-three-lists', selector: 'pre code.language-yaml' },
  { name: 'blog-json', path: '/blog/one-chord-box-twelve-keys', selector: 'pre code.language-json' },
  { name: 'docs-yaml', path: '/docs', selector: 'pre code.language-yaml' },
];

const program = new Command();
program
  .name('shoot')
  .description('Screenshot data code blocks on the dev site, in both themes.')
  .requiredOption('--label <label>', 'before or after')
  .action(async (opts: { label: string }) => {
    const browser = await puppeteer.launch({ headless: 'shell' });
    for (const theme of ['light', 'dark']) {
      const page = await browser.newPage();
      await page.evaluateOnNewDocument((t) => {
        try {
          localStorage.setItem('pathogen-theme', t);
        } catch {
          // no storage on about:blank
        }
      }, theme);
      await page.setViewport({ width: 1100, height: 900, deviceScaleFactor: 2 });
      for (const block of BLOCKS) {
        await page.goto(`${BASE}${block.path}`, { waitUntil: 'networkidle2' });
        const pre = await page.$(block.selector);
        if (!pre) {
          console.log(`[${theme}] ${block.name}: no such block`);
          continue;
        }
        const kinds = await pre.evaluate((code) => {
          const count: Record<string, number> = {};
          for (const span of code.querySelectorAll('span[class^="hljs-"]')) {
            const kind = span.className.replace('hljs-', '');
            count[kind] = (count[kind] ?? 0) + 1;
          }
          return count;
        });
        const box = await pre.evaluateHandle((code) => code.parentElement as Element);
        await (box as unknown as { screenshot(o: { path: string }): Promise<unknown> }).screenshot({
          path: join(HERE, `${opts.label}-${block.name}-${theme}.png`),
        });
        console.log(`[${theme}] ${block.name}: ${JSON.stringify(kinds)}`);
      }
      await page.close();
    }
    await browser.close();
  });
program.parse();
