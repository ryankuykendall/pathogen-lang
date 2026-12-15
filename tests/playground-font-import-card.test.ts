// @vitest-environment jsdom
//
// Font files, step 5f (note 110): a project's font files on the New Workspace
// page's import card, after its data files, with the "Aa"; each read in the
// font worker (here its fallback on the page), its details kept for its view
// and the pickers; and Upload files…'s picker offering font files (the door
// open since 5g).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { writeZip } from '../playground/services/zip.js';

const { createSpy, storeFontSpy, updateSpy, navSpy } = vi.hoisted(() => {
  (globalThis as { __PATHOGEN_API_BASE__?: string }).__PATHOGEN_API_BASE__ = 'http://localhost:8787';
  return { createSpy: vi.fn(), storeFontSpy: vi.fn(), updateSpy: vi.fn(), navSpy: vi.fn() };
});
vi.mock('../playground/services/api.js', () => ({
  workspaceApi: { get: vi.fn(), copy: vi.fn(), create: createSpy, storeFont: storeFontSpy, update: updateSpy },
}));
vi.mock('../playground/services/autosave.js', () => ({ autosave: { awaitPendingFlush: async () => undefined } }));
vi.mock('../playground/utils/router.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  navigateTo: navSpy,
}));

const RALEWAY_TTF = new Uint8Array(readFileSync(join(__dirname, '..', 'fonts', 'Raleway', 'Raleway-Bold.ttf')));
const encode = (text: string): Uint8Array => new TextEncoder().encode(text);
const text = (el: Element | null | undefined): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const row = (li: Element): string =>
  [...li.querySelectorAll('code, .badge-main, .kind, .new, .note')].map(text).join(' ');

beforeAll(async () => {
  (window as unknown as { PathogenLang: unknown }).PathogenLang = await import('../src');
});

afterEach(async () => {
  const { store } = await import('../playground/state/store.ts');
  store.update({ currentView: 'landing', routeQuery: {} });
  document.body.innerHTML = '';
});

describe('a project’s font files on the import card', () => {
  it('in the card’s tree, with the "Aa"; read on the way in, its details kept by hash', async () => {
    const { store } = await import('../playground/state/store.ts');
    await import('../playground/components/views/new-workspace-view.ts');
    store.update({ currentView: 'new-workspace', routeQuery: {} });
    const el = document.createElement('new-workspace-view');
    document.body.appendChild(el);
    const root = el.shadowRoot!;
    await vi.waitFor(() => expect(root.querySelector('form')).not.toBeNull());

    const zip = writeZip([
      { path: 'badge/main.pathogen', bytes: encode('@font "./fonts/Raleway-Bold.ttf" 700;\nM 0 0\n') },
      { path: 'badge/data/sizes.json', bytes: encode('[4]\n') },
      { path: 'badge/fonts/Raleway-Bold.ttf', bytes: RALEWAY_TTF },
    ]);
    const input = root.querySelector<HTMLInputElement>('.pick-zip')!;
    Object.defineProperty(input, 'files', { value: [new File([zip], 'badge.zip')], configurable: true });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(root.querySelectorAll('.project-files li').length).toBeGreaterThan(0));

    // The card's tree (modules-articles note 05): the font by its name under fonts/.
    expect([...root.querySelectorAll('.project-files li')].map(row)).toEqual([
      'data',
      'sizes.json data',
      'fonts',
      'Raleway-Bold.ttf font',
      'main.pathogen main',
      'pathogen.json new',
    ]);
    expect(root.querySelector('.project-files li.font')?.getAttribute('title')).toBe('fonts/Raleway-Bold.ttf');
    expect(root.querySelector('.project-files li.font path')?.getAttribute('d')).toBe('M3 19 8.5 5 14 19M5 14h7');

    // Created: the font stored, its details kept for its view and the pickers.
    const { sha256 } = await (await import('../src')).workspaceFileEntryForBytes(RALEWAY_TTF);
    createSpy.mockResolvedValue({ id: 'n1', slug: 'badge', files: { 'main.pathogen': { sha256: 'm' } } });
    storeFontSpy.mockResolvedValue({ sha256 });
    updateSpy.mockResolvedValue({});
    root.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.waitFor(() => expect(navSpy).toHaveBeenCalled());
    const stored = storeFontSpy.mock.calls as [string, Uint8Array][];
    expect(stored.map(([id, bytes]) => [id, bytes.byteLength])).toEqual([['n1', RALEWAY_TTF.byteLength]]);
    const kept = await (await import('../playground/services/font-details.js')).keptFontDetails(sha256);
    expect(kept?.ok && [kept.details.family, kept.details.weight]).toEqual(['Raleway', 700]);
  });
});

describe('Upload files…’s picker', () => {
  it('offers font files, after the .pathogen and data files, and its input says so', async () => {
    const { pickAccept } = await import('../playground/components/file-tree.ts');
    const accept = '.pathogen,.json,.geojson,.topojson,.fold,.yaml,.yml,.csv,.tsv,.svg,.ttf,.otf,.woff,.woff2';
    expect(pickAccept()).toBe(accept);
    const tree = document.createElement('file-tree');
    document.body.appendChild(tree);
    expect(tree.shadowRoot!.querySelector<HTMLInputElement>('input.pick-files')!.accept).toBe(accept);
  });
});
