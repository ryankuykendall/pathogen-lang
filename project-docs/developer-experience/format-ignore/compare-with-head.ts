// What this change to the formatter does to the programs already published.
//
//   npx tsx project-docs/developer-experience/format-ignore/compare-with-head.ts
//
// Formats every .pathogen file under website/blog/samples twice: with the
// formatter as committed (read from git, written beside the working one for the
// length of the run, then removed) and with the working formatter. Prints
//
//   - how many programs each leaves as they are ("formatter-clean"),
//   - every program that was clean and no longer is (there should be none),
//   - how many programs the two formatters write differently, and the first few.
//
// The change has three parts: the // format-ignore comments, the blank lines
// counted between two statements, and the line breaks trimmed from a statement
// printed as written. Only the second can touch a published program, and only
// one that was not clean already.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { StringTextDocument } from '../../../src/language-services/document';
import { formatDocument as formatNow } from '../../../src/language-services/formatter';

const ROOT = join('website', 'blog', 'samples');
const AT_HEAD = join('src', 'language-services', 'formatter-at-head.tmp.ts');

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

type Format = typeof formatNow;
function formatted(format: Format, source: string): string | null {
  try {
    const edits = format(new StringTextDocument(source));
    return edits.length === 0 ? source : edits[0].newText;
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  writeFileSync(AT_HEAD, execFileSync('git', ['show', 'HEAD:src/language-services/formatter.ts']));
  try {
    const head = (await import(join(process.cwd(), AT_HEAD))) as { formatDocument: Format };
    const all = files(ROOT);
    let cleanBefore = 0;
    let cleanNow = 0;
    const broken: string[] = [];
    const differ: string[] = [];
    const unstable: string[] = [];
    for (const path of all) {
      const source = readFileSync(path, 'utf8');
      const before = formatted(head.formatDocument, source);
      const now = formatted(formatNow, source);
      if (before === source) cleanBefore++;
      if (now === source) cleanNow++;
      if (before === source && now !== source) broken.push(path);
      if (before !== now) differ.push(path);
      if (now !== null && formatted(formatNow, now) !== now) unstable.push(path);
    }
    console.log(`${all.length} programs`);
    console.log(`formatter-clean with the committed formatter: ${cleanBefore}`);
    console.log(`formatter-clean with the working formatter:   ${cleanNow}`);
    console.log(`clean before and not now: ${broken.length}`);
    for (const path of broken) console.log(`  ${path}`);
    console.log(`written differently by the two (none of them clean before): ${differ.length}`);
    for (const path of differ.slice(0, 12)) console.log(`  ${path}`);
    console.log(`not the same after a second format, working formatter: ${unstable.length}`);
    for (const path of unstable.slice(0, 12)) console.log(`  ${path}`);

    // The committed formatter above runs on the WORKING parser, and this change
    // also corrects positions the parser gave (a block in a return's value).
    // So a second witness, from before any of it: the list of clean programs
    // the short-lists change recorded on 2026-12-15.
    const recorded = JSON.parse(
      readFileSync(join('project-docs', 'developer-experience', 'formatter-short-lists', 'after.json'), 'utf8'),
    ) as Record<string, { clean: boolean }>;
    const wasClean = Object.keys(recorded).filter((path) => recorded[path].clean);
    const lost = wasClean.filter((path) => all.includes(path) && formatted(formatNow, readFileSync(path, 'utf8')) !== readFileSync(path, 'utf8'));
    console.log(`recorded clean on 2026-12-15: ${wasClean.length}; of those, not clean now: ${lost.length}`);
    for (const path of lost) console.log(`  ${path}`);
    if (broken.length > 0 || lost.length > 0) process.exitCode = 1;
  } finally {
    rmSync(AT_HEAD, { force: true });
  }
}

void main();
