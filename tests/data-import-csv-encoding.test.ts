/**
 * Phase 3b, step 5: a CSV or TSV file that isn't UTF-8 (docs/data-import.md
 * "Errors": "A CSV file's message adds `In Excel, save it as "CSV UTF-8".`,
 * and a TSV file's `In Excel, save it as "CSV UTF-8" and import the .csv
 * file.`"; "CSV and TSV": "The file is UTF-8 … A file of plain English
 * letters, digits and punctuation reads whether or not it was saved as
 * UTF-8.").
 *
 * Excel's plain "CSV" is Windows-1252 on Windows and Mac Roman on a Mac, so a
 * table with Tromsø in it isn't UTF-8; its "CSV UTF-8" starts with a
 * byte-order mark and ends its lines in \r\n. Step 2 read these files but gave
 * JSON's message without the advice (note 96).
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, describe, expect, it } from 'vitest';

import { compile } from '../src';
import { formatModuleLoadError, resolveModules } from '../src/host/load-modules';
import { notUtf8Advice } from '../src/module-messages';

import type { HostReadResult, ProjectFileHost } from '../src/host/types';

const encode = (text: string): Uint8Array => new TextEncoder().encode(text);

/** The text as Excel's plain "CSV" saves it on Windows: Windows-1252, one byte a letter (ø is 0xF8). */
function windows1252(text: string): Uint8Array {
  return Uint8Array.from(text, (ch) => {
    const code = ch.charCodeAt(0);
    if (code > 0xff) throw new Error(`not in Windows-1252's Latin-1 range: ${ch}`);
    return code;
  });
}

/** Mac Roman, as Excel's plain "CSV" saves it on a Mac: ø is 0xBF. */
function macRoman(text: string): Uint8Array {
  return Uint8Array.from(text, (ch) => (ch === 'ø' ? 0xbf : ch.charCodeAt(0)));
}

/** Excel's "CSV UTF-8": a byte-order mark, then the text with \r\n line ends. */
function csvUtf8(text: string): Uint8Array {
  return encode(`${String.fromCharCode(0xfeff)}${text.replaceAll('\n', '\r\n')}`);
}

function memoryHost(files: Record<string, Uint8Array>): ProjectFileHost {
  return {
    projectLabel: '/Users/you/maps',
    readFile: async (path): Promise<HostReadResult> =>
      path in files
        ? { ok: true, bytes: files[path] }
        : { ok: false, code: 'not-found', osPath: `/Users/you/maps${path}` },
  };
}

async function errorsOf(main: string, files: Record<string, Uint8Array>): Promise<string[]> {
  const { errors } = await resolveModules(main, { host: memoryHost(files), entry: '/main.pathogen' });
  return errors.map((e) => formatModuleLoadError(e, 'main.pathogen'));
}

const CITIES = 'name,x,y\nOslo,60,30\nBergen,25,28\nTromsø,75,8\n';
const NOT_UTF8 = `isn't UTF-8 text, so it can't be read. Save it as UTF-8.`;

