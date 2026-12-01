// @vitest-environment jsdom
//
// A blog sample's font files through Open in Playground (font files, note 110,
// step 5h; your answer to note 109's Q1, (b)): the mini workspace hands them
// over with the code; the New Workspace page fetches each from the blog,
// checks it as an upload is (the font worker's reading; its fallback here),
// and makes the workspace with it, stored and named by hash. One that can't
// be fetched or read is said in the toast, and its programs stop at their
// @font line.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { ToastDetail } from '../playground/components/shared/app-toast.js';
import type { createWorkspace as RealCreate } from '../playground/services/workspace-create.js';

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
        create: async () => ({ id: 'n1', slug: 'glyph-spine', files: { 'main.pathogen': { sha256: 'm' } } }),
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
const CODE = '@font "./fonts/Baumans-Regular.ttf";\ndefine ViewBox(0, 0, 520, 400);\n';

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
  vi.unstubAllGlobals();
  for (const spy of [createSpy, legacyCreateSpy, storeFontSpy, updateSpy, navSpy]) spy.mockReset();
});

describe('a sample’s font list', () => {
  it('only the blog’s own addresses; a list that isn’t one is none', async () => {
    const { sampleFontsOf, sampleFontsOfAttribute } = await import('../playground/utils/sample-fonts.js');
    const ok = { path: 'fonts/A.ttf', url: '/blog/samples/post9/fonts/A.ttf' };
    expect(sampleFontsOf([ok, { path: 'fonts/B.ttf', url: 'https://elsewhere.test/B.ttf' }, { path: 3 }])).toEqual([
      ok,
    ]);
    // Nothing that climbs out, no odd paths, font files only (the code review, step 5).
    expect(
      sampleFontsOf([
        { path: 'fonts/A.ttf', url: '/blog/../api/workspace' },
        { path: 'fonts/A.ttf', url: '/blog/samples//fonts/A.ttf' },
        { path: '../A.ttf', url: '/blog/samples/post9/A.ttf' },
        { path: '/fonts/A.ttf', url: '/blog/samples/post9/fonts/A.ttf' },
        { path: 'fonts/./A.ttf', url: '/blog/samples/post9/fonts/A.ttf' },
        { path: 'fonts/A.pathogen', url: '/blog/samples/post9/fonts/A.ttf' },
        { path: 'fonts/A b.ttf', url: '/blog/samples/post9/fonts/A.ttf' },
      ]),
    ).toEqual([]);
    expect(sampleFontsOf('nope')).toEqual([]);
    expect(sampleFontsOfAttribute(JSON.stringify([ok]))).toEqual([ok]);
    expect(sampleFontsOfAttribute('{not json')).toEqual([]);
  });

  it('the mini workspace hands its data-fonts over with the code (Open in Playground)', async () => {
    await import('../playground/components/blog/mini-workspace.ts');
    const el = document.createElement('mini-workspace');
    const fonts = [{ path: 'fonts/Baumans-Regular.ttf', url: '/blog/samples/post27/fonts/Baumans-Regular.ttf' }];
    el.setAttribute('data-fonts', JSON.stringify(fonts));
    el.innerHTML = `<code>${CODE}</code>`;
    document.body.appendChild(el);
    const open = vi.fn();
    vi.stubGlobal('open', open);
    (el as unknown as { _handlePlaygroundClick: (e: Event) => void })._handlePlaygroundClick(new Event('click'));
    const key = decodeURIComponent(String(open.mock.calls[0][0]).split('import=')[1]);
    const state = JSON.parse(localStorage.getItem(key)!) as { code: string; fonts: unknown };
    expect([state.code, state.fonts]).toEqual([CODE, fonts]);
  });
});

describe('the New Workspace page, from a sample with a font', () => {
  async function createFrom(
    fonts: { path: string; url: string }[],
    answers: Record<string, Response>,
  ): Promise<ToastDetail[]> {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => answers[url] ?? new Response('no', { status: 404 })),
    );
    const toasts: ToastDetail[] = [];
    document.addEventListener('show-toast', (e) => toasts.push((e as Event & { detail: ToastDetail }).detail));
    const key = `mw-import-${Math.random()}`;
    localStorage.setItem(key, JSON.stringify({ code: CODE, title: 'Glyph spine', desc: '', fonts }));
    const { store } = await import('../playground/state/store.ts');
    await import('../playground/components/views/new-workspace-view.ts');
    store.update({ currentView: 'new-workspace', routeQuery: { import: key } });
    const el = document.createElement('new-workspace-view');
    document.body.appendChild(el);
    const root = el.shadowRoot!;
    await vi.waitFor(() => expect(root.querySelector('form')).not.toBeNull());
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(navSpy).toHaveBeenCalled());
    return toasts;
  }

  it('fetches the font, checks it, and makes the workspace with it, stored by its hash', async () => {
    const { sha256 } = await (await import('../src')).workspaceFileEntryForBytes(BAUMANS);
    storeFontSpy.mockResolvedValue({ sha256 });
    updateSpy.mockResolvedValue({});
    const url = '/blog/samples/post27/fonts/Baumans-Regular.ttf';
    const toasts = await createFrom([{ path: 'fonts/Baumans-Regular.ttf', url }], {
      [url]: new Response(BAUMANS.slice(), { status: 200 }),
    });
    const body = createSpy.mock.calls[0][0] as {
      files: object;
      fonts: Record<string, { font: object }>;
      entryPoints: string[];
    };
    expect([
      body.files,
      Object.keys(body.fonts),
      body.fonts['fonts/Baumans-Regular.ttf'].font,
      body.entryPoints,
    ]).toEqual([
      { 'main.pathogen': { text: CODE } },
      ['fonts/Baumans-Regular.ttf'],
      { sha256, size: BAUMANS.byteLength },
      ['main.pathogen'],
    ]);
    expect((storeFontSpy.mock.calls as unknown as [string, Uint8Array][]).map(([id]) => id)).toEqual(['n1']);
    expect(legacyCreateSpy).not.toHaveBeenCalled();
    expect(toasts).toEqual([]);
  });

  it('a font that can’t be fetched, or isn’t one: the workspace is made without it, and the toast says why', async () => {
    legacyCreateSpy.mockResolvedValue({ id: 'n2', slug: 'glyph-spine' });
    const toasts = await createFrom(
      [
        { path: 'fonts/Baumans-Regular.ttf', url: '/blog/samples/post27/fonts/Baumans-Regular.ttf' },
        { path: 'fonts/Page.ttf', url: '/blog/samples/post27/fonts/Page.ttf' },
      ],
      {
        '/blog/samples/post27/fonts/Page.ttf': new Response('<!doctype html><title>Pathogen</title>', { status: 200 }),
      },
    );
    expect(legacyCreateSpy.mock.calls[0][0]).toMatchObject({ code: CODE });
    expect(toasts).toEqual([
      {
        type: 'success',
        title: 'Opened as your own workspace',
        message: 'Not added:',
        items: [
          'Baumans-Regular.ttf couldn’t be fetched, so it wasn’t added (HTTP 404). Programs that load it stop at their @font line.',
          'Page.ttf is not a font file: expected TrueType (.ttf), OpenType (.otf), WOFF or WOFF2 data.',
        ],
      },
    ]);
  });
});
