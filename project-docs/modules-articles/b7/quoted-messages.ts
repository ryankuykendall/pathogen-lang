// Every compiler message the origami post could quote, produced again from the post's
// samples, each changed in one place. Some cases are not messages: they are the sample
// as it is, or a change a reader might make that compiles, shown so the post doesn't
// promise an error that never comes.
//
//   npx tsx project-docs/modules-articles/b7/quoted-messages.ts
//
// Each case copies the finished sample to tmp/b7/messages/<n>/, makes the change there,
// and runs the command line on one of its programs. The sample on disk is never written.
// What the command line writes to its error stream is printed whether it stopped or not,
// so a warning shows too. Exit code 1 when a case that should stop compiles, when one
// that should compile stops, or when the sample as it is doesn't compile.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLE = join('website', 'blog', 'samples', 'post70', '04-waterbomb');
const SCRATCH = join('tmp', 'b7', 'messages');

// A program's own drawing and its preview images stay behind.
const goesAlong = (from: string): boolean => !from.includes('previews') && !from.endsWith('.svg');

function run(label: string, program: string, change: (folder: string) => void): { stopped: boolean; said: string } {
  const folder = join(SCRATCH, label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(SAMPLE, folder, { recursive: true, filter: goesAlong });
  change(folder);
  const result = spawnSync('npx', ['tsx', 'src/cli.ts', join(folder, program), '--print-logs', `--output-svg-file=${join(folder, 'out.svg')}`], { encoding: 'utf8' });
  const said = (result.stderr ?? '').trim().replaceAll(`${folder}/`, '');
  return result.status === 0 ? { stopped: false, said: said === '' ? '(compiled with no error)' : `(compiled) ${said}` } : { stopped: true, said };
}
const edit = (folder: string, file: string, from: string, to: string): void => {
  const path = join(folder, file);
  const text = readFileSync(path, 'utf8');
  if (text.split(from).length !== 2) throw new Error(`${file}: expected one ${JSON.stringify(from)}`);
  writeFileSync(path, text.replace(from, to));
};

const UNIT = 'parts/waterbomb.pathogen';
const TABLE = 'data/sheets.yaml';
const NAMED = "kit.sheetNamed(table.sheets, 'sampler')";
const SPINE = "creases.push(crease(centre, middle, 'mountain'));";
const MOVED = 'let moved = row % 2;';
const CORNER = 'let corner = Point(centre.x + stepX, centre.y + stepY);';
const TO_SIDE = 'let corner = Point(centre.x + stepX, stepX == 1 && stepY == -1 ? centre.y : centre.y + stepY);';
const SIDE = "creases.push(crease(middle, Point(middle.x, centre.y + stepY), 'mountain'));";
const ROW = '  - name: sampler\n    across: 4\n    down: 4\n    width: 160\n';
const BAND = '  - name: band\n    across: 8\n    down: 4\n    width: 240\n';
const row = (across: string, down: string, width: string): string => `  - name: sampler\n    across: ${across}\n    down: ${down}\n    width: ${width}\n`;

type Case = [label: string, change: string, stops: boolean, program: string, make: (folder: string) => void];
const cases: Case[] = [
  ['main.pathogen as it is: compiles', 'none', false, 'main.pathogen', () => {}],
  ['check.pathogen as it is: compiles', 'none', false, 'check.pathogen', () => {}],
  ["the unit's spine made a valley fold (main.pathogen)", `${UNIT}: \`${SPINE}\` becomes \`${SPINE.replace('mountain', 'valley')}\``, true, 'main.pathogen', (folder) => edit(folder, UNIT, SPINE, SPINE.replace('mountain', 'valley'))],
  ['the same change: check.pathogen compiles, and draws the sheet with its rings', 'as the case before', false, 'check.pathogen', (folder) => edit(folder, UNIT, SPINE, SPINE.replace('mountain', 'valley'))],
  ['the units stacked in columns (main.pathogen)', `${UNIT}, in bricks(): \`${MOVED}\` becomes \`let moved = 0;\``, true, 'main.pathogen', (folder) => edit(folder, UNIT, MOVED, 'let moved = 0;')],
  ['the same change: check.pathogen compiles, and draws the sheet with its rings', 'as the case before', false, 'check.pathogen', (folder) => edit(folder, UNIT, MOVED, 'let moved = 0;')],
  [
    "one valley fold aimed at the middle of a side: the change that breaks Kawasaki's rule and not Maekawa's at the point the program stops on (main.pathogen)",
    `${UNIT}, the first loop of unit(): \`${CORNER}\` becomes \`${TO_SIDE}\``,
    true,
    'main.pathogen',
    (folder) => edit(folder, UNIT, CORNER, TO_SIDE),
  ],
  ['the same change: check.pathogen compiles, and draws the sheet with its rings', 'as the case before', false, 'check.pathogen', (folder) => edit(folder, UNIT, CORNER, TO_SIDE)],
  ["a sheet the table doesn't have: postcard (main.pathogen)", `main.pathogen: \`${NAMED}\` becomes \`${NAMED.replace('sampler', 'postcard')}\``, true, 'main.pathogen', (folder) => edit(folder, 'main.pathogen', NAMED, NAMED.replace('sampler', 'postcard'))],
  ['half a unit: across: 4.5 on the sampler row (main.pathogen)', `${TABLE}: \`across: 4\` becomes \`across: 4.5\` on the sampler row`, true, 'main.pathogen', (folder) => edit(folder, TABLE, ROW, row('4.5', '4', '160'))],
  ['a number in quotes: across: "4" on the sampler row (main.pathogen)', `${TABLE}: \`across: 4\` becomes \`across: "4"\` on the sampler row`, true, 'main.pathogen', (folder) => edit(folder, TABLE, ROW, row('"4"', '4', '160'))],
  ['a value left out: the sampler row has no down (main.pathogen)', `${TABLE}: the line \`down: 4\` is deleted from the sampler row`, true, 'main.pathogen', (folder) => edit(folder, TABLE, ROW, '  - name: sampler\n    across: 4\n    width: 160\n')],
  ['no rows: down: 0 on the sampler row (main.pathogen)', `${TABLE}: \`down: 4\` becomes \`down: 0\` on the sampler row`, true, 'main.pathogen', (folder) => edit(folder, TABLE, ROW, row('4', '0', '160'))],
  ['a width typed with its unit: width: 160mm on the sampler row (main.pathogen)', `${TABLE}: \`width: 160\` becomes \`width: 160mm\` on the sampler row`, true, 'main.pathogen', (folder) => edit(folder, TABLE, ROW, row('4', '4', '160mm'))],
  ['a width below zero: width: -160 on the sampler row (main.pathogen)', `${TABLE}: \`width: 160\` becomes \`width: -160\` on the sampler row`, true, 'main.pathogen', (folder) => edit(folder, TABLE, ROW, row('4', '4', '-160'))],
  [
    'two units that disagree about the side they share: every other unit of a row has valley folds for its left and right sides (main.pathogen)',
    `${UNIT}, the last push of unit(): \`${SIDE}\` becomes \`${SIDE.replace("'mountain'", "centre.x % 4 == 1 ? 'valley' : 'mountain'")}\``,
    true,
    'main.pathogen',
    (folder) => edit(folder, UNIT, SIDE, SIDE.replace("'mountain'", "centre.x % 4 == 1 ? 'valley' : 'mountain'")),
  ],
  // Not in the brief: what else a reader might type into the table, to see what the kit says of it.
  ['extra: the other row, band, named in main.pathogen: compiles', `main.pathogen: \`${NAMED}\` becomes \`${NAMED.replace('sampler', 'band')}\``, false, 'main.pathogen', (folder) => edit(folder, 'main.pathogen', NAMED, NAMED.replace('sampler', 'band'))],
  ['extra: a mistyped row the program does not ask for (band has width: 240mm; main.pathogen reads sampler): compiles', `${TABLE}: \`width: 240\` becomes \`width: 240mm\` on the band row`, false, 'main.pathogen', (folder) => edit(folder, TABLE, BAND, BAND.replace('240', '240mm'))],
  ['extra: a width with a space before its unit: width: 160 mm on the sampler row (main.pathogen)', `${TABLE}: \`width: 160\` becomes \`width: 160 mm\` on the sampler row`, true, 'main.pathogen', (folder) => edit(folder, TABLE, ROW, row('4', '4', '160 mm'))],
  ['extra: a name in another case: Sampler (main.pathogen)', `main.pathogen: \`${NAMED}\` becomes \`${NAMED.replace('sampler', 'Sampler')}\``, true, 'main.pathogen', (folder) => edit(folder, 'main.pathogen', NAMED, NAMED.replace('sampler', 'Sampler'))],
  ['extra: a width that gives a step that is no whole number: width: 150 on the sampler row: compiles', `${TABLE}: \`width: 160\` becomes \`width: 150\` on the sampler row`, false, 'main.pathogen', (folder) => edit(folder, TABLE, ROW, row('4', '4', '150'))],
];

let wrong = 0;
cases.forEach(([label, change, stops, program, make], index) => {
  const { stopped, said } = run(String(index + 1), program, make);
  const asExpected = stopped === stops;
  if (!asExpected) wrong++;
  console.log(`== ${index + 1}. ${label} ==\nchange: ${change}\n${said}${asExpected ? '' : `\n!! expected this case to ${stops ? 'stop' : 'compile'}`}\n`);
});
console.log(wrong === 0 ? `all ${cases.length} cases went as expected: each stopped or compiled as its label says` : `${wrong} of ${cases.length} cases did not go as expected`);
if (wrong > 0) process.exitCode = 1;
