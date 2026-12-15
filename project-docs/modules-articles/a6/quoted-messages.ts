// Every compiler message "Import an SVG and Take It Apart" quotes, produced again from
// the post's samples, changed as the post says.
//
//   npx tsx project-docs/modules-articles/a6/quoted-messages.ts
//
// Each case copies a sample to tmp/modules-articles/a6/messages/<n>/, makes the one
// change, and runs the command line on it. Compare the output with the post by eye, or
// let a6/verify-post.ts do it: it runs this and looks for each message in the post.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLES = join('website', 'blog', 'samples', 'post63');
const SCRATCH = join('tmp', 'modules-articles', 'a6', 'messages');

function run(label: string, sample: string, change: (folder: string) => void): string {
  const folder = join(SCRATCH, label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(join(SAMPLES, sample, 'main.pathogen'), join(folder, 'main.pathogen'));
  cpSync(join(SAMPLES, sample, 'art'), join(folder, 'art'), { recursive: true });
  change(folder);
  try {
    execFileSync('npx', ['tsx', 'src/cli.ts', join(folder, 'main.pathogen'), '--print-logs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return '(compiled with no error)';
  } catch (error) {
    const out = (error as { stderr?: string; stdout?: string }).stderr ?? '';
    return out.trim().replaceAll(`${folder}/`, '');
  }
}
const edit = (folder: string, file: string, from: string, to: string): void => {
  const path = join(folder, file);
  const text = readFileSync(path, 'utf8');
  if (!text.includes(from)) throw new Error(`${file} has no ${JSON.stringify(from)}`);
  writeFileSync(path, text.replace(from, to));
};

const cases: [string, string][] = [
  [
    '1. toPathBlock() on a selector that matches nothing (sample 2, the id misspelt)',
    run('1', '02-wing', (folder) => edit(folder, 'main.pathogen', "querySelector('#wing')", "querySelector('#wng')")),
  ],
  [
    '2. a selector Pathogen doesn’t read (sample 2)',
    run('2', '02-wing', (folder) => edit(folder, 'main.pathogen', "querySelector('#wing')", "querySelector('path:first-child')")),
  ],
  [
    '3. toPathBlock() on text (sample 2, the file’s title asked for its outline)',
    run('3', '02-wing', (folder) => {
      edit(folder, 'art/bird.svg', '<circle id="eye"', '<text id="name" x="20" y="140">bird</text>\n    <circle id="eye"');
      edit(folder, 'main.pathogen', "querySelector('#wing')", "querySelector('#name')");
    }),
  ],
];
for (const [label, output] of cases) console.log(`== ${label} ==\n${output}\n`);
