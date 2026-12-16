// What a change to the formatter does to the programs already published: for every
// .pathogen file under website/blog/samples (and docs' fences are not counted here),
// whether formatting it leaves it as it is.
//
//   npx tsx project-docs/developer-experience/formatter-short-lists/measure.ts before
//   (change the formatter)
//   npx tsx project-docs/developer-experience/formatter-short-lists/measure.ts after
//
// "before" writes before.json. "after" writes after.json and prints the files that were
// formatter-clean before and are not now, each with the number of lines the new
// formatter would save.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { StringTextDocument } from '../../../src/language-services/document';
import { formatDocument } from '../../../src/language-services/formatter';

const HERE = join('project-docs', 'developer-experience', 'formatter-short-lists');
const ROOT = join('website', 'blog', 'samples');

function files(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name !== 'previews') out.push(...files(path));
    } else if (name.endsWith('.pathogen')) out.push(path);
  }
  return out;
}

function formatted(source: string): string | null {
  try {
    const edits = formatDocument(new StringTextDocument(source));
    return edits.length === 0 ? source : edits[0].newText;
  } catch {
    return null;
  }
}

const which = process.argv[2];
if (which !== 'before' && which !== 'after') throw new Error('say "before" or "after"');

const result: Record<string, { clean: boolean; lines: number; formattedLines: number | null }> = {};
for (const path of files(ROOT)) {
  const source = readFileSync(path, 'utf8');
  const text = formatted(source);
  result[path] = { clean: text === source, lines: source.split('\n').length, formattedLines: text === null ? null : text.split('\n').length };
}
writeFileSync(join(HERE, `${which}.json`), `${JSON.stringify(result, null, 2)}\n`);
const all = Object.keys(result);
console.log(`${which}: ${all.length} programs, ${all.filter((path) => result[path].clean).length} formatter-clean`);

if (which === 'after') {
  const before = JSON.parse(readFileSync(join(HERE, 'before.json'), 'utf8')) as typeof result;
  const changed = all.filter((path) => before[path]?.clean && !result[path].clean);
  const posts = new Set(changed.map((path) => path.split('/')[3]));
  let saved = 0;
  for (const path of changed) saved += result[path].lines - (result[path].formattedLines ?? result[path].lines);
  console.log(`clean before and not now: ${changed.length} programs in ${posts.size} posts; the new formatter would take ${saved} lines out of them`);
  for (const path of changed) console.log(`  ${path}  (${result[path].lines} -> ${result[path].formattedLines})`);
  const fixed = all.filter((path) => before[path] && !before[path].clean && result[path].clean);
  console.log(`not clean before and clean now: ${fixed.length}`);
}
