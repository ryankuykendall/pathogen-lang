// @vitest-environment jsdom
// A blog sample's font files, for the text in its drawing
// (playground/utils/sample-text-fonts.ts, and the embed that uses it).
//
// An SVG names a font without carrying it. A sample that sets a text layer in its
// own font file would show another font in a post, so the embed gives its preview
// the file as an @font-face rule: only a file the drawing's text names, fetched
// once, and asked for again if it didn't come.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { SampleProject } from '../playground/utils/sample-files.js';

vi.hoisted(() => {
  (globalThis as { __PATHOGEN_API_BASE__?: string }).__PATHOGEN_API_BASE__ = 'http://localhost:8787';
});
vi.mock('../playground/services/api.js', () => ({ workspaceApi: {} }));

const BAUMANS = new Uint8Array(readFileSync(join(__dirname, '..', 'fonts', 'Baumans', 'Baumans-Regular.ttf')));
const FONT_URL = '/blog/samples/post62/02-font-file/fonts/Baumans-Regular.ttf';
const FONT = { path: 'fonts/Baumans-Regular.ttf', url: FONT_URL };

const svgOf = (inner: string): Element =>
  new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${inner}</svg>`, 'image/svg+xml').documentElement;

describe('the family a font file gives its styles', () => {
  it('is the file’s name without its extension, whatever folder it is in', async () => {
    const { fontFileFamily } = await import('../playground/utils/sample-text-fonts.ts');
    expect([
      fontFileFamily('fonts/Baumans-Regular.ttf'),
      fontFileFamily('Raleway-Bold.otf'),
      fontFileFamily('type/display/Inter.var.woff2'),
      fontFileFamily('fonts/3D-Font.ttf'),
    ]).toEqual(['Baumans-Regular', 'Raleway-Bold', 'Inter.var', '3D-Font']);
  });
});

describe('the font files a drawing’s text names', () => {
  const OTHER = { path: 'fonts/Raleway-Bold.ttf', url: '/blog/samples/post62/x/fonts/Raleway-Bold.ttf' };

  it('a font-family attribute names one, on the text or on a group above it, in any letter case', async () => {
    const { fontsNamedIn } = await import('../playground/utils/sample-text-fonts.ts');
    expect(fontsNamedIn(svgOf('<text font-family="Baumans-Regular">OPEN</text>'), [FONT, OTHER])).toEqual([FONT]);
    expect(fontsNamedIn(svgOf('<g font-family="baumans-regular"><text>OPEN</text></g>'), [OTHER, FONT])).toEqual([FONT]);
  });

  it('a style attribute names one too, and a quoted name with a dot is read whole', async () => {
    const { fontsNamedIn } = await import('../playground/utils/sample-text-fonts.ts');
    const dotted = { path: 'fonts/Inter.var.woff2', url: '/blog/samples/post62/x/fonts/Inter.var.woff2' };
    expect(fontsNamedIn(svgOf(`<text style="fill: red; font-family: 'Inter.var', sans-serif">a</text>`), [FONT, dotted])).toEqual([
      dotted,
    ]);
  });

  it('letters drawn as paths name none, and neither does text in the font’s own name', async () => {
    const { fontsNamedIn } = await import('../playground/utils/sample-text-fonts.ts');
    expect(fontsNamedIn(svgOf('<path d="M 0 0 L 10 10"/>'), [FONT])).toEqual([]);
    // The file's name is the family (docs/workspace-files.md); "Baumans" is another font.
    expect(fontsNamedIn(svgOf('<text font-family="Baumans">OPEN</text>'), [FONT])).toEqual([]);
    expect(fontsNamedIn(svgOf('<text font-family="Baumans-Regular">OPEN</text>'), [])).toEqual([]);
  });
});

describe('a font file as an @font-face rule', () => {
  const serving = (bytes: Uint8Array, ok = true): typeof fetch =>
    (async () => ({ ok, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) })) as unknown as typeof fetch;

  it('names the file’s family, covers every weight, and carries the file’s own bytes as data', async () => {
    const { sampleFontFaceRule } = await import('../playground/utils/sample-text-fonts.ts');
    const rule = await sampleFontFaceRule(FONT, serving(BAUMANS));
    expect(rule).toContain('font-family: "Baumans-Regular";');
    // No bold is imitated: a font file is a family of its own at any weight.
    expect(rule).toContain('font-weight: 1 1000;');
    const data = /src: url\("data:font\/ttf;base64,([A-Za-z0-9+/=]+)"\) format\("truetype"\);/.exec(rule);
    expect(data).not.toBeNull();
    expect(new Uint8Array(Buffer.from(data![1], 'base64'))).toEqual(BAUMANS);
  });

  it('labels each kind of font file as what it is', async () => {
    const { sampleFontFaceRule } = await import('../playground/utils/sample-text-fonts.ts');
    const few = new Uint8Array([1, 2, 3]);
    const rules = await Promise.all(
      ['a.otf', 'a.woff', 'a.WOFF2'].map((path) => sampleFontFaceRule({ path, url: `/blog/samples/p/${path}` }, serving(few))),
    );
    expect(rules.map((rule) => /data:(font\/\w+);base64,AQID"\) format\("(\w+)"\)/.exec(rule)?.slice(1))).toEqual([
      ['font/otf', 'opentype'],
      ['font/woff', 'woff'],
      ['font/woff2', 'woff2'],
    ]);
  });

  it('is nothing when the file isn’t served, the fetch fails, or the file is no kind of font', async () => {
    const { sampleFontFaceRule } = await import('../playground/utils/sample-text-fonts.ts');
    const asked = vi.fn(serving(BAUMANS));
    expect(await sampleFontFaceRule(FONT, serving(BAUMANS, false))).toBe('');
    expect(
      await sampleFontFaceRule(FONT, (async () => {
        throw new Error('offline');
      }) as unknown as typeof fetch),
    ).toBe('');
    expect(await sampleFontFaceRule({ path: 'fonts/OFL.txt', url: '/blog/samples/p/fonts/OFL.txt' }, asked)).toBe('');
    expect(asked).not.toHaveBeenCalled();
  });
});

describe('the embed sets its drawing’s text in the sample’s font files', () => {
  const MAIN = '@font "./fonts/Baumans-Regular.ttf";\ndefine ViewBox(0, 0, 420, 200);\n';
  const PATHS = '@font "./fonts/Baumans-Regular.ttf";\ndefine ViewBox(0, 0, 420, 200);\n// letters as paths\n';
  const MAIN_SVG = '/blog/samples/post62/02-font-file/main.svg';
  const PATHS_SVG = '/blog/samples/post62/02-font-file/paths.svg';
  const SAMPLE: SampleProject = {
    program: 'main.pathogen',
    main: 'main.pathogen',
    files: [
      { path: 'main.pathogen', text: MAIN, kind: 'program' },
      { path: 'paths.pathogen', text: PATHS, kind: 'program' },
    ],
    fonts: [{ ...FONT, size: BAUMANS.byteLength }],
    drawings: [
      { program: 'main.pathogen', url: MAIN_SVG },
      { program: 'paths.pathogen', url: PATHS_SVG },
    ],
  };
  const DRAWINGS: Record<string, string> = {
    [MAIN_SVG]: '<svg xmlns="http://www.w3.org/2000/svg"><text font-family="Baumans-Regular">OPEN</text></svg>',
    [PATHS_SVG]: '<svg xmlns="http://www.w3.org/2000/svg"><path d="M 0 0 L 10 10"/></svg>',
  };
  const island = (sample: unknown): string =>
    `<script type="application/json" data-sample-files>${JSON.stringify(sample).replaceAll('<', `${String.fromCharCode(92)}u003c`)}</script>`;

  beforeAll(async () => {
    (window as unknown as { PathogenLang: unknown }).PathogenLang = await import('../src');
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

  afterEach(() => {
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
  });

  /** The blog: drawings as text, the font as bytes; `fontServed` says whether the font file is there. */
  function blog(state: { fontServed: boolean }): string[] {
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => {
      asked.push(url);
      if (url in DRAWINGS) return { ok: true, text: async () => DRAWINGS[url] };
      if (url === FONT_URL && state.fontServed) {
        return { ok: true, arrayBuffer: async () => BAUMANS.buffer.slice(BAUMANS.byteOffset, BAUMANS.byteOffset + BAUMANS.byteLength) };
      }
      return { ok: false, text: async () => '', arrayBuffer: async () => new ArrayBuffer(0) };
    });
    return asked;
  }
  async function embed(children: string, attrs: Record<string, string> = {}): Promise<HTMLElement> {
    await import('../playground/components/blog/mini-workspace.ts');
    const el = document.createElement('mini-workspace');
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    el.innerHTML = children;
    document.body.appendChild(el);
    return el;
  }
  const settle = async (): Promise<void> => {
    for (let i = 0; i < 12; i++) await Promise.resolve();
  };
  /** What the embed gave its preview: the rules it will set the text in. */
  const fontCss = (el: HTMLElement): string =>
    (el.shadowRoot!.querySelector('mini-preview') as unknown as { _fontCss: string })._fontCss;
  const openInPanel = (el: HTMLElement, path: string): void => {
    el.shadowRoot!.querySelector('source-files')!.dispatchEvent(
      new CustomEvent('source-file-open', { detail: { path }, bubbles: true, composed: true }),
    );
  };
  const children = `<code>${MAIN}</code><img src="${MAIN_SVG}">${island(SAMPLE)}`;

  it('a text layer set in the sample’s font file: the file is fetched and given to the preview as its family', async () => {
    const asked = blog({ fontServed: true });
    const el = await embed(children, { 'code-open': '' });
    await settle();
    expect(asked).toEqual([MAIN_SVG, FONT_URL]);
    expect(fontCss(el)).toContain('font-family: "Baumans-Regular";');
    expect(fontCss(el)).toContain('data:font/ttf;base64,');
  });

  it('a program that draws its letters as paths: the font is never fetched, and the last drawing’s rule is taken out', async () => {
    const asked = blog({ fontServed: true });
    const el = await embed(children, { 'code-open': '' });
    await settle();
    openInPanel(el, 'paths.pathogen');
    await settle();
    expect(asked).toEqual([MAIN_SVG, FONT_URL, PATHS_SVG]);
    expect(fontCss(el)).toBe('');

    // Back to the text layer: the rule is there again, from the one fetch.
    openInPanel(el, 'main.pathogen');
    await settle();
    expect(asked).toEqual([MAIN_SVG, FONT_URL, PATHS_SVG, MAIN_SVG]);
    expect(fontCss(el)).toContain('font-family: "Baumans-Regular";');
  });

  it('a font that doesn’t come leaves the drawing as it was, and is asked for again with the next drawing', async () => {
    const state = { fontServed: false };
    const asked = blog(state);
    const el = await embed(children, { 'code-open': '' });
    await settle();
    expect(fontCss(el)).toBe('');
    expect((el as unknown as { _svgContent: string })._svgContent).toBe(DRAWINGS[MAIN_SVG]);

    state.fontServed = true;
    openInPanel(el, 'paths.pathogen');
    await settle();
    openInPanel(el, 'main.pathogen');
    await settle();
    expect(asked.filter((url) => url === FONT_URL)).toHaveLength(2);
    expect(fontCss(el)).toContain('font-family: "Baumans-Regular";');
  });

  it('a font still coming is kept for the drawing on screen when the reader opens another program and comes straight back', async () => {
    // The font and the second drawing are held; the first drawing comes at once.
    const asked: string[] = [];
    let sendFont: (value: unknown) => void = () => undefined;
    vi.stubGlobal('fetch', (url: string) => {
      asked.push(url);
      if (url === MAIN_SVG) return Promise.resolve({ ok: true, text: async () => DRAWINGS[MAIN_SVG] });
      if (url === FONT_URL) return new Promise((resolve) => (sendFont = resolve));
      return new Promise(() => undefined);
    });
    const el = await embed(children, { 'code-open': '' });
    await settle();
    expect(asked).toEqual([MAIN_SVG, FONT_URL]);

    // The other program's drawing never arrives; opening the first again drops it.
    openInPanel(el, 'paths.pathogen');
    await settle();
    openInPanel(el, 'main.pathogen');
    await settle();
    expect((el as unknown as { _svgContent: string })._svgContent).toBe(DRAWINGS[MAIN_SVG]);

    sendFont({ ok: true, arrayBuffer: async () => BAUMANS.buffer.slice(BAUMANS.byteOffset, BAUMANS.byteOffset + BAUMANS.byteLength) });
    await settle();
    expect(fontCss(el)).toContain('font-family: "Baumans-Regular";');
  });

  it('a font that arrives after another drawing took its place isn’t set on that drawing', async () => {
    const asked: string[] = [];
    let sendFont: (value: unknown) => void = () => undefined;
    vi.stubGlobal('fetch', (url: string) => {
      asked.push(url);
      if (url in DRAWINGS) return Promise.resolve({ ok: true, text: async () => DRAWINGS[url] });
      return new Promise((resolve) => (sendFont = resolve));
    });
    const el = await embed(children, { 'code-open': '' });
    await settle();
    openInPanel(el, 'paths.pathogen');
    await settle();
    expect((el as unknown as { _svgContent: string })._svgContent).toBe(DRAWINGS[PATHS_SVG]);

    sendFont({ ok: true, arrayBuffer: async () => BAUMANS.buffer.slice(BAUMANS.byteOffset, BAUMANS.byteOffset + BAUMANS.byteLength) });
    await settle();
    expect(fontCss(el)).toBe('');
  });

  it('the preview puts the rules in its frame’s document, replaces them, and takes them out', async () => {
    await import('../playground/components/blog/mini-preview.ts');
    const preview = document.createElement('mini-preview') as HTMLElement & { setFontCss(css: string): void };
    document.body.appendChild(preview);
    // The frame's document, as the preview holds it once the frame has loaded.
    const frame = document.implementation.createHTMLDocument('frame');
    (preview as unknown as { _iframeDoc: Document })._iframeDoc = frame;
    const rules = (): string[] => Array.from(frame.querySelectorAll('style[data-sample-fonts]')).map((s) => s.textContent ?? '');

    preview.setFontCss('@font-face { font-family: "A"; }');
    expect(rules()).toEqual(['@font-face { font-family: "A"; }']);
    preview.setFontCss('@font-face { font-family: "B"; }');
    expect(rules()).toEqual(['@font-face { font-family: "B"; }']);
    // Never the page's own document: the rules stay in the frame.
    expect(document.querySelector('style[data-sample-fonts]')).toBeNull();
    preview.setFontCss('');
    expect(rules()).toEqual([]);
  });

  it('rules given before the frame has loaded are kept for when it has', async () => {
    await import('../playground/components/blog/mini-preview.ts');
    const preview = document.createElement('mini-preview') as HTMLElement & { setFontCss(css: string): void };
    (preview as unknown as { _iframeDoc: Document | null })._iframeDoc = null;
    preview.setFontCss('@font-face { font-family: "A"; }');
    expect((preview as unknown as { _fontCss: string })._fontCss).toBe('@font-face { font-family: "A"; }');
  });

  it('a one-file sample’s font files (data-fonts) are used the same way', async () => {
    const asked = blog({ fontServed: true });
    const el = await embed(`<code>${MAIN}</code><img src="${MAIN_SVG}">`, { 'data-fonts': JSON.stringify([FONT]) });
    await settle();
    expect(asked).toEqual([MAIN_SVG, FONT_URL]);
    expect(fontCss(el)).toContain('font-family: "Baumans-Regular";');
  });

  it('a sample with no font files asks for nothing but its drawing', async () => {
    const asked = blog({ fontServed: true });
    const el = await embed(`<code>${MAIN}</code><img src="${MAIN_SVG}">${island({ ...SAMPLE, fonts: [] })}`);
    await settle();
    expect(asked).toEqual([MAIN_SVG]);
    expect(fontCss(el)).toBe('');
  });
});
