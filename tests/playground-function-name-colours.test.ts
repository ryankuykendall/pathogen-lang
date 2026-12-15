// Function and method names in colour (project-docs/modules-articles/verify/function-colour): the colours a
// function's and a method's name take in the playground's code views.
import { describe, expect, it } from 'vitest';

import { FUNCTION_NAME_COLOURS, functionNameHighlighting } from '../playground/utils/function-name-colours';
import { pathogenCodeCssDark, pathogenCodeCssLight } from '../scripts/pathogen-code-css';

/** The WCAG contrast ratio of two `#rrggbb` colours. */
function contrast(a: string, b: string): number {
  const luminance = (colour: string): number => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(colour.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** The colour a listing's CSS gives a token class. */
function listingColour(css: string, cls: string): string | undefined {
  return new RegExp(`\\.hljs \\.${cls} \\{ color: (#[0-9a-f]{6});`).exec(css)?.[1];
}

// A stand-in for @codemirror/language that hands back what it was given.
const language = {
  HighlightStyle: { define: (specs: unknown[]) => ({ specs }) },
  syntaxHighlighting: (style: unknown) => ({ highlighting: style }),
};
const engine = { FUNCTION_NAME_TAG: { id: 'function' }, METHOD_NAME_TAG: { id: 'method' } };

describe('functionNameHighlighting', () => {
  it("keys one style on the library's two tags, in the palette's colours", () => {
    const [extension, ...rest] = functionNameHighlighting(language, engine, 'editor', true);
    expect(rest).toEqual([]);
    expect(extension).toEqual({
      highlighting: {
        specs: [
          { tag: engine.FUNCTION_NAME_TAG, color: FUNCTION_NAME_COLOURS.editor.dark.fn },
          { tag: engine.METHOD_NAME_TAG, color: FUNCTION_NAME_COLOURS.editor.dark.method },
        ],
      },
    });
  });

  it('makes each style once', () => {
    const first = functionNameHighlighting(language, engine, 'github', false)[0] as { highlighting: unknown };
    const again = functionNameHighlighting(language, engine, 'github', false)[0] as { highlighting: unknown };
    expect(again.highlighting).toBe(first.highlighting);
  });

  it('adds nothing when the bundle has no tags, or CodeMirror no HighlightStyle', () => {
    expect(functionNameHighlighting(language, {}, 'editor', false)).toEqual([]);
    expect(functionNameHighlighting(language, undefined, 'editor', false)).toEqual([]);
    expect(functionNameHighlighting({}, engine, 'editor', false)).toEqual([]);
  });
});

describe('the colours', () => {
  // What each palette's code sits on: the editor's own light background and
  // oneDark's; github's white and its dark.
  const backgrounds = { editor: { light: '#fdf6ed', dark: '#282c34' }, github: { light: '#ffffff', dark: '#0d1117' } };

  it.each([
    ['editor', 'light'],
    ['editor', 'dark'],
    ['github', 'light'],
    ['github', 'dark'],
  ] as const)('%s, %s: both reach 4.5 to 1 on the background and differ from each other', (palette, theme) => {
    const { fn, method } = FUNCTION_NAME_COLOURS[palette][theme];
    expect(contrast(fn, backgrounds[palette][theme])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(method, backgrounds[palette][theme])).toBeGreaterThanOrEqual(4.5);
    expect(method).not.toBe(fn);
  });

  it("keeps oneDark's own function colour in the dark editor", () => {
    expect(FUNCTION_NAME_COLOURS.editor.dark.fn).toBe('#61afef');
  });

  it("gives a blog sample's code panel the colours a post's listings use", () => {
    expect(listingColour(pathogenCodeCssDark, 'fn')).toBe(FUNCTION_NAME_COLOURS.github.dark.fn);
    expect(listingColour(pathogenCodeCssDark, 'mt')).toBe(FUNCTION_NAME_COLOURS.github.dark.method);
    expect(listingColour(pathogenCodeCssLight, 'fn')).toBe(FUNCTION_NAME_COLOURS.github.light.fn);
    expect(listingColour(pathogenCodeCssLight, 'mt')).toBe(FUNCTION_NAME_COLOURS.github.light.method);
  });
});
