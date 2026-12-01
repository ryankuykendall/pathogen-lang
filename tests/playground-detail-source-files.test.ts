// @vitest-environment jsdom
//
// The public page's View source with several files (2e step 6; mockup v12 P2 to P4;
// playground/utils/detail-source-files.ts and detail-source-mount.ts mountSourceFiles):
// - before source.json answers: the main's text (served with the page), the others
//   loading, a program with its icon and any other file plain, its kind unknown;
// - its answer: every file, each kind the engine's call, opening on the file open if
//   it's still there, else the main; a file the page didn't name (a re-approval since)
//   shows too;
// - a failed answer: the others say so, and Try again asks again.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { arrivedFiles, isServedSource, isSourceJson, waitingFiles } from '../playground/utils/detail-source-files.ts';
import { workspaceFileKind } from '../src';

import type { SourceFiles } from '../playground/components/shared/source-files.js';

const MAIN = 'import { gear } from "./parts/gears.pathogen";\ngear(4);\n';
const GEARS = 'module;\nexport fn gear(r) {\n  circle(0, 0, r);\n}\n';
const SIZES = 'circle(50, 50, 30);\n';
const ENGINE = {
  isModuleSource: (text: string) => text.startsWith('module;'),
  workspaceProjectFileText: (entryPoints: readonly string[]) => `{"entryPoints":${JSON.stringify(entryPoints)}}\n`,
};
const SERVED = {
  names: ['main.pathogen', 'parts/gears.pathogen', 'try-sizes.pathogen'],
  folders: [],
  entryPoints: ['main.pathogen', 'try-sizes.pathogen'],
  main: 'main.pathogen',
};
const SOURCE = {
  files: {
    'main.pathogen': { text: MAIN },
    'parts/gears.pathogen': { text: GEARS },
    'try-sizes.pathogen': { text: SIZES },
  },
  folders: [],
  entryPoints: ['main.pathogen', 'try-sizes.pathogen'],
};
const PJ = `{"entryPoints":["main.pathogen","try-sizes.pathogen"]}\n`;

