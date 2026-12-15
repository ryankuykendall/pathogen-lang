// Every compiler message the post quotes, produced again from the post's own
// samples: each case copies a sample to tmp/, makes the change the post
// describes, and runs the command line on it. Run this after a sample changes,
// and put what it prints into the post.
//
//   npx tsx project-docs/modules-articles/a3/quoted-messages.ts

import { spawnSync } from 'node:child_process';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DECLARED_IMPORT, PLAIN_IMPORT } from './declared';

const ROOT = process.cwd();
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post60');
const TMP = join(ROOT, 'tmp', 'modules-articles', 'a3', 'quoted');


function run(label: string, sample: string, change: (folder: string) => void, flags: string[] = []): void {
  const folder = join(TMP, label.replace(/[^a-z0-9]+/gi, '-'));
  rmSync(folder, { recursive: true, force: true });
  cpSync(join(SAMPLES, sample), folder, { recursive: true, filter: (src) => !/(previews|\.svg$)/.test(src) });
  // A project file, so paths in messages read from the project folder, as in a workspace.
  writeFileSync(join(folder, 'pathogen.json'), '{\n  "entryPoints": ["main.pathogen"]\n}\n');
  change(folder);
  const out = spawnSync('npx', ['tsx', 'src/cli.ts', join(folder, 'main.pathogen'), '-o', join(folder, 'out.txt'), ...flags], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  console.log(`\n== ${label} ==\n${out.stderr.trim() || '(no message)'}`);
}
const edit = (folder: string, path: string, from: string, to: string): void => {
  const file = join(folder, path);
  const text = readFileSync(file, 'utf8');
  if (!text.includes(from)) throw new Error(`${path} has no ${JSON.stringify(from)}`);
  writeFileSync(file, text.replace(from, to));
};
const badCell = (folder: string): void => edit(folder, 'data/stars.csv', 'Betelgeuse,5.920,7.41,0.50', 'Betelgeuse,5.920,7.41,0.5v');
const declare = (folder: string): void => edit(folder, 'main.pathogen', PLAIN_IMPORT, DECLARED_IMPORT);

run('1. a cell that isn’t a number, columns not declared (sample 2)', '02-csv', badCell);
run('2. the same cell, columns declared (sample 2 with the post’s import)', '02-csv', (f) => {
  badCell(f);
  declare(f);
});
run('3. columns declared: the console’s line about the columns left out', '02-csv', declare, ['--print-logs']);
run('4. changing what was imported (sample 2)', '02-csv', (f) => {
  writeFileSync(join(f, 'main.pathogen'), `${readFileSync(join(f, 'main.pathogen'), 'utf8')}\nstars[0]["mag"] = 0;\n`);
});
run('5. a comma missing in lines.json (sample 3)', '03-figure', (f) =>
  edit(f, 'data/lines.json', '["Meissa", "Bellatrix"],', '["Meissa", "Bellatrix"]'),
);
run('6. a name in lines.json that the table doesn’t have (sample 3)', '03-figure', (f) =>
  edit(f, 'data/lines.json', '["Saiph", "Rigel"]', '["Saiph", "Rigle"]'),
);
run('7. a class the settings have no colour for (sample 4)', '04-chart', (f) =>
  writeFileSync(join(f, 'data/stars.csv'), `${readFileSync(join(f, 'data/stars.csv'), 'utf8')}Mira,2.322,-2.98,3.04,S,14386\n`),
);
