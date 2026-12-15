import { describe, expect, it } from 'vitest';

import { svgPathCompletions } from '../playground/utils/codemirror-setup';

// The editor registers TWO completion sources — the shared language-services
// engine and this legacy one — and CodeMirror MERGES their results. The legacy
// source must therefore return null wherever the shared engine owns the
// answer, or its keyword list buries the real options. Member access is one
// such place. The `.` trigger character opens the popup explicitly, so the
// legacy source's "nothing typed yet" guard does not apply.

/** The slice of CodeMirror's CompletionContext that svgPathCompletions reads. */
function contextFor(textBeforeCursor: string, explicit = true) {
  const pos = textBeforeCursor.length;
  return {
    pos,
    explicit,
    state: { doc: { toString: () => textBeforeCursor, sliceString: (from: number, to: number) => textBeforeCursor.slice(from, to) } },
    matchBefore(regexp: RegExp) {
      const lineStart = textBeforeCursor.lastIndexOf('\n') + 1;
      const line = textBeforeCursor.slice(lineStart);
      const anchored = new RegExp(`(?:${regexp.source})$`, regexp.flags.replace('g', ''));
      const match = anchored.exec(line);
      if (!match) return null;
      return { from: pos - match[0].length, to: pos, text: match[0] };
    },
  };
}

function legacyLabels(textBeforeCursor: string): string[] | null {
  const result = svgPathCompletions(contextFor(textBeforeCursor) as never);
  return result ? result.options.map((o) => o.label) : null;
}

describe('legacy completion source defers on member access', () => {
  it.each([
    ['a range value', 'let doubled = (1..100).'],
    ['a range value with a typed prefix', 'let doubled = (1..100).ma'],
    ['a call result', "let bg = layer('main')."],
    ['an indexed element', 'let first = points[0].'],
    ['an array literal', 'let count = [1, 2].'],
  ])('%s: returns null so the shared engine owns the popup', (_label, text) => {
    expect(legacyLabels(text)).toBeNull();
  });

  it('still offers its word completions outside member access', () => {
    const labels = legacyLabels('let total = ca');
    expect(labels).not.toBeNull();
    expect(labels).toContain('calc');
  });

  it('a decimal point is not member access', () => {
    // `1.` ends in a digit, not `)` or `]` — the guard must not swallow it.
    expect(() => legacyLabels('M 1.')).not.toThrow();
  });

  it.each([
    ['right after the opening quote', 'import { gear } from "'],
    ['a typed path', 'import { gear } from "./pa'],
    ['a typed name in the path', "import { gear } from './parts/ge"],
  ])("inside an import's path (%s): returns null so the workspace's libraries aren't buried", (_label, text) => {
    expect(legacyLabels(text)).toBeNull();
  });
});

// The `(` before a call's first argument opens the popup explicitly, with this
// source's whole keyword list. Typed straight through, `bird.querySelector('#`
// kept that list open through the quote and the `#`, and the file's ids (the
// shared engine's answer) never showed. Inside a quoted string this source has
// nothing to offer.
describe('legacy completion source defers inside a quoted string', () => {
  it('offers its list right after a call’s opening parenthesis, where a variable or a function can go', () => {
    expect(legacyLabels('let part = bird.querySelector(')).toContain('calc');
  });

  it.each([
    ['right after the opening quote', "let part = bird.querySelector('"],
    ['after the # of an id', "let part = bird.querySelector('#"],
    ['with an id half typed', "let part = bird.querySelector('#wi"],
    ['in double quotes', 'let part = bird.querySelector("#'],
    ['a class', "for (hole in plate.querySelectorAll('.ho"],
    ['any other string', "log('the wing is "],
    ['a string that holds the other quote', `let label = "it's `],
  ])('%s: returns null', (_label, text) => {
    expect(legacyLabels(text)).toBeNull();
  });

  it.each([
    ['after a string that has closed', "let part = bird.querySelector('#wing').to"],
    ['on the line after a quoted string', "let name = 'wing';\nlet total = ca"],
    ['after a comment with an apostrophe in it', "// The sign's word.\nlet total = ca"],
    ['after a block comment with a quote in it', '/* 5" wide */ let total = ca'],
    ['after a quote left open on an earlier line', "let name = 'wing\nlet total = ca"],
    ['after an escaped quote inside a closed string', "let label = 'it\\'s'; let total = ca"],
  ])('%s: the cursor is outside a string, so its completions are offered', (_label, text) => {
    const labels = legacyLabels(text);
    // `.to` is member access, which defers for its own reason; the rest offer words.
    if (text.endsWith('.to')) expect(labels).toBeNull();
    else expect(labels).toContain('calc');
  });

  it('still defers inside a backtick template, and a comment’s backtick opens none', () => {
    expect(legacyLabels('let label = `the wing is ')).toBeNull();
    expect(legacyLabels('// a ` in a comment\nlet total = ca')).toContain('calc');
  });
});
