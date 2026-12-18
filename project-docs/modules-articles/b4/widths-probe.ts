// How wide each guest's name is in the font, at the size the place cards set it: asked of
// the compiler, through a small program put beside a copy of the sheet's files.
//
//   npx tsx project-docs/modules-articles/b4/widths-probe.ts
//
// Prints a line for each guest: the name, a tab, and the width. b4/check-cards.ts reads it.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SAMPLE = join('website', 'blog', 'samples', 'post67', '03-sheet');
const SCRATCH = join('tmp', 'modules-articles', 'b4', 'widths');

rmSync(SCRATCH, { recursive: true, force: true });
mkdirSync(SCRATCH, { recursive: true });
cpSync(SAMPLE, SCRATCH, { recursive: true, filter: (from) => !from.endsWith('main.svg') && !from.includes('previews') });
// The size is the sheet's own: font-size 15 in its nameStyle.
writeFileSync(
  join(SCRATCH, 'probe.pathogen'),
  [
    'import guests from "./data/guests.csv" with {',
    '  columns: [',
    '    { key: "name", type: String },',
    '    { key: "table", type: Integer },',
    '    { key: "meal", type: String }',
    '  ]',
    '};',
    '@font "./fonts/Baumans-Regular.ttf";',
    'let nameStyle = #{',
    '  font-family: Baumans-Regular;',
    '  font-size: 15;',
    '};',
    'for (guest in guests) {',
    '  let width = 0;',
    '  for (glyph in PathBlock.fromGlyph(guest.name, nameStyle)) {',
    '    width = width + glyph.advanceWidth;',
    '  }',
    '  log(guest.name, width);',
    '}',
    '',
  ].join('\n'),
);
const result = spawnSync('npx', ['tsx', 'src/cli.ts', join(SCRATCH, 'probe.pathogen'), '--json'], { encoding: 'utf8' });
if (result.status !== 0) {
  console.error(result.stderr);
  process.exit(1);
}
const logs = (JSON.parse(result.stdout) as { logs: { parts: { value: string }[] }[] }).logs;
for (const entry of logs) {
  const [name, width] = entry.parts.map((part) => part.value);
  console.log(`${name}\t${width}`);
}
