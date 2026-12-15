// Writes the queen's program into the post's listing from the sample, so the two
// can't drift: samples/post59/02-deck/queen-of-hearts.pathogen, with its two
// imports written for the modules still at the top of the workspace (the post
// adds the queen before it moves them into parts/). a2/verify-post.ts checks the
// same thing; run this after the sample's queen changes.
//
//   npx tsx project-docs/modules-articles/a2/sync-queen-listing.ts

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const POST = join(ROOT, 'website', 'blog', 'one-workspace-several-files.md');
const QUEEN = join(ROOT, 'website', 'blog', 'samples', 'post59', '02-deck', 'queen-of-hearts.pathogen');

const queen = readFileSync(QUEEN, 'utf8').replaceAll('"./parts/', '"./');
const post = readFileSync(POST, 'utf8');
const open = '```pathogen\n';
const start = post.indexOf(open);
const end = post.indexOf('\n```', start);
if (start < 0 || end < 0) throw new Error('the post has no pathogen listing');
const next = post.slice(0, start + open.length) + queen.replace(/\n$/, '') + post.slice(end);
if (next === post) {
  console.log('the listing already matches the sample');
} else {
  writeFileSync(POST, next);
  console.log(`the listing now holds the sample’s queen (${queen.split('\n').length - 1} lines)`);
}
