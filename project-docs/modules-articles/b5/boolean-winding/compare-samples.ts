// What every published sample that uses a boolean operation compiles to, so a
// change to src/evaluator/boolean-ops.ts can be measured over them.
//
//   npx tsx project-docs/modules-articles/b5/boolean-winding/compare-samples.ts --write before
//   (change the compiler)
//   npx tsx project-docs/modules-articles/b5/boolean-winding/compare-samples.ts --write after
//   npx tsx project-docs/modules-articles/b5/boolean-winding/compare-samples.ts --compare before after
//
// A sample is any .pathogen file under website/blog/samples that calls
// union, difference, intersection or xor, and is not a module. Each is
// compiled with the CLI, as compile:samples does, and its whole output kept.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Command } from 'commander';

import { isModuleSource } from '../../../../src';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..', '..');
const samples = join(root, 'website', 'blog', 'samples');

function filesUnder(folder: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) found.push(...filesUnder(path));
    else if (name.endsWith('.pathogen')) found.push(path);
  }
  return found;
}

function booleanSamples(): string[] {
  return filesUnder(samples)
    .filter((path) => {
      const source = readFileSync(path, 'utf8');
      return /\.(union|difference|intersection|xor)\(/.test(source) && !isModuleSource(source);
    })
    .sort();
}

function resultsFile(name: string): string {
  return join(here, `samples-${name}.json`);
}

const program = new Command();
program
  .name('compare-samples')
  .description('Compile every published sample that uses a boolean operation, and compare two runs.')
  .option('--write <name>', 'compile the samples and write samples-<name>.json')
  .option('--compare <names...>', 'compare two written runs')
  .action((options: { write?: string; compare?: string[] }) => {
    if (options.write) {
      const results: Record<string, string> = {};
      for (const path of booleanSamples()) {
        const run = spawnSync('npx', ['tsx', 'src/cli.ts', path], { cwd: root, encoding: 'utf8' });
        results[relative(root, path)] = run.status === 0 ? run.stdout : `EXIT ${run.status}: ${run.stderr}`;
      }
      writeFileSync(resultsFile(options.write), `${JSON.stringify(results, null, 2)}\n`);
      console.log(`${Object.keys(results).length} samples compiled, written to samples-${options.write}.json`);
      return;
    }
    if (options.compare?.length === 2) {
      const [first, second] = options.compare.map((name) => JSON.parse(readFileSync(resultsFile(name), 'utf8')) as Record<string, string>);
      let changed = 0;
      for (const path of Object.keys(first)) {
        if (first[path] !== second[path]) {
          changed++;
          console.log(`CHANGED ${path}`);
        }
      }
      console.log(`${Object.keys(first).length} samples, ${changed} changed`);
      if (changed > 0) process.exitCode = 1;
      return;
    }
    program.help();
  });
program.parse();
