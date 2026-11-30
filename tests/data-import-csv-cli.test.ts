/**
 * Phase 3b, step 2c: every CSV and TSV example in docs/data-import.md, run
 * through the CLI as a user runs it, and its log lines and error blocks word
 * for word. Each import draws what the same data written in the program
 * draws.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const CLI_PATH = join(__dirname, '..', 'src', 'cli.ts');

function runCli(args: string[], cwd: string): { stdout: string; stderr: string; status: number } {
  const result = spawnSync('npx', ['tsx', CLI_PATH, ...args], { encoding: 'utf-8', cwd });
  return { stdout: result.stdout || '', stderr: result.stderr || '', status: result.status ?? 1 };
}

/** A project folder with these files, under tests/tmp. */
function makeProject(files: Record<string, string>): string {
  mkdirSync(join(__dirname, 'tmp'), { recursive: true });
  const folder = mkdtempSync(join(__dirname, 'tmp', 'csv-cli-'));
  writeFileSync(join(folder, 'pathogen.json'), '{}\n');
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(folder, path, '..'), { recursive: true });
    writeFileSync(join(folder, path), text);
  }
  projects.push(folder);
  return folder;
}

const projects: string[] = [];
afterAll(() => {
  for (const folder of projects) rmSync(folder, { recursive: true, force: true });
});

// The docs' files, as the docs show them.
const CITIES =
  'name,x,y,population,capital\nOslo,60,30,709000,true\nBergen,25,28,286000,false\nTromsø,75,8,77000,false\n';
const DRAW =
  '\ndefine ViewBox(0, 0, 100, 50);\n\nfor (city in cities) {\n  circle(city.x, city.y, sqrt(city.population) / 200);\n  if (city.capital) {\n    circle(city.x, city.y, 7);\n  }\n}\n';
const CITIES_INLINE =
  'let cities = [\n  { name: "Oslo", x: 60, y: 30, population: 709000, capital: true },\n  { name: "Bergen", x: 25, y: 28, population: 286000, capital: false },\n  { name: "Tromsø", x: 75, y: 8, population: 77000, capital: false },\n];\n';
const DECLARED =
  'import cities from "./data/cities.csv" with {\n  columns: [\n    { key: "name", type: String },\n    { key: "x", type: Number },\n    { key: "y", type: Number },\n    { key: "population", type: Integer },\n    { key: "capital", type: Boolean }\n  ]\n};\n';
const PRICES = 'part;price;weight\nbolt;0,25;1,5\nnut;0,10;0,8\n';
const SURVEY = '# Survey of 2026-11-02\n# depth in metres\nstation,depth\n1,2.5\n2,4.1\n';
const POINTS = '10,20\n40,25\n70,60\n';
const FORMATS =
  '// formats.pathogen\nmodule;\n\nexport const partsFormat = {\n  delimiter: ";",\n  decimal: ",",\n  columns: [\n    { key: "part", type: String },\n    { key: "price", type: Number },\n    { key: "count", type: Integer }\n  ]\n};\n';
const PARTS_MAIN =
  '// main.pathogen\nimport { partsFormat } from "./formats.pathogen";\nimport parts2025 from "./data/parts-2025.csv" with partsFormat;\nimport parts2026 from "./data/parts-2026.csv" with partsFormat;\n';

let project: string;

beforeAll(() => {
  project = makeProject({
    'data/cities.csv': CITIES,
    'data/cities.tsv': CITIES.replaceAll(',', '\t'),
    'main.pathogen': `// main.pathogen\nimport cities from "./data/cities.csv";\n${DRAW}`,
    'tsv.pathogen': `// main.pathogen\nimport cities from "./data/cities.tsv";\n${DRAW}`,
    'inline.pathogen': `${CITIES_INLINE}${DRAW}`,
    'data/prices.csv': PRICES,
    'data/survey.csv': SURVEY,
    'data/points.csv': POINTS,
  });
});

