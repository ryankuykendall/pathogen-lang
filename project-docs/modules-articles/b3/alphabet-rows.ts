// Rewrites the alphabet of the cross-stitch post's motifs module so that each letter is
// seven rows of text, one row to a line, under one `// format-ignore` comment.
//
//   npx tsx project-docs/modules-articles/b3/alphabet-rows.ts
//
// Before 2026-12-17 the formatter packed a letter's seven five-character rows four to a
// line, and there was no way to ask it not to. The letters' text is not changed: the
// script stops if the 26 letters it reads are not the 26 it writes, row for row.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FILE = join('website', 'blog', 'samples', 'post66', '03-sampler', 'parts', 'motifs.pathogen');
const source = readFileSync(FILE, 'utf8');

const start = source.indexOf('const alphabet = {');
const end = source.indexOf('\n};\n', start);
if (start < 0 || end < 0) throw new Error('the alphabet was not found');
const body = source.slice(start, end + '\n};\n'.length);

const letters: [string, string[]][] = [];
for (const match of body.matchAll(/^ {2}([A-Z]): \[([^\]]*)\],$/gm)) {
  const rows = [...match[2].matchAll(/'([^']*)'/g)].map((row) => row[1]);
  letters.push([match[1], rows]);
}
if (letters.length !== 26) throw new Error(`${letters.length} letters read, not 26`);
for (const [letter, rows] of letters) {
  if (rows.length !== 7 || rows.some((row) => row.length !== 5 || /[^.X]/.test(row))) {
    throw new Error(`${letter} is not seven rows of five squares: ${JSON.stringify(rows)}`);
  }
}

const written = [
  'const alphabet = {',
  ...letters.flatMap(([letter, rows]) => [`  ${letter}: [`, ...rows.map((row) => `    '${row}',`), '  ],']),
  '};',
  '',
].join('\n');

// The same letters, read back from what is about to be written.
const again = [...written.matchAll(/^ {2}([A-Z]): \[\n((?: {4}'[.X]{5}',\n){7}) {2}\],$/gm)].map(
  (match) => [match[1], [...match[2].matchAll(/'([^']*)'/g)].map((row) => row[1])] as [string, string[]],
);
if (JSON.stringify(again) !== JSON.stringify(letters)) throw new Error('the letters written are not the letters read');

const comment = [
  '// Capital letters, each five squares wide and seven tall.',
  '// The next line keeps the rows as typed, one to a line,',
  '// when the file is formatted. Packed four to a line, which',
  '// is what formatting does to short rows, a letter can\'t be',
  '// read.',
  '// format-ignore',
  '',
].join('\n');
const oldComment = '// Capital letters, each five squares wide and seven tall.\n';
const before = source.slice(0, start);
if (!before.endsWith(oldComment) && !before.endsWith(comment)) throw new Error('the comment above the alphabet is not the one expected');
const head = before.endsWith(comment) ? before.slice(0, -comment.length) : before.slice(0, -oldComment.length);

writeFileSync(FILE, head + comment + written + source.slice(end + '\n};\n'.length));
console.log(`${FILE}: 26 letters, each seven rows to seven lines (${written.split('\n').length - 1} lines)`);
