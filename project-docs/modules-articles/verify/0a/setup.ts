// Step 0a's end-to-end check needs a real post with a several-file sample, built
// by the real blog build. No published post has one yet, so this puts a
// temporary one in place, and takes it away again.
//
//   npx tsx project-docs/modules-articles/verify/0a/setup.ts            put it in place
//   npm run compile:samples -- --post=999
//   npm run build:website:dev                                           (the dev stack running)
//   npx tsx project-docs/modules-articles/verify/0a/verify-0a.ts
//   npx tsx project-docs/modules-articles/verify/0a/setup.ts --remove   take it away
//   npm run build:website:dev                                           (the site without it)
//
// It writes only website/blog/zz-sample-files-check.md and
// website/blog/samples/post999/. --remove deletes those and the pages the
// builds made of them (website/blog-static/zz-sample-files-check.html, and
// their copies under public/), which no build takes away. None is ever committed.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { Command } from 'commander';

const ROOT = process.cwd();
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'verify', '0a');
const POST = join(ROOT, 'website', 'blog', 'zz-sample-files-check.md');
const POST_SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post999');
const SAMPLE = join(POST_SAMPLES, 'gear-train');

const POST_TEXT = `---
title: "A check of samples with several files"
slug: zz-sample-files-check
date: 2020-01-01
description: "Temporary: step 0a's end-to-end check. Never published."
---

A temporary post for step 0a's check (project-docs/modules-articles/verify/0a). It is removed after the check.

## A sample with several files

<mini-workspace src="samples/post999/gear-train/main.pathogen" caption="Three gears from one table. The module draws a gear; data/sizes.csv says where each one goes." code-open></mini-workspace>

## A one-file sample

<mini-workspace src="samples/post999/ring.pathogen" caption="One ring: a sample that is one file, as every sample was." code-open></mini-workspace>
`;

const RING = `// One ring
define ViewBox(0, 0, 200, 120);

let ring = PathLayer('ring') #{
  stroke: #9461c4;
  stroke-width: 3;
  fill: none;
};

ring.apply {
  circle(100, 60, 40);
}
`;

function copyFolder(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from)) {
    const source = join(from, entry);
    if (statSync(source).isDirectory()) copyFolder(source, join(to, entry));
    else copyFileSync(source, join(to, entry));
  }
}

const program = new Command();
program
  .name('setup-0a-check')
  .description('Put step 0a’s temporary check post and its sample in place, or take them away')
  .option('--remove', 'Delete the temporary post and its samples')
  .action((opts: { remove?: boolean }) => {
    if (opts.remove) {
      rmSync(POST, { force: true });
      rmSync(POST_SAMPLES, { recursive: true, force: true });
      // What the builds made of it: neither build takes away a page whose post is gone.
      rmSync(join(ROOT, 'website', 'blog-static', 'zz-sample-files-check.html'), { force: true });
      rmSync(join(ROOT, 'public', 'blog', 'zz-sample-files-check.html'), { force: true });
      rmSync(join(ROOT, 'public', 'blog', 'samples', 'post999'), { recursive: true, force: true });
      console.log('Removed the temporary post, website/blog/samples/post999/, and the pages the builds made of them.');
      return;
    }
    if (existsSync(POST_SAMPLES)) rmSync(POST_SAMPLES, { recursive: true, force: true });
    copyFolder(join(HERE, 'sample'), SAMPLE);
    const font = join(SAMPLE, 'fonts', 'Baumans-Regular.ttf');
    mkdirSync(dirname(font), { recursive: true });
    copyFileSync(join(ROOT, 'fonts', 'Baumans', 'Baumans-Regular.ttf'), font);
    // A licence text beside the font, as published samples have: the build leaves it out.
    writeFileSync(join(SAMPLE, 'fonts', 'OFL.txt'), 'See fonts/Baumans/OFL.txt in the repository.\n');
    writeFileSync(join(POST_SAMPLES, 'ring.pathogen'), RING);
    writeFileSync(POST, POST_TEXT);
    console.log('Wrote website/blog/zz-sample-files-check.md and website/blog/samples/post999/.');
  });
program.parse();
