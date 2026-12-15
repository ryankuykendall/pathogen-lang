import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Command } from 'commander';

import { isModuleSource } from '../src';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '..');
const SAMPLES_DIR = join(PROJECT_ROOT, 'website', 'blog', 'samples');

/**
 * Auto-detect viewBox/width/height from pathogen source.
 *
 * Recognizes the canonical `define ViewBox(originX, originY, width, height);`
 * statement and the two legacy comment forms for backwards compatibility.
 */
function autoDetectDimensions(source: string): {
  viewBox: string;
  width: string;
  height: string;
} {
  // Canonical: `define ViewBox(originX, originY, width, height);`
  const defineMatch =
    /define\s+ViewBox\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*\)/.exec(
      source,
    );
  if (defineMatch) {
    return {
      viewBox: `${defineMatch[1]} ${defineMatch[2]} ${defineMatch[3]} ${defineMatch[4]}`,
      width: defineMatch[3],
      height: defineMatch[4],
    };
  }

  // Legacy comment: "Set viewBox: W x H, width: W, height: H"
  const setMatch = /\/\/\s*Set\s+viewBox:\s*(\d+)\s*x\s*(\d+)\s*,\s*width:\s*(\d+)\s*,\s*height:\s*(\d+)/i.exec(source);
  if (setMatch) {
    return {
      viewBox: `0 0 ${setMatch[1]} ${setMatch[2]}`,
      width: setMatch[3],
      height: setMatch[4],
    };
  }

  // Legacy comment: viewBox="x y w h"
  const vbMatch = /viewBox[=:]\s*"?(\d+\s+\d+\s+\d+\s+\d+)"?/i.exec(source);
  if (vbMatch) {
    const parts = vbMatch[1].split(/\s+/);
    return { viewBox: vbMatch[1], width: parts[2], height: parts[3] };
  }

  // Default
  return { viewBox: '0 0 400 300', width: '400', height: '300' };
}

/**
 * Detect whether source uses GPU gradient types that require --render-gpu.
 */
function hasGpuGradients(source: string): boolean {
  return /\b(ConicGradient|MeshGradient|FreeformGradient|TopoGradient)\s*\(/.test(source);
}

/** A program to compile, with every file whose change means compiling it again. */
interface Sample {
  path: string;
  inputs: string[];
}

/**
 * Every file under a folder, but for a `previews` folder (validate:samples writes its
 * pictures there) and names that start with a dot, which no sample holds (the blog build
 * leaves them out too): Finder's .DS_Store would make a sample look changed on every run.
 */
function filesUnder(folder: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const path = join(folder, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'previews') found.push(...filesUnder(path));
    } else {
      found.push(path);
    }
  }
  return found.sort();
}

/**
 * Find the programs to compile, optionally filtered by post number.
 *
 * A .pathogen file straight in a post's directory is a one-file sample. A
 * folder inside it is a sample with several files (website/blog/CLAUDE.md
 * "Samples with several files"): each of its programs is compiled, and its
 * modules, which draw nothing, are not. A program there is compiled again
 * when any file of its folder changes, since it may import it.
 */
function findSamples(postFilter?: number): Sample[] {
  if (!existsSync(SAMPLES_DIR)) {
    return [];
  }

  const dirs = readdirSync(SAMPLES_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name.startsWith('post'))
    .map((d) => d.name)
    .sort();

  const filtered = postFilter ? dirs.filter((d) => d === `post${postFilter}`) : dirs;

  const samples: Sample[] = [];
  for (const dir of filtered) {
    const dirPath = join(SAMPLES_DIR, dir);
    const entries = readdirSync(dirPath, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const entry of entries) {
      const path = join(dirPath, entry.name);
      if (entry.isFile() && entry.name.endsWith('.pathogen')) {
        samples.push({ path, inputs: [path] });
      } else if (entry.isDirectory() && entry.name !== 'previews') {
        const files = filesUnder(path);
        const programs = files.filter((f) => f.endsWith('.pathogen') && !isModuleSource(readFileSync(f, 'utf-8')));
        // A program's own drawing is an output, not an input.
        const drawings = new Set(programs.map((p) => p.replace(/\.pathogen$/, '.svg')));
        const inputs = files.filter((f) => !drawings.has(f));
        for (const program of programs) samples.push({ path: program, inputs });
      }
    }
  }

  return samples;
}

