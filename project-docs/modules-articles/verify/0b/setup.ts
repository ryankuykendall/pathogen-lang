// Step 0b's end-to-end check needs a real post with screenshots, built by the
// real blog build. No published post has one written this way yet, so this puts
// a temporary one in place, and takes it away again.
//
//   npx tsx project-docs/modules-articles/verify/0b/setup.ts            put it in place
//   npm run build:website:dev                                           (the dev stack running)
//   npx tsx project-docs/modules-articles/verify/0b/verify-0b.ts
//   npx tsx project-docs/modules-articles/verify/0b/setup.ts --remove   take it away
//   npm run build:website:dev                                           (the site without it)
//
// It writes only website/blog/zz-post-images-check.md and three PNGs in
// website/blog/images/ (the card screenshots of verify/card-tree). --remove
// deletes those and what the builds made of them. None is ever committed.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { Command } from 'commander';

const ROOT = process.cwd();
const SHOTS = join(ROOT, 'project-docs', 'modules-articles', 'verify', 'card-tree');
const POST = join(ROOT, 'website', 'blog', 'zz-post-images-check.md');
const IMAGES = join(ROOT, 'website', 'blog', 'images');
const NAMES = ['zz-check-card.png', 'zz-check-card.dark.png', 'zz-check-one-theme.png'];

const POST_TEXT = `---
title: "A check of screenshots in a post"
slug: zz-post-images-check
date: 2020-01-02
description: "Temporary: step 0b's end-to-end check. Never published."
---

A temporary post for step 0b's check (project-docs/modules-articles/verify/0b). It is removed after the check.

## A screenshot with a dark version

![The New Workspace page's project card, its files in a tree](images/zz-check-card.png "The card lists what comes in, folders first.")

Text after the first screenshot.

## A screenshot in one theme

![The card for a .zip, in the light theme](images/zz-check-one-theme.png)

Text after the second.
`;

const program = new Command();
program
  .name('setup-0b-check')
  .description('Put step 0b’s temporary check post and its screenshots in place, or take them away')
  .option('--remove', 'Delete the temporary post, its screenshots, and what the builds made of them')
  .action((opts: { remove?: boolean }) => {
    if (opts.remove) {
      rmSync(POST, { force: true });
      for (const name of NAMES) rmSync(join(IMAGES, name), { force: true });
      if (existsSync(IMAGES) && readdirSync(IMAGES).length === 0) rmSync(IMAGES, { recursive: true });
      // What the builds made of it. The blog build empties blog-static/images/ itself, but only when it runs.
      rmSync(join(ROOT, 'website', 'blog-static', 'zz-post-images-check.html'), { force: true });
      for (const name of NAMES) rmSync(join(ROOT, 'website', 'blog-static', 'images', name), { force: true });
      const built = join(ROOT, 'website', 'blog-static', 'images');
      if (existsSync(built) && readdirSync(built).length === 0) rmSync(built, { recursive: true });
      rmSync(join(ROOT, 'public', 'blog', 'zz-post-images-check.html'), { force: true });
      for (const name of NAMES) rmSync(join(ROOT, 'public', 'blog', 'images', name), { force: true });
      const served = join(ROOT, 'public', 'blog', 'images');
      if (existsSync(served) && readdirSync(served).length === 0) rmSync(served, { recursive: true });
      console.log('Removed the temporary post, its screenshots, and what the builds made of them.');
      return;
    }
    mkdirSync(IMAGES, { recursive: true });
    copyFileSync(join(SHOTS, '1-sample-gears-light.png'), join(IMAGES, NAMES[0]));
    copyFileSync(join(SHOTS, '1-sample-gears-dark.png'), join(IMAGES, NAMES[1]));
    copyFileSync(join(SHOTS, '3-zip-light.png'), join(IMAGES, NAMES[2]));
    writeFileSync(POST, POST_TEXT);
    console.log('Wrote website/blog/zz-post-images-check.md and three PNGs in website/blog/images/.');
  });
program.parse();
