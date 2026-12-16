// The kit and the tables of "One Chord Box, Twelve Keys", put into each sample that
// uses them, and the three pages that differ from the first by one line.
//
//   npx tsx project-docs/modules-articles/b1/copy-kit.ts
//
// Edit these, in website/blog/samples/post64/03-twelve-keys/, then run this:
//   parts/fretboard.pathogen   the kit: copied to 01-box and 02-chords
//   data/chords.json           the table of shapes: copied to 02-chords
//   main.pathogen              the page for the guitar's major shape: minor.pathogen,
//                              power.pathogen and ukulele.pathogen are written from it,
//                              with the line that picks the shape changed and nothing else
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const POST = join('website', 'blog', 'samples', 'post64');
const FROM = join(POST, '03-twelve-keys');

for (const [sample, files] of [
  ['01-box', ['parts/fretboard.pathogen']],
  ['02-chords', ['parts/fretboard.pathogen', 'data/chords.json']],
] as const) {
  for (const file of files) {
    const to = join(POST, sample, file);
    mkdirSync(join(to, '..'), { recursive: true });
    copyFileSync(join(FROM, file), to);
    console.log(to);
  }
}

const main = readFileSync(join(FROM, 'main.pathogen'), 'utf8');
const PICK = 'let shape = chords.movable.major;';
if (main.split(PICK).length !== 2) throw new Error(`main.pathogen: expected one ${JSON.stringify(PICK)}`);
for (const shape of ['minor', 'power', 'ukulele']) {
  const to = join(FROM, `${shape}.pathogen`);
  writeFileSync(to, main.replace(PICK, `let shape = chords.movable.${shape};`));
  console.log(to);
}
