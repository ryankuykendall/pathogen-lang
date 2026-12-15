// @vitest-environment jsdom
//
// A blog sample with several files, on the page (modules-articles notes 02 and
// 03): the embed reads the files the blog build gave it, shows them in its code
// panel (the drawer, where the panel is narrow), and Open in Playground hands
// them to the New Workspace page, which lists them in the project card and
// makes the workspace with every one.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { SourceFiles } from '../playground/components/shared/source-files.js';
import type { createWorkspace as RealCreate } from '../playground/services/workspace-create.js';
import type { SampleProject } from '../playground/utils/sample-files.js';

const { createSpy, legacyCreateSpy, storeFontSpy, updateSpy, navSpy } = vi.hoisted(() => {
  (globalThis as { __PATHOGEN_API_BASE__?: string }).__PATHOGEN_API_BASE__ = 'http://localhost:8787';
  return { createSpy: vi.fn(), legacyCreateSpy: vi.fn(), storeFontSpy: vi.fn(), updateSpy: vi.fn(), navSpy: vi.fn() };
});
vi.mock('../playground/services/api.js', () => ({
  workspaceApi: { get: vi.fn(), copy: vi.fn(), create: legacyCreateSpy, storeFont: storeFontSpy, update: updateSpy },
}));
vi.mock('../playground/services/workspace-create.js', async (importOriginal) => {
  const real = await importOriginal<{ createWorkspace: typeof RealCreate }>();
  return {
    ...real,
    createWorkspace: async (body: Parameters<typeof RealCreate>[0]) => {
      createSpy(body);
      return real.createWorkspace(body, {
        create: async () => ({ id: 'n1', slug: 'gear-train', files: { 'main.pathogen': { sha256: 'm' } } }),
        storeFile: async () => ({ sha256: 'f' }),
        storeFont: storeFontSpy,
        update: updateSpy,
        delete: async () => ({}),
      });
    },
  };
});
vi.mock('../playground/services/autosave.js', () => ({ autosave: { awaitPendingFlush: async () => undefined } }));
vi.mock('../playground/utils/router.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  navigateTo: navSpy,
}));

const BAUMANS = new Uint8Array(readFileSync(join(__dirname, '..', 'fonts', 'Baumans', 'Baumans-Regular.ttf')));
const MAIN =
  '// Gear train: the kit draws, the table says where\nimport { gear } from "./parts/gears.pathogen";\nimport sizes from "./data/sizes.csv";\ndefine ViewBox(0, 0, 300, 110);\n';
const GEARS = 'module;\n\nexport fn gear(at, radius) {\n  circle(at.x, at.y, radius);\n}\n';
const SIZES = 'name,x,y,radius\ndrive,55,55,40\n';
const SAMPLE: SampleProject = {
  program: 'main.pathogen',
  main: 'main.pathogen',
  files: [
    { path: 'data/sizes.csv', text: SIZES, kind: 'data' },
    { path: 'main.pathogen', text: MAIN, kind: 'program' },
    { path: 'parts/gears.pathogen', text: GEARS, kind: 'library' },
  ],
  fonts: [],
  drawings: [],
};
const TRAIN = 'import { gear } from "../parts/gears.pathogen";\ndefine ViewBox(0, 0, 300, 110);\n';
const MAIN_SVG = '/blog/samples/post58/gear-train/main.svg';
const TRAIN_SVG = '/blog/samples/post58/gear-train/demos/train.svg';
/** Two programs, each with its drawing on the blog. */
const TWO_PROGRAMS: SampleProject = {
  ...SAMPLE,
  files: [...SAMPLE.files, { path: 'demos/train.pathogen', text: TRAIN, kind: 'program' }],
  drawings: [
    { program: 'demos/train.pathogen', url: TRAIN_SVG },
    { program: 'main.pathogen', url: MAIN_SVG },
  ],
};
const FONT_URL = '/blog/samples/post58/gear-train/fonts/Baumans-Regular.ttf';
const WITH_FONT: SampleProject = {
  ...SAMPLE,
  fonts: [{ path: 'fonts/Baumans-Regular.ttf', url: FONT_URL, size: BAUMANS.byteLength }],
};
/** The child as the blog build writes it (scripts/lib/sample-files.ts). */
const island = (sample: unknown): string =>
  `<script type="application/json" data-sample-files>${JSON.stringify(sample).replaceAll('<', `${String.fromCharCode(92)}u003c`)}</script>`;

