// The font file of "Bring Your Own Font File", put into each sample that loads it.
//
//   npx tsx project-docs/modules-articles/a5/copy-font.ts
//
// The font is Baumans Regular (copyright 2011 Cyreal, as its OFL.txt says), under the
// SIL Open Font License 1.1. The repository's copy is fonts/Baumans/Baumans-Regular.ttf, with its
// licence beside it as OFL.txt; both go into each sample's fonts/ folder, as posts 27
// and 30 keep them. The licence asks that it travel with the font: a workspace holds
// no .txt, so the post names the font, its maker and its licence too.
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const FROM = join('fonts', 'Baumans');
const POST = join('website', 'blog', 'samples', 'post62');
const SAMPLES = process.argv.slice(2);
if (SAMPLES.length === 0) throw new Error('name the sample folders, e.g. 02-font-file 03-letters 04-sign');

for (const sample of SAMPLES) {
  const to = join(POST, sample, 'fonts');
  mkdirSync(to, { recursive: true });
  for (const name of ['Baumans-Regular.ttf', 'OFL.txt']) copyFileSync(join(FROM, name), join(to, name));
  console.log(`${to}: Baumans-Regular.ttf (${statSync(join(to, 'Baumans-Regular.ttf')).size} bytes), OFL.txt`);
}
