// Writes, in the new form, exactly the published programs that were formatter-clean
// before the short-lists rule and are not after it (measure.ts found them). A program
// that was not clean before is left alone: those are the older samples that predate the
// formatter, which stay as they are.
//
//   npx tsx project-docs/developer-experience/formatter-short-lists/apply.ts          lists them
//   npx tsx project-docs/developer-experience/formatter-short-lists/apply.ts --write  rewrites them
//
// After --write, compile each post it names (npm run compile:samples -- --post=N): the
// drawings must come out byte for byte as they were, since only layout changed.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { StringTextDocument } from '../../../src/language-services/document';
import { formatDocument } from '../../../src/language-services/formatter';

const HERE = join('project-docs', 'developer-experience', 'formatter-short-lists');
type Record_ = Record<string, { clean: boolean }>;
const before = JSON.parse(readFileSync(join(HERE, 'before.json'), 'utf8')) as Record_;
const after = JSON.parse(readFileSync(join(HERE, 'after.json'), 'utf8')) as Record_;
const write = process.argv.includes('--write');

const posts = new Set<string>();
let count = 0;
for (const path of Object.keys(after)) {
  if (!before[path]?.clean || after[path].clean) continue;
  const source = readFileSync(path, 'utf8');
  const edits = formatDocument(new StringTextDocument(source));
  if (edits.length === 0) continue;
  const text = edits[0].newText;
  const again = formatDocument(new StringTextDocument(text));
  if (again.length > 0 && again[0].newText !== text) throw new Error(`${path}: a second pass changes it again`);
  if (write) writeFileSync(path, text);
  posts.add(path.split('/')[3]);
  count += 1;
  console.log(`${write ? 'wrote' : 'would write'}  ${path}`);
}
console.log(`${count} programs in ${posts.size} posts: ${[...posts].join(', ')}`);