describe('the files shown', () => {
  it('before the texts: the main, the others loading; a program’s kind from the list, any other plain', () => {
    expect(waitingFiles(SERVED, MAIN, ENGINE, 'loading')).toEqual({
      files: [
        { path: 'main.pathogen', text: MAIN, kind: 'program' },
        { path: 'parts/gears.pathogen', text: '', kind: 'file', pending: 'loading' },
        { path: 'try-sizes.pathogen', text: '', kind: 'program', pending: 'loading' },
        { path: 'pathogen.json', text: PJ, kind: 'project' },
      ],
      folders: [],
      main: 'main.pathogen',
      open: 'main.pathogen',
    });
    // Failed, the file open stays open.
    expect(waitingFiles(SERVED, MAIN, ENGINE, 'failed', 'parts/gears.pathogen').open).toBe('parts/gears.pathogen');
  });

  it('the first program listed isn’t held: the main badge and the text are on the first one held, before and after', () => {
    const served = { ...SERVED, entryPoints: ['gone.pathogen', 'main.pathogen'] };
    const before = waitingFiles(served, MAIN, ENGINE, 'loading');
    expect([before.main, before.open, before.files.find((f) => f.path === 'main.pathogen')?.text]).toEqual([
      'main.pathogen',
      'main.pathogen',
      MAIN,
    ]);
    const after = arrivedFiles({ ...SOURCE, entryPoints: ['gone.pathogen', 'main.pathogen'] }, ENGINE, null);
    expect([after.main, after.open]).toEqual(['main.pathogen', 'main.pathogen']);
  });

  it('the texts: every file, each kind the engine’s call, the file open kept, else the main', () => {
    const viewer = arrivedFiles(SOURCE, ENGINE, 'parts/gears.pathogen');
    expect(viewer.files.map((f) => [f.path, f.kind, f.text])).toEqual([
      ['main.pathogen', 'program', MAIN],
      ['parts/gears.pathogen', 'library', GEARS],
      ['try-sizes.pathogen', 'program', SIZES],
      ['pathogen.json', 'project', PJ],
    ]);
    expect(viewer.open).toBe('parts/gears.pathogen');
    expect(arrivedFiles(SOURCE, ENGINE, 'gone.pathogen').open).toBe('main.pathogen');
  });

  it('reads only what it can: the served data and source.json’s answer', () => {
    expect([isServedSource(SERVED), isServedSource({ ...SERVED, names: 'x' }), isServedSource(null)]).toEqual([
      true,
      false,
      false,
    ]);
    expect([
      isSourceJson(SOURCE),
      isSourceJson({ ...SOURCE, files: { 'a.pathogen': { size: 1 } } }),
      isSourceJson({ error: 'x' }),
      // Phase 3a: a data file left deferred, named by its hash.
      isSourceJson({ ...SOURCE, files: { 'data/b.json': { sha256: 'b', size: 9, deferred: true } } }),
      isSourceJson({ ...SOURCE, files: { 'data/b.json': { size: 9, deferred: true } } }),
      // Font files (decision 9): a font file withheld, its size only.
      isSourceJson({ ...SOURCE, files: { 'fonts/a.ttf': { size: 9, withheld: true } } }),
      isSourceJson({ ...SOURCE, files: { 'fonts/a.ttf': { withheld: true } } }),
    ]).toEqual([true, false, false, true, false, true, false]);
  });

  it('a data file (phase 3a): the braces before its text comes, and data after', () => {
    const engine = { ...ENGINE, workspaceFileKind };
    const served = { ...SERVED, names: [...SERVED.names, 'data/gears.json'] };
    expect(waitingFiles(served, MAIN, engine, 'loading').files.find((f) => f.path === 'data/gears.json')).toEqual({
      path: 'data/gears.json',
      text: '',
      kind: 'data',
      pending: 'loading',
    });
    const source = { ...SOURCE, files: { ...SOURCE.files, 'data/gears.json': { text: '[1]' } } };
    expect(arrivedFiles(source, engine, null).files.find((f) => f.path === 'data/gears.json')?.kind).toBe('data');
  });

  it('a font file (note 108, mockup v1 3a): its "Aa" before, then its name and size with the note that it stays with its owner', () => {
    const engine = { ...ENGINE, workspaceFileKind };
    const served = { ...SERVED, names: [...SERVED.names, 'fonts/Raleway-Bold.ttf'] };
    expect(
      waitingFiles(served, MAIN, engine, 'loading').files.find((f) => f.path === 'fonts/Raleway-Bold.ttf'),
    ).toEqual({
      path: 'fonts/Raleway-Bold.ttf',
      text: '',
      kind: 'font',
      pending: 'loading',
    });
    const source = {
      ...SOURCE,
      files: { ...SOURCE.files, 'fonts/Raleway-Bold.ttf': { size: 138_748, withheld: true } },
    };
    const viewer = arrivedFiles(source, engine, null);
    expect(viewer.files.find((f) => f.path === 'fonts/Raleway-Bold.ttf')).toEqual({
      path: 'fonts/Raleway-Bold.ttf',
      text: '',
      kind: 'font',
      size: 138_748,
      // Note 103's approved words.
      note: 'Font files stay with the workspace’s owner: many fonts’ licenses allow using them, but not handing them out. Open as new workspace leaves this file out, and its programs stop at their @font line until you add your own copy at the same path.',
    });
    expect(viewer.open).toBe('main.pathogen');
  });
});