describe("the import of a file that isn't UTF-8", () => {
  it('a CSV file: the advice to save it as "CSV UTF-8"', async () => {
    expect(
      await errorsOf('import cities from "./data/cities.csv";\n', { '/data/cities.csv': windows1252(CITIES) }),
    ).toEqual([
      `main.pathogen:1:20: error: import file "./data/cities.csv" ${NOT_UTF8} In Excel, save it as "CSV UTF-8".`,
    ]);
  });

  it('a TSV file: Excel saves UTF-8 only as CSV, so the advice says to import the .csv file', async () => {
    expect(
      await errorsOf('import cities from "./data/cities.tsv";\n', {
        '/data/cities.tsv': windows1252(CITIES.replaceAll(',', '\t')),
      }),
    ).toEqual([
      `main.pathogen:1:20: error: import file "./data/cities.tsv" ${NOT_UTF8} In Excel, save it as "CSV UTF-8" and import the .csv file.`,
    ]);
  });

  it('Excel\'s "Unicode Text" (UTF-16, starting FF FE) saved as a .tsv: the TSV advice (code review)', async () => {
    const tsv = CITIES.replaceAll(',', '\t');
    const utf16 = new Uint8Array([
      0xff,
      0xfe,
      ...Array.from(tsv, (ch) => [ch.charCodeAt(0) & 0xff, ch.charCodeAt(0) >> 8]).flat(),
    ]);
    expect(await errorsOf('import cities from "./data/cities.tsv";\n', { '/data/cities.tsv': utf16 })).toEqual([
      `main.pathogen:1:20: error: import file "./data/cities.tsv" ${NOT_UTF8} In Excel, save it as "CSV UTF-8" and import the .csv file.`,
    ]);
  });

  it("a JSON file: no advice about Excel (3a's message)", async () => {
    expect(
      await errorsOf('import gears from "./data/gears.json";\n', { '/data/gears.json': windows1252('["ø"]') }),
    ).toEqual([`main.pathogen:1:19: error: import file "./data/gears.json" ${NOT_UTF8}`]);
  });

  it("a Mac's Excel file, a .CSV in capitals, and a CSV read with hints get the same advice", async () => {
    expect(
      await errorsOf(
        [
          'import mac from "./data/mac.csv";',
          'import loud from "./data/LOUD.CSV";',
          'import prices from "./data/prices.csv" with { delimiter: ";" };',
          '',
        ].join('\n'),
        {
          '/data/mac.csv': macRoman(CITIES),
          '/data/LOUD.CSV': windows1252(CITIES),
          '/data/prices.csv': windows1252('part;price\nmøtrik;0.25\n'),
        },
      ),
    ).toEqual([
      `main.pathogen:1:17: error: import file "./data/mac.csv" ${NOT_UTF8} In Excel, save it as "CSV UTF-8".`,
      `main.pathogen:2:18: error: import file "./data/LOUD.CSV" ${NOT_UTF8} In Excel, save it as "CSV UTF-8".`,
      `main.pathogen:3:20: error: import file "./data/prices.csv" ${NOT_UTF8} In Excel, save it as "CSV UTF-8".`,
    ]);
  });

  it('two imports of the file, with other hints: each import gets the message', async () => {
    expect(
      await errorsOf('import a from "./data/cities.csv";\nimport b from "./data/cities.csv" with { comment: "#" };\n', {
        '/data/cities.csv': windows1252(CITIES),
      }),
    ).toEqual([
      `main.pathogen:1:15: error: import file "./data/cities.csv" ${NOT_UTF8} In Excel, save it as "CSV UTF-8".`,
      `main.pathogen:2:15: error: import file "./data/cities.csv" ${NOT_UTF8} In Excel, save it as "CSV UTF-8".`,
    ]);
  });

  it('the advice, by how a file is read: the one place the import and an upload take it from', () => {
    expect([notUtf8Advice('csv'), notUtf8Advice('tsv'), notUtf8Advice('json'), notUtf8Advice(null)]).toEqual([
      'In Excel, save it as "CSV UTF-8".',
      'In Excel, save it as "CSV UTF-8" and import the .csv file.',
      '',
      '',
    ]);
  });
});

describe('files that read', () => {
  async function rowsOf(bytes: Uint8Array): Promise<string> {
    const main = 'import cities from "./data/cities.csv";\nlog(cities[0], cities.length);\n';
    const { graph, errors } = await resolveModules(main, {
      host: memoryHost({ '/data/cities.csv': bytes }),
      entry: '/main.pathogen',
    });
    expect(errors).toEqual([]);
    const logs = compile(main, { modules: graph }).logs.map((l) => l.parts.map((p) => p.value).join(' '));
    return logs.at(-1) ?? '';
  }

  it('Windows-1252 of plain English letters, digits and punctuation reads as it is', async () => {
    expect(await rowsOf(windows1252('name,x,y\nOslo,60,30\nBergen,25,28\n'))).toBe('{name: Oslo, x: 60, y: 30} 2');
  });

  it('Excel\'s "CSV UTF-8": its mark is dropped (the first column is name) and \\r\\n ends a line', async () => {
    expect(await rowsOf(csvUtf8(CITIES))).toBe('{name: Oslo, x: 60, y: 30} 3');
  });
});

describe('the CLI', () => {
  const folders: string[] = [];
  afterAll(() => {
    for (const folder of folders) rmSync(folder, { recursive: true, force: true });
  });

  it('prints the message with its advice, and exits 1', () => {
    mkdirSync(join(__dirname, 'tmp'), { recursive: true });
    const folder = mkdtempSync(join(__dirname, 'tmp', 'csv-encoding-'));
    folders.push(folder);
    mkdirSync(join(folder, 'data'));
    writeFileSync(join(folder, 'pathogen.json'), '{}\n');
    writeFileSync(join(folder, 'main.pathogen'), '// main.pathogen\nimport cities from "./data/cities.csv";\n');
    writeFileSync(join(folder, 'data', 'cities.csv'), windows1252(CITIES));
    const run = spawnSync('npx', ['tsx', join(__dirname, '..', 'src', 'cli.ts'), 'main.pathogen'], {
      encoding: 'utf-8',
      cwd: folder,
    });
    expect([run.status, run.stderr.trim()]).toEqual([
      1,
      `main.pathogen:2:20: error: import file "./data/cities.csv" ${NOT_UTF8} In Excel, save it as "CSV UTF-8".`,
    ]);
  });
});
