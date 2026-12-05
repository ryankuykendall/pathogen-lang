// What the editor's warnings add to a compile in the playground's worker
// (note 131): answerCompileRequest, the worker's own code, with and without
// `importWarnings`, on files at the playground's limits. Run in Node, so the
// times are this machine's, not a browser's; the difference is what matters.
//
//   npx tsx project-docs/modules/verify/editor-warnings/measure-cost.ts
//
// Cases:
//   1. An ordinary program: 200 lines, a small JSON file and a small SVG file,
//      one key and one id misspelled.
//   2. A 5 MB SVG file of 76,000 shapes (each with an id and a class), and a
//      program of 200 queries, a quarter of them misspelled.
//   3. A 5 MB JSON file of 40,000 items, and a program that reads 200 keys, a
//      quarter of them misspelled.
//   4. A program near 1 MB (the most a .pathogen file can be saved at): 20,000
//      declarations that each read a key of a small data file, every tenth
//      misspelled. The worst found: before the declarations were indexed by
//      name (declarationFinder), its check took 1.6 s.
//   5. The same 1 MB of program with no import at all.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  answerCompileRequest,
  createMemoryProjectHost,
  recordingHost,
  resolveModulesWithoutReadingData,
} from '../../../../src';

const here = dirname(fileURLToPath(import.meta.url));
const RUNS = 5;

function bigSvg(): string {
  const shapes: string[] = [];
  for (let i = 0; i < 76_000; i++) {
    shapes.push(
      `<rect id="part${i}" class="kind${i % 40}" x="${i % 400}" y="${Math.floor(i / 400)}" width="1" height="1"/>`,
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 190">\n${shapes.join('\n')}\n</svg>\n`;
}

function bigJson(): string {
  const items: string[] = [];
  for (let i = 0; i < 40_000; i++) {
    items.push(
      `{ "name": "gear ${i}", "x": ${i % 500}, "y": ${Math.floor(i / 500)}, "radius": ${1 + (i % 7)}, "teeth": ${8 + (i % 9)}, "note": "${'a note about this gear '.repeat(2)}" }`,
    );
  }
  return `[\n${items.join(',\n')}\n]\n`;
}

const cases: { name: string; files: Record<string, string> }[] = [];

{
  const lines = ['import plate from "./art/plate.svg";', 'let found = 0;'];
  for (let i = 0; i < 200; i++) {
    const id = i % 4 === 0 ? `prt${i * 300}` : `part${i * 300}`;
    lines.push(`if (plate.querySelector("#${id}") != null) { found = found + 1; }`);
  }
  lines.push('log(found);');
  cases.push({
    name: '5 MB SVG file, 200 queries',
    files: { 'main.pathogen': `${lines.join('\n')}\n`, 'art/plate.svg': bigSvg() },
  });
}
{
  const keys = ['name', 'x', 'y', 'radius', 'teeth', 'note', 'radus', 'teth'];
  const lines = ['import gears from "./data/gears.json";', 'let sum = 0;'];
  for (let i = 0; i < 200; i++)
    lines.push(`if (gears[${i * 150}].${keys[i % keys.length]} != null) { sum = sum + 1; }`);
  lines.push('log(sum);');
  cases.push({
    name: '5 MB JSON file, 200 keys read',
    files: { 'main.pathogen': `${lines.join('\n')}\n`, 'data/gears.json': bigJson() },
  });
}
{
  const body: string[] = [];
  for (let i = 0; i < 20_000; i++) body.push(`let value${i} = gears[0].${i % 10 === 0 ? 'radus' : 'radius'} == null;`);
  const small = '[\n  { "name": "drive", "radius": 40 }\n]\n';
  cases.push({
    name: '1 MB program, 20,000 declarations, each reading a key',
    files: {
      'main.pathogen': `import gears from "./data/gears.json";\n${body.join('\n')}\n`,
      'data/gears.json': small,
    },
  });
  cases.push({
    name: '1 MB program, no import',
    files: { 'main.pathogen': `let gears = [{ radius: 40 }];\n${body.join('\n').replace(/radus/g, 'radius')}\n` },
  });
}
{
  // A program of an ordinary size: the mockup's gear train, forty times over.
  const lines = [
    'import gears from "./data/gears.json";',
    'import plate from "./art/plate.svg";',
    'define ViewBox(0, 0, 200, 100);',
  ];
  for (let i = 0; i < 40; i++) {
    lines.push(
      'for (gear in gears) {',
      `  log(gear.name, gear.${i === 7 ? 'radus' : 'radius'});`,
      '  circle(gear.x, gear.y, gear.radius);',
      '}',
    );
    lines.push(`let part${i} = plate.querySelector("#${i === 9 ? 'outlne' : 'outline'}");`);
  }
  const gears =
    '[\n  { "name": "drive", "x": 55, "y": 50, "radius": 40 },\n  { "name": "idler", "x": 120, "y": 50, "radius": 24 }\n]\n';
  const plate =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 120"><rect id="outline" width="190" height="100"/><circle class="hole" r="4"/></svg>\n';
  cases.unshift({
    name: 'an ordinary program: 200 lines, two small files',
    files: { 'main.pathogen': `${lines.join('\n')}\n`, 'data/gears.json': gears, 'art/plate.svg': plate },
  });
}

const median = (times: number[]): number => [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)];
const found: Record<string, unknown>[] = [];

for (const { name, files } of cases) {
  const source = files['main.pathogen'];
  const recorded = recordingHost(createMemoryProjectHost(new Map(Object.entries(files)), { label: 'Cost' }));
  await resolveModulesWithoutReadingData(source, { host: recorded.host, entry: '/main.pathogen' });
  const run = async (importWarnings: boolean) => {
    const started = performance.now();
    const response = await answerCompileRequest({
      id: 1,
      type: 'compileWithContext',
      source,
      options: { imports: { entry: '/main.pathogen', label: 'Cost', answers: recorded.answers }, importWarnings },
    });
    return { ms: performance.now() - started, response };
  };
  // Once each first: the loader keeps a file it has read.
  await run(false);
  const first = await run(true);
  if (!first.response.success) throw new Error(`${name}: ${first.response.error}`);
  const without: number[] = [];
  const withThem: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    without.push((await run(false)).ms);
    withThem.push((await run(true)).ms);
  }
  const row = {
    case: name,
    programBytes: Buffer.byteLength(source),
    fileBytes:
      Object.entries(files)
        .filter(([path]) => path !== 'main.pathogen')
        .map(([, text]) => Buffer.byteLength(text))[0] ?? 0,
    warnings: first.response.importWarnings?.length ?? 0,
    compileMs: Math.round(median(without)),
    withWarningsMs: Math.round(median(withThem)),
    addedMs: Math.round(median(withThem) - median(without)),
  };
  found.push(row);
  console.log(JSON.stringify(row));
}

writeFileSync(
  join(here, 'measure-cost-results.json'),
  `${JSON.stringify({ ran: new Date().toISOString(), runs: RUNS, node: process.version, found }, null, 2)}\n`,
);
