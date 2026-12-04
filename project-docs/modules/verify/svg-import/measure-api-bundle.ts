// SVG import, step 5: what the API Worker bundles. The SVG reader must stay
// out of it (the API doesn't read an SVG file; the playground checks an upload).
//
//   npx tsx project-docs/modules/verify/svg-import/measure-api-bundle.ts
//
// Bundled as fonts' step 2 measured it (note 107): esbuild, unminified, from
// api/src/index.ts. Nothing is written.
import { build } from 'esbuild';

const result = await build({
  entryPoints: ['api/src/index.ts'],
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  mainFields: ['module', 'main'],
  conditions: ['worker', 'browser'],
  write: false,
  metafile: true,
  logLevel: 'silent',
  external: ['cloudflare:*', 'node:*'],
});

const bytes = result.outputFiles[0].contents.byteLength;
const inputs = Object.keys(result.metafile.inputs);
const fromSrc = inputs.filter((path) => path.startsWith('src/')).sort();
const reader = inputs.filter((path) => path.startsWith('src/svg-file/') || path.startsWith('src/evaluator/'));
console.log(`API Worker bundle: ${bytes.toLocaleString('en-US')} bytes, ${inputs.length} files`);
console.log(`from src/: ${fromSrc.join(', ')}`);
console.log(
  reader.length === 0 ? 'The SVG reader and the evaluator are not in it.' : `IN THE BUNDLE: ${reader.join(', ')}`,
);
if (reader.length > 0) process.exitCode = 1;
