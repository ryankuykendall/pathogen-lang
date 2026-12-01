// @vitest-environment jsdom
//
// A text layer's fonts in the raster outputs (note 104, build step 0;
// playground/utils/text-fonts.ts). PNG export, thumbnails and cards draw a
// copy of the SVG through an <img>, which sees no font the page has, so the
// copy carries the faces its text uses as @font-face data. The contract:
//   - a face is used when a text element names its family, its own or one it
//     inherits, in any position of the family list, in any case;
//   - every weight of a named family is kept (the browser picks the nearest);
//   - a slice is kept only when it covers a character of that text;
//   - the export's legend and watermark text is not looked at;
//   - a family computed by CSS (var()) keeps every face;
//   - only the copy changes: a stored SVG (a snapshot's) names its fonts only.
// The rasterizing itself needs a real browser: verify-step0.ts
// (project-docs/modules/verify/fonts/step0/) runs it on the dev playground.

import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchFontSubsetsForChars, hasSubsetSlices, resolveFontBinaries } from '../playground/services/font-loader.js';
import { captureSnapshot } from '../playground/services/snapshot-capture.js';
import { buildRenderSnapshots } from '../playground/services/thumbnail-service.js';
import {
  embedTextFonts,
  embedTextFontsInString,
  fetchTextFonts,
  fontsForText,
  readTextFonts,
  showTextFontsOnPage,
  splitFamilies,
  textFontCss,
  withRealFontNames,
} from '../playground/utils/text-fonts.js';

import type { FontBinaryEntry } from '../playground/services/font-loader.js';

vi.mock('../playground/services/api.js', () => ({
  thumbnailApi: {},
}));

// The network half of the font loader, stubbed per test (fetchTextFonts);
// the CSS half (fontBinaryToCss) stays real.
vi.mock('../playground/services/font-loader.js', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  resolveFontBinaries: vi.fn(),
  hasSubsetSlices: vi.fn(),
  fetchFontSubsetsForChars: vi.fn(),
}));

afterEach(() => {
  vi.mocked(resolveFontBinaries).mockReset();
  vi.mocked(hasSubsetSlices).mockReset();
  vi.mocked(fetchFontSubsetsForChars).mockReset();
});

const SVG_NS = 'http://www.w3.org/2000/svg';

function font(family: string, weight: number, extra: Partial<FontBinaryEntry> = {}): FontBinaryEntry {
  return { family, weight, style: 'normal', buffer: new Uint8Array([weight % 251, 1, 2, 3]).buffer, ...extra };
}

