// The bird of "Import an SVG and Take It Apart", put into each sample that imports it.
//
//   npx tsx project-docs/modules-articles/a6/copy-art.ts
//
// The drawing is ours: website/blog/samples/post63/01-whole/art/bird.svg, written by
// hand for this post as a drawing tool would save it (ids on its parts, a group with a
// transform, paint as attributes, a hidden guide circle at the wing's shoulder). It
// was not exported from a drawing tool. Edit that copy, then run this.
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const POST = join('website', 'blog', 'samples', 'post63');
const FROM = join(POST, '01-whole', 'art', 'bird.svg');

for (const sample of ['02-wing', '03-poses', '04-flock']) {
  const to = join(POST, sample, 'art');
  mkdirSync(to, { recursive: true });
  copyFileSync(FROM, join(to, 'bird.svg'));
  console.log(join(to, 'bird.svg'));
}
