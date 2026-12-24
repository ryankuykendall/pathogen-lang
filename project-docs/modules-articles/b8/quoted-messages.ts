// Every compiler message the route post could quote, produced again from the post's
// finished sample, each time changed in one place. Some cases are not messages: they are
// the sample as it is, or a change a reader might make that compiles, shown so the post
// doesn't promise an error that never comes.
//
//   npx tsx project-docs/modules-articles/b8/quoted-messages.ts
//
// Each case copies the finished sample to tmp/b8/messages/<n>/, makes the change there,
// and runs the command line on one of its programs, which also writes out.svg and
// out.png there. The sample on disk is never written. Exit code 1 when a case that
// should stop compiles, or one that should compile stops.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLE = join('website', 'blog', 'samples', 'post71', '05-prints');
const SCRATCH = join('tmp', 'b8', 'messages');

// A program's own drawing and its preview images stay behind.
const goesAlong = (from: string): boolean => !from.includes('previews') && !from.endsWith('.svg');

function run(label: string, program: string, change: (folder: string) => void): { stopped: boolean; said: string } {
  const folder = join(SCRATCH, label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(SAMPLE, folder, { recursive: true, filter: goesAlong });
  change(folder);
  const result = spawnSync(
    'npx',
    ['tsx', 'src/cli.ts', join(folder, program), '--print-logs', `--output-svg-file=${join(folder, 'out.svg')}`, `--png=${join(folder, 'out.png')}`],
    { encoding: 'utf8' },
  );
  const said = (result.stderr ?? '').trim().replaceAll(`${folder}/`, '');
  return result.status === 0 ? { stopped: false, said: said === '' ? '(compiled with no error)' : `(compiled) ${said}` } : { stopped: true, said };
}
const edit = (folder: string, file: string, from: string, to: string): void => {
  const path = join(folder, file);
  const text = readFileSync(path, 'utf8');
  if (text.split(from).length !== 2) throw new Error(`${file}: expected one ${JSON.stringify(from)}`);
  writeFileSync(path, text.replace(from, to));
};

const TABLE = 'data/orders.yaml';
const TRACK = 'import track from "./data/enchantments.geojson";';
const SHORT = 'import track from "./data/forest-service.geojson";';
const NAMED = "kit.orderNamed(table.orders, 'first light')";
const FIRST = '    miles: 18\n    paper: A3\n    background: "#f4f1ea"\n';
const first = (miles: string, paper: string, background: string): string => `    miles: ${miles}\n    paper: ${paper}\n    background: ${background}\n`;
const A3 = '  - name: A3\n    width: 297\n    height: 420\n';
/** The walk's file with its properties emptied: what a converted track of your own looks like. */
const noCredit = (folder: string): void => {
  const path = join(folder, 'data', 'enchantments.geojson');
  const data = JSON.parse(readFileSync(path, 'utf8'));
  data.features[0].properties = {};
  writeFileSync(path, JSON.stringify(data));
};
const named = (name: string) => (folder: string) => edit(folder, 'main.pathogen', NAMED, NAMED.replace('first light', name));
const row = (miles: string, size: string, paper: string) => (folder: string) => edit(folder, TABLE, FIRST, first(miles, size, paper));

type Case = [label: string, change: string, stops: boolean, program: string, make: (folder: string) => void];
const cases: Case[] = [
  ['main.pathogen as it is: compiles', 'none', false, 'main.pathogen', () => {}],
  ['proof.pathogen as it is: compiles', 'none', false, 'proof.pathogen', () => {}],
  ["the Forest Service's file in place of OpenStreetMap's (main.pathogen)", `main.pathogen: \`${TRACK}\` becomes \`${SHORT}\``, true, 'main.pathogen', (folder) => edit(folder, 'main.pathogen', TRACK, SHORT)],
  ['the same change in proof.pathogen: compiles, and draws the jump', `proof.pathogen: \`${TRACK}\` becomes \`${SHORT}\``, false, 'proof.pathogen', (folder) => edit(folder, 'proof.pathogen', TRACK, SHORT)],
  ['the second order: after dark (main.pathogen): compiles', `main.pathogen: \`${NAMED}\` names 'after dark'`, false, 'main.pathogen', named('after dark')],
  ['the third order: for the desk (main.pathogen): compiles', `main.pathogen: \`${NAMED}\` names 'for the desk'`, false, 'main.pathogen', named('for the desk')],
  ["an order the table doesn't have: first lite (main.pathogen)", `main.pathogen: \`${NAMED}\` names 'first lite'`, true, 'main.pathogen', named('first lite')],
  ["a paper the table doesn't have: paper: A2 on the first order (main.pathogen)", `${TABLE}: \`paper: A3\` becomes \`paper: A2\``, true, 'main.pathogen', row('18', 'A2', '"#f4f1ea"')],
  ['a paper on its side: A3 as 420 wide and 297 tall (main.pathogen)', `${TABLE}: the A3 row's width and height are swapped`, true, 'main.pathogen', (folder) => edit(folder, TABLE, A3, '  - name: A3\n    width: 420\n    height: 297\n')],
  ['a walk whose file names no credit (main.pathogen): compiles, with no credit line', 'data/enchantments.geojson: its properties are emptied', false, 'main.pathogen', noCredit],
  ['a distance the walk is not: miles: 26 on the first order (main.pathogen)', `${TABLE}: \`miles: 18\` becomes \`miles: 26\``, true, 'main.pathogen', row('26', 'A3', '"#f4f1ea"')],
  ['a distance just past the allowance: miles: 18.5 on the first order, 5.03% from 17.57 (main.pathogen)', `${TABLE}: \`miles: 18\` becomes \`miles: 18.5\``, true, 'main.pathogen', row('18.5', 'A3', '"#f4f1ea"')],
  ['a distance just inside it: miles: 18.4 on the first order (main.pathogen): compiles', `${TABLE}: \`miles: 18\` becomes \`miles: 18.4\``, false, 'main.pathogen', row('18.4', 'A3', '"#f4f1ea"')],
  ['a distance a little under: miles: 17 on the first order (main.pathogen): compiles', `${TABLE}: \`miles: 18\` becomes \`miles: 17\``, false, 'main.pathogen', row('17', 'A3', '"#f4f1ea"')],
  ['a colour with no quotes: background: #f4f1ea on the first order (main.pathogen)', `${TABLE}: \`background: "#f4f1ea"\` becomes \`background: #f4f1ea\``, true, 'main.pathogen', row('18', 'A3', '#f4f1ea')],
  ['a distance with its unit: miles: 18 miles on the first order (main.pathogen)', `${TABLE}: \`miles: 18\` becomes \`miles: 18 miles\``, true, 'main.pathogen', row('18 miles', 'A3', '"#f4f1ea"')],
  ['a distance in quotes: miles: "18" on the first order (main.pathogen)', `${TABLE}: \`miles: 18\` becomes \`miles: "18"\``, true, 'main.pathogen', row('"18"', 'A3', '"#f4f1ea"')],
  ['the distance left out of the first order (main.pathogen)', `${TABLE}: the line \`miles: 18\` is deleted from the first order`, true, 'main.pathogen', (folder) => edit(folder, TABLE, FIRST, '    paper: A3\n    background: "#f4f1ea"\n')],
  ['the date left out of the first order (main.pathogen)', `${TABLE}: the first order's line \`date: 14 August 2026\` is deleted`, true, 'main.pathogen', (folder) => edit(folder, TABLE, '    subtitle: Central Cascades, Washington\n    date: 14 August 2026\n', '    subtitle: Central Cascades, Washington\n')],
  ['the title left out of the first order (main.pathogen)', `${TABLE}: the first order's line \`title: The Enchantments\` is deleted`, true, 'main.pathogen', (folder) => edit(folder, TABLE, '  - name: first light\n    title: The Enchantments\n', '  - name: first light\n')],
  ['a title that is a number: title: 2026 on the first order (main.pathogen)', `${TABLE}: the first order's \`title: The Enchantments\` becomes \`title: 2026\``, true, 'main.pathogen', (folder) => edit(folder, TABLE, '  - name: first light\n    title: The Enchantments\n', '  - name: first light\n    title: 2026\n')],
  [
    'a long title on the first order (main.pathogen): compiles, and the title is made to fit',
    `${TABLE}: the first order's \`title: The Enchantments\` becomes \`title: Colchuck Lake, Aasgard Pass and the Enchantment Lakes\``,
    false,
    'main.pathogen',
    (folder) => edit(folder, TABLE, '  - name: first light\n    title: The Enchantments\n', '  - name: first light\n    title: Colchuck Lake, Aasgard Pass and the Enchantment Lakes\n'),
  ],
  ['two orders with one name: the second order named first light too (main.pathogen)', `${TABLE}: \`- name: after dark\` becomes \`- name: first light\``, true, 'main.pathogen', (folder) => edit(folder, TABLE, '  - name: after dark\n', '  - name: first light\n')],
  ['a name in another case: First Light (main.pathogen)', `main.pathogen: \`${NAMED}\` names 'First Light'`, true, 'main.pathogen', named('First Light')],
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