/** An <svg> parsed from markup, in the page's document (as the preview's clone is). */
function svgFrom(body: string): SVGSVGElement {
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="${SVG_NS}" width="200" height="100" viewBox="0 0 200 100">${body}</svg>`,
    'image/svg+xml',
  );
  return document.importNode(doc.documentElement, true) as unknown as SVGSVGElement;
}

const ralewayBold = font('Raleway', 700);
const ralewayRegular = font('Raleway', 400);
const inter = font('Inter', 400);
// A family in slices: the primary (no ranges) and two Japanese slices.
const notoPrimary = font('Noto Sans JP', 400);
const notoKana = font('Noto Sans JP', 400, { unicodeRanges: [[0x3040, 0x309f]], subsetUrl: 'kana' });
const notoHan = font('Noto Sans JP', 400, {
  unicodeRanges: [
    [0x6b6f, 0x6b6f],
    [0x8eca, 0x8eca],
  ],
  subsetUrl: 'han',
});
const notoOther = font('Noto Sans JP', 400, { unicodeRanges: [[0xac00, 0xd7a3]], subsetUrl: 'hangul' });
const ALL = [ralewayBold, ralewayRegular, inter, notoPrimary, notoKana, notoHan, notoOther];

describe("fontsForText: the faces a drawing's text uses", () => {
  it('keeps every weight of the family a text names, and nothing else', () => {
    const svg = svgFrom('<text x="0" y="20" font-family="Raleway" font-weight="700">Gear Works</text>');
    expect(fontsForText(svg, ALL)).toEqual([ralewayBold, ralewayRegular]);
  });

  it("reads a family inherited from a group layer's <g>", () => {
    const svg = svgFrom('<g font-family="Inter"><text x="0" y="20">Gear Works</text></g>');
    expect(fontsForText(svg, ALL)).toEqual([inter]);
  });

  it('reads every family in a list, quoted or not, in any case, past a generic one', () => {
    const svg = svgFrom(`<text x="0" y="20" font-family="'noto sans jp', RALEWAY, sans-serif">Gear</text>`);
    expect(fontsForText(svg, ALL)).toEqual([ralewayBold, ralewayRegular, notoPrimary]);
  });

  it('takes the style attribute over the attribute of the same name', () => {
    const svg = svgFrom('<text x="0" y="20" font-family="Raleway" style="fill: red; font-family: Inter">Gear</text>');
    expect(fontsForText(svg, ALL)).toEqual([inter]);
  });

  it('reads a <tspan> with a family of its own', () => {
    const svg = svgFrom(
      '<text x="0" y="20" font-family="Inter">Gear <tspan font-family="Raleway">Works</tspan></text>',
    );
    expect(fontsForText(svg, ALL)).toEqual([ralewayBold, ralewayRegular, inter]);
  });

  it('keeps only the slices that cover a character of the text', () => {
    // 歯 (U+6B6F) and 車 (U+8ECA) are in the han slice, の (U+306E) in kana; no Hangul.
    const svg = svgFrom('<text x="0" y="20" font-family="Noto Sans JP">歯車の</text>');
    expect(fontsForText(svg, ALL)).toEqual([notoPrimary, notoKana, notoHan]);
    const latinOnly = svgFrom('<text x="0" y="20" font-family="Noto Sans JP">Gear</text>');
    expect(fontsForText(latinOnly, ALL)).toEqual([notoPrimary]);
  });

  it('leaves the export legend and watermark out', () => {
    const svg = svgFrom(
      '<g id="pathogen-legend"><text font-family="Inter">Created in</text></g>' +
        '<g id="pathogen-watermark"><text font-family="Raleway">pathogen.studio</text></g>',
    );
    expect(fontsForText(svg, ALL)).toEqual([]);
  });

  it('keeps every face when the family is computed by CSS', () => {
    const svg = svgFrom('<text x="0" y="20" font-family="var(--title-font)">Gear</text>');
    expect(fontsForText(svg, ALL)).toEqual(ALL);
  });

  it('keeps nothing for text in the default font or a generic family', () => {
    expect(fontsForText(svgFrom('<text x="0" y="20">Gear</text>'), ALL)).toEqual([]);
    expect(fontsForText(svgFrom('<text x="0" y="20" font-family="serif">Gear</text>'), ALL)).toEqual([]);
  });

  it('follows inherit up to the next family above', () => {
    const svg = svgFrom('<g font-family="Inter"><text x="0" y="20" font-family="inherit">Gear</text></g>');
    expect(fontsForText(svg, ALL)).toEqual([inter]);
  });
});

describe('splitFamilies', () => {
  it('splits a family list, keeping commas inside quotes', () => {
    expect(splitFamilies(`"Noto  Sans JP", 'A, B', serif`)).toEqual(['Noto Sans JP', 'A, B', 'serif']);
  });
});

describe('embedding the faces into a copy', () => {
  it('adds one <style> with each used face to the <defs>, slices with their unicode-range', () => {
    const svg = svgFrom('<defs><clipPath id="c"/></defs><text x="0" y="20" font-family="Noto Sans JP">の</text>');
    embedTextFonts(svg, ALL);
    const styles = svg.querySelectorAll('defs > style[data-text-fonts]');
    expect(styles).toHaveLength(1);
    const css = styles[0].textContent ?? '';
    expect(css.match(/@font-face/g)).toHaveLength(2);
    expect(css).toContain('font-family: "Noto Sans JP"');
    expect(css).toContain('unicode-range: U+3040-309F;');
    expect(css).not.toContain('U+AC00');
    expect(css).toBe(textFontCss(svg, ALL));
  });

  it('adds nothing when the text uses none of the fonts', () => {
    const svg = svgFrom('<text x="0" y="20" font-family="serif">Gear</text>');
    embedTextFonts(svg, ALL);
    expect(svg.querySelector('style')).toBeNull();
    expect(svg.querySelector('defs')).toBeNull();
  });

  it('embeds into a string, and returns the same string when there is nothing to add', () => {
    const plain = `<svg xmlns="${SVG_NS}" viewBox="0 0 10 10"><text font-family="serif">x</text></svg>`;
    expect(embedTextFontsInString(plain, ALL)).toBe(plain);
    const titled = `<svg xmlns="${SVG_NS}" viewBox="0 0 10 10"><text font-family="Raleway">x</text></svg>`;
    const out = embedTextFontsInString(titled, ALL);
    expect(out.match(/@font-face/g)).toHaveLength(2);
    expect(out).toContain('<text font-family="Raleway">x</text>');
  });

  it('shows nothing on a page without FontFace, and never throws', () => {
    const svg = svgFrom('<text font-family="Raleway">x</text>');
    const shown = showTextFontsOnPage(svg, ALL);
    expect(() => {
      shown.show(svg);
      shown.release();
    }).not.toThrow();
    expect(svg.querySelector('text')!.getAttribute('font-family')).toBe('Raleway');
  });
});

describe('showTextFontsOnPage: a dialog shows the faces while it is open', () => {
  class FakeFontFace {
    constructor(
      readonly family: string,
      readonly source: ArrayBuffer,
      readonly descriptors: { weight: string; style: string; unicodeRange?: string },
    ) {}

    async load(): Promise<this> {
      return this;
    }
  }

  function withPageFonts<T>(run: (pageFonts: Set<unknown>) => T): T {
    const pageFonts = new Set<unknown>(['the page’s own face']);
    vi.stubGlobal('FontFace', FakeFontFace);
    Object.defineProperty(document, 'fonts', { value: pageFonts, configurable: true });
    try {
      return run(pageFonts);
    } finally {
      vi.unstubAllGlobals();
      delete (document as unknown as { fonts?: unknown }).fonts;
    }
  }

  it('adds the faces the text uses, slices with their unicode-range, and takes exactly those off again', () => {
    withPageFonts((pageFonts) => {
      const shown = showTextFontsOnPage(svgFrom('<text font-family="Noto Sans JP">の</text>'), ALL);
      const added = [...pageFonts].filter((f): f is FakeFontFace => f instanceof FakeFontFace);
      expect(added.map((f) => [f.family, f.source, f.descriptors])).toEqual([
        ['Noto Sans JP', notoPrimary.buffer, { weight: '400', style: 'normal' }],
        ['Noto Sans JP', notoKana.buffer, { weight: '400', style: 'normal', unicodeRange: 'U+3040-309F' }],
      ]);
      shown.release();
      expect([...pageFonts]).toEqual(['the page’s own face']);
      shown.release();
      expect([...pageFonts]).toEqual(['the page’s own face']);
    });
  });

  // Font files, note 110, trap 4: a file called Inconsolata.ttf would set the page's own
  // Inconsolata (the editor's font) in it while the dialog is open (shown on the dev stack).
  it('a workspace font file’s face goes on the page under a name of its own; the copy shown names it, a file the real one', () => {
    withPageFonts((pageFonts) => {
      const fileBold = font('Inconsolata', 700, { fromFile: true });
      const fileRegular = font('Inconsolata', 400, { fromFile: true });
      const svg = svgFrom(
        '<g font-family="Inconsolata, monospace"><text>Gear</text></g>' +
          '<text style="fill: red; font-family: inconsolata">Works</text><text font-family="Inter">2026</text>',
      );
      const before = new XMLSerializer().serializeToString(svg);
      const shown = showTextFontsOnPage(svg, [fileBold, fileRegular, inter]);
      const added = [...pageFonts].filter((f): f is FakeFontFace => f instanceof FakeFontFace);
      const page = added[0].family;
      expect(page).toMatch(/^pathogen-file-\d+$/);
      // One page name for the file's family, every weight; a Google family keeps its name.
      expect(added.map((f) => [f.family, f.descriptors.weight])).toEqual([
        [page, '700'],
        [page, '400'],
        ['Inter', '400'],
      ]);
      // The copy shown names the page name; asked twice, the same.
      shown.show(svg);
      shown.show(svg);
      expect(svg.querySelector('g')!.getAttribute('font-family')).toBe(`${page}, monospace`);
      expect(svg.querySelectorAll('text')[1].getAttribute('style')).toBe(`fill: red; font-family: ${page}`);
      expect(svg.querySelectorAll('text')[2].getAttribute('font-family')).toBe('Inter');
      // A copy for a file: the real names, and nothing of the page's.
      const copy = svg.cloneNode(true) as Element;
      withRealFontNames(copy);
      expect(new XMLSerializer().serializeToString(copy)).toBe(before);
      expect(fontsForText(copy, [fileBold, fileRegular, inter])).toEqual([fileBold, fileRegular, inter]);
      shown.release();
    });
  });
});

describe('readTextFonts: fonts, or a getter read when the drawing is', () => {
  it('reads an array as is, a getter when called, and nothing as none', () => {
    let current: FontBinaryEntry[] = [inter];
    const getter = (): FontBinaryEntry[] => current;
    expect(readTextFonts(ALL)).toBe(ALL);
    expect(readTextFonts(getter)).toEqual([inter]);
    current = [ralewayBold];
    expect(readTextFonts(getter)).toEqual([ralewayBold]);
    expect(readTextFonts(undefined)).toEqual([]);
  });
});

describe('fetchTextFonts: the faces a stored SVG names, fetched by name', () => {
  it('asks for each family and weight the text names, not generic ones or the legend, and adds the slices its characters need', async () => {
    vi.mocked(resolveFontBinaries).mockResolvedValue({
      binaries: [ralewayBold, notoPrimary],
      failures: [],
      substitutions: [],
    });
    vi.mocked(hasSubsetSlices).mockImplementation((family) => family === 'Noto Sans JP');
    vi.mocked(fetchFontSubsetsForChars).mockResolvedValue({ entries: [notoKana], uncoveredChars: [] });
    const svg = svgFrom(
      '<g font-weight="bold"><text font-family="Raleway, sans-serif">Gear</text></g>' +
        '<text font-family="\'Noto Sans JP\'">のの</text>' +
        '<g id="pathogen-legend"><text font-family="Inter">Created in</text></g>',
    );
    expect(await fetchTextFonts(svg)).toEqual([ralewayBold, notoPrimary, notoKana]);
    expect(resolveFontBinaries).toHaveBeenCalledWith([
      { family: 'Raleway', weight: 700 },
      { family: 'Noto Sans JP', weight: 400 },
    ]);
    expect(fetchFontSubsetsForChars).toHaveBeenCalledWith('Noto Sans JP', 400, ['の']);
  });

  it('keeps the faces it has when a slice fetch fails', async () => {
    vi.mocked(resolveFontBinaries).mockResolvedValue({
      binaries: [notoPrimary],
      failures: [],
      substitutions: [],
    });
    vi.mocked(hasSubsetSlices).mockReturnValue(true);
    vi.mocked(fetchFontSubsetsForChars).mockRejectedValue(new Error('offline'));
    expect(await fetchTextFonts(svgFrom('<text font-family="Noto Sans JP">の</text>'))).toEqual([notoPrimary]);
  });

  it('fetches nothing for text in the default font or a generic family', async () => {
    expect(await fetchTextFonts(svgFrom('<text>x</text><text font-family="serif">y</text>'))).toEqual([]);
    expect(resolveFontBinaries).not.toHaveBeenCalled();
  });

  it('a family the snapshot’s own font file gives at that weight isn’t asked of Google (note 109)', async () => {
    vi.mocked(resolveFontBinaries).mockResolvedValue({ binaries: [ralewayBold], failures: [], substitutions: [] });
    vi.mocked(hasSubsetSlices).mockReturnValue(false);
    const roboto = font('Roboto', 400, { fromFile: true, id: 'file:fr' });
    const svg = svgFrom(
      '<text font-family="roboto">From the file</text>' +
        '<text font-family="Roboto" font-weight="700">Another weight</text>' +
        '<text font-family="Raleway" font-weight="700">Google</text>',
    );
    expect(await fetchTextFonts(svg, [roboto])).toEqual([ralewayBold]);
    expect(resolveFontBinaries).toHaveBeenCalledWith([
      { family: 'Roboto', weight: 700 },
      { family: 'Raleway', weight: 700 },
    ]);
  });
});

describe('a workspace font in the copies', () => {
  it('is embedded under its own format: an OpenType file says so', () => {
    const display = font('Display-Bold', 700, { fromFile: true, id: 'file:fd', kind: 'otf' });
    const css = textFontCss(svgFrom('<text font-family="Display-Bold" font-weight="700">Gear</text>'), [display]);
    expect(css).toContain('src: url("data:font/otf;base64,');
    expect(css).toContain('format("opentype")');
  });
});

describe('the capture paths carry the fonts in their copies only', () => {
  const body = '<text x="10" y="50" font-family="Raleway" font-weight="700">Gear Works</text>';

  it('buildRenderSnapshots: the thumbnail and the hero carry the faces; the live drawing is untouched', () => {
    const svg = svgFrom(body);
    const { thumbSvgString, heroSvgString } = buildRenderSnapshots(svg, { width: 200, height: 100 }, undefined, ALL);
    expect(thumbSvgString.match(/@font-face/g)).toHaveLength(2);
    expect(heroSvgString.match(/@font-face/g)).toHaveLength(2);
    expect(svg.querySelector('style')).toBeNull();
  });

  it('buildRenderSnapshots without fonts adds none, as before', () => {
    const { thumbSvgString } = buildRenderSnapshots(svgFrom(body), { width: 200, height: 100 });
    expect(thumbSvgString).not.toContain('@font-face');
  });

  it("captureSnapshot: the card carries the faces; the snapshot's SVG names them only", () => {
    const capture = captureSnapshot(svgFrom(body), {
      renderedCode: 'x',
      width: 200,
      height: 100,
      background: '#ffffff',
      fonts: ALL,
    });
    expect(capture!.cardSvg.match(/@font-face/g)).toHaveLength(2);
    expect(capture!.svg).not.toContain('@font-face');
    expect(capture!.svg).toContain('font-family="Raleway"');
  });
});
