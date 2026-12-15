# 11: A1 approved, with changes

2026-12-12. The user read "Move a fn into a Module" (note 10) and approved it, pending four things. All are done; the dispositions are in `reviews/a1-move-a-fn-into-a-module-review.md` ("The user's read").

## The user's answers to note 10

| Question | Answer |
|---|---|
| The post | **Approved pending the feedback below.** "I like the simplicity of the examples, and they are visually appealing." |
| Its date, 2026-12-14, the others on the days after | **Correct.** |
| The series list names all six posts | **Keep all six.** The series is published in one push, so every title is a live link by then. |

## The feedback, and what changed

| | Before | After |
|---|---|---|
| The picture of a module | A workshop that makes tools; `export` puts a tool on the counter; "The workshop never draws anything itself… its tools draw at your bench." | A toolbox, said once where `export` is introduced. The later section says "The module never draws anything itself." |
| The same picture in `docs/modules.md` | The workshop, in the introduction and in "Imported fns draw with your pen" | The toolbox in the introduction; the section states its rule plainly. **A docs change the user hasn't seen yet.** |
| `assert` in the post | Used with no introduction. The user didn't recall the language having it. | Linked to `docs/debug.md` "assert()" (shipped in 0.8.0, 2026-09-04) and explained in one sentence before the code. |
| The series list | "Title: what it covers", a colon, which ran into the colons in two titles | "Title — what it covers", as the five earlier series write it |

A change-scoped content review of the new wording made four small findings, all taken, and a fifth that is left for the user: `docs/modules.md` line 42, "A module makes things; it doesn't draw."

## The second read, the same day

| | Before | After |
|---|---|---|
| The title and address | "Move a fn into a Module", `/blog/move-a-fn-into-a-module` | "Move a Function into a Module", `/blog/move-a-function-into-a-module` |
| "fn" in the prose | Throughout, as the modules docs write it | "function", for search and for readers; first use linked to the docs' "Defining functions". `fn` stays where the keyword or the code is meant. |
| `docs/modules.md` line 42 | "A module makes things; it doesn't draw." | "A module defines things; it doesn't draw." The user's rule: a module defines, a program draws or applies. |

The user approved the toolbox wording in `docs/modules.md`. Earlier notes and the review file keep the old title and slug; they are records of that day.

**A rule for the rest of the series:** write "function" in titles and prose, link its first use to the docs, and keep `fn` for code and the keyword.

## A follow-up the user asked for

**A fn's name and a variable's name are one colour in a post's code,** in the embeds and in fenced code. Friction log, entry 13, with what each highlighter does and the two ways to fix it. It also changes the playground's editor, so it needs mockups.

## Before the series is pushed

- [ ] Every post's series list links the other five (`[Title](/blog/slug) — …`), and each "next part" mention in a closing section is a link. `check-links` confirms.
- [ ] The dates are six consecutive days from 2026-12-14.
- [x] The toolbox and "defines things" in `docs/modules.md`: approved by the user, 2026-12-12.
- [ ] The user approves the project card's sentence in `docs/workspace-files.md` (note 06).

## Checked after the changes

- `tests/docs-examples.test.ts`: 90 pass.
- `a1/verify-post.ts` on the rebuilt dev site: 13 of 13.
- `npm run check-links` after the last rebuild: see the session's report.

## Next

A2, "One Workspace, Several Files" (a deck of cards).
