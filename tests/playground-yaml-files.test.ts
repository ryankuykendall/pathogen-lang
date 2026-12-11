// @vitest-environment jsdom
//
// YAML import, step 5 (note 140): the playground adds .yaml and .yml files,
// as the API holds them (step 4, note 139). This was step 4's
// playground-yaml-not-yet.test.ts, turned round when NOT_YET_IN_THE_PLAYGROUND
// went. Every way a file comes in is here: an upload or a project's import
// (canHold), New data file… (dataExtensions, planNewDataFile), and the
// picker's list (pickAccept).

import { beforeAll, describe, expect, it } from 'vitest';

import { pickAccept } from '../playground/components/file-tree.js';
import { canHold, sortUpload } from '../playground/services/uploads.js';
import { dataExtensions, planNewDataFile, readDataFileName } from '../playground/services/workspace-edits.js';

import type { PickedFile } from '../playground/services/uploads.js';
import type { WorkspaceState } from '../playground/services/workspace-edits.js';

const loadEngine = async () => import('../src');
let engine: Awaited<ReturnType<typeof loadEngine>>;
beforeAll(async () => {
  engine = await loadEngine();
  (window as unknown as { PathogenLang: unknown }).PathogenLang = engine;
});

const state = (): WorkspaceState => ({
  files: { 'main.pathogen': 'M 0 0\n' },
  fonts: {},
  folders: [],
  entryPoints: ['main.pathogen'],
});

const picked = (path: string, text: string): PickedFile => ({
  path,
  size: new TextEncoder().encode(text).length,
  read: async () => new TextEncoder().encode(text).buffer,
});

/** What New data file… adds for `typed` with `chosen`, and the file it opens. */
function added(
  typed: string,
  chosen: string,
): { open: string | undefined; adds: { kind: string; path: string; text?: string }[] } {
  const planned = planNewDataFile(state(), '', typed, chosen);
  if (!planned.ok) throw new Error(planned.message);
  const adds = planned.change.steps.filter((step) => step.kind === 'add') as {
    kind: string;
    path: string;
    text?: string;
  }[];
  return { open: planned.change.open, adds: adds.map(({ kind, path, text }) => ({ kind, path, text })) };
}

describe('a YAML file in the playground (YAML import, step 5)', () => {
  it('an upload or a project’s import takes it, beside a JSON file', () => {
    expect(['settings.yaml', 'ci.yml', 'LOUD.YAML', 'gears.json'].map(canHold)).toEqual([true, true, true, true]);
    const sorted = sortUpload(state(), '', [picked('settings.yaml', 'size: 4\n'), picked('gears.json', '[]')]);
    expect(sorted.candidates.map((c) => c.path).sort()).toEqual(['gears.json', 'settings.yaml']);
    expect(sorted.leftOut).toEqual([]);
  });

  it('New data file… makes one empty, with .yaml chosen or .yml typed, and opens it', () => {
    expect(dataExtensions()).toEqual(expect.arrayContaining(['.yaml', '.yml']));
    expect(readDataFileName('settings.yml', '.json')).toEqual({ name: 'settings', extension: '.yml', unknown: null });
    for (const [typed, chosen, path] of [
      ['settings', '.yaml', 'settings.yaml'],
      ['ci.yml', '.json', 'ci.yml'],
      ['parts/gears', '.yaml', 'parts/gears.yaml'],
    ]) {
      // An empty YAML file reads as null (docs/workspace-files.md "Data files").
      expect(added(typed, chosen), typed).toEqual({ open: path, adds: [{ kind: 'add', path, text: '' }] });
    }
    // A JSON file still starts as {}, and a CSV file empty.
    expect([added('gears', '.json').adds[0].text, added('cities', '.csv').adds[0].text]).toEqual(['{}', '']);
  });

  it('Upload files…’s picker offers both spellings', () => {
    const offered = pickAccept().split(',');
    expect(offered).toEqual(expect.arrayContaining(['.json', '.yaml', '.yml']));
  });
});
