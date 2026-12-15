import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { Command } from 'commander';

import { formatJsonFences } from './lib/format-json';

const program = new Command();
program
  .name('format-post-json')
  .description(
    'Write every ```json fence of a blog post (or of every post in a folder) as the blog writes JSON (scripts/lib/format-json.ts). A fence that can’t be written that way is reported and left alone.',
  )
  .argument('<path>', 'A post’s .md file, or a folder of posts')
  .option('--check', 'Change nothing; exit 1 if a fence would change or can’t be written this way')
  .action(async (path: string, opts: { check?: boolean }) => {
    const posts = path.endsWith('.md')
      ? [path]
      : readdirSync(path)
          .filter((name) => name.endsWith('.md') && name !== 'CLAUDE.md')
          .map((name) => join(path, name));
    let changed = 0;
    let bad = 0;
    for (const post of posts) {
      const source = readFileSync(post, 'utf-8');
      const result = formatJsonFences(source);
      if (result.changed > 0) {
        if (!opts.check) writeFileSync(post, result.text, 'utf-8');
        console.log(`  ${opts.check ? 'would change' : 'formatted'}  ${post} (${result.changed} fence${result.changed === 1 ? '' : 's'})`);
      }
      for (const line of result.bad) console.log(`  NOT DONE   ${post}, ${line}`);
      changed += result.changed;
      bad += result.bad.length;
    }
    console.log(
      `\nDone: ${changed} fence${changed === 1 ? '' : 's'} ${opts.check ? 'would change' : 'formatted'}, ${bad} left alone, in ${posts.length} post${posts.length === 1 ? '' : 's'}.`,
    );
    if (bad > 0 || (opts.check && changed > 0)) process.exitCode = 1;
  });
program.parse();
