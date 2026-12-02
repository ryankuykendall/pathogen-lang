// @vitest-environment jsdom
//
// The font view (font files, step 5b; note 110; mockup v1 1a): a font file,
// opened, read-only. What it says before its details come, with them, with a
// problem or a failed read; the lines to copy, with the weight the file gives
// itself; the file-name rule; the sample set in a face of its own name, which
// leaves the page when the view does.

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { FontFileViewModel } from '../playground/components/font-file-view.js';

beforeAll(async () => {
  await import('../playground/components/font-file-view.js');
});

const RALEWAY = {
  kind: 'ttf' as const,
  family: 'Raleway',
  style: 'Bold',
  weight: 700,
  characterCount: 936,
  scripts: [
    { name: 'Latin', count: 646 },
    { name: 'Cyrillic', count: 230 },
    { name: 'Greek', count: 3 },
  ],
  version: '4.026',
  licenseUrl: 'http://scripts.sil.org/OFL',
};
const model = (over: Partial<FontFileViewModel> = {}): FontFileViewModel => ({
  path: 'fonts/Raleway-Bold.ttf',
  size: 138_748,
  sha256: '0123456789ab'.padEnd(64, 'f'),
  details: { ok: true, details: RALEWAY },
  readError: null,
  bytes: null,
  ...over,
});

function shown(view: FontFileViewModel): { el: HTMLElement; text: string; root: ShadowRoot } {
  const el = document.createElement('font-file-view');
  document.body.appendChild(el);
  el.view = view;
  const root = el.shadowRoot!;
  return { el, root, text: (root.textContent ?? '').replace(/\s+/g, ' ').trim() };
}

afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('the font view', () => {
  it('Raleway Bold, as mockup 1a: its kind and size, the lines to copy, the rule, its details', () => {
    const { text, root } = shown(model());
    expect(text).toContain('TrueType font · 139 KB · can’t be edited');
    const codes = [...root.querySelectorAll('.copyrow code')].map((c) => c.textContent);
    expect(codes).toEqual(['@font "./fonts/Raleway-Bold.ttf" 700;', 'font-family: Raleway-Bold; font-weight: 700;']);
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('button[data-copy]')];
    expect(buttons.map((b) => [b.dataset.copy, b.title])).toEqual([
      [codes[0], 'Copy the @font line'],
      [codes[1], 'Copy the style'],
    ]);
    expect(text).toContain(
      'Styles name a font file by the file’s name, Raleway-Bold, not by the font’s own name, Raleway: font-family: Raleway would use Raleway from Google Fonts instead.',
    );
    const rows = [...root.querySelectorAll('dt')].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]);
    expect(rows).toEqual([
      ['Family', 'Raleway'],
      ['Style', 'Bold, weight 700'],
      ['Characters', '936: Latin, Cyrillic, Greek'],
      ['Version', '4.026'],
      ['License', 'scripts.sil.org/OFL'],
    ]);
    expect(root.querySelector('a')?.getAttribute('href')).toBe('http://scripts.sil.org/OFL');
  });

  it('a file named with a dot or a leading digit: the style to copy has its name in quotes (note 110, Question 2)', async () => {
    vi.stubGlobal('PathogenLang', await import('../src'));
    const styles = ['fonts/Inter.var.ttf', 'fonts/3D-Font.ttf', 'fonts/Raleway-Bold.ttf'].map((path) => {
      const { root } = shown(model({ path }));
      return root.querySelectorAll('.copyrow code')[1].textContent;
    });
    expect(styles).toEqual([
      "font-family: 'Inter.var'; font-weight: 700;",
      "font-family: '3D-Font'; font-weight: 700;",
      'font-family: Raleway-Bold; font-weight: 700;',
    ]);
  });

  it('a copy button copies its line, and says so for a moment', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const { root } = shown(model());
    const button = root.querySelector<HTMLButtonElement>('button[data-copy]')!;
    button.click();
    await vi.waitFor(() => expect(button.title).toBe('Copied'));
    expect(writeText).toHaveBeenCalledWith('@font "./fonts/Raleway-Bold.ttf" 700;');
    expect(button.classList.contains('copied')).toBe(true);
  });

  it('before its details come: the kind its extension says, and that it’s being read', () => {
    const { text, root } = shown(model({ path: 'fonts/Inter.woff2', details: null }));
    expect(text).toContain('WOFF2 font · 139 KB · can’t be edited');
    expect(text).toContain('Reading the font…');
    expect(root.querySelectorAll('.copyrow')).toHaveLength(0);
  });

  it('its own name is the file’s: the rule says the file’s name only; a font Google doesn’t serve shows another font', () => {
    expect(shown(model({ path: 'fonts/Raleway.ttf' })).text).toContain(
      'Styles name a font file by the file’s name, Raleway.',
    );
    const other = { ...RALEWAY, family: 'Acme Display' };
    expect(shown(model({ path: 'fonts/Acme-Bold.otf', details: { ok: true, details: other } })).text).toContain(
      'not by the font’s own name, Acme Display: font-family: Acme Display would show another font instead.',
    );
  });

  it('more than three scripts: the first three, then how many more; none: the count alone', async () => {
    const { charactersLine } = await import('../playground/components/font-file-view.js');
    const seven = ['Latin', 'Cyrillic', 'Greek', 'Devanagari', 'Coptic', 'Glagolitic', 'Armenian'].map((name) => ({
      name,
    }));
    expect(charactersLine(3741, seven)).toBe('3,741: Latin, Cyrillic, Greek, and 4 more');
    expect(charactersLine(212, [])).toBe('212');
  });

  it('a read that failed, and a file the loader refuses, say why', () => {
    expect(shown(model({ details: null, readError: 'File not found' })).text).toContain(
      'Couldn’t read Raleway-Bold.ttf: File not found. Try opening it again.',
    );
    const damaged = shown(
      model({ details: { ok: false, problem: 'is damaged or incomplete: its tables run past the end of the file.' } }),
    );
    expect(damaged.text).toContain(
      'Raleway-Bold.ttf is damaged or incomplete: its tables run past the end of the file.',
    );
    expect(damaged.root.querySelectorAll('.copyrow')).toHaveLength(0);
  });
});

