// Does any program write to an enum it declares? A text scan, run before an
// enum's members were made fixed (01-what-was-built.md).
//
//   npx tsx project-docs/object-property-assignment/scan-enum-writes.ts
//
// For the stored workspaces (a read-only export in tmp/kv-sources/prod, made
// with scripts/export-workspace-sources.ts) it prints counts and nothing else:
// no name and no line of anybody's program. For the repository it names files.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir: string, out: string[]): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name === 'public' || name === 'coverage' || name.startsWith('.')) continue;
    const path = join(dir, name);
    const stat = statSync(path);
    if (stat.isDirectory()) walk(path, out);
    else if (name.endsWith('.pathogen')) out.push(path);
  }
  return out;
}

function writesToEnum(source: string): boolean {
  const names = [...source.matchAll(/\benum\s+([A-Za-z_][A-Za-z0-9_]*)/g)].map((match) => match[1]);
  return names.some((name) => {
    const write = new RegExp(`(^|[^A-Za-z0-9_.])${name}\\s*(\\.[A-Za-z_][A-Za-z0-9_]*|\\[[^\\]]+\\])\\s*=[^=]`, 'm');
    const remove = new RegExp(`Object\\.delete\\(\\s*${name}\\b`);
    return write.test(source) || remove.test(source);
  });
}

function report(label: string, files: string[], listFiles: boolean): void {
  let withEnum = 0;
  const hits: string[] = [];
  for (const file of files) {
    const source = readFileSync(file, 'utf-8');
    if (/\benum\s+[A-Za-z_]/.test(source)) withEnum++;
    if (writesToEnum(source)) hits.push(file);
  }
  console.log(`${label}: ${files.length} programs, ${withEnum} declare an enum, ${hits.length} write to one`);
  if (listFiles) for (const hit of hits) console.log(`  ${hit}`);
}

report('stored workspaces (the export in tmp/kv-sources/prod)', walk('tmp/kv-sources/prod', []), false);
for (const dir of ['website/blog/samples', 'docs', 'project-docs', 'tests', 'playground', 'packages']) {
  report(dir, walk(dir, []), true);
}
