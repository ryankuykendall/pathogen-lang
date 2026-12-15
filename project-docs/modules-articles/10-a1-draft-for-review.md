# 10: A1, "Move a fn into a Module": drafted, reviewed, ready for you to read

2026-12-12. After your answers to note 09 ("give the three formats their own
post, subjects are good"). Not committed.

**Read it at** `http://localhost:3000/blog/move-a-fn-into-a-module` (the dev
stack), or the source, `website/blog/move-a-fn-into-a-module.md`.

## What there is

| | Where |
|---|---|
| The post | `website/blog/move-a-fn-into-a-module.md`, dated 2026-12-14, part 1 of 6 |
| Five samples | `website/blog/samples/post58/`: `01-flower.pathogen`, and the folders `02-flower`, `03-two-layers`, `04-shapes`, `05-wreath` (two programs and a `pathogen.json`) |
| Two screenshots, each light and dark | `website/blog/images/move-a-fn-into-a-module-*.png` |
| The script that takes them | `a1/shoot-move-a-fn-into-a-module.ts` |
| The reader's check | `a1/verify-post.ts`, with full-page pictures `a1/post-light.png`, `post-dark.png`, `post-phone.png` |
| The review and what was done with it | `reviews/a1-move-a-fn-into-a-module-review.md` |
| Gallery pages of the samples | `website/bbwp/2026-12-12-10:06:*--modules-articles--a1-0*.bbwp.html` |

## The ladder, as written

1. One file: the flower, its `petal` fn at the top.
2. The petal in `parts/petals.pathogen`; the program imports it. Screenshot: the
   module open, the flower in the preview.
3. Your pen, not the module's: one petal called from two layers; the error for
   calling it at the module's top level.
4. What you import is fixed: two exported shapes, the message for changing one,
   the copy.
5. Everything under one name: `import * as petals`; `ring` calling `petal` by
   its bare name; names that are taken.
6. A mistake in the other file: the module's check, the error panel, the same
   two lines from the command line. Screenshot: the panel.
7. Two drawings, one petal: the wreath.

## Checked

- **The review:** four personas, seventeen findings, all taken (the reviews
  file says what each changed). Two were about facts: a module is shared only
  within its workspace, and why imports are fixed.
- **Every message quoted in the post** was produced by the compiler from the
  files the post shows, with those line numbers.
- **Samples:** formatter-clean, compiled by `compile:samples`, `validate:samples`
  with no warnings.
- **`tests/docs-examples.test.ts`:** every fence in the post parses.
- **On the dev site** (`a1/verify-post.ts`): see the session's report for the
  last run.

## Found while making it (friction log, entries 6 to 12)

- Fixed, in the playground: the error panel was see-through in the dark theme;
  the error panel could sit over the file tree when an error showed as a
  workspace loaded.
- Open: an object key named `length` reads as the number of keys, silently;
  `validate:samples` takes a drawing that fills its box for a background;
  `compile:bbwp` names every folder sample `main`.

## For you

1. **Read the post.** It needs your approval before it's committed, as does the
   one-sentence docs change from the tree (note 06).
2. **Its date** is 2026-12-14, and the next five follow on consecutive days if
   that's still the plan.
3. **The series list at the top** names all six posts with their subjects. The
   other five aren't written; say if you'd rather it listed only what exists.