describe('mountSourceFiles', () => {
  let answers: Response[];
  let asked: string[];

  beforeEach(() => {
    answers = [];
    asked = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        asked.push(url);
        return answers.shift() ?? new Response('{}', { status: 503 });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  async function mounted(served = SERVED, engine: object = ENGINE): Promise<SourceFiles> {
    const { mountSourceFiles } = await import('../playground/utils/detail-source-mount.ts');
    const details = document.createElement('details');
    const pre = document.createElement('pre');
    pre.className = 'detail-source-code';
    pre.textContent = MAIN;
    details.append(pre);
    document.body.append(details);
    // The highlight bundle the page serves, as the engine's calls.
    expect(
      await mountSourceFiles(pre, served, '/u/ada/gears/source.json', async () => engine, 'https://api.test'),
    ).toEqual({
      mounted: true,
    });
    return details.querySelector('.detail-source-files source-files') as SourceFiles;
  }

  const settle = async (): Promise<void> => {
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => {
        setTimeout(r, 0);
      });
    }
  };

  it('replaces the <pre> with the viewer, and fills it from source.json in one request', async () => {
    answers.push(new Response(JSON.stringify(SOURCE), { status: 200 }));
    const viewer = await mounted();
    await settle();
    expect(asked).toEqual(['/u/ada/gears/source.json']);
    expect(viewer.files.map((f) => [f.path, f.kind, f.pending ?? null])).toEqual([
      ['main.pathogen', 'program', null],
      ['parts/gears.pathogen', 'library', null],
      ['try-sizes.pathogen', 'program', null],
      ['pathogen.json', 'project', null],
    ]);
    expect(document.querySelector('pre')).toBeNull();
  });

  it('a failed request: the others say so; Try again asks again and fills them', async () => {
    answers.push(new Response('{}', { status: 503 }));
    const viewer = await mounted();
    await settle();
    expect(viewer.files.filter((f) => f.pending === 'failed').map((f) => f.path)).toEqual([
      'parts/gears.pathogen',
      'try-sizes.pathogen',
    ]);
    expect(viewer.files.find((f) => f.path === 'main.pathogen')?.text).toBe(MAIN);
    answers.push(new Response(JSON.stringify(SOURCE), { status: 200 }));
    viewer.dispatchEvent(new Event('source-files-retry', { bubbles: true, composed: true }));
    expect(viewer.files.filter((f) => f.pending === 'loading').length).toBe(2);
    await settle();
    expect([asked.length, viewer.files.some((f) => f.pending !== undefined)]).toEqual([2, false]);
  });

  it('without the highlight bundle it doesn’t mount: the main’s text stays, as without scripts', async () => {
    const { mountSourceFiles } = await import('../playground/utils/detail-source-mount.ts');
    const pre = document.createElement('pre');
    pre.textContent = MAIN;
    document.body.append(pre);
    const result = await mountSourceFiles(pre, SERVED, '/u/ada/gears/source.json', async () => {
      throw new Error('blocked');
    });
    expect([result.mounted, pre.isConnected, document.querySelector('source-files')]).toEqual([false, true, null]);
  });

  it('a re-approval since the page loaded: source.json’s files are the ones shown', async () => {
    const changed = {
      ...SOURCE,
      files: { ...SOURCE.files, 'parts/springs.pathogen': { text: 'module;\nexport const k = 2;\n' } },
    };
    answers.push(new Response(JSON.stringify(changed), { status: 200 }));
    const viewer = await mounted();
    await settle();
    expect(viewer.files.map((f) => f.path)).toContain('parts/springs.pathogen');
    expect(viewer.files.some((f) => f.pending !== undefined)).toBe(false);
  });

  // Phase 3a: a data file past the 2 MB of data source.json carries comes deferred.
  const DEFERRED = {
    ...SOURCE,
    workspaceId: 'w1',
    files: { ...SOURCE.files, 'data/big.json': { sha256: 'b1', size: 3, deferred: true } },
  };
  const withData = { ...SERVED, names: [...SERVED.names, 'data/big.json'] };

  it('a deferred data file is read from the API’s approval route, then shown with the rest, as data', async () => {
    answers.push(new Response(JSON.stringify(DEFERRED), { status: 200 }), new Response('[7]', { status: 200 }));
    const viewer = await mounted(withData, { ...ENGINE, workspaceFileKind });
    await settle();
    expect(asked).toEqual(['/u/ada/gears/source.json', 'https://api.test/approval-source/w1/file/b1']);
    expect(viewer.files.find((f) => f.path === 'data/big.json')).toEqual({
      path: 'data/big.json',
      text: '[7]',
      kind: 'data',
    });
    expect(viewer.files.some((f) => f.pending !== undefined)).toBe(false);
  });

  it('one that can’t be read fails the load, with Try again; so does a source.json that doesn’t name its workspace', async () => {
    answers.push(
      new Response(JSON.stringify(DEFERRED), { status: 200 }),
      new Response(JSON.stringify({ error: 'File not found' }), { status: 404 }),
    );
    const viewer = await mounted(withData, { ...ENGINE, workspaceFileKind });
    await settle();
    expect(viewer.files.filter((f) => f.pending === 'failed').map((f) => f.path)).toEqual([
      'parts/gears.pathogen',
      'try-sizes.pathogen',
      'data/big.json',
    ]);
    // A source.json cached from before it named its workspace: nothing to read the file from.
    answers.push(new Response(JSON.stringify({ ...DEFERRED, workspaceId: undefined }), { status: 200 }));
    viewer.dispatchEvent(new Event('source-files-retry', { bubbles: true, composed: true }));
    await settle();
    expect(asked.length).toBe(3);
    expect(viewer.files.filter((f) => f.pending === 'failed').length).toBe(3);
  });
});
