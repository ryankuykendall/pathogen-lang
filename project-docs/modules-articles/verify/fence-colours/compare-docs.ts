// Does the shared fence list (scripts/lib/fence-languages.ts) colour any docs code
// block differently from the docs build's own list, as it was before 2026-12-16?
//
//   npx tsx project-docs/modules-articles/verify/fence-colours/compare-docs.ts
//
// The docs' built pages aren't tracked, so there is no diff to read: this runs the
// old rule (rebuilt here on a highlighter of its own) and the new one over every
// fenced block of docs/*.md and prints each block the two colour differently.
// (The blog's built pages are tracked: `git diff --stat website/blog-static` is its check.)
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Command } from 'commander';
import hljsCore from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import plaintext from 'highlight.js/lib/languages/plaintext';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';
import { Marked } from 'marked';

import { GUESSED_IN_DOCS, highlightFence } from '../../../../scripts/lib/fence-languages';

const DOCS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..', 'docs');

// The docs build's list and rule, as they were (scripts/build-docs.ts at 20282772).
const old = hljsCore.newInstance();
old.registerLanguage('javascript', javascript);
old.registerLanguage('js', javascript);
old.registerLanguage('bash', bash);
old.registerLanguage('shell', bash);
old.registerLanguage('json', json);
old.registerLanguage('text', plaintext);
old.registerLanguage('xml', xml);
old.registerLanguage('yaml', yaml);

const LOOKS_LIKE_DSL = /^(let |fn |for |if |M |L |H |V |C |Q |A |Z |circle|rect|polygon|star)/m;

function oldRule(code: string, lang: string): string {
  if (!lang) {
    if (LOOKS_LIKE_DSL.test(code)) return old.highlight(code, { language: 'javascript', ignoreIllegals: true }).value;
    return old.highlightAuto(code).value;
  }
  if (old.getLanguage(lang)) return old.highlight(code, { language: lang, ignoreIllegals: true }).value;
  return old.highlightAuto(code).value;
}

function newRule(code: string, lang: string): string {
  if (!lang && LOOKS_LIKE_DSL.test(code)) return highlightFence(code, 'javascript');
  return highlightFence(code, lang, GUESSED_IN_DOCS);
}

const program = new Command();
program
  .name('compare-docs')
  .description('List docs code blocks the shared fence list colours differently from the old docs list.')
  .action(() => {
    let blocks = 0;
    let changed = 0;
    const byTag = new Map<string, number>();
    for (const file of readdirSync(DOCS)
      .filter((f) => f.endsWith('.md'))
      .sort()) {
      const tokens = new Marked({ gfm: true }).lexer(readFileSync(join(DOCS, file), 'utf-8'));
      const walk = (list: { type: string; lang?: string; text?: string; tokens?: unknown[]; items?: unknown[] }[]): void => {
        for (const token of list) {
          if (token.type === 'code') {
            // Pathogen fences are coloured by the parser, in both the old build and the new.
            const lang = (token.lang ?? '').split(/\s+/)[0];
            if (lang === 'pathogen') continue;
            blocks++;
            if (oldRule(token.text ?? '', lang) !== newRule(token.text ?? '', lang)) {
              changed++;
              byTag.set(lang || '(no tag)', (byTag.get(lang || '(no tag)') ?? 0) + 1);
              const was = old.highlightAuto(token.text ?? '').language ?? 'nothing';
              const now = hljsCore.highlightAuto(token.text ?? '', ['javascript', 'bash', 'json', 'xml']).language ?? 'nothing';
              console.log(`${file}  [${lang || 'no tag'}]  guessed ${was}, now ${now}:  ${(token.text ?? '').split('\n')[0].slice(0, 60)}`);
            }
          }
          if (token.tokens) walk(token.tokens as never);
          if (token.items) walk(token.items as never);
        }
      };
      walk(tokens as never);
    }
    console.log(`${blocks} blocks read, ${changed} coloured differently.`);
    for (const [tag, count] of byTag) console.log(`  ${tag}: ${count}`);
  });
program.parse();
