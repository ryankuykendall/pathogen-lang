# SVG import, step 2 (selectors): code review

2026-12-04. The code-reviewer agent, read-only, on `src/svg-file/selectors.ts` and `tests/svg-file-selectors.test.ts`. It had no tool to write probes with; its findings came from reading, and each is now a test.

## Before the review: one I found myself

Re-reading the matcher before sending it for review, I saw it tried each ancestor in turn and backed up when the rest of the selector failed. A file's own `<style>` rules are read with these selectors, so the selector can come from a hostile file: `g g g g g g g g g g x` over a hundred nested groups would have tried some ten million million placements. Rewritten to fill one row per part, which costs parts times ancestors. The reviewer checked the new matcher's indices for both kinds of join and found no selector and tree it gets wrong.

## Findings

| # | Finding | Done |
|---|---|---|
| 1 | The place named for `g, ` (a comma, then a space, then nothing) was the last space, not the comma. An editor would underline the wrong character | **Fixed.** A test for the comma's place with space on either side |
| 2 | **A selector accepted with a different meaning from CSS.** A backslash took the next character as itself, always. CSS also reads `\31 ` as the character numbered 31 in hex: `#\31 23` is the id `123`, and was read as the id `31` with a `23` inside it. And `.a\ b`, a class with a space in it, matched `class="a b"`, which in CSS it never does | **Fixed.** CSS's rule in full: up to six hex digits, one space to end them. A class word with a space matches nothing. Tests for both |
| 3 | A backslash inside a quoted value wasn't read: `[a="x\"y"]` was refused, and `[a="x\\"]` kept both backslashes | **Fixed,** with tests for `\"`, `\'`, `\\`, and for `]` and `,` inside quotes |
| 4 | `:not(:is(a))` was named as `:not(:is(a)`, one bracket short | **Fixed:** brackets are counted |
| 5 | **No bound on what a hostile selector costs.** A selector of thousands of parts was tried in full against every element, though more parts than an element has ancestors can never be placed. And a selector of megabytes built hundreds of megabytes of parts | **Fixed, three ways.** More parts than ancestors is answered at once. A part that can be placed nowhere stops the rest. And a selector over 4,096 characters is refused before it's read. A test: the longest selector there can be, against 100,000 elements a hundred deep |
| 6 | Cost over a big tree: each element's ancestors are tested again, with nothing remembered from its parent. 250,000 elements, a hundred deep, six parts: seconds. And a list of 100,000 rules against every element is rules times elements | **Kept, and noted for the paint cascade,** which is where 100,000 rules can arrive: it will sort rules by the name, id or class of their last part before matching, and the hostile gate's "`<style>` of 100,000 rules" is its test. For one selector, a test holds a hard case to a limit: a 60-part selector over 99,001 elements a hundred deep, with 40,000 matches. The whole selector test file, that case included, runs in 1.7 s |
| 7 | A message quoted a selector's whole remainder: megabytes, for a selector of megabytes | **Fixed:** 40 characters, then `…` |
| 8 | `[a="x" i ]` named `i ` with the space | **Fixed** |
| 9 | `#a#b` is valid CSS (it matches nothing), and is refused with a message of its own | **Kept.** Two different ids on one element is a mistake worth saying |
| 10 | Easier than CSS: `.1a`, `[a=1]`, `[a:b]` are read, where a browser refuses them | **Kept.** Ids and classes in real files start with digits (Figma's), and the docs promise the colon |

## Its gaps in the tests, and what was added

- The comma's place with space after it; escapes; quoted values holding `]`, `,` and `\"`; a class as a whole word, with several spaces between words.
- **Hostile selectors:** fifteen of them (4,096 of `[`, of `\`, of `:`, of `(`, of `#`; unclosed quotes full of escapes; 5 MB of one letter). Each is read or refused in the reader's own error, with a short message and a place inside the selector, all in under two seconds.
- **Spaces and `>` together,** where the nearest ancestor that fits a part isn't the one that lets the rest fit: 25 selectors over a tree built for it, each compared with jsdom's answer.
- The comparison with jsdom on real files skipped any file that failed to read, so a broken reader would have passed. It now names the two files that aren't read today, and any other that stops reading fails.

## What the reviewer found sound

- Every loop in the reader moves forward or stops; only the reader's own error is thrown; nothing is scanned twice.
- `g>path`, `#a.b`, `.a.b`, `[a="x"][b]`, `a,b`, and `#a path` against `#apath` all read as CSS reads them. Names are matched exactly, as XML has them.
- The matcher's rows: checked for both joins, for a selector of two parts, and for the last step. No counterexample.
- Results are in the file's order; `first` stops early; the element asked on is never a result, and elements above it can satisfy the selector's left side, as in a browser.