describe('the sample’s face', () => {
  class FakeFontFace {
    static fail = false;

    status = 'unloaded';

    constructor(
      readonly family: string,
      readonly source: unknown,
    ) {}

    async load(): Promise<this> {
      if (FakeFontFace.fail) throw new Error('bad font data');
      this.status = 'loaded';
      return this;
    }
  }
  const fonts = new Set<FakeFontFace>();
  const fake = (): void => {
    FakeFontFace.fail = false;
    fonts.clear();
    vi.stubGlobal('FontFace', FakeFontFace);
    Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
  };

  it('a face of its own name, not the font’s, shown once loaded, and gone with the view', async () => {
    fake();
    const bytes = new Uint8Array([0, 1, 0, 0]);
    const { el, root } = shown(model({ bytes }));
    expect([...fonts].map((f) => [f.family, f.source])).toEqual([['pathogen-font-view-0123456789ab', bytes]]);
    expect(root.querySelector('.sample')?.getAttribute('style')).toContain(
      "font-family: 'pathogen-font-view-0123456789ab'",
    );
    await vi.waitFor(() => expect(root.querySelector('.sample')?.classList.contains('reading')).toBe(false));
    el.remove();
    expect(fonts.size).toBe(0);
  });

  it('hidden (its pane shows a program), its face leaves the page; shown, it comes back from the same bytes (the code review, step 5)', async () => {
    fake();
    const bytes = new Uint8Array([0, 1, 0, 0]);
    const { el, root } = shown(model({ bytes }));
    expect(fonts.size).toBe(1);
    el.hidden = true;
    expect([fonts.size, (el as HTMLElement & { view: FontFileViewModel | null }).view?.bytes]).toEqual([0, bytes]);
    // A model set while hidden adds no face either.
    (el as HTMLElement & { view: FontFileViewModel | null }).view = model({ bytes, sha256: 'f'.repeat(64) });
    expect(fonts.size).toBe(0);
    el.hidden = false;
    expect([...fonts].map((f) => [f.family, f.source])).toEqual([['pathogen-font-view-ffffffffffff', bytes]]);
    await vi.waitFor(() => expect(root.querySelector('.sample')?.classList.contains('reading')).toBe(false));
  });

  it('a face the browser can’t use: the sample shows in another font, the details stay', async () => {
    fake();
    FakeFontFace.fail = true;
    const { root } = shown(model({ bytes: new Uint8Array([0, 1, 0, 0]) }));
    await vi.waitFor(() => expect(root.querySelector('.sample')?.classList.contains('reading')).toBe(false));
    expect(fonts.size).toBe(0);
    expect(root.querySelectorAll('dt')).toHaveLength(5);
  });
});
