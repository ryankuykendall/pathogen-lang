// Reads the output of
//   npm run validate:samples -- website/blog/samples --labels --no-previews
// (saved to a file, its path given as the argument) and says what the label rule of
// 2026-12-20 lets through in each post: a text that lies wholly inside a shape's fill,
// off its stroke, which the area test alone would have flagged.
//
//   npx tsx project-docs/modules-articles/b6/label-rule-audit.ts <output file>
//
// It changes nothing. Written for the user's answer of 2026-12-21: audit the rule over
// the existing samples, and be careful about changing older ones.
import { readFileSync, writeFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) throw new Error('give the path of the saved output');
const lines = readFileSync(file, 'utf8').split('\n');

interface Drawing {
  post: string;
  name: string;
  clean: boolean;
  warnings: number;
  labels: { text: string; shape: string }[];
}
const drawings: Drawing[] = [];
let post = '';
for (const line of lines) {
  const folder = /^Validating \d+ samples in .*\/samples\/(.+)$/.exec(line);
  if (folder) {
    post = folder[1];
    continue;
  }
  const drawing = /^ {2}([✓⚠]) (.+?) \([\d.]+×[\d.]+\) — (\d+) warning/.exec(line);
  if (drawing) {
    drawings.push({ post, name: drawing[2], clean: drawing[1] === '✓', warnings: Number(drawing[3]), labels: [] });
    continue;
  }
  const label = /\[label-on-shape, passed\] "(.*)" lies wholly inside the fill of (<[^>]+>(?:#\S+)?)/.exec(line);
  if (label) drawings.at(-1)?.labels.push({ text: label[1], shape: label[2] });
}

const withLabels = drawings.filter((one) => one.labels.length > 0);
const total = withLabels.reduce((sum, one) => sum + one.labels.length, 0);
console.log(`${drawings.length} drawings read; ${withLabels.length} hold a text the rule passes; ${total} such texts in all.\n`);

const byPost = new Map<string, Drawing[]>();
for (const one of withLabels) byPost.set(one.post.split('/')[0], [...(byPost.get(one.post.split('/')[0]) ?? []), one]);
const numbered = (name: string): number => Number(/\d+/.exec(name)?.[0] ?? 0);
for (const [name, list] of [...byPost.entries()].sort((a, b) => numbered(a[0]) - numbered(b[0]))) {
  console.log(`${name}: ${list.reduce((sum, one) => sum + one.labels.length, 0)} texts in ${list.length} drawing(s)`);
  for (const one of list) {
    const shapes = new Map<string, string[]>();
    for (const label of one.labels) shapes.set(label.shape, [...(shapes.get(label.shape) ?? []), label.text]);
    const state = one.clean ? 'now clean' : `${one.warnings} other warning(s) remain`;
    console.log(`  ${one.name} (${state})`);
    for (const [shape, texts] of shapes) console.log(`    on ${shape}: ${texts.slice(0, 6).map((text) => `"${text}"`).join(', ')}${texts.length > 6 ? `, and ${texts.length - 6} more` : ''}`);
  }
}

const nowClean = withLabels.filter((one) => one.clean);
console.log(`\nDrawings with no warning left, where the area test alone would have given some: ${nowClean.length}`);
for (const one of nowClean) console.log(`  ${one.post}/${one.name}: ${one.labels.length} text(s)`);

writeFileSync('project-docs/modules-articles/b6/label-rule-audit.json', JSON.stringify(withLabels, null, 2));
