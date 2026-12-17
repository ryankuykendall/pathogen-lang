// Every compiler message "A Weaving Draft Is Three Lists" quotes, produced again from the
// post's samples, changed as the post says. The last case is not a message: it is the
// change the post tells a reader to make, made, to show the sheet it promises compiles.
//
//   npx tsx project-docs/modules-articles/b2/quoted-messages.ts
//
// Each case copies a sample to tmp/modules-articles/b2/messages/<n>/, makes the one
// change, and runs the command line on it. b2/verify-post.ts runs this and looks for each
// message in the post.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLES = join('website', 'blog', 'samples', 'post65');
const SCRATCH = join('tmp', 'modules-articles', 'b2', 'messages');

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
    '1. the threading names a shaft the loom doesn’t have (sample 2, twill.yaml)',
    run('1', '02-draft', 'main.pathogen', (folder) => edit(folder, 'data/twill.yaml', 'threading: [1, 2, 3, 4]', 'threading: [1, 2, 3, 5]')),
  ],
  [
    '2. a treadling presses a treadle that isn’t tied up (sample 3, twill.yaml)',
    run('2', '03-sampler', 'main.pathogen', (folder) => edit(folder, 'data/twill.yaml', 'treadling: [1, 2, 4, 3]', 'treadling: [1, 2, 5, 3]')),
  ],
  [
    '3. a word where the yarn list wants a number of threads (sample 3, yarns.csv)',
    run('3', '03-sampler', 'main.pathogen', (folder) => edit(folder, 'data/yarns.csv', 'warp,1,#27364f,indigo', 'warp,all,#27364f,indigo')),
  ],
  [
    '4. the same word, with the import’s columns left undeclared (sample 3, yarns.csv)',
    run('4', '03-sampler', 'main.pathogen', (folder) => {
      edit(folder, 'data/yarns.csv', 'warp,1,#27364f,indigo', 'warp,all,#27364f,indigo');
      const path = join(folder, 'main.pathogen');
      const text = readFileSync(path, 'utf8');
      const hinted = /import yarns from "\.\/data\/yarns\.csv" with \{[\s\S]*?\n\};/;
      if (!hinted.test(text)) throw new Error('main.pathogen: the yarn import with its columns was not found');
      writeFileSync(path, text.replace(hinted, 'import yarns from "./data/yarns.csv";'));
    }),
  ],
  [
    '8. the word typed in the SECOND row, the weft’s, columns undeclared: the message still names the first row’s yarn (sample 3)',
    run('8', '03-sampler', 'main.pathogen', (folder) => {
      edit(folder, 'data/yarns.csv', 'weft,1,#d9c8a0,flax', 'weft,all,#d9c8a0,flax');
      const path = join(folder, 'main.pathogen');
      const text = readFileSync(path, 'utf8');
      const hinted = /import yarns from "\.\/data\/yarns\.csv" with \{[\s\S]*?\n\};/;
      if (!hinted.test(text)) throw new Error('main.pathogen: the yarn import with its columns was not found');
      writeFileSync(path, text.replace(hinted, 'import yarns from "./data/yarns.csv";'));
    }),
  ],
  [
    '5. the threading changed to a point, as the post tells a reader to try (sample 3)',
    run('5', '03-sampler', 'main.pathogen', (folder) => edit(folder, 'data/twill.yaml', 'threading: [1, 2, 3, 4]', 'threading: [1, 2, 3, 4, 3, 2]')),
  ],
  [
    '6. plain weave: two treadles, [1, 3] and [2, 4], and one treadling of [1, 2] (sample 3)',
    run('6', '03-sampler', 'main.pathogen', (folder) => {
      const path = join(folder, 'data', 'twill.yaml');
      const text = readFileSync(path, 'utf8');
      const tieUp = /tieUp:\n(?: {2}- \[[^\]]+\]\n)+/;
      const treadlings = /treadlings:\n(?: {2}- name: \w+\n {4}treadling: \[[^\]]+\]\n)+/;
      if (!tieUp.test(text) || !treadlings.test(text)) throw new Error('twill.yaml: the tie-up or the treadlings were not found');
      writeFileSync(
        path,
        text
          .replace(tieUp, 'tieUp:\n  - [1, 3]\n  - [2, 4]\n')
          .replace(treadlings, 'treadlings:\n  - name: Plain\n    treadling: [1, 2]\n'),
      );
    }),
  ],
  [
    '7. the houndstooth yarn list with each 4 changed to a 2 (sample 3, houndstooth.pathogen)',
    run('7', '03-sampler', 'houndstooth.pathogen', (folder) => {
      const path = join(folder, 'data', 'houndstooth.csv');
      const text = readFileSync(path, 'utf8');
      if (text.split(',4,').length !== 5) throw new Error('houndstooth.csv: expected four counts of 4');
      writeFileSync(path, text.replaceAll(',4,', ',2,'));
    }),
  ],
];
for (const [label, output] of cases) console.log(`== ${label} ==\n${output}\n`);