describe('CSV and TSV: the cities example', () => {
  it('draws what the same rows written in the program draw', () => {
    const imported = runCli(['main.pathogen'], project);
    const inline = runCli(['inline.pathogen'], project);
    expect([imported.status, imported.stderr]).toEqual([0, '']);
    expect(imported.stdout).toBe(inline.stdout);
    // Three cities and one capital.
    expect(imported.stdout.match(/M/g)).toHaveLength(4);
  });

  it('a .tsv file is read the same way, with a tab between cells', () => {
    expect(runCli(['tsv.pathogen'], project).stdout).toBe(runCli(['inline.pathogen'], project).stdout);
  });

  it("--print-logs shows the types it read, as the docs' declaration to paste", () => {
    const result = runCli(['main.pathogen', '--print-logs'], project);
    expect([result.status, result.stderr]).toEqual([
      0,
      '[line 2] data/cities.csv: the column types were read from its cells. To declare them, add this after the path: with { columns: [{ key: "name", type: String }, { key: "x", type: Number }, { key: "y", type: Number }, { key: "population", type: Number }, { key: "capital", type: Boolean }] }\n',
    ]);
  });

  it("the line is a log, not a warning: --strict doesn't fail on it", () => {
    expect(runCli(['main.pathogen', '--strict'], project).status).toBe(0);
  });

  it("cities[0] is the docs' row", () => {
    writeFileSync(join(project, 'row.pathogen'), 'import cities from "./data/cities.csv";\nlog(cities[0]);\n');
    writeFileSync(join(project, 'row-inline.pathogen'), `${CITIES_INLINE.replace(/\n/g, ' ')}\nlog(cities[0]);\n`);
    const imported = runCli(['row.pathogen', '--print-logs'], project).stderr.split('\n');
    const inline = runCli(['row-inline.pathogen', '--print-logs'], project).stderr.split('\n');
    expect(imported[1]).toBe(inline[0]);
    expect(imported[1]).toBe('[line 2] cities[0] = {name: Oslo, x: 60, y: 30, population: 709000, capital: true}');
  });
});

describe('Declaring the columns', () => {
  it('the declared import draws the same, and a copy with new columns logs them left out', () => {
    const copy = makeProject({
      'data/cities.csv':
        'name,region,x,y,population,capital,notes\nOslo,Østlandet,60,30,709000,true,\nBergen,Vestlandet,25,28,286000,false,rain\nTromsø,Nord-Norge,75,8,77000,false,\n',
      'main.pathogen': `${DECLARED}${DRAW}`,
    });
    const result = runCli(['main.pathogen', '--print-logs'], copy);
    expect([result.status, result.stderr]).toEqual([
      0,
      "[line 1] data/cities.csv: region and notes aren't in columns, so the rows leave them out.\n",
    ]);
    expect(result.stdout).toBe(runCli(['inline.pathogen'], project).stdout);
  });

  it('N/A in a declared column stops the import, naming the line', () => {
    const copy = makeProject({
      'data/cities.csv': CITIES.replace('286000', 'N/A'),
      'main.pathogen': `${DECLARED}${DRAW}`,
    });
    const result = runCli(['main.pathogen'], copy);
    expect([result.status, result.stdout, result.stderr]).toEqual([
      1,
      '',
      "Error: data/cities.csv line 3, col 14: N/A in population isn't a whole number. Fix the cell, or empty it.\n  imported from main.pathogen line 1\n",
    ]);
  });
});

