// The API Worker deploys only when a path in .github/workflows/deploy-api.yml
// changes (phase 3b, note 91 step 0). It also bundles files from src/, through
// website/api's imports, so a change there that the workflow doesn't watch
// would never reach the live API. This follows the API's imports into src/
// and checks the workflow watches every file they reach.

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
const API_ROOTS = ['api/src', 'website/api', 'website/auth'];

function tsFilesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(join(ROOT, dir))) {
    const path = join(dir, name);
    if (statSync(join(ROOT, path)).isDirectory()) out.push(...tsFilesUnder(path));
    else if (name.endsWith('.ts')) out.push(path);
  }
  return out;
}

/** The repository paths a file imports by a relative specifier, as .ts files. */
function relativeImportsOf(file: string): string[] {
  const text = readFileSync(join(ROOT, file), 'utf-8');
  const out: string[] = [];
  for (const match of text.matchAll(/(?:from|import)\s+'(\.\.?\/[^']+)'/g)) {
    const base = normalize(join(dirname(file), match[1])).replace(/\.js$/, '');
    for (const candidate of [`${base}.ts`, base, join(base, 'index.ts')]) {
      if (existsSync(join(ROOT, candidate)) && statSync(join(ROOT, candidate)).isFile()) {
        out.push(relative(ROOT, join(ROOT, candidate)));
        break;
      }
    }
  }
  return out;
}

/** Every src/ file the API reaches, directly or through other src/ files. */
function srcFilesTheApiBundles(): string[] {
  const seen = new Set<string>();
  const queue = API_ROOTS.filter((d) => existsSync(join(ROOT, d))).flatMap(tsFilesUnder);
  const visited = new Set<string>(queue);
  while (queue.length > 0) {
    const file = queue.pop()!;
    for (const imported of relativeImportsOf(file)) {
      if (imported.startsWith('src/')) seen.add(imported);
      if (!visited.has(imported)) {
        visited.add(imported);
        queue.push(imported);
      }
    }
  }
  return [...seen].sort();
}

/** The workflow's push paths, as written. */
function watchedPaths(): string[] {
  const text = readFileSync(join(ROOT, '.github/workflows/deploy-api.yml'), 'utf-8');
  const block = text.slice(text.indexOf('paths:'), text.indexOf('workflow_dispatch'));
  return [...block.matchAll(/-\s+'([^']+)'/g)].map((m) => m[1]);
}

function watches(pattern: string, path: string): boolean {
  if (pattern.endsWith('/**')) return path.startsWith(pattern.slice(0, -2));
  return pattern === path;
}

describe('deploy-api.yml', () => {
  it('watches every src/ file the API Worker bundles', () => {
    const bundled = srcFilesTheApiBundles();
    // The walk itself works: today the API reaches these three.
    expect(bundled).toEqual(
      expect.arrayContaining(['src/workspace/files.ts', 'src/data/data-extensions.ts', 'src/module-messages.ts']),
    );
    const patterns = watchedPaths();
    const unwatched = bundled.filter((path) => !patterns.some((p) => watches(p, path)));
    expect(unwatched).toEqual([]);
  });
});
