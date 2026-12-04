/**
 * SVG import, step 3: the CLI (docs/svg-import.md "In each tool", "Errors").
 * The docs' opening example compiles from a project folder; a mistake in the
 * SVG file prints the docs' block; the size limit is `--max-data-size`'s.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const CLI_PATH = join(__dirname, '..', 'src', 'cli.ts');

function runCli(args: string[], cwd: string): { stdout: string; stderr: string; status: number } {
  const result = spawnSync('npx', ['tsx', CLI_PATH, ...args], { encoding: 'utf-8', cwd });
  return { stdout: result.stdout || '', stderr: result.stderr || '', status: result.status ?? 1 };
}

// The docs page's own file and its opening example.
const PAGE = readFileSync(join(__dirname, '..', 'docs', 'svg-import.md'), 'utf8');
const PLATE = /```xml\n([\s\S]*?)```/.exec(PAGE)![1];
const EXAMPLE = /```pathogen\n([\s\S]*?)```/.exec(PAGE)![1];
const SVG = 'xmlns="http://www.w3.org/2000/svg"';

let project: string;

beforeAll(() => {
  mkdirSync(join(__dirname, 'tmp'), { recursive: true });
  project = mkdtempSync(join(__dirname, 'tmp', 'svg-cli-'));
  writeFileSync(join(project, 'pathogen.json'), '{}\n');
  mkdirSync(join(project, 'art'));
  writeFileSync(join(project, 'art', 'plate.svg'), PLATE);
  writeFileSync(join(project, 'main.pathogen'), EXAMPLE);
});

afterAll(() => rmSync(project, { recursive: true, force: true }));

describe('the example at the top of docs/svg-import.md', () => {
  it('compiles: the plate and its two holes, 10 in from the corner', () => {
    const result = runCli(['main.pathogen'], project);
    expect([result.status, result.stderr]).toEqual([0, '']);
    expect(result.stdout.trim()).toBe(
      'M 0 0 m 18 10 l 174 0 a 8 8 0 0 1 8 8 l 0 84 a 8 8 0 0 1 -8 8 l -174 0 a 8 8 0 0 1 -8 -8 l 0 -84 a 8 8 0 0 1 8 -8 z ' +
        'M 0 0 m 34 30 a 4 4 0 0 1 -8 0 a 4 4 0 0 1 8 0 z ' +
        'M 0 0 m 184 30 a 4 4 0 0 1 -8 0 a 4 4 0 0 1 8 0 z',
    );
  });

  it('writes an SVG that holds the shapes and nothing else from the file', () => {
    const out = join(project, 'out.svg');
    const result = runCli(['main.pathogen', `--output-svg-file=${out}`], project);
    expect(result.status).toBe(0);
    const written = readFileSync(out, 'utf8');
    expect(written).toContain('viewBox="0 0 210 120"');
    expect(written).toContain('a 8 8 0 0 1 8 8');
    // The file's own markup isn't there: no group, no ids, no class.
    expect(written).not.toMatch(/id="cuts"|id="outline"|class="hole"|<rect|<circle/);
  });
});

describe('a mistake in an SVG file (docs/svg-import.md "Errors")', () => {
  it("prints the docs' block: the file, the place and the import that read it", () => {
    writeFileSync(join(project, 'art', 'broken.svg'), `<svg ${SVG}>\n  <g>\n    <path d="M0 0">\n  </g>\n</svg>\n`);
    writeFileSync(
      join(project, 'broken.pathogen'),
      '// broken.pathogen\nimport plate from "./art/broken.svg";\nM 0 0\n',
    );
    const result = runCli(['broken.pathogen'], project);
    expect([result.status, result.stdout, result.stderr]).toEqual([
      1,
      '',
      "Error: art/broken.svg line 4, col 3: </g> closes a <path> that's still open.\n  imported from broken.pathogen line 2\n",
    ]);
  });

  it("a file that isn't SVG reads on from its name, with no place", () => {
    writeFileSync(join(project, 'art', 'page.svg'), '<html><body/></html>\n');
    writeFileSync(join(project, 'page.pathogen'), 'import plate from "./art/page.svg";\nM 0 0\n');
    const result = runCli(['page.pathogen'], project);
    expect([result.status, result.stderr]).toEqual([
      1,
      "Error: art/page.svg isn't an SVG file: its first element is <html>, not <svg>.\n  imported from page.pathogen line 1\n",
    ]);
  });

  it('braces on an SVG file name the form to use, at the path', () => {
    writeFileSync(join(project, 'braces.pathogen'), 'import { outline } from "./art/plate.svg";\nM 0 0\n');
    const result = runCli(['braces.pathogen'], project);
    expect([result.status, result.stderr]).toEqual([
      1,
      'braces.pathogen:1:25: error: "./art/plate.svg" is an SVG file: import it by a name, as import plate from "./art/plate.svg";\n',
    ]);
  });

  it('a mistake found when a shape is read names the file, at the line that read it', () => {
    writeFileSync(
      join(project, 'art', 'units.svg'),
      `<svg ${SVG} viewBox="0 0 10 10">\n  <rect id="outline" width="50%" height="5"/>\n</svg>\n`,
    );
    writeFileSync(
      join(project, 'units.pathogen'),
      'import plate from "./art/units.svg";\nplate.querySelector("#outline").toPathBlock().drawTo(0, 0);\n',
    );
    const result = runCli(['units.pathogen'], project);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(
      '<rect id="outline"> at art/units.svg line 2 has width="50%". Pathogen reads a length with a fixed size: a plain number, or one in px, pt, pc, mm, cm or in.',
    );
  });
});

describe('--max-data-size (docs/cli.md "Data files")', () => {
  beforeAll(() => {
    // 1.5 MB: over a 1 MB limit, under a 2 MB one.
    writeFileSync(join(project, 'art', 'big.svg'), `<svg ${SVG}>${'<path d="M0 0L1 1"/>'.repeat(78_644)}</svg>`);
    writeFileSync(
      join(project, 'big.pathogen'),
      'import big from "./art/big.svg";\nlog(big.querySelectorAll("path").length);\n',
    );
  });

  it('a file over the limit stops at its import, and the message says "an SVG file"', () => {
    const result = runCli(['--max-data-size=1', 'big.pathogen'], project);
    expect([result.status, result.stderr]).toEqual([
      1,
      'big.pathogen:1:17: error: import file "./art/big.svg" is 1.6 MB, more than the 1 MB an SVG file can be. To read it anyway, pass --max-data-size=50 (in VS Code, the pathogen.maxDataSize setting).\n',
    ]);
  });

  it('raising the limit reads it', () => {
    const result = runCli(['--max-data-size=2', '--print-logs', 'big.pathogen'], project);
    expect(result.status).toBe(0);
    expect(result.stderr).toContain('78644');
  });
});
