// SVG import, step 3: real files through the CLI itself (note 118's real-files gate, as a
// person would run it).
//
//   npx tsx project-docs/modules/verify/svg-import/cli-real-files.ts
//
// For each chosen fixture it makes a small project in tmp/svg/cli/<name>/ (a program and the
// SVG file as downloaded), runs `src/cli.ts` on it with --output-svg-file and --png, and
// prints what the CLI said. The PNGs are copied beside this script as step3-cli-<name>.png.
//
// The program gives each shape a layer of its own in its own paint, as the docs' Paint
// section shows. The fixtures chosen have no shapes kept aside in <defs>, <marker> or
// <clipPath>: a selector finds those too, and they would be drawn where they stand.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';

const OUT = 'project-docs/modules/verify/svg-import';
const FIXTURES = 'tests/fixtures/svg-import';

const PROGRAM = `import art from "./art/file.svg";

let box = art.viewBox;
define ViewBox(box.x, box.y, box.width, box.height);

for ([shape, i] in art.querySelectorAll("path, rect, circle, ellipse, line, polyline, polygon")) {
  let part = PathLayer(\`part-\${i}\`);
  part << shape.styles;
  part.apply {
    shape.toPathBlock().drawTo(0, 0);
  }
}
`;

const CHOSEN: [name: string, file: string][] = [
  ['inkscape-hyperplane', 'inkscape/Supporting_hyperplane3_-_ray.svg'],
  ['illustrator-rake', 'illustrator/A_rake_and_a_shovel_in_saltire.svg'],
  ['illustrator-triangles', 'illustrator/Counting_the_triangles.svg'],
  ['illustrator-fork', 'illustrator/Wikimania_fork_2026.svg'],
  ['figma-icon', 'figma/Codex_OR_icon.svg'],
];

for (const [name, file] of CHOSEN) {
  const dir = `tmp/svg/cli/${name}`;
  mkdirSync(`${dir}/art`, { recursive: true });
  writeFileSync(`${dir}/main.pathogen`, PROGRAM);
  copyFileSync(`${FIXTURES}/${file}`, `${dir}/art/file.svg`);
  let said: string;
  try {
    said = execFileSync(
      'npx',
      ['tsx', 'src/cli.ts', `${dir}/main.pathogen`, `--output-svg-file=${dir}/out.svg`, `--png=${dir}/out.png`],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    ).trim();
    copyFileSync(`${dir}/out.png`, `${OUT}/step3-cli-${name}.png`);
  } catch (err) {
    const failure = err as { stdout?: string; stderr?: string };
    said = `FAILED\n${failure.stdout ?? ''}${failure.stderr ?? ''}`.trim();
  }
  console.log(`${name} (${file}):\n  ${said.replace(/\n/g, '\n  ')}`);
}
