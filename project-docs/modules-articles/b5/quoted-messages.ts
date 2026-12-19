// Every compiler message "A Box That Fits Its Plywood" quotes, produced again from the
// post's samples, changed as the post says. Some cases are not messages: they are
// changes the post tells a reader to make, made, to show the box it promises compiles.
//
//   npx tsx project-docs/modules-articles/b5/quoted-messages.ts
//
// Each case copies a sample to tmp/modules-articles/b5/messages/<n>/, makes the one
// change, and runs the command line on the sample's program. What the command line
// writes to its error stream is printed whether it stopped or not, so a warning shows
// too. b5/verify-post.ts runs this and looks for each message in the post.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLES = join('website', 'blog', 'samples', 'post68');
const SCRATCH = join('tmp', 'modules-articles', 'b5', 'messages');

// A program's own drawing and its preview images stay behind.
const goesAlong = (from: string): boolean => !from.includes('previews') && !from.endsWith('.svg');

function run(label: string, sample: string, change: (folder: string) => void): string {
  const folder = join(SCRATCH, label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(join(SAMPLES, sample), folder, { recursive: true, filter: goesAlong });
  change(folder);
  const result = spawnSync('npx', ['tsx', 'src/cli.ts', join(folder, 'main.pathogen'), '--print-logs', `--output-svg-file=${join(folder, 'out.svg')}`], { encoding: 'utf8' });
  const said = (result.stderr ?? '').trim().replaceAll(`${folder}/`, '');
  return result.status === 0 ? (said === '' ? '(compiled with no error)' : `(compiled) ${said}`) : said;
}
/** The same for a sample that is one file. */
function runFile(label: string, file: string, from: string, to: string): string {
  const folder = join(SCRATCH, label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const text = readFileSync(join(SAMPLES, file), 'utf8');
  if (text.split(from).length !== 2) throw new Error(`${file}: expected one ${JSON.stringify(from)}`);
  writeFileSync(join(folder, file), text.replace(from, to));
  const result = spawnSync('npx', ['tsx', 'src/cli.ts', join(folder, file), '--print-logs', `--output-svg-file=${join(folder, 'out.svg')}`], { encoding: 'utf8' });
  const said = (result.stderr ?? '').trim().replaceAll(`${folder}/`, '');
  return result.status === 0 ? (said === '' ? '(compiled with no error)' : `(compiled) ${said}`) : said;
}
const edit = (folder: string, file: string, from: string, to: string): void => {
  const path = join(folder, file);
  const text = readFileSync(path, 'utf8');
  if (text.split(from).length !== 2) throw new Error(`${file}: expected one ${JSON.stringify(from)}`);
  writeFileSync(path, text.replace(from, to));
};
const SHEET = "kit.sheetNamed(materials, 'birch-3')";
const BOX = '  width: 120,\n  depth: 80,\n  height: 50,';

const cases: [string, string][] = [
  ['1. a sheet the table doesn’t have: birch-4 (sample 4, main.pathogen)', run('1', '04-box', (folder) => edit(folder, 'main.pathogen', SHEET, "kit.sheetNamed(materials, 'birch-4')"))],
  ['2. another row of the table: mdf-6 (sample 4, main.pathogen): compiles', run('2', '04-box', (folder) => edit(folder, 'main.pathogen', SHEET, "kit.sheetNamed(materials, 'mdf-6')"))],
  ['3. a box too low for its sheet: mdf-6 and height 15 (sample 4, main.pathogen)', run('3', '04-box', (folder) => {
    edit(folder, 'main.pathogen', SHEET, "kit.sheetNamed(materials, 'mdf-6')");
    edit(folder, 'main.pathogen', BOX, '  width: 120,\n  depth: 80,\n  height: 15,');
  })],
  ['4. a thickness typed with its unit: 3.2mm (sample 4, materials.csv)', run('4', '04-box', (folder) => edit(folder, 'data/materials.csv', 'birch-3,3.2,0.15', 'birch-3,3.2mm,0.15'))],
  ['5. a new row for a sheet of your own, and the program reading it (sample 4): compiles', run('5', '04-box', (folder) => {
    edit(folder, 'data/materials.csv', 'acrylic-3,2.9,0.2\n', 'acrylic-3,2.9,0.2\nmy-birch,3.35,0.17\n');
    edit(folder, 'main.pathogen', SHEET, "kit.sheetNamed(materials, 'my-birch')");
  })],
  ['6. a bigger box: 200 by 140 by 90 (sample 4, main.pathogen): compiles', run('6', '04-box', (folder) => edit(folder, 'main.pathogen', BOX, '  width: 200,\n  depth: 140,\n  height: 90,'))],
  ['7. a kerf of 0, for software that allows for it itself (sample 4, materials.csv): compiles', run('7', '04-box', (folder) => edit(folder, 'data/materials.csv', 'birch-3,3.2,0.15', 'birch-3,3.2,0'))],
  ['8. a wider slot: 16 (sample 4, main.pathogen): compiles', run('8', '04-box', (folder) => edit(folder, 'main.pathogen', '  width: 10,\n  depth: 18,', '  width: 16,\n  depth: 18,'))],
  ['10. a small box to try a fit: 40 by 40 by 30 (sample 4, main.pathogen): compiles', run('10', '04-box', (folder) => edit(folder, 'main.pathogen', BOX, '  width: 40,\n  depth: 40,\n  height: 30,'))],
  ['11. thin changed from 3 to 4 (sample 1): compiles', runFile('11', '01-fingers.pathogen', 'let thin = 3;', 'let thin = 4;')],
  ['9. a sheet the table doesn’t have, asked for in sample 2’s list of two', run('9', '02-sheets', (folder) => edit(folder, 'main.pathogen', "let names = ['birch-3', 'mdf-6'];", "let names = ['birch-3', 'mdf-8'];"))],
];
for (const [label, output] of cases) console.log(`== ${label} ==\n${output}\n`);
