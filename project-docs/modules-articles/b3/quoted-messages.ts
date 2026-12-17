// Every compiler message "A Sampler from a Thread List" quotes, produced again from the
// post's samples, changed as the post says. Some cases are not messages: they are changes
// the post tells a reader to make, made, to show the chart it promises compiles.
//
//   npx tsx project-docs/modules-articles/b3/quoted-messages.ts
//
// Each case copies a sample to tmp/modules-articles/b3/messages/<n>/, makes the one
// change, and runs the command line on it. b3/verify-post.ts runs this and looks for each
// message in the post.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLES = join('website', 'blog', 'samples', 'post66');
const SCRATCH = join('tmp', 'modules-articles', 'b3', 'messages');

function run(label: string, sample: string, program: string, change: (folder: string) => void): string {
  const folder = join(SCRATCH, label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(join(SAMPLES, sample), folder, { recursive: true, filter: (from) => !from.endsWith('.svg') && !from.includes('previews') });
  change(folder);
  try {
    execFileSync('npx', ['tsx', 'src/cli.ts', join(folder, program), '--print-logs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return '(compiled with no error)';
  } catch (error) {
    const out = (error as { stderr?: string; stdout?: string }).stderr ?? '';
    return out.trim().replaceAll(`${folder}/`, '');
  }
}
const edit = (folder: string, file: string, from: string, to: string): void => {
  const path = join(folder, file);
  const text = readFileSync(path, 'utf8');
  if (text.split(from).length !== 2) throw new Error(`${file}: expected one ${JSON.stringify(from)}`);
  writeFileSync(path, text.replace(from, to));
};

const cases: [string, string][] = [
  [
    '1. a thread is given a symbol the kit doesn’t draw (sample 2, threads.csv: Rose’s ^ becomes v)',
    run('1', '02-chart', 'main.pathogen', (folder) => edit(folder, 'data/threads.csv', 'K5,Rose,^,', 'K5,Rose,v,')),
  ],
  [
    '2. two threads with one symbol (sample 3, threads.csv: Straw’s o becomes x, which Brick has)',
    run('2', '03-sampler', 'main.pathogen', (folder) => edit(folder, 'data/threads.csv', 'K4,Straw,o,', 'K4,Straw,x,')),
  ],
  [
    '3. Rose’s symbol changed to / in the list, and the heart in the program still written in ^ (sample 2)',
    run('3', '02-chart', 'main.pathogen', (folder) => edit(folder, 'data/threads.csv', 'K5,Rose,^,', 'K5,Rose,/,')),
  ],
  [
    '4. the same change in sample 3, where the motifs are asked for by thread: it compiles',
    run('4', '03-sampler', 'main.pathogen', (folder) => edit(folder, 'data/threads.csv', 'K5,Rose,^,', 'K5,Rose,/,')),
  ],
  [
    '5. a fourth initial: the hearts are pushed onto the border (sample 3)',
    run('5', '03-sampler', 'main.pathogen', (folder) => edit(folder, 'main.pathogen', "motifs.word('EMH'", "motifs.word('EMHW'")),
  ],
  [
    '6. two initials (sample 3): it compiles',
    run('6', '03-sampler', 'main.pathogen', (folder) => edit(folder, 'main.pathogen', "motifs.word('EMH'", "motifs.word('EM'")),
  ],
  [
    '7. a chart the border doesn’t fit, 54 stitches across (sample 3)',
    run('7', '03-sampler', 'main.pathogen', (folder) => edit(folder, 'main.pathogen', 'kit.chartOf(53, 25)', 'kit.chartOf(54, 25)')),
  ],
  [
    '8. a small letter among the initials (sample 3)',
    run('8', '03-sampler', 'main.pathogen', (folder) => edit(folder, 'main.pathogen', "motifs.word('EMH'", "motifs.word('EmH'")),
  ],
  [
    '9. a wider chart that the border does fit, 57 by 29 (sample 3): it compiles',
    run('9', '03-sampler', 'main.pathogen', (folder) => edit(folder, 'main.pathogen', 'kit.chartOf(53, 25)', 'kit.chartOf(57, 29)')),
  ],
  [
    '10. Ink’s colour changed in the list (sample 3): it compiles',
    run('10', '03-sampler', 'main.pathogen', (folder) => edit(folder, 'data/threads.csv', 'K3,Ink,#,#27364f', 'K3,Ink,#,#5b3a6e')),
  ],
  [
    '11. a motif put off the chart: the heart of sample 2 at column 12',
    run('11', '02-chart', 'main.pathogen', (folder) => edit(folder, 'main.pathogen', 'kit.stamp(chart, heart, 4, 2);', 'kit.stamp(chart, heart, 12, 2);')),
  ],
  [
    '12. four initials on a chart four squares wider, 57 by 25 (sample 3): it compiles',
    run('12', '03-sampler', 'main.pathogen', (folder) => {
      edit(folder, 'main.pathogen', "motifs.word('EMH'", "motifs.word('EMHW'");
      edit(folder, 'main.pathogen', 'kit.chartOf(53, 25)', 'kit.chartOf(57, 25)');
    }),
  ],
  [
    '13. Slate given to the dotted lines, K4 changed to K6 in the program (sample 3): it compiles',
    run('13', '03-sampler', 'main.pathogen', (folder) => edit(folder, 'main.pathogen', 'named.K4.symbol', 'named.K6.symbol')),
  ],
];
for (const [label, output] of cases) console.log(`== ${label} ==\n${output}\n`);
