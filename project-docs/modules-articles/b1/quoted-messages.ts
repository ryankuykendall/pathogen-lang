// Every compiler message "One Chord Box, Twelve Keys" quotes, produced again from the
// post's samples, changed as the post says. The last case is not a message: it is the
// row the post tells a reader to add, added, to show the page it promises compiles.
//
//   npx tsx project-docs/modules-articles/b1/quoted-messages.ts
//
// Each case copies a sample to tmp/modules-articles/b1/messages/<n>/, makes the one
// change, and runs the command line on it. b1/verify-post.ts runs this and looks for each
// message in the post.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLES = join('website', 'blog', 'samples', 'post64');
const SCRATCH = join('tmp', 'modules-articles', 'b1', 'messages');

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

/** The row the post gives a reader to add, read from the post itself. */
function rowFromThePost(): string {
  const post = readFileSync(join('website', 'blog', 'one-chord-box-twelve-keys.md'), 'utf8');
  const found = /```json\n(\{\n {2}"title": "The A-shape major chord",[\s\S]*?\n\})\n```/.exec(post);
  if (!found) throw new Error('the post has no A-shape row');
  return found[1];
}

const cases: [string, string][] = [
  [
    '1. the ukulele’s shape given the guitar’s tuning (sample 3, ukulele.pathogen)',
    run('1', '03-twelve-keys', 'ukulele.pathogen', (folder) => edit(folder, 'data/chords.json', '"tuning": "ukulele"', '"tuning": "guitar"')),
  ],
  [
    '2. the A-shape row from the post, added under "aShape", and the line changed (sample 3)',
    run('2', '03-twelve-keys', 'main.pathogen', (folder) => {
      const row = rowFromThePost().replaceAll('\n', '\n    ');
      edit(folder, 'data/chords.json', '    "major": {', `    "aShape": ${row},\n    "major": {`);
      edit(folder, 'main.pathogen', 'chords.movable.major', 'chords.movable.aShape');
    }),
  ],
];
for (const [label, output] of cases) console.log(`== ${label} ==\n${output}\n`);
