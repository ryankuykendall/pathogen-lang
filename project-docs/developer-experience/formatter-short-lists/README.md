# The formatter and lists of plain values

2026-12-15. An amendment to section 8 ("Arrays") of
[`formatter-style-guide-v1.md`](../formatter-style-guide-v1.md). The rest of that guide
stands.

## Why

Version 1 puts every element of every list on a line of its own. That suits a list of
names, calls, points or objects. It doesn't suit data: a chord is `[null, 3, 2, 0, 1, 0]`
and a tuning `[4, 9, 2, 7, 11, 4]`, and the first sample of "One Chord Box, Twelve Keys"
spent 24 of its 86 lines on three such lists (friction log 41 and 48 of
`project-docs/modules-articles/`). The blog already writes JSON the other way: a list of
only numbers or strings stays on one line (`scripts/lib/format-json.ts`). The user asked
for "the right, reasonable compromise" (2026-12-15).

## The rule

| A list | Before | Now |
|---|---|---|
| Every element a **plain value**, and the list at most 60 characters | one to a line | **one line:** `[4, 9, 2, 7, 11, 4]`, no comma after the last |
| Every element a plain value, longer than that, no item over 12 characters | one to a line | **packed:** as few lines as 60 characters allow, the items shared out evenly, a comma after the last |
| Every element a plain value, longer than that, with an item over 12 characters | one to a line | one to a line, as before |
| Anything else in it | one to a line | one to a line, as before |

- **A plain value** is a number (with a minus sign, with a unit: `-40deg`, `4%`), a
  quoted string, `true`, `false` or `null`. A name, a call, a colour, a backtick
  template, a spread, an object and a list are not. So `[darker, dark, base]`, the
  guide's own example, is unchanged, and a palette of colours stays one to a line, where
  each has its swatch in the editor.
- **The 60 is the list's own text,** brackets included, wherever it sits on its line. A
  list is then written the same way at any depth and after any name, and the formatter
  needs no notion of a line's width, which it doesn't have. Sixty leaves room for a
  `let name = ` or an object key and an indent inside the 80 or so characters a code
  panel shows.
- **Packed lines are shared out evenly:** twelve note names are six and six, not eleven
  and one. If items of very different lengths can't be shared out that way in the same
  number of lines, each line is filled.
- **A list of lists:** the outer list has lists in it, so it is one to a line; each inner
  list of plain values is on its own line. `[[0, 5], [1, 2]]` is two lines inside the
  brackets.

```pathogen
let tuning = [4, 9, 2, 7, 11, 4];
let noteNames = [
  'C', 'Db', 'D', 'Eb', 'E', 'F',
  'F#', 'G', 'Ab', 'A', 'Bb', 'B',
];
let rows = [
  ['dot', 'ring', 'box', 'spark', 'ring'],
  ['ring', 'box', 'dot', 'dot', 'spark'],
];
let ramp = [
  darker,
  dark,
  base,
];
```

Where: `formatPlainList` in `src/language-services/formatter.ts`. Tests: "a list of plain
values" in `tests/language-services/formatter.test.ts`.

## What it did to the published programs

`measure.ts` (before and after) and `apply.ts`, in this folder:

- Of 347 programs under `website/blog/samples`, 191 were formatter-clean before. The rule
  made 26 of them not clean: 21 in nine older posts (24, 45, 46, 50, 51, 54, 56, 57, 63)
  and five of post 64's, which was being written.
- `apply.ts --write` rewrote exactly those 26. The 156 that were already not clean (older
  samples that predate the formatter) were left alone, as decided on 2026-12-13.
- `same-program.ts` parsed each rewritten program as it is and as it was committed and
  compared the trees with positions taken out, and compiled both where the library can
  compile the file alone: all 21 are the same program, and 19 drawings compared equal.
- The nine posts were recompiled. No drawing changed because of the rewrite.

## Found on the way: two published drawings are out of date

Recompiling posts 45 and 46 changed `post45/06-startat-march.svg` and
`post46/04-seigaiha.svg`, though their programs are the same programs. Those two drawings
were committed on 2026-09-01, and `dash()` has changed since: in the seigaiha sample the
committed drawing's first stitch is about 11 long, and the compiler now draws it 7 long,
which is what the program's `stroke-dasharray: 7 4` asks for. So the published pictures
show an older `dash()`, and Open in Playground draws something else. Both were put back
as committed (`git checkout HEAD`) that day, since it wasn't this change's to decide.

**Recompiled 2026-12-16,** on the user's word (`npm run compile:samples -- --post=45
--force`, and 46). Only those two drawings changed. Their posts' words already describe
what the compiler draws now: "Three arcs per fan, dashed at 7-and-4" (the stitches are 7
long now) and "Same ring, same dasharray, three phases — the pattern walks". Both were
looked at (`previews/`), and `validate:samples` passes on both posts' drawings.
