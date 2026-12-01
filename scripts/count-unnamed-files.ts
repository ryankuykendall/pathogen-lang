// How many stored bytes nothing names, over every workspace (font files, note
// 104, your answer 3b: count now, sweep later when the count says so). Read-
// only: it lists and reads, through the API's admin routes, and deletes
// nothing.
//
//   ADMIN_TOKEN=… npx tsx scripts/count-unnamed-files.ts                       # the local API (dev:stack)
//   ADMIN_TOKEN=… npx tsx scripts/count-unnamed-files.ts --api-base https://api.pathogen.studio --confirm

import { Command } from 'commander';

import { countUnnamed } from './lib/count-unnamed';

const MB = 1024 * 1024;
const mb = (bytes: number): string => `${(bytes / MB).toFixed(1)} MB`;

const program = new Command();
program
  .name('count-unnamed-files')
  .description(
    "Count the bytes each workspace stores that nothing names (read-only; the sweep that would delete them isn't built)",
  )
  .option('--api-base <url>', 'the API to ask', 'http://localhost:8787')
  .option('--confirm', 'needed for an API other than localhost')
  .option('--top <n>', 'workspaces to list, most unnamed bytes first', '10')
  .action(async (opts: { apiBase: string; confirm?: boolean; top: string }) => {
    const token = process.env.ADMIN_TOKEN;
    if (!token) throw new Error("Set ADMIN_TOKEN to the API Worker's admin token.");
    const local = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(opts.apiBase);
    if (!local && !opts.confirm) throw new Error(`${opts.apiBase} isn't local: pass --confirm to read it.`);
    const total = await countUnnamed(fetch, opts.apiBase, token, { top: Number(opts.top) });
    console.log(
      `${total.workspaces} workspaces: ${mb(total.storedBytes)} stored, ${mb(total.unnamedBytes)} in ${total.unnamedFiles} files nothing names.`,
    );
    for (const w of total.largest) console.log(`  ${w.workspaceId}  ${mb(w.unnamedBytes)} in ${w.unnamedFiles} files`);
    if (total.failed.length > 0) {
      console.log(`Not counted: ${total.failed.map((f) => `${f.workspaceId} (${f.status})`).join(', ')}`);
    }
  });
program.parseAsync().catch((err: unknown) => {
  console.error((err as Error).message);
  process.exitCode = 1;
});
