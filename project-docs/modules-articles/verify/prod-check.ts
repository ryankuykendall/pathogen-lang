// Read-only check that a push has reached pathogen.studio: each page answers 200
// and holds a phrase only the new build has.
//
//   npx tsx project-docs/modules-articles/verify/prod-check.ts
//
// Pages auto-deploys a few minutes after a push to main. Exits 1 when any page
// isn't there yet.
import { Command } from 'commander';

const BASE = 'https://pathogen.studio';

// [path, a phrase the page must hold (empty: only the status and the type are checked), a part of the type]
// The push of 2026-12-19: the box post, Drawing only, the ViewBox fix, the boolean fix's docs.
const PAGES: [path: string, phrase: string, type: string][] = [
  ['/blog', 'A Box That Fits Its Plywood', 'text/html'],
  ['/blog/a-box-that-fits-its-plywood', 'turn on <strong>Drawing only</strong>', 'text/html'],
  ['/blog/one-guest-list-every-place-card', 'Drawing only', 'text/html'],
  ['/blog/a-sampler-from-a-thread-list', 'A Box That Fits Its Plywood', 'text/html'],
  ['/blog/a-weaving-draft-is-three-lists', 'A Box That Fits Its Plywood', 'text/html'],
  ['/blog/one-chord-box-twelve-keys', 'A Box That Fits Its Plywood', 'text/html'],
  ['/blog/images/a-box-that-fits-its-plywood-files.png', '', 'image/png'],
  ['/blog/images/a-box-that-fits-its-plywood-layers.dark.png', '', 'image/png'],
  ['/blog/samples/post68/04-box/main.svg', 'data-layer-name="etch"', 'image/svg'],
  ['/docs', 'exporting-drawing-only', 'text/html'],
  ['/docs', 'Which way round you draw either shape', 'text/html'],
  // The playground's own modules: the checkbox, the strip, and the frame's corner.
  ['/components/export-modal.js', 'svg-drawing-only', 'javascript'],
  ['/utils/export-drawing-only.js', 'stripToDrawing', 'javascript'],
  ['/utils/svg-snapshot.js', 'canvasOrigin', 'javascript'],
];

const program = new Command();
program
  .name('prod-check')
  .description('Check that the pages of the last push are live on pathogen.studio (read-only).')
  .action(async () => {
    let missing = 0;
    for (const [path, phrase, type] of PAGES) {
      const response = await fetch(`${BASE}${path}`, { headers: { 'user-agent': 'site-check' } });
      const gotType = response.headers.get('content-type') ?? '';
      const body = phrase === '' ? '' : await response.text();
      const ok = response.status === 200 && gotType.includes(type) && (phrase === '' || body.includes(phrase));
      if (!ok) missing++;
      console.log(`${ok ? 'ok     ' : 'MISSING'} ${response.status} ${path}${phrase ? `  "${phrase}"` : ''}`);
    }
    console.log(missing === 0 ? 'Every page is live.' : `${missing} not live yet.`);
    if (missing > 0) process.exitCode = 1;
  });
program.parse();