beforeAll(async () => {
  (window as unknown as { PathogenLang: unknown }).PathogenLang = await import('../src');
  // jsdom has no matchMedia; the mini workspace's theme reads the OS preference on load.
  window.matchMedia ??= ((media: string) => ({
    matches: false,
    media,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

afterEach(async () => {
  const { store } = await import('../playground/state/store.ts');
  store.update({ currentView: 'landing', routeQuery: {} });
  document.body.innerHTML = '';
  localStorage.clear();
  vi.unstubAllGlobals();
  for (const spy of [createSpy, legacyCreateSpy, storeFontSpy, updateSpy, navSpy]) spy.mockReset();
});

describe('a sample’s files, checked', () => {
  it('a whole sample is taken as it is', async () => {
    const { sampleProjectOf, sampleProjectOfText } = await import('../playground/utils/sample-files.js');
    expect(sampleProjectOf(WITH_FONT)).toEqual(WITH_FONT);
    expect(sampleProjectOfText(JSON.stringify(SAMPLE))).toEqual(SAMPLE);
    expect(sampleProjectOf(TWO_PROGRAMS)).toEqual(TWO_PROGRAMS);
  });

  it('a sample from before drawings were sent has none, and is still a sample', async () => {
    const { sampleProjectOf } = await import('../playground/utils/sample-files.js');
    const { drawings: _none, ...older } = SAMPLE;
    expect(sampleProjectOf(older)).toEqual(SAMPLE);
  });

  it('one entry that doesn’t fit, and it isn’t a sample: half a project would open with imports that fail', async () => {
    const { sampleProjectOf, sampleProjectOfText } = await import('../playground/utils/sample-files.js');
    const file = (over: object): unknown => ({ ...SAMPLE, files: [...SAMPLE.files, over] });
    for (const bad of [
      null,
      'nope',
      [],
      { ...SAMPLE, files: 'nope' },
      // A path that climbs out, an absolute one, an odd one.
      file({ path: '../up.pathogen', text: '', kind: 'library' }),
      file({ path: '/top.pathogen', text: '', kind: 'library' }),
      file({ path: 'a b.pathogen', text: '', kind: 'library' }),
      // A kind the viewer doesn't take as text, and a text that isn't one.
      file({ path: 'x.ttf', text: '', kind: 'font' }),
      file({ path: 'x.pathogen', text: 3, kind: 'program' }),
      // The same path twice, in any letter case.
      file({ path: 'Main.pathogen', text: '', kind: 'program' }),
      // The program, or the main, isn't one of its programs.
      { ...SAMPLE, program: 'parts/gears.pathogen' },
      { ...SAMPLE, program: 'missing.pathogen' },
      { ...SAMPLE, main: 'data/sizes.csv' },
      // A font from somewhere else, one without a size, one at a text file's path.
      { ...SAMPLE, fonts: [{ path: 'fonts/A.ttf', url: 'https://elsewhere.test/A.ttf', size: 10 }] },
      { ...SAMPLE, fonts: [{ path: 'fonts/A.ttf', url: '/blog/samples/post58/fonts/A.ttf' }] },
      { ...SAMPLE, fonts: [{ path: 'fonts/A.ttf', url: '/blog/../api/x', size: 10 }] },
      // A drawing of a module, of a file that isn't there, of one program twice; one from
      // somewhere else, one that climbs out, one that isn't an .svg; a list that isn't one.
      { ...SAMPLE, drawings: [{ program: 'parts/gears.pathogen', url: MAIN_SVG }] },
      { ...SAMPLE, drawings: [{ program: 'missing.pathogen', url: MAIN_SVG }] },
      { ...SAMPLE, drawings: [{ program: 'main.pathogen', url: MAIN_SVG }, { program: 'main.pathogen', url: MAIN_SVG }] },
      { ...SAMPLE, drawings: [{ program: 'main.pathogen', url: 'https://elsewhere.test/main.svg' }] },
      { ...SAMPLE, drawings: [{ program: 'main.pathogen', url: '/blog/../api/main.svg' }] },
      { ...SAMPLE, drawings: [{ program: 'main.pathogen', url: '/blog/samples/post58/gear-train/main.html' }] },
      { ...SAMPLE, drawings: [{ program: 'main.pathogen' }] },
      { ...SAMPLE, drawings: 'nope' },
    ]) {
      expect(sampleProjectOf(bad), JSON.stringify(bad)).toBeNull();
    }
    expect([sampleProjectOfText('{not json'), sampleProjectOfText(null), sampleProjectOfText('')]).toEqual([
      null,
      null,
      null,
    ]);
  });
});

describe('the embed', () => {
  async function embed(children: string, attrs: Record<string, string> = {}): Promise<HTMLElement> {
    await import('../playground/components/blog/mini-workspace.ts');
    const el = document.createElement('mini-workspace');
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    el.innerHTML = children;
    document.body.appendChild(el);
    return el;
  }
  const viewerOf = (el: HTMLElement): SourceFiles => el.shadowRoot!.querySelector<SourceFiles>('source-files')!;
  const importState = (el: HTMLElement): Record<string, unknown> => {
    const open = vi.fn();
    vi.stubGlobal('open', open);
    (el as unknown as { _handlePlaygroundClick: (e: Event) => void })._handlePlaygroundClick(new Event('click'));
    const key = decodeURIComponent(String(open.mock.calls[0][0]).split('import=')[1]);
    return JSON.parse(localStorage.getItem(key)!) as Record<string, unknown>;
  };

  it('a sample with several files: the panel holds each one, open on the program that drew the picture; the ↗ shows', async () => {
    const el = await embed(`<code>${MAIN}</code>${island(WITH_FONT)}`, { 'code-open': '' });
    const viewer = viewerOf(el);
    expect(viewer.files.map((f) => [f.path, f.kind])).toEqual([
      ['data/sizes.csv', 'data'],
      ['main.pathogen', 'program'],
      ['parts/gears.pathogen', 'library'],
      ['fonts/Baumans-Regular.ttf', 'font'],
    ]);
    expect([viewer.open, viewer.shownText]).toEqual(['main.pathogen', MAIN]);
    // A font has no text: its place says its size and why.
    expect(viewer.files[3]).toMatchObject({ text: '', size: BAUMANS.byteLength });
    expect(el.shadowRoot!.querySelector<HTMLElement>('.playground-link')!.hidden).toBe(false);
  });

  it('its narrow panel’s files are a drawer over the code, for one file or several', async () => {
    const several = await embed(`<code>${MAIN}</code>${island(SAMPLE)}`);
    const one = await embed(`<code>${MAIN}</code>`);
    expect([viewerOf(several).picker, viewerOf(one).picker]).toEqual(['drawer', 'drawer']);
    const viewer = viewerOf(several);
    viewer.narrow = true;
    viewer.shadowRoot!.querySelector<HTMLElement>('.menu')!.click();
    expect([
      viewer.shadowRoot!.querySelector('.root')!.classList.contains('open'),
      viewer.shadowRoot!.querySelector('.sheet'),
    ]).toEqual([true, null]);
  });

  it('Open in Playground carries every file, with the title and the caption', async () => {
    const el = await embed(`<code>${MAIN}</code>${island(WITH_FONT)}`, { caption: 'Three gears from one table.' });
    const state = importState(el);
    expect([state.title, state.desc, state.code, state.project]).toEqual([
      'Gear train: the kit draws, the table says where',
      'Three gears from one table.',
      MAIN,
      WITH_FONT,
    ]);
  });

  it('a child that isn’t a whole sample is no sample: the panel shows the code, and only the code is carried', async () => {
    const el = await embed(`<code>${MAIN}</code>${island({ ...SAMPLE, program: 'missing.pathogen' })}`);
    expect(viewerOf(el).files.map((f) => f.path)).toEqual(['main.pathogen']);
    expect('project' in importState(el)).toBe(false);
  });

  describe('a sample with several programs', () => {
    /** The blog, serving each drawing when its request is let through; `asked` is every address fetched, in order. */
    /** A drawing that names where it came from, with its own colour variable and its own layer for the inspector. */
    const drawing = (url: string): string => {
      const name = url.endsWith('/train.svg') ? 'train' : 'main';
      // The colour type is written as XML has it, so the drawing parses.
      return `<svg xmlns="http://www.w3.org/2000/svg" data-of="${url}"><style>@property --${name}-ink { syntax: "&lt;color&gt;"; inherits: true; initial-value: #112233; }</style><script id="pathogen-metadata">{"layers":[{"name":"${name}"}]}</script></svg>`;
    };
    function blog(): { asked: string[]; serve: (url: string) => Promise<void>; fail: (url: string) => Promise<void> } {
      const asked: string[] = [];
      const waiting = new Map<string, (r: { ok: boolean; text: () => Promise<string> }) => void>();
      vi.stubGlobal('fetch', (url: string) => {
        asked.push(url);
        return new Promise((resolve) => waiting.set(url, resolve));
      });
      const answer = async (url: string, ok: boolean): Promise<void> => {
        waiting.get(url)!({ ok, text: async () => drawing(url) });
        // The fetch, its text, then the embed's own step.
        for (let i = 0; i < 4; i++) await Promise.resolve();
      };
      return { asked, serve: (url) => answer(url, true), fail: (url) => answer(url, false) };
    }
    const openInPanel = (el: HTMLElement, path: string): void => {
      viewerOf(el).dispatchEvent(new CustomEvent('source-file-open', { detail: { path }, bubbles: true, composed: true }));
    };
    const shown = (el: HTMLElement): string => (el as unknown as { _svgContent: string })._svgContent;
    const children = `<code>${MAIN}</code><img src="${MAIN_SVG}">${island(TWO_PROGRAMS)}`;

    it('opening another program in the panel shows that program’s drawing; opening the first again shows its own', async () => {
      const served = blog();
      const el = await embed(children, { 'code-open': '' });
      await served.serve(MAIN_SVG);
      expect(shown(el)).toContain(`data-of="${MAIN_SVG}"`);

      openInPanel(el, 'demos/train.pathogen');
      await served.serve(TRAIN_SVG);
      expect(shown(el)).toContain(`data-of="${TRAIN_SVG}"`);

      openInPanel(el, 'main.pathogen');
      await served.serve(MAIN_SVG);
      expect(shown(el)).toContain(`data-of="${MAIN_SVG}"`);
      expect(served.asked).toEqual([MAIN_SVG, TRAIN_SVG, MAIN_SVG]);
    });

    it('a module or a data file leaves the preview on the last program shown, and so does the program already shown', async () => {
      const served = blog();
      const el = await embed(children, { 'code-open': '' });
      await served.serve(MAIN_SVG);
      for (const path of ['parts/gears.pathogen', 'data/sizes.csv', 'main.pathogen']) openInPanel(el, path);
      expect(served.asked).toEqual([MAIN_SVG]);

      openInPanel(el, 'demos/train.pathogen');
      await served.serve(TRAIN_SVG);
      openInPanel(el, 'parts/gears.pathogen');
      openInPanel(el, 'demos/train.pathogen');
      expect(served.asked).toEqual([MAIN_SVG, TRAIN_SVG]);
      expect(shown(el)).toContain(`data-of="${TRAIN_SVG}"`);
    });

    it('a drawing that comes back after the reader went back to the program shown is dropped', async () => {
      const served = blog();
      const el = await embed(children, { 'code-open': '' });
      await served.serve(MAIN_SVG);
      openInPanel(el, 'demos/train.pathogen');
      // Back on main, which the preview still shows: nothing new is asked for.
      openInPanel(el, 'main.pathogen');
      await served.serve(TRAIN_SVG);
      expect(served.asked).toEqual([MAIN_SVG, TRAIN_SVG]);
      expect(shown(el)).toContain(`data-of="${MAIN_SVG}"`);
      // And the train can still be opened after that.
      openInPanel(el, 'demos/train.pathogen');
      await served.serve(TRAIN_SVG);
      expect(shown(el)).toContain(`data-of="${TRAIN_SVG}"`);
    });

    it('a drawing the blog doesn’t serve leaves the preview as it was, and is asked for again when the program is opened again', async () => {
      const served = blog();
      const el = await embed(children, { 'code-open': '' });
      await served.serve(MAIN_SVG);
      openInPanel(el, 'demos/train.pathogen');
      await served.fail(TRAIN_SVG);
      expect(shown(el)).toContain(`data-of="${MAIN_SVG}"`);

      openInPanel(el, 'parts/gears.pathogen');
      openInPanel(el, 'demos/train.pathogen');
      await served.serve(TRAIN_SVG);
      expect(served.asked).toEqual([MAIN_SVG, TRAIN_SVG, TRAIN_SVG]);
      expect(shown(el)).toContain(`data-of="${TRAIN_SVG}"`);
    });

    it('the colour chips and the inspector’s layers are the shown drawing’s, not the last one’s', async () => {
      const served = blog();
      const el = await embed(children, { 'code-open': '' });
      await served.serve(MAIN_SVG);
      const chips = (): string[] =>
        [...el.shadowRoot!.querySelectorAll<HTMLElement>('#chip-group [data-var]')].map((c) => c.dataset.var!);
      const layers = (): unknown =>
        (el as unknown as { _inspectorMetadata: { layers: { name: string }[] } | null })._inspectorMetadata?.layers;
      expect([chips(), layers()]).toEqual([['--main-ink'], [{ name: 'main' }]]);

      openInPanel(el, 'demos/train.pathogen');
      await served.serve(TRAIN_SVG);
      expect([chips(), layers()]).toEqual([['--train-ink'], [{ name: 'train' }]]);
    });

    it('Open in Playground still carries the sample as it was given, whatever the preview shows', async () => {
      const served = blog();
      const el = await embed(children, { 'code-open': '' });
      await served.serve(MAIN_SVG);
      openInPanel(el, 'demos/train.pathogen');
      await served.serve(TRAIN_SVG);
      const state = importState(el);
      expect([state.code, state.project]).toEqual([MAIN, TWO_PROGRAMS]);
    });

    it('a host’s own files have one picture: opening a file never asks the blog for another', async () => {
      const served = blog();
      const el = (await embed(children, { 'code-open': '' })) as HTMLElement & { sourceFiles: unknown };
      await served.serve(MAIN_SVG);
      el.sourceFiles = {
        files: [
          { path: 'main.pathogen', text: MAIN, kind: 'program' },
          { path: 'demos/train.pathogen', text: TRAIN, kind: 'program' },
        ],
        folders: ['demos'],
        main: 'main.pathogen',
        open: 'main.pathogen',
      };
      openInPanel(el, 'demos/train.pathogen');
      expect(served.asked).toEqual([MAIN_SVG]);
    });
  });

  it('a host’s own files (a snapshot’s) win over a sample’s, and are never carried', async () => {
    const el = (await embed(`<code>${MAIN}</code>${island(SAMPLE)}`)) as HTMLElement & { sourceFiles: unknown };
    el.sourceFiles = {
      files: [{ path: 'main.pathogen', text: 'circle(0, 0, 2);\n', kind: 'program' }],
      folders: ['spare'],
      main: 'main.pathogen',
      open: 'main.pathogen',
    };
    expect(viewerOf(el).files.map((f) => f.text)).toEqual(['circle(0, 0, 2);\n']);
    expect('project' in importState(el)).toBe(false);
    // Given back: the sample's own files again.
    el.sourceFiles = null;
    expect(viewerOf(el).files).toHaveLength(3);
  });
});

describe('the New Workspace page, from a sample with several files', () => {
  async function open(project: unknown, answers: Record<string, Response> = {}): Promise<ShadowRoot> {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => answers[url] ?? new Response('no', { status: 404 })),
    );
    const key = `mw-import-${Math.random()}`;
    localStorage.setItem(
      key,
      JSON.stringify({
        code: MAIN,
        title: 'Gear train: the kit draws, the table says where',
        desc: 'Three gears from one table.',
        project,
      }),
    );
    const { store } = await import('../playground/state/store.ts');
    await import('../playground/components/views/new-workspace-view.ts');
    store.update({ currentView: 'new-workspace', routeQuery: { import: key } });
    const el = document.createElement('new-workspace-view');
    document.body.appendChild(el);
    const root = el.shadowRoot!;
    await vi.waitFor(() => {
      const what = root.querySelector('.project-head .what')?.textContent;
      expect(what && what !== 'Reading…').toBeTruthy();
    });
    return root;
  }
  const text = (node: Element | null): string => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const rows = (root: ShadowRoot): string[] => [...root.querySelectorAll('.project-files li')].map((li) => text(li));
  /** The font's row in the card's tree: what it shows, and its whole path. */
  const fontRow = (root: ShadowRoot): (string | null)[] => {
    const li = root.querySelector('.project-files li.font');
    return [text(li), li?.getAttribute('title') ?? null];
  };
  const create = async (root: ShadowRoot): Promise<void> => {
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(navSpy).toHaveBeenCalled());
  };

  it('lists the sample’s files in the project card, worded for a sample, before anything is made', async () => {
    const root = await open(SAMPLE);
    expect([text(root.querySelector('.subtitle')), text(root.querySelector('.import-section h2'))]).toEqual([
      'Create a workspace from a blog sample',
      'From the blog',
    ]);
    expect([text(root.querySelector('.project-head b')), text(root.querySelector('.project-head .what'))]).toEqual([
      'Gear train: the kit draws, the table says where',
      '3 files in 2 folders',
    ]);
    // The card's tree, as a folder's or a .zip's (modules-articles note 05).
    expect(rows(root)).toEqual([
      'data',
      'sizes.csvdata',
      'parts',
      'gears.pathogenmodule',
      'main.pathogenmain',
      'pathogen.jsonnew',
    ]);
    expect(text(root.querySelector('.project-foot'))).toMatch(
      /^This sample has no pathogen\.json, so the workspace writes one\. main\.pathogen is the main:/,
    );
    // No other pick in a sample's place, and no template to start from.
    expect([root.querySelector('[data-project="again"]'), root.querySelector('#template')]).toEqual([null, null]);
    expect((root.querySelector('#name') as HTMLInputElement).value).toBe(
      'Gear train: the kit draws, the table says where',
    );
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('Create Workspace makes it with every file, the main first', async () => {
    const root = await open(SAMPLE);
    await create(root);
    const body = createSpy.mock.calls[0][0] as { files: object; entryPoints: string[]; folders: string[]; name: string };
    expect([body.files, body.entryPoints, body.folders, body.name]).toEqual([
      {
        'data/sizes.csv': { text: SIZES },
        'main.pathogen': { text: MAIN },
        'parts/gears.pathogen': { text: GEARS },
      },
      ['main.pathogen'],
      [],
      'Gear train: the kit draws, the table says where',
    ]);
    expect(legacyCreateSpy).not.toHaveBeenCalled();
  });

  it('a font file is fetched from the blog, checked, and stored with the workspace', async () => {
    const { sha256 } = await (await import('../src')).workspaceFileEntryForBytes(BAUMANS);
    storeFontSpy.mockResolvedValue({ sha256 });
    updateSpy.mockResolvedValue({});
    const root = await open(WITH_FONT, { [FONT_URL]: new Response(BAUMANS.slice(), { status: 200 }) });
    expect(fontRow(root)).toEqual(['Baumans-Regular.ttffont', 'fonts/Baumans-Regular.ttf']);
    await create(root);
    const body = createSpy.mock.calls[0][0] as { fonts: Record<string, { font: object }> };
    expect(body.fonts['fonts/Baumans-Regular.ttf'].font).toEqual({ sha256, size: BAUMANS.byteLength });
  });

  it('a font the blog doesn’t serve is left out, and the page says so before Create', async () => {
    const root = await open(WITH_FONT);
    expect(rows(root).some((row) => row.includes('Baumans'))).toBe(false);
    expect(text(root.querySelector('.left-out'))).toContain('fonts/Baumans-Regular.ttf couldn’t be read.');
    // The texts still come in.
    expect(rows(root)).toContain('main.pathogenmain');
  });

  /** The page opened on a note left under `key`, without waiting for anything. */
  async function mountWith(key: string, state: unknown): Promise<ShadowRoot> {
    localStorage.setItem(key, JSON.stringify(state));
    const { store } = await import('../playground/state/store.ts');
    await import('../playground/components/views/new-workspace-view.ts');
    store.update({ currentView: 'new-workspace', routeQuery: { import: key } });
    const el = document.createElement('new-workspace-view');
    document.body.appendChild(el);
    return el.shadowRoot!;
  }
  const submit = (root: ShadowRoot): void => {
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
  };

  it('a note whose sample isn’t whole adds nothing and says so: never its program alone, with imports that fail', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const root = await mountWith('mw-import-partial', {
      code: MAIN,
      title: 'Gear train',
      desc: '',
      project: { files: 'x' },
    });
    await vi.waitFor(() => expect(root.querySelector('.refused')).not.toBeNull());
    expect([text(root.querySelector('.import-section h2')), text(root.querySelector('.refused'))]).toEqual([
      'From the blog',
      'This sample couldn’t be read, so nothing was added. Go back to the post and open it again.',
    ]);
    // Create is off: no workspace, of any kind.
    submit(root);
    await new Promise((r) => setTimeout(r, 20));
    expect([createSpy.mock.calls.length, legacyCreateSpy.mock.calls.length, navSpy.mock.calls.length]).toEqual([0, 0, 0]);
  });

  it('a one-file sample’s note, with no project, still opens its code alone', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const root = await mountWith('mw-import-one', { code: MAIN, title: 'Gear train', desc: '' });
    await vi.waitFor(() => expect(root.querySelector('form')).not.toBeNull());
    expect([text(root.querySelector('.subtitle')), root.querySelector('.import-section')]).toEqual([
      'Create a workspace from imported code',
      null,
    ]);
    legacyCreateSpy.mockResolvedValue({ id: 'n2', slug: 'gear-train' });
    await create(root);
    expect(legacyCreateSpy.mock.calls[0][0]).toMatchObject({ code: MAIN });
  });

  it('only a note Open in Playground left is read: a link can’t name another key, or have it removed', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const root = await mountWith('pathogen-theme', { code: MAIN, title: 'Not a note', desc: '', project: SAMPLE });
    await vi.waitFor(() => expect(root.querySelector('form')).not.toBeNull());
    expect([text(root.querySelector('.subtitle')), (root.querySelector('#name') as HTMLInputElement).value]).toEqual([
      'Create a new workspace to start building SVG paths',
      '',
    ]);
    window.dispatchEvent(new Event('beforeunload'));
    expect(localStorage.getItem('pathogen-theme')).not.toBeNull();
  });

  it('a title that isn’t text is no title, and the page still shows the sample', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const root = await mountWith('mw-import-odd-title', { code: MAIN, title: { toString: 1 }, desc: 7, project: SAMPLE });
    await vi.waitFor(() => expect(text(root.querySelector('.project-head .what'))).toBe('3 files in 2 folders'));
    expect([text(root.querySelector('.project-head b')), (root.querySelector('#description') as HTMLTextAreaElement).value]).toEqual([
      'Blog sample',
      '',
    ]);
  });

  it('the page left while a font was still coming: back on it, the sample is there, not “Reading…” for good', async () => {
    let answer: (response: Response) => void = () => undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Promise<Response>((resolve) => {
            answer = resolve;
          }),
      ),
    );
    const root = await mountWith('mw-import-slow', { code: MAIN, title: 'Gear train', desc: '', project: WITH_FONT });
    await vi.waitFor(() => expect(text(root.querySelector('.project-head .what'))).toBe('Reading…'));
    const { store } = await import('../playground/state/store.ts');
    store.update({ currentView: 'landing', routeQuery: {} });
    answer(new Response(BAUMANS.slice(), { status: 200 }));
    await vi.waitFor(() => expect(text(root.querySelector('.project-head .what'))).toBe('4 files in 3 folders'));
    store.update({ currentView: 'new-workspace', routeQuery: { import: 'mw-import-slow' } });
    expect(fontRow(root)).toEqual(['Baumans-Regular.ttffont', 'fonts/Baumans-Regular.ttf']);
    expect(text(root.querySelector('.import-section h2'))).toBe('From the blog');
  });
});
