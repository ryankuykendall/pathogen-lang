/**
 * The language server type-checks against the built library, as
 * `npm run build:vscode` compiles it (packages/pathogen-language-server
 * imports `pathogen-lang` and `pathogen-lang/node`, each with its own bundle
 * of type declarations, and hands a module graph from one to the other).
 *
 * A change in src/ can break that and nothing else: during SVG import a class
 * with `private` members became part of the `Value` type, the two bundles'
 * declarations of it were then unrelated types, and the server stopped
 * compiling. Every test passed, since tests read the sources. It was found
 * four steps later, by building the .vsix (note 127). This is the check that
 * would have said so at once.
 *
 * It reads the built declarations, so it needs `npm run build`, and it is as
 * fresh as the last one: after a change to a type in src/, build first.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');
const SERVER = join(ROOT, 'packages', 'pathogen-language-server');
const DECLARATIONS = ['index.d.ts', 'node.d.ts'].map((file) => join(ROOT, 'dist', file));
// The LSP library, wherever the server finds it (its own packages, or the repository's). The
// library itself it finds by name, as any file inside this package does: through package.json's
// `exports`, which point at the built declarations.
const installed = ((): boolean => {
  try {
    createRequire(join(SERVER, 'src', 'server.ts')).resolve('vscode-languageserver/node');
    return true;
  } catch {
    return false;
  }
})();
const built = DECLARATIONS.every((file) => existsSync(file));
const ready = installed && built;
const needs = ready ? '' : ' (skipped: needs `npm run build`, and the LSP library installed)';

describe.skipIf(!ready)(`the language server against the built library${needs}`, () => {
  it('type-checks: what `pathogen-lang/node` gives is what `pathogen-lang` takes', () => {
    const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
    let output = '';
    try {
      execFileSync(process.execPath, [tsc, '--noEmit', '-p', join(SERVER, 'tsconfig.json')], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (err) {
      const failed = err as { stdout?: string; stderr?: string };
      output = `${failed.stdout ?? ''}${failed.stderr ?? ''}`;
    }
    // The first lines say which type; the whole chain can run to hundreds.
    const builtAt = DECLARATIONS.map((file) => statSync(file).mtime.toISOString()).join(', ');
    expect(output.split('\n').slice(0, 12).join('\n'), `the library's declarations were built at ${builtAt}`).toBe('');
  }, 180_000);
});
