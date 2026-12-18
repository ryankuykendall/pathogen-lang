// Every compiler message "One Guest List, Every Place Card" quotes, produced again from
// the post's samples, changed as the post says. Some cases are not messages: they are
// changes the post tells a reader to make, made, to show the sheet it promises compiles.
//
//   npx tsx project-docs/modules-articles/b4/quoted-messages.ts
//
// Each case copies a sample to tmp/modules-articles/b4/messages/<n>/, makes the one
// change, and runs the command line on each of the sample's programs. The third sample
// has two, print.pathogen and cut.pathogen, and a change to what they share has to show
// in both, so both are run for every case of it. What the command line writes to its
// error stream is printed whether it stopped or not, so a warning shows too.
// b4/verify-post.ts runs this and looks for each message in the post.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLES = join('website', 'blog', 'samples', 'post67');
const SCRATCH = join('tmp', 'modules-articles', 'b4', 'messages');
const SHEET = ['print.pathogen', 'cut.pathogen'];

// A program's own drawing stays behind; the ornament, an SVG file the sample imports, goes.
const goesAlong = (from: string): boolean => !from.includes('previews') && (!from.endsWith('.svg') || from.includes('art'));

function run(label: string, sample: string, programs: string[], change: (folder: string) => void): string {
  const folder = join(SCRATCH, label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(join(SAMPLES, sample), folder, { recursive: true, filter: goesAlong });
  change(folder);
  return programs
    .map((program) => {
      const result = spawnSync('npx', ['tsx', 'src/cli.ts', join(folder, program), '--print-logs'], { encoding: 'utf8' });
      const said = (result.stderr ?? '').trim().replaceAll(`${folder}/`, '');
      const outcome = result.status === 0 ? (said === '' ? '(compiled with no error)' : `(compiled) ${said}`) : said;
      return programs.length === 1 ? outcome : `-- ${program} --\n${outcome}`;
    })
    .join('\n');
}
const edit = (folder: string, file: string, from: string, to: string): void => {
  const path = join(folder, file);
  const text = readFileSync(path, 'utf8');
  if (text.split(from).length !== 2) throw new Error(`${file}: expected one ${JSON.stringify(from)}`);
  writeFileSync(path, text.replace(from, to));
};
const append = (folder: string, file: string, line: string): void => {
  const path = join(folder, file);
  writeFileSync(path, `${readFileSync(path, 'utf8')}${line}\n`);
};
const EDGE = "export const edge = 'scallop';";

const cases: [string, string][] = [
  [
    '1. a twelfth and a thirteenth guest on a sheet that holds twelve (sample 3, guests.csv): both programs stop',
    run('1', '03-sheet', SHEET, (folder) => {
      append(folder, 'data/guests.csv', 'Leif Sorensen,3,vegetable');
      append(folder, 'data/guests.csv', 'Mirela Ostrowska,1,fish');
    }),
  ],
  [
    '2. the thirteen guests, and a fifth row of cards: down = 5 (sample 3, parts/sheet.pathogen): both compile',
    run('2', '03-sheet', SHEET, (folder) => {
      append(folder, 'data/guests.csv', 'Leif Sorensen,3,vegetable');
      append(folder, 'data/guests.csv', 'Mirela Ostrowska,1,fish');
      edit(folder, 'parts/sheet.pathogen', 'export const down = 4;', 'export const down = 5;');
    }),
  ],
  ['3. an edge the kit doesn’t have (sample 3, parts/sheet.pathogen)', run('3', '03-sheet', SHEET, (folder) => edit(folder, 'parts/sheet.pathogen', EDGE, "export const edge = 'deckle';"))],
  ['4. the wave edge (sample 3, parts/sheet.pathogen): both compile', run('4', '03-sheet', SHEET, (folder) => edit(folder, 'parts/sheet.pathogen', EDGE, "export const edge = 'wave';"))],
  ['5. the ticket edge (sample 3, parts/sheet.pathogen): both compile', run('5', '03-sheet', SHEET, (folder) => edit(folder, 'parts/sheet.pathogen', EDGE, "export const edge = 'ticket';"))],
  [
    '6. a word where the guest list wants a table number (sample 3, guests.csv): both programs stop',
    run('6', '03-sheet', SHEET, (folder) => edit(folder, 'data/guests.csv', 'Bram Visser,1,beef', 'Bram Visser,top,beef')),
  ],
  [
    '7. a twelfth guest whose name has a letter the font file doesn’t have (sample 3, guests.csv): a warning from the program that letters, and both compile',
    run('7', '03-sheet', SHEET, (folder) => append(folder, 'data/guests.csv', 'Katarzyna Wiśniewska,3,fish')),
  ],
  [
    '8. a part the drawing doesn’t have: #stalk for #stem (sample 3, print.pathogen)',
    run('8', '03-sheet', ['print.pathogen'], (folder) => edit(folder, 'print.pathogen', "ornament.querySelector('#stem')", "ornament.querySelector('#stalk')")),
  ],
  [
    '9. a wider card, 170 by 90 (sample 3, parts/sheet.pathogen): both compile',
    run('9', '03-sheet', SHEET, (folder) => edit(folder, 'parts/sheet.pathogen', '  width: 150,\n  height: 90,', '  width: 170,\n  height: 90,')),
  ],
  [
    '10. the font file’s line taken out (sample 3, print.pathogen)',
    run('10', '03-sheet', ['print.pathogen'], (folder) => edit(folder, 'print.pathogen', '@font "./fonts/Baumans-Regular.ttf";\n', '')),
  ],
  [
    '11. an edge the kit doesn’t have, asked for in sample 2’s list of three',
    run('11', '02-card', ['main.pathogen'], (folder) => edit(folder, 'main.pathogen', "let edges = ['scallop', 'wave', 'ticket'];", "let edges = ['scallop', 'wave', 'deckle'];")),
  ],
  ['12. a twelfth guest (sample 3, guests.csv): both compile', run('12', '03-sheet', SHEET, (folder) => append(folder, 'data/guests.csv', 'Leif Sorensen,3,vegetable'))],
];
for (const [label, output] of cases) console.log(`== ${label} ==\n${output}\n`);
