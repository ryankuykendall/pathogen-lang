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
// The push of 2026-12-24: parts 7 and 8 of "A Kit and a Table", `obj.key = value`, a
// recording in a post, the Export dialog's note on the bleed, the colour picker's corrections.
const PAGES: [path: string, phrase: string, type: string][] = [
  ['/blog', 'A Crease Pattern That Checks Itself', 'text/html'],
  ['/blog', 'A Route on the Wall', 'text/html'],
  ['/blog/a-crease-pattern-that-checks-itself', 'Watch it fold', 'text/html'],
  ['/blog/a-crease-pattern-that-checks-itself', 'A Route on the Wall', 'text/html'],
  ['/blog/a-route-on-the-wall', 'First, the colour round the edge', 'text/html'],
  ['/blog/a-route-on-the-wall', 'the strip a print shop trims off', 'text/html'],
  // The series list of each earlier part names both new ones.
  ['/blog/a-carton-from-three-numbers', 'A Route on the Wall', 'text/html'],
  ['/blog/a-box-that-fits-its-plywood', 'A Route on the Wall', 'text/html'],
  ['/blog/one-guest-list-every-place-card', 'A Route on the Wall', 'text/html'],
  ['/blog/a-sampler-from-a-thread-list', 'A Route on the Wall', 'text/html'],
  ['/blog/a-weaving-draft-is-three-lists', 'A Route on the Wall', 'text/html'],
  ['/blog/one-chord-box-twelve-keys', 'A Crease Pattern That Checks Itself', 'text/html'],
  // Part 2's kit, with the dot write.
  ['/blog/a-weaving-draft-is-three-lists', 'draft.at = at;', 'text/html'],
  ['/blog/images/a-crease-pattern-that-checks-itself-fold.png', '', 'image/png'],
  ['/blog/images/a-crease-pattern-that-checks-itself-check.dark.png', '', 'image/png'],
  ['/blog/images/a-route-on-the-wall-export.png', '', 'image/png'],
  ['/blog/images/a-route-on-the-wall-proof.dark.png', '', 'image/png'],
  ['/blog/samples/post70/04-waterbomb/check.svg', '<svg', 'image/svg'],
  ['/blog/samples/post71/05-prints/main.svg', '<svg', 'image/svg'],
  ['/blog/samples/post71/05-prints/proof.svg', '<svg', 'image/svg'],
  ['/docs', 'objects-writing-properties', 'text/html'],
  ['/docs', 'a cut slightly off the line leaves a thin gray edge', 'text/html'],
  // The playground's own modules, and the compiler it loads.
  ['/utils/color-input-fixes.js', 'takeEscapeForPicker', 'javascript'],
  ['/utils/pdf-page-fill.js', 'the strip a print shop trims off', 'javascript'],
  ['/components/export-modal.js', 'pdf-page-fill-note', 'javascript'],
  ['/components/shared/pathogen-color-input.js', 'syncColorInputControls', 'javascript'],
  ['/dist/index.global.js', 'is the number of keys an object has', 'javascript'],
];

// Files that must answer a request for part of themselves with that part (206): a player
// can't move about in a recording otherwise, and Safari won't play one. The dev site
// answers 200 with the whole file, so this can only be asked here.
const RANGES: string[] = ['/blog/images/a-crease-pattern-that-checks-itself-fold.mp4'];

const program = new Command();
program
  .name('prod-check')
  .description('Check that the pages of the last push are live on pathogen.studio (read-only).')
  .action(async () => {
    let missing = 0;
    for (const path of RANGES) {
      const response = await fetch(`${BASE}${path}`, { headers: { 'user-agent': 'site-check', range: 'bytes=0-99' } });
      const bytes = (await response.arrayBuffer()).byteLength;
      const ok = response.status === 206 && bytes === 100;
      if (!ok) missing++;
      console.log(`${ok ? 'ok     ' : 'MISSING'} ${response.status} ${path}  bytes 0 to 99: ${bytes} came back (${response.headers.get('content-range') ?? 'no content-range'})`);
    }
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
