// Every compiler message "A Carton from Three Numbers" quotes, produced again from the
// post's samples, changed as the post says. Some cases are not messages: they are
// changes the post tells a reader to make, made, to show the carton it promises compiles.
//
//   npx tsx project-docs/modules-articles/b6/quoted-messages.ts
//
// Each case copies the finished sample to tmp/modules-articles/b6/messages/<n>/, makes the
// change, and runs the command line on one of its programs. What the command line writes
// to its error stream is printed whether it stopped or not, so a warning shows too.
// b6/verify-post.ts runs this and looks for each message in the post.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLE = join('website', 'blog', 'samples', 'post69', '04-carton');
const SCRATCH = join('tmp', 'modules-articles', 'b6', 'messages');

// A program's own drawing and its preview images stay behind.
const goesAlong = (from: string): boolean => !from.includes('previews') && !from.endsWith('.svg');

function run(label: string, program: string, change: (folder: string) => void): string {
  const folder = join(SCRATCH, label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(SAMPLE, folder, { recursive: true, filter: goesAlong });
  change(folder);
  const result = spawnSync('npx', ['tsx', 'src/cli.ts', join(folder, program), '--print-logs', `--output-svg-file=${join(folder, 'out.svg')}`], { encoding: 'utf8' });
  const said = (result.stderr ?? '').trim().replaceAll(`${folder}/`, '');
  return result.status === 0 ? (said === '' ? '(compiled with no error)' : `(compiled) ${said}`) : said;
}
const edit = (folder: string, file: string, from: string, to: string): void => {
  const path = join(folder, file);
  const text = readFileSync(path, 'utf8');
  if (text.split(from).length !== 2) throw new Error(`${file}: expected one ${JSON.stringify(from)}`);
  writeFileSync(path, text.replace(from, to));
};
const BOARD = "kit.boardNamed(table.boards, 'B flute')";
const INSIDE = '  long: 300,\n  wide: 200,\n  high: 150,';
const B_ROW = '  - name: B flute\n    caliper: 3.2\n';

const cases: [string, string][] = [
  ['1. a board the table doesn’t have: A flute (main.pathogen)', run('1', 'main.pathogen', (folder) => edit(folder, 'main.pathogen', BOARD, "kit.boardNamed(table.boards, 'A flute')"))],
  ['2. a box wider than it is long: 200 by 300 by 150 (main.pathogen)', run('2', 'main.pathogen', (folder) => edit(folder, 'main.pathogen', INSIDE, '  long: 200,\n  wide: 300,\n  high: 150,'))],
  ['3. another board: E flute (main.pathogen): compiles', run('3', 'main.pathogen', (folder) => edit(folder, 'main.pathogen', BOARD, "kit.boardNamed(table.boards, 'E flute')"))],
  ['4. the B flute row given numbers of its own (board.yaml): compiles', run('4', 'main.pathogen', (folder) => edit(folder, 'data/board.yaml', B_ROW, `${B_ROW}    panel: 3.5\n    height: 7\n`))],
  ['5. a new row, and a program reading it: compiles', run('5', 'main.pathogen', (folder) => {
    edit(folder, 'data/board.yaml', B_ROW, `${B_ROW}  - name: Our board\n    caliper: 2.9\n`);
    edit(folder, 'main.pathogen', BOARD, "kit.boardNamed(table.boards, 'Our board')");
  })],
  ['6. a wider glue flap and wider slots: 40 and 8 (board.yaml): main compiles', run('6', 'main.pathogen', (folder) => {
    edit(folder, 'data/board.yaml', 'joint: 35', 'joint: 40');
    edit(folder, 'data/board.yaml', 'slot: 6', 'slot: 8');
  })],
  ['7. the same table change: large compiles', run('7', 'large.pathogen', (folder) => {
    edit(folder, 'data/board.yaml', 'joint: 35', 'joint: 40');
    edit(folder, 'data/board.yaml', 'slot: 6', 'slot: 8');
  })],
  ['8. a third carton: a copy of large.pathogen with three numbers changed: compiles', run('8', 'third.pathogen', (folder) => {
    const text = readFileSync(join(folder, 'large.pathogen'), 'utf8');
    const from = '  long: 400,\n  wide: 300,\n  high: 250,';
    if (text.split(from).length !== 2) throw new Error('large.pathogen: its three numbers have changed');
    writeFileSync(join(folder, 'third.pathogen'), text.replace(from, '  long: 250,\n  wide: 180,\n  high: 300,'));
  })],
  ['9. large.pathogen as it is: compiles', run('9', 'large.pathogen', () => {})],
  ['10. an allowance typed with its unit: panel: 4.8mm on the C flute row (large.pathogen)', run('10', 'large.pathogen', (folder) => edit(folder, 'data/board.yaml', '    panel: 4.8\n', '    panel: 4.8mm\n'))],
  ['11. an allowance typed with a comma: height: 9,5 on the C flute row (large.pathogen)', run('11', 'large.pathogen', (folder) => edit(folder, 'data/board.yaml', '    height: 9.5\n', '    height: 9,5\n'))],
  ['12. a caliper typed with its unit: caliper: 3.2 mm on the B flute row (main.pathogen)', run('12', 'main.pathogen', (folder) => edit(folder, 'data/board.yaml', B_ROW, '  - name: B flute\n    caliper: 3.2 mm\n'))],
  ['13. the same mistyped C flute row, read by a program that uses another row: main compiles', run('13', 'main.pathogen', (folder) => edit(folder, 'data/board.yaml', '    panel: 4.8\n', '    panel: 4.8mm\n'))],
  ['14. check another board by eye: C flute in section.pathogen: compiles', run('14', 'section.pathogen', (folder) => edit(folder, 'section.pathogen', BOARD, "kit.boardNamed(table.boards, 'C flute')"))],
  ['15. section.pathogen as it is: compiles', run('15', 'section.pathogen', () => {})],
];
for (const [label, output] of cases) console.log(`== ${label} ==\n${output}\n`);
