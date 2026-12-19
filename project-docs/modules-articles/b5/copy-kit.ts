// The box post's three project samples share one kit and one table. The
// finished box (samples/post68/04-box) holds the originals; this copies them
// into the two smaller samples, so the three can't drift apart.
//
//   npx tsx project-docs/modules-articles/b5/copy-kit.ts
//
// Run it after any change to 04-box/parts/joints.pathogen or
// 04-box/data/materials.csv, then compile:samples for post 68.
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Command } from 'commander';

const here = dirname(fileURLToPath(import.meta.url));
const post = join(here, '..', '..', '..', 'website', 'blog', 'samples', 'post68');
const SHARED = ['parts/joints.pathogen', 'data/materials.csv'];
const COPIES = ['02-sheets', '03-kerf'];

const program = new Command();
program
  .name('copy-kit')
  .description("Copy the box sample's kit and table into the post's two smaller samples.")
  .action(() => {
    for (const sample of COPIES) {
      for (const file of SHARED) {
        const to = join(post, sample, file);
        mkdirSync(dirname(to), { recursive: true });
        copyFileSync(join(post, '04-box', file), to);
        console.log(`copied ${file} to ${sample}`);
      }
    }
  });
program.parse();
