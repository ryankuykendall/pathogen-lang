// The kit, the font, the ornament and the guest list of "One Guest List, Every Place
// Card", put into the other samples that use them.
//
//   npx tsx project-docs/modules-articles/b4/copy-kit.ts
//
// Edit these, in website/blog/samples/post67/03-sheet/, then run this:
//   parts/edges.pathogen   the kit: copied to 02-card
//   art/ornament.svg       the sprig: copied to 02-card
// The font is not edited: it is Baumans, taken with its licence from the font post's
// sample (website/blog/samples/post62/04-sign/fonts/) into both samples.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLES = join('website', 'blog', 'samples');
const POST = join(SAMPLES, 'post67');
const FROM = join(POST, '03-sheet');
const FONT = join(SAMPLES, 'post62', '04-sign', 'fonts');

function copy(from: string, to: string): void {
  mkdirSync(join(to, '..'), { recursive: true });
  copyFileSync(from, to);
  console.log(to);
}

for (const sample of ['02-card', '03-sheet']) {
  for (const file of ['Baumans-Regular.ttf', 'OFL.txt']) copy(join(FONT, file), join(POST, sample, 'fonts', file));
}
for (const file of ['parts/edges.pathogen', 'art/ornament.svg']) copy(join(FROM, file), join(POST, '02-card', file));
