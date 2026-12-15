// A colour of our own for a function's name, and a second one for a method's
// name, laid over the highlight style each code view already uses (decided
// 2026-12-15 from the mockups in project-docs/modules-articles/verify/function-colour;
// the two palettes differing from each other is by the same decision). The
// stock styles can't be left to do it: only oneDark has a function colour, and
// the parser's tags don't match CodeMirror's own copies of them anyway (see
// "Function names" in src/parser/highlight.ts), so this style is keyed on the tag
// objects the library exports.
//
// Two palettes, because the views sit on two families of stock style:
//   editor  the playground's editor and the public page's View source
//           (defaultHighlightStyle in light, oneDark in dark)
//   github  the code panel of a blog sample and every other <source-files>
//           (the github light and dark styles). These are the colours a post's
//           listings use for the same names (scripts/pathogen-code-css.ts, `fn`
//           and `mt`), so a listing and the sample beside it agree.

export type FunctionNamePalette = 'editor' | 'github';

export const FUNCTION_NAME_COLOURS: Record<FunctionNamePalette, Record<'light' | 'dark', { fn: string; method: string }>> = {
  editor: {
    light: { fn: '#1a5fb4', method: '#5b4bc4' },
    // oneDark's own function colour, which the parser's tag never reached.
    dark: { fn: '#61afef', method: '#93a5f5' },
  },
  github: {
    light: { fn: '#8250df', method: '#a83dbd' },
    dark: { fn: '#d2a8ff', method: '#f0a8ff' },
  },
};

/** What this needs of `@codemirror/language`, loaded by the caller. */
interface CmLanguage {
  HighlightStyle: { define(specs: unknown[]): unknown };
  syntaxHighlighting(style: unknown): unknown;
}

// One style per palette and theme, made once: every `define` adds a stylesheet.
const made = new Map<string, unknown>();

/**
 * The extensions that colour function and method names, to put BEFORE the view's
 * stock highlight style (the earlier of two styles wins where both colour a name).
 * `engine` is whatever holds the library's tags: `window.PathogenLang` in the
 * playground, the highlight bundle on a static page. Without them (an older
 * bundle), nothing: names keep the stock style's colours.
 */
export function functionNameHighlighting(
  language: unknown,
  engine: unknown,
  palette: FunctionNamePalette,
  dark: boolean,
): unknown[] {
  const cm = language as Partial<CmLanguage> | null | undefined;
  const tags = engine as { FUNCTION_NAME_TAG?: unknown; METHOD_NAME_TAG?: unknown } | null | undefined;
  if (!cm?.HighlightStyle || !cm.syntaxHighlighting || !tags?.FUNCTION_NAME_TAG || !tags.METHOD_NAME_TAG) return [];
  const key = `${palette}-${dark ? 'dark' : 'light'}`;
  let style = made.get(key);
  if (!style) {
    const colours = FUNCTION_NAME_COLOURS[palette][dark ? 'dark' : 'light'];
    style = cm.HighlightStyle.define([
      { tag: tags.FUNCTION_NAME_TAG, color: colours.fn },
      { tag: tags.METHOD_NAME_TAG, color: colours.method },
    ]);
    made.set(key, style);
  }
  return [cm.syntaxHighlighting(style)];
}
