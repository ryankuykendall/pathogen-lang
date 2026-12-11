/**
 * YAML import, step 6 (note 141): the VS Code preview (packages/vscode-pathogen/src/preview.ts)
 * against the stand-in for VS Code (tests/fakes/vscode.ts), as tests/vscode-preview-panel.test.ts
 * drives it. Its watcher now sees every .yaml and .yml file in the folder, CI files among them:
 * the imported YAML file saved on disk redraws the program, and a burst of CI files changing
 * (a branch switched) posts nothing. Needs `npm run build:vscode` (or `npm run build`), as the
 * panel loads the bundled library.
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { document, fake, Uri } from './fakes/vscode';
import { openPreview } from '../packages/vscode-pathogen/src/preview';

import type { FakePanel } from './fakes/vscode';

const EXT = join(__dirname, '..', 'packages', 'vscode-pathogen');
const DIST = join(__dirname, '..', 'dist');
const built =
  (existsSync(join(EXT, 'compiler', 'index.global.js')) &&
    existsSync(join(EXT, 'server', 'node_modules', 'pathogen-lang', 'dist', 'node.cjs'))) ||
  ['index.global.js', 'index.cjs', 'node.cjs'].every((f) => existsSync(join(DIST, f)));
const needs = built ? '' : ' (skipped: needs `npm run build`)';
const TMP = join(__dirname, 'tmp');
const context = { extensionPath: EXT, extensionUri: Uri.file(EXT) } as never;

const GEARS = '- name: drive\n  radius: 40\n- name: idler\n  radius: 28\n';
const MAIN = 'import gears from "./data/gears.yaml";\nfor (gear in gears) {\n  circle(100, 100, gear.radius);\n}\n';

let base = '';
let root = '';
let count = 0;
let panel: FakePanel;
const at = (p: string): string => join(root, ...p.split('/'));

async function until<T>(what: string, check: () => T | undefined | false, ms = 5000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const value = check();
    if (value) return value;
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await new Promise((r) => {
      setTimeout(r, 10);
    });
  }
}
const pause = async (ms: number): Promise<void> =>
  new Promise((r) => {
    setTimeout(r, ms);
  });

/** The YAML file's text in the last update the page got. */
const yamlSent = (p: FakePanel): string | undefined => {
  const update = p.of('update').at(-1) as { modules?: { data?: [string, { text: string }][] } } | undefined;
  return update?.modules?.data?.find(([key]) => key === '/data/gears.yaml')?.[1].text;
};

beforeAll(() => {
  mkdirSync(TMP, { recursive: true });
  base = mkdtempSync(join(TMP, 'yaml-preview-'));
});
afterAll(() => {
  rmSync(base, { recursive: true, force: true });
});
beforeEach(() => {
  fake.reset();
  root = join(base, `p${++count}`);
  mkdirSync(at('data'), { recursive: true });
  mkdirSync(at('.github/workflows'), { recursive: true });
  writeFileSync(at('pathogen.json'), '{}\n');
  writeFileSync(at('main.pathogen'), MAIN);
  writeFileSync(at('data/gears.yaml'), GEARS);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  panel?.dispose();
  vi.restoreAllMocks();
});

async function open(): Promise<FakePanel> {
  const doc = document(at('main.pathogen'), MAIN);
  fake.documents.push(doc);
  fake.activeTextEditor = { document: doc, viewColumn: 1 };
  openPreview(context);
  panel = fake.panels.at(-1)!;
  panel.received.fire({ type: 'ready' });
  await until('the first update', () => yamlSent(panel) === GEARS);
  return panel;
}

describe.skipIf(!built)(`the VS Code preview and YAML files${needs}`, () => {
  it('the watcher takes in YAML: the imported file saved on disk redraws with its new text', async () => {
    const p = await open();
    const saved = GEARS.replace('radius: 40', 'radius: 60');
    writeFileSync(at('data/gears.yaml'), saved);
    // Only a watcher whose glob takes in .yaml hears of it, as in VS Code.
    const hearing = fake.watchers.filter((w) => w.sees(at('data/gears.yaml')));
    expect(hearing.length).toBeGreaterThan(0);
    for (const w of hearing) w.changed.fire(Uri.file(at('data/gears.yaml')));
    await until('the redraw', () => yamlSent(p) === saved);
  });

  it('a burst of CI files changing, created and deleted posts nothing: the program doesn’t read them', async () => {
    const p = await open();
    await pause(400);
    const before = p.posted.length;
    const ci = Array.from({ length: 500 }, (_, i) => at(`.github/workflows/job-${i}.yml`));
    for (const file of ci) writeFileSync(file, `name: job\non: push\n`);
    const hearing = fake.watchers.filter((w) => w.sees(ci[0]));
    expect(hearing.length).toBeGreaterThan(0);
    for (const w of hearing) {
      for (const file of ci) w.created.fire(Uri.file(file));
      for (const file of ci) w.changed.fire(Uri.file(file));
      for (const file of ci) w.deleted.fire(Uri.file(file));
    }
    await pause(800);
    // 1,500 events through each watcher: none redraws, and the program list stays as it was.
    expect(p.posted.slice(before).map((m) => (m as { type: string }).type)).toEqual([]);
  });
});