describe('Hints', () => {
  it("semicolons and decimal commas: prices[0] is the docs' row, and the types go inside its with { }", () => {
    writeFileSync(
      join(project, 'prices.pathogen'),
      'import prices from "./data/prices.csv" with { delimiter: ";", decimal: "," };\nlog(prices[0]);\n',
    );
    writeFileSync(
      join(project, 'prices-inline.pathogen'),
      'let prices = [{ part: "bolt", price: 0.25, weight: 1.5 }];\nlog(prices[0]);\n',
    );
    const imported = runCli(['prices.pathogen', '--print-logs'], project);
    const inline = runCli(['prices-inline.pathogen', '--print-logs'], project);
    expect(imported.status).toBe(0);
    const note =
      '[line 1] data/prices.csv: the column types were read from its cells. To declare them, add this inside its with { }: columns: [{ key: "part", type: String }, { key: "price", type: Number }, { key: "weight", type: Number }]';
    expect(imported.stderr).toBe(`${note}\n${inline.stderr}`);
  });

  it('the same file without hints: the header is one column, and the error says which hints to add', () => {
    writeFileSync(
      join(project, 'prices-plain.pathogen'),
      '// main.pathogen\nimport prices from "./data/prices.csv";\n',
    );
    const result = runCli(['prices-plain.pathogen'], project);
    expect([result.status, result.stderr]).toEqual([
      1,
      'Error: data/prices.csv line 2: 3 cells, but the header has 1. The header is one column, part;price;weight: if the file is separated by semicolons, import it with { delimiter: ";", decimal: "," }.\n  imported from prices-plain.pathogen line 2\n',
    ]);
  });

  it('notes above the table: comment "#" and skip: 2 read the same rows', () => {
    const rows = (hints: string): string[] => {
      writeFileSync(
        join(project, 'survey.pathogen'),
        `import survey from "./data/survey.csv" with ${hints};\nlog(survey);\n`,
      );
      const result = runCli(['survey.pathogen', '--print-logs'], project);
      expect(result.status).toBe(0);
      return result.stderr.split('\n');
    };
    writeFileSync(
      join(project, 'survey-inline.pathogen'),
      'let survey = [{ station: 1, depth: 2.5 }, { station: 2, depth: 4.1 }];\nlog(survey);\n',
    );
    const inline = runCli(['survey-inline.pathogen', '--print-logs'], project).stderr.split('\n')[0];
    expect(rows('{ comment: "#" }')[1]).toBe(inline);
    expect(rows('{ skip: 2 }')[1]).toBe(inline);
  });

  it('without a header: each row an array, points[0] is [10, 20], and each key is left to fill in', () => {
    const program =
      'import points from "./data/points.csv" with { header: false };\n\nfor (point in points) {\n  circle(point[0], point[1], 3);\n}\nlog(points[0]);\n';
    writeFileSync(join(project, 'points.pathogen'), program);
    writeFileSync(
      join(project, 'points-inline.pathogen'),
      program.replace(/^import .*;\n/, 'let points = [[10, 20], [40, 25], [70, 60]];\n'),
    );
    const imported = runCli(['points.pathogen', '--print-logs'], project);
    const inline = runCli(['points-inline.pathogen', '--print-logs'], project);
    expect(imported.status).toBe(0);
    expect(imported.stdout).toBe(inline.stdout);
    const note =
      '[line 1] data/points.csv: the column types were read from its cells. To declare them, add this inside its with { }: columns: [{ key: "…", type: Number }, { key: "…", type: Number }]';
    expect(imported.stderr).toBe(`${note}\n${inline.stderr}`);
    expect(inline.stderr).toBe('[line 6] points[0] = [10, 20]\n');
  });
});

describe('A format in a module', () => {
  const parts = {
    'formats.pathogen': FORMATS,
    'data/parts-2025.csv': 'part;price;count\nbolt;0,25;120\nnut;0,10;300\n',
    'data/parts-2026.csv': 'part;price;count\nbolt;0,30;80\n',
  };

  it("two imports read with the docs' format; the format is a value the program can read", () => {
    const folder = makeProject({
      ...parts,
      'main.pathogen': `${PARTS_MAIN}log(parts2025[0]);\nlog(parts2026.length);\nlog(partsFormat.columns.map {|column| return column.key; });\n`,
    });
    const result = runCli(['main.pathogen', '--print-logs'], folder);
    expect([result.status, result.stderr.split('\n')]).toEqual([
      0,
      [
        '[line 5] parts2025[0] = {part: bolt, price: 0.25, count: 120}',
        '[line 6] parts2026.length = 1',
        expect.stringMatching(/^\[line 7\] .* = \[part, price, count\]$/),
        '',
      ],
    ]);
  });

  it("a mistake in the format: the docs' block, once, however many imports use it", () => {
    const folder = makeProject({
      ...parts,
      'formats.pathogen': FORMATS.replace('delimiter', 'delimeter'),
      'main.pathogen': PARTS_MAIN,
    });
    const result = runCli(['main.pathogen'], folder);
    expect([result.status, result.stderr]).toEqual([
      1,
      "Error: formats.pathogen line 5, col 3: delimeter isn't a hint. Did you mean delimiter? The hints are columns, header, delimiter, decimal, skip and comment.\n  imported from main.pathogen line 2\n",
    ]);
  });

  it('compiled on its own, the module has no error', () => {
    const folder = makeProject({ 'formats.pathogen': FORMATS.replace('delimiter', 'delimeter') });
    expect(runCli(['formats.pathogen'], folder).status).toBe(0);
  });
});
