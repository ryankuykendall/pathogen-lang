// Read-only check that a push has reached pathogen.studio: each page answers 200
// and holds a phrase only the new build has.
//
//   npx tsx project-docs/modules-articles/verify/prod-check.ts
//
// Pages auto-deploys a few minutes after a push to main. Exits 1 when any page
// isn't there yet.
import { Command } from 'commander';

const BASE = 'https://pathogen.studio';

// [path, a phrase the page must hold (empty: only the status and the type are checked), the type]
const PAGES: [path: string, phrase: string, type: string][] = [
  ['/blog', 'A Kit and a Table', 'text/html'],
  ['/blog/a-weaving-draft-is-three-lists', 'A Weaving Draft Is Three Lists', 'text/html'],
  ['/blog/one-chord-box-twelve-keys', 'One Chord Box, Twelve Keys', 'text/html'],
  ['/blog/move-a-function-into-a-module', 'A Program Is a Set of Files', 'text/html'],
  ['/blog/images/a-weaving-draft-is-three-lists-files.png', '', 'image/png'],
  ['/blog/images/a-weaving-draft-is-three-lists-yarns.dark.png', '', 'image/png'],
  ['/docs', 'Type Tests', 'text/html'],
  ['/docs', 'is a built-in function, so it always counts as true', 'text/html'],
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
      const body = type === 'text/html' ? await response.text() : '';
      const ok = response.status === 200 && gotType.startsWith(type) && (phrase === '' || body.includes(phrase));
      if (!ok) missing++;
      console.log(`${ok ? 'ok     ' : 'MISSING'} ${response.status} ${path}${phrase ? `  "${phrase}"` : ''}`);
    }
    console.log(missing === 0 ? 'Every page is live.' : `${missing} not live yet.`);
    if (missing > 0) process.exitCode = 1;
  });
program.parse();
