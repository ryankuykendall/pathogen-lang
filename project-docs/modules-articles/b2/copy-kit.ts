// The kit and the draft file of "A Weaving Draft Is Three Lists", put into the other
// sample that uses them, and the second page, which differs from the first by one line.
//
//   npx tsx project-docs/modules-articles/b2/copy-kit.ts
//
// Edit these, in website/blog/samples/post65/03-sampler/, then run this:
//   parts/draft.pathogen   the kit: copied to 02-draft
//   data/twill.yaml        the draft: copied to 02-draft
//   main.pathogen          the sampler in two plain colours: houndstooth.pathogen is
//                          written from it, with the line that names the yarn list
//                          changed and nothing else
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const POST = join('website', 'blog', 'samples', 'post65');
const FROM = join(POST, '03-sampler');

for (const file of ['parts/draft.pathogen', 'data/twill.yaml']) {
  const to = join(POST, '02-draft', file);
  mkdirSync(join(to, '..'), { recursive: true });
  copyFileSync(join(FROM, file), to);
  console.log(to);
}

const main = readFileSync(join(FROM, 'main.pathogen'), 'utf8');
const YARNS = 'import yarns from "./data/yarns.csv" with {';
if (main.split(YARNS).length !== 2) throw new Error(`main.pathogen: expected one ${JSON.stringify(YARNS)}`);
const to = join(FROM, 'houndstooth.pathogen');
writeFileSync(to, main.replace(YARNS, 'import yarns from "./data/houndstooth.csv" with {'));
console.log(to);
