/**
 * B8: put the files two samples share where each sample needs them.
 *
 *   npx tsx project-docs/modules-articles/b8/copy-files.ts
 *
 * - The font, Bebas Neue (Copyright (c) 2010 by Dharma Type, SIL Open Font License 1.1),
 *   from the repository's fonts/ folder to samples 03 and 04, with its licence beside it.
 * - The kit, parts/poster.pathogen, from sample 04 (where it is edited) to sample 03.
 *   The two copies are the same file, and verify-post.ts holds them to that.
 */
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post71');
const FONTS = join(ROOT, 'fonts', 'Bebas_Neue');

function copy(from: string, to: string): void {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  console.log(`${from.slice(ROOT.length + 1)} -> ${to.slice(ROOT.length + 1)}`);
}

for (const sample of ['04-poster', '05-prints']) {
  copy(join(FONTS, 'BebasNeue-Regular.ttf'), join(SAMPLES, sample, 'fonts', 'BebasNeue-Regular.ttf'));
  copy(join(FONTS, 'OFL.txt'), join(SAMPLES, sample, 'fonts', 'OFL.txt'));
}
copy(
  join(SAMPLES, '05-prints', 'parts', 'poster.pathogen'),
  join(SAMPLES, '04-poster', 'parts', 'poster.pathogen'),
);
