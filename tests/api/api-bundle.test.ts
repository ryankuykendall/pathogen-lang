// What the API Worker bundles (YAML import, note 135, decision 4; SVG import,
// note 125). The API holds data files and SVG files but never reads one: the
// YAML library, our YAML reader, the SVG reader and the evaluator stay out of
// its bundle, which would grow, and spend its CPU budget, for nothing. The
// Worker reaches the extension table (src/data/data-extensions.ts) through
// src/workspace/files.ts; neither may import a reader.
//
// Bundled as wrangler bundles it, from api/src/index.ts (as
// project-docs/modules/verify/svg-import/measure-api-bundle.ts did). Nothing
// is written.

import { build } from 'esbuild';
import { describe, expect, it } from 'vitest';

describe('the API Worker’s bundle', () => {
  it('holds the shared workspace rules, and no YAML library, reader or evaluator', async () => {
    const result = await build({
      entryPoints: ['api/src/index.ts'],
      bundle: true,
      format: 'esm',
      platform: 'neutral',
      mainFields: ['module', 'main'],
      // wrangler's own conditions.
      conditions: ['workerd', 'worker', 'browser'],
      write: false,
      metafile: true,
      logLevel: 'silent',
      external: ['cloudflare:*', 'node:*'],
    });
    const inputs = Object.keys(result.metafile.inputs);
    // What it must hold: a bundle missing these isn't the Worker's.
    expect(inputs).toContain('src/workspace/files.ts');
    expect(inputs).toContain('src/data/data-extensions.ts');
    // What it must not.
    const readers = inputs.filter(
      (path) =>
        /(^|\/)node_modules\/yaml\//.test(path) ||
        path === 'src/data/yaml-reader.ts' ||
        path === 'src/data/json-reader.ts' ||
        path === 'src/data/csv-reader.ts' ||
        path.startsWith('src/svg-file/') ||
        path.startsWith('src/evaluator/'),
    );
    expect(readers).toEqual([]);
  }, 60_000);
});
