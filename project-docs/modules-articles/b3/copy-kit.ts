// The chart kit and the thread list of "A Sampler from a Thread List", put into the
// other sample that uses them.
//
//   npx tsx project-docs/modules-articles/b3/copy-kit.ts
//
// Edit these, in website/blog/samples/post66/03-sampler/, then run this:
//   parts/chart.pathogen   the kit: copied to 02-chart
//   data/threads.csv       the thread list: copied to 02-chart
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const POST = join('website', 'blog', 'samples', 'post66');
const FROM = join(POST, '03-sampler');

for (const file of ['parts/chart.pathogen', 'data/threads.csv']) {
  const to = join(POST, '02-chart', file);
  mkdirSync(join(to, '..'), { recursive: true });
  copyFileSync(join(FROM, file), to);
  console.log(to);
}
