// @vitest-environment jsdom
//
// YAML import, step 4 (note 139): the API holds .yaml and .yml files, and the
// playground doesn't add one yet. Its step 5 builds YAML's colours, New data
// file…'s entry and its view, then removes NOT_YET_IN_THE_PLAYGROUND
// (playground/services/workspace-files.ts) and turns these tests round. Every
// way a file comes in is here: an upload or a project's import (canHold), New
// data file… (dataExtensions), and the picker's list (pickAccept).

import { beforeAll, describe, expect, it } from 'vitest';

import { pickAccept } from '../playground/components/file-tree.js';
import { canHold, sortUpload } from '../playground/services/uploads.js';
import { dataExtensions, planNewDataFile, readDataFileName } from '../playground/services/workspace-edits.js';
import { NOT_YET_IN_THE_PLAYGROUND } from '../playground/services/workspace-files.js';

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

describe('a YAML file: the API holds one, the playground adds none yet (YAML import, step 4)', () => {
  it('the shared rules hold it as a data file; the playground’s own set leaves out exactly YAML', () => {
    expect(['settings.yaml', 'ci.yml', 'LOUD.YAML'].map((name) => engine.workspaceFileKind(name))).toEqual([
      'data',
      'data',
      'data',
    ]);
    expect([...NOT_YET_IN_THE_PLAYGROUND]).toEqual(
      engine.DATA_EXTENSIONS.filter((extension) => engine.dataFormatOf(`/x${extension}`) === 'yaml'),
    );
  });

  it('an upload or a project’s import leaves it out, beside a JSON file it takes', () => {
    expect(['settings.yaml', 'ci.yml', 'LOUD.YAML', 'gears.json'].map(canHold)).toEqual([false, false, false, true]);
    const sorted = sortUpload(state(), '', [picked('settings.yaml', 'size: 4\n'), picked('gears.json', '[]')]);
    expect(sorted.candidates.map((c) => c.path)).toEqual(['gears.json']);
    // With the docs' sentence, which names YAML: wrong for this one step, never pushed alone; step 5
    // takes the file instead (note 139, its code review).
    expect(sorted.leftOut).toEqual([{ name: 'settings.yaml', reason: engine.WORKSPACE_KINDS_HELD }]);
    expect(engine.WORKSPACE_KINDS_HELD).toContain('.yaml, .yml');
  });

  it('New data file… neither lists it nor takes it typed: settings.yaml is a dotted name it refuses', () => {
    expect(dataExtensions()).not.toContain('.yaml');
    expect(dataExtensions()).not.toContain('.yml');
    expect(readDataFileName('settings.yaml', '.json')).toEqual({
      name: 'settings.yaml',
      extension: '.json',
      unknown: '.yaml',
    });
    const planned = planNewDataFile(state(), '', 'settings.yaml', '.json');
    expect(planned).toMatchObject({ ok: false });
  });

  it('Upload files…’s picker doesn’t offer it', () => {
    const offered = pickAccept().split(',');
    expect(offered).toContain('.json');
    expect(offered).not.toContain('.yaml');
    expect(offered).not.toContain('.yml');
  });
});
