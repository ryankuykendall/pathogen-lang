/**
 * Completion inside an `@font` line's quotes (docs/workspace-files.md "Font
 * files": "Typing a path inside @font "…" lists the workspace's font files,
 * as completion lists files inside an import's quotes"). The project's font
 * files, written from the document's own folder, replacing what's typed; a
 * family name being typed is left to the other completions. The language
 * server lists the font files (listProjectFontFiles) with its modules and
 * data files.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createMemoryProjectHost, getCompletions, resolveModules, StringTextDocument } from '../src';
import { listProjectFontFiles } from '../src/node';

import type { CompletionItem, LanguageServiceOptions } from '../src';

const PROJECT_FILES = [
  '/fonts/Raleway-Bold.ttf',
  '/fonts/Inconsolata-Regular.woff2',
  '/parts/gears.pathogen',
  '/data/trips.csv',
];

/** Completions at the `|` in `raw`, in a file at `entry`. */
async function completeAt(
  raw: string,
  settings: { entry?: string; projectFiles?: readonly string[] | null } = {},
): Promise<CompletionItem[]> {
  const { entry = '/main.pathogen', projectFiles = PROJECT_FILES } = settings;
  const offset = raw.indexOf('|');
  const source = raw.slice(0, offset) + raw.slice(offset + 1);
  const doc = new StringTextDocument(source);
  const host = createMemoryProjectHost({}, { label: 'Gear Works' });
  const options: LanguageServiceOptions = {
    modules: (await resolveModules(source, { host, entry })).graph,
    ...(projectFiles ? { projectFiles } : {}),
  };
  return getCompletions(doc, doc.positionAt(offset), options);
}

const shape = (items: CompletionItem[]) =>
  items.map(({ label, kind, detail }) => ({ label, kind, detail })).sort((a, b) => a.label.localeCompare(b.label));

describe('completion inside @font "…"', () => {
  it('lists the font files, and only those, written from the file’s folder', async () => {
    expect(shape(await completeAt('@font "|";'))).toEqual([
      { label: './fonts/Inconsolata-Regular.woff2', kind: 'file', detail: 'font file' },
      { label: './fonts/Raleway-Bold.ttf', kind: 'file', detail: 'font file' },
    ]);
    expect(shape(await completeAt('@font "|";', { entry: '/posters/main.pathogen' })).map((i) => i.label)).toEqual([
      '../fonts/Inconsolata-Regular.woff2',
      '../fonts/Raleway-Bold.ttf',
    ]);
  });

  it('narrows to what is typed, and replaces it all, its / and . included', async () => {
    const raw = '@font "./fonts/Ra|" 700;';
    const items = await completeAt(raw);
    const from = raw.indexOf('./fonts');
    expect(items.map((i) => [i.label, i.range])).toEqual([
      [
        './fonts/Raleway-Bold.ttf',
        { start: { line: 0, character: from }, end: { line: 0, character: raw.indexOf('|') } },
      ],
    ]);
  });

  it('after a / , paths from the project folder', async () => {
    expect((await completeAt('@font "/f|";')).map((i) => i.label).sort()).toEqual([
      '/fonts/Inconsolata-Regular.woff2',
      '/fonts/Raleway-Bold.ttf',
    ]);
  });

  it('a quote not closed yet still completes', async () => {
    expect((await completeAt('@font "./|')).map((i) => i.label).sort()).toEqual([
      './fonts/Inconsolata-Regular.woff2',
      './fonts/Raleway-Bold.ttf',
    ]);
  });

  it('just after the closing quote is outside the path: no files', async () => {
    expect((await completeAt('@font "./fonts/Raleway-Bold.ttf"| 700;')).filter((i) => i.kind === 'file')).toEqual([]);
    expect((await completeAt('// @font "./|')).filter((i) => i.kind === 'file')).toEqual([]);
  });

  it('a family name being typed is not a path: no files', async () => {
    expect((await completeAt('@font "Ral|";')).filter((i) => i.kind === 'file')).toEqual([]);
  });

  it('with no font files, or no file list, an empty path offers no files', async () => {
    expect(
      (await completeAt('@font "|";', { projectFiles: ['/parts/gears.pathogen'] })).filter((i) => i.kind === 'file'),
    ).toEqual([]);
    expect((await completeAt('@font "./|";', { projectFiles: null })).filter((i) => i.kind === 'file')).toEqual([]);
  });

  it('an import’s quotes still list modules, not fonts', async () => {
    expect((await completeAt('import { gear } from "|";')).map((i) => i.label)).toEqual(['./parts/gears.pathogen']);
  });
});

describe('listProjectFontFiles: what the language server offers', () => {
  let root: string;
  beforeAll(() => {
    mkdirSync(join(__dirname, 'tmp'), { recursive: true });
    root = mkdtempSync(join(__dirname, 'tmp', 'font-list-'));
    mkdirSync(join(root, 'fonts', 'static'), { recursive: true });
    mkdirSync(join(root, '.git'));
    mkdirSync(join(root, 'node_modules'));
    for (const name of ['fonts/A.ttf', 'fonts/static/B.OTF', 'fonts/C.woff', 'D.woff2', 'notes.txt', 'Menlo.ttc']) {
      writeFileSync(join(root, name), 'x');
    }
    writeFileSync(join(root, '.git', 'E.ttf'), 'x');
    writeFileSync(join(root, 'node_modules', 'F.ttf'), 'x');
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('every .ttf, .otf, .woff and .woff2 file, by project path, skipping dot folders and node_modules', async () => {
    expect(await listProjectFontFiles(root)).toEqual([
      '/D.woff2',
      '/fonts/A.ttf',
      '/fonts/C.woff',
      '/fonts/static/B.OTF',
    ]);
  });
});