/**
 * Check if the output SVG is newer than every file the program is compiled from (incremental build).
 */
function isUpToDate(sample: Sample, svgPath: string): boolean {
  if (!existsSync(svgPath)) return false;
  const outStat = statSync(svgPath);
  return sample.inputs.every((input) => outStat.mtimeMs > statSync(input).mtimeMs);
}

const program = new Command();
program
  .name('compile-samples')
  .description('Batch-compile blog sample .pathogen files to SVG')
  .option('--post <n>', 'Compile only post N samples (default: all)')
  .option('--dry-run', 'List files without compiling')
  .option('--force', 'Recompile all files, ignoring timestamps')
  .action(async (opts) => {
    const postFilter = opts.post ? parseInt(opts.post, 10) : undefined;
    const dryRun = opts.dryRun === true;
    const force = opts.force === true;

    const files = findSamples(postFilter);
    if (files.length === 0) {
      console.log('No .pathogen sample files found.');
      process.exit(0);
    }

    console.log(`Found ${files.length} sample(s)${postFilter ? ` in post${postFilter}` : ''}:\n`);

    let compiled = 0;
    let skipped = 0;
    let errors = 0;

    for (const sample of files) {
      const pathogenPath = sample.path;
      const rel = relative(PROJECT_ROOT, pathogenPath);
      const svgPath = pathogenPath.replace(/\.pathogen$/, '.svg');
      const svgRel = relative(PROJECT_ROOT, svgPath);

      if (dryRun) {
        const upToDate = isUpToDate(sample, svgPath);
        console.log(`  ${rel} → ${svgRel}${upToDate ? ' (up to date)' : ''}`);
        continue;
      }

      // Incremental: skip if SVG is newer (unless --force)
      if (!force && isUpToDate(sample, svgPath)) {
        console.log(`  skip  ${rel} (up to date)`);
        skipped++;
        continue;
      }

      const source = readFileSync(pathogenPath, 'utf-8');
      const { viewBox, width, height } = autoDetectDimensions(source);
      const useGpu = hasGpuGradients(source);

      const cliArgs = [
        `--src=${pathogenPath}`,
        `--output-svg-file=${svgPath}`,
        `--viewBox=${viewBox}`,
        `--width=${width}`,
        `--height=${height}`,
        '--include-metadata',
        // A published sample must not ship a path the browser will stop reading
        // partway: NaN / Infinity in path data is an error here, not a warning.
        // Named code, so warnings a sample has accepted (a clamped fillet, a
        // deliberately degenerate gradient) do not fail the build.
        '--strict=non-finite',
      ];
      if (useGpu) {
        cliArgs.push('--render-gpu', '--scale=2');
      }

      process.stdout.write(`  build ${rel} ...`);

      const result = spawnSync('npx', ['tsx', 'src/cli.ts', ...cliArgs], {
        cwd: PROJECT_ROOT,
        encoding: 'utf-8',
        // Some samples (e.g., post16/wedge-diag-*) do dozens of boolean
        // XOR ops and legitimately take 2+ minutes; raise from 120s to
        // 10min so they don't get silently killed and reported as
        // "Unknown error".
        timeout: 600_000,
      });

      if (result.status !== 0) {
        console.log(' ERROR');
        const errMsg = (result.stderr || result.stdout || 'Unknown error').trim();
        console.log(`        ${errMsg.split('\n')[0]}`);
        errors++;
      } else {
        console.log(' ok');
        compiled++;
      }
    }

    if (!dryRun) {
      console.log(`\nDone: ${compiled} compiled, ${skipped} skipped, ${errors} error(s)`);
      if (errors > 0) process.exit(1);
    }
  });

program.parse();
