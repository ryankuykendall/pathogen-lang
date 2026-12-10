/**
 * YAML import, step 2 (note 135): YAML files through the CLI, from the docs
 * page itself (docs/data-import.md "YAML", "Errors"). The gears example draws
 * what gears.json draws; the shop example gives the values the page says;
 * every YAML row of the Errors table is printed word for word.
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

const PAGE = readFileSync(join(__dirname, '..', 'docs', 'data-import.md'), 'utf8');
const blocks = (lang: string): string[] =>
  [...PAGE.matchAll(new RegExp(`\`\`\`${lang}\\n([\\s\\S]*?)\`\`\``, 'g'))].map((m) => m[1]);
const GEARS_JSON = blocks('json')[0];
const PROGRAM = blocks('pathogen')[0];
const [GEARS_YAML, SHOP_YAML] = blocks('yaml').filter((b) => b.includes('drive'));
const section = (heading: string): string => {
  const start = PAGE.indexOf(`\n## ${heading}\n`);
  const end = PAGE.indexOf('\n## ', start + 1);
  return PAGE.slice(start, end === -1 ? undefined : end);
};

let project: string;

beforeAll(() => {
  mkdirSync(join(__dirname, 'tmp'), { recursive: true });
  project = mkdtempSync(join(__dirname, 'tmp', 'yaml-cli-'));
  writeFileSync(join(project, 'pathogen.json'), '{}\n');
  mkdirSync(join(project, 'data'));
  writeFileSync(join(project, 'data', 'gears.json'), GEARS_JSON);
  writeFileSync(join(project, 'data', 'gears-copy.yaml'), GEARS_YAML);
  writeFileSync(join(project, 'data', 'shop.yaml'), SHOP_YAML);
  writeFileSync(join(project, 'json.pathogen'), PROGRAM);
  writeFileSync(join(project, 'yaml.pathogen'), PROGRAM.replace('./data/gears.json', './data/gears-copy.yaml'));
});

afterAll(() => rmSync(project, { recursive: true, force: true }));

describe('the YAML section of docs/data-import.md', () => {
  it('the page holds what this test reads', () => {
    expect(PROGRAM).toContain('import gears from "./data/gears.json";');
    expect(GEARS_YAML).toContain('- name: drive');
    expect(SHOP_YAML).toContain('<<: *defaults');
  });

  it('gears.yaml draws what gears.json draws', () => {
    const fromJson = runCli(['json.pathogen'], project);
    const fromYaml = runCli(['yaml.pathogen'], project);
    expect([fromYaml.status, fromYaml.stderr]).toEqual([0, '']);
    expect(fromYaml.stdout).toBe(fromJson.stdout);
    expect(fromYaml.stdout.match(/M/g)).toHaveLength(4);
  });

  it('the shop example: the values the page gives, copied keys where << is', () => {
    expect(PAGE).toContain('`shop.gears[0]` is `{ name: "drive", radius: 20, teeth: 12 }`');
    expect(PAGE).toContain('`shop.gears[1]` is `{ name: "idler", radius: 20, teeth: 10 }`');
    writeFileSync(
      join(project, 'shop.pathogen'),
      'import shop from "./data/shop.yaml";\nlog(shop.gears[0]);\nlog(shop.gears[1]);\nlog(shop.defaults);\nM 0 0\n',
    );
    const result = runCli(['shop.pathogen', '--print-logs'], project);
    expect([result.status, result.stdout, result.stderr]).toEqual([
      0,
      'M 0 0\n',
      '[line 2] shop.gears[0] = {name: drive, radius: 20, teeth: 12}\n' +
        '[line 3] shop.gears[1] = {name: idler, radius: 20, teeth: 10}\n' +
        '[line 4] shop.defaults = {radius: 20, teeth: 10}\n',
    ]);
  });

  it('a .yml file reads as a .yaml file', () => {
    writeFileSync(join(project, 'data', 'sizes.yml'), 'sizes: [10, 20]\n');
    writeFileSync(join(project, 'yml.pathogen'), 'import data from "./data/sizes.yml";\nlog(data.sizes);\nM 0 0\n');
    const result = runCli(['yml.pathogen', '--print-logs'], project);
    expect([result.status, result.stderr]).toEqual([0, '[line 2] data.sizes = [10, 20]\n']);
  });
});

describe('the Errors table, from the CLI', () => {
  it('hints on a YAML file', () => {
    const message = 'A YAML file takes no hints. Remove with { … } from this import.';
    expect(section('Errors')).toContain(message);
    writeFileSync(
      join(project, 'hints.pathogen'),
      'import shop from "./data/shop.yaml" with { delimiter: ";" };\nM 0 0\n',
    );
    const result = runCli(['hints.pathogen'], project);
    expect([result.status, result.stderr]).toEqual([1, `hints.pathogen:1:37: error: ${message}\n`]);
  });

  it('a file Pathogen can’t import names YAML among the files it can', () => {
    const message =
      'import path "./data/sizes.xlsx" isn\'t a file Pathogen can import. Imports read .pathogen modules, JSON files (.json, .geojson, .topojson, .fold), YAML files (.yaml, .yml), CSV files (.csv, .tsv) and SVG files (.svg). Save the sheet as CSV.';
    expect(section('Errors')).toContain(message.replace(' Save the sheet as CSV.', ''));
    writeFileSync(join(project, 'xlsx.pathogen'), 'import sizes from "./data/sizes.xlsx";\nM 0 0\n');
    const result = runCli(['xlsx.pathogen'], project);
    expect([result.status, result.stderr]).toEqual([1, `xlsx.pathogen:1:19: error: ${message}\n`]);
  });

  // Each YAML row of the table, in its order, and a file that gives it. The rows are read from the
  // page, so a row reworded there and not here (or the other way) fails.
  const laughs = [
    'a: &a [x, x, x, x, x, x, x, x, x, x]',
    ...Array.from({ length: 7 }, (_, i) => {
      const name = String.fromCharCode(98 + i);
      return `${name}: &${name} [${Array<string>(10)
        .fill(`*${String.fromCharCode(97 + i)}`)
        .join(', ')}]`;
    }),
  ].join('\n');
  const INPUTS: [string, string][] = [
    ['gears.yaml', '- name: drive\n  x: 55\n\tradius: 40\n'],
    ['gears.yaml', '- name: drive\n  x: 55\n  y: 50\n radius: 40\n'],
    ['book.yaml', 'title: Gears: a study\n'],
    ['gears.yaml', '- name: drive\n  radius:4\n'],
    ['book.yaml', 'title: "Gears\n'],
    ['sizes.yaml', 'sizes: [1, 2, 3\nwidth: 2\n'],
    ['people.yaml', 'handle: @gears\n'],
    ['gears.yaml', '- name: drive\n  x: 55\n  radius: 40\n  teeth: 12\n  radius: 41\n'],
    ['gears.yaml', '- name: drive\n  x: 55\n  y: 50\n  radius: 40\n  teeth: 12\n- name: idler\n---\n- name: spare\n'],
    ['stack.yaml', 'Resources:\n  Bucket:\n    Type: bucket\n    Id: !Ref x\n'],
    [
      'gears.yaml',
      'gears:\n  - name: drive\n    radius: 40\n  - name: idler\n    radius: 28\n  - name: spare\n    radius: 20\n  - name: last\n  - { <<: *defaults }\n',
    ],
    ['gears.yaml', `${laughs}\n`],
    ['sizes.yaml', 'sizes: [1, 2]\nwide: 1e400\n'],
    ['gears.yaml', `# deep\na:\n${Array.from({ length: 100 }, () => '    [').join('\n')}\n    ${']'.repeat(100)}\n`],
    ['old.yaml', '%YAML 1.1\n---\na: 1\n'],
  ];
  const rows = [...section('Errors').matchAll(/^\| [^|]+ \| `(data\/[a-z]+\.yaml[^`]*)`/gm)].map((m) => m[1]);

  it('the page has a row for each file here', () => {
    expect(rows).toHaveLength(INPUTS.length);
  });

  it.each(INPUTS.map((input, i) => [i, ...input] as const))('row %i: data/%s', (i, name, text) => {
    const dir = mkdtempSync(join(project, 'row-'));
    writeFileSync(join(dir, 'pathogen.json'), '{}\n');
    mkdirSync(join(dir, 'data'));
    writeFileSync(join(dir, 'data', name), text);
    writeFileSync(join(dir, 'main.pathogen'), `// main.pathogen\nimport it from "./data/${name}";\nM 0 0\n`);
    const result = runCli(['main.pathogen'], dir);
    expect([result.status, result.stderr]).toEqual([1, `Error: ${rows[i]}\n  imported from main.pathogen line 2\n`]);
  });
});
