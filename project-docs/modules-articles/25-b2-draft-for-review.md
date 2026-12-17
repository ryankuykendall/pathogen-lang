# 25. B2, "A Weaving Draft Is Three Lists": the draft, for your read (2026-12-16)

The second domain post. It follows the synopsis you approved (note 20, B2) and the conventions part 1 settled. Nothing here is committed.

**To read it:** http://localhost:3000/blog/a-weaving-draft-is-three-lists (the dev stack is running).

## What the post is

A handweaver's sampler. A weaving draft is three short lists, and one rule turns them into the picture of the cloth:

| List | Says | In the file |
|---|---|---|
| threading | which shaft each warp thread is on | `threading: [1, 2, 3, 4]` |
| tie-up | which shafts each treadle lifts | four lists: `[1, 2]`, `[2, 3]`, `[3, 4]`, `[1, 4]` |
| treadling | which treadle is pressed for each pass of the weft | `[1, 2, 3, 4]`, and three more ways |

The rule: a warp thread shows where its shaft is lifted; everywhere else the weft shows.

Three steps, as part 1 had:

1. **The rule,** in one file with no kit: three lists, one function, two loops.
2. **One draft:** the rule moves into a kit (`parts/draft.pathogen`) and the lists into `data/twill.yaml`; the kit lays out the draft's four parts as weavers draw them.
3. **The sampler:** one threading treadled four ways on one sheet, with the yarn colours in `data/yarns.csv`.

**The payoff** is a second program that is the first with one line changed, the yarn list it names. Four dark threads then four light, in the warp and in the weft, and the same twill comes out as houndstooth. That is the traditional recipe (Wikipedia's article, quoted).

## Files

- Post: `website/blog/a-weaving-draft-is-three-lists.md`, dated 2026-12-21, part 2 of the series.
- Samples: `website/blog/samples/post65/` (`01-rule.pathogen`, `02-draft/`, `03-sampler/` with two programs).
- Screenshots: `website/blog/images/a-weaving-draft-is-three-lists-{files,yarns}[.dark].png`.
- Scripts, in `project-docs/modules-articles/b2/`: `check-drafts.ts`, `quoted-messages.ts`, `copy-kit.ts`, `shoot-a-weaving-draft.ts`, `verify-post.ts`.
- Review record: `reviews/b2-a-weaving-draft-is-three-lists-review.md`.
- Part 1's series list and last line now link this post.

## Where it differs from the synopsis

| The synopsis said | The post |
|---|---|
| The chore: "weavers' software is a grid editor: you click cells" | Not said. No page I read says how weavers' software is used, so the chore is the by-hand one (the cloth's picture worked out square by square), and the post says only "Weavers have software for drafts." |
| Screenshot 2: "the YAML draft with hover on the import" | The houndstooth yarn list open beside the cloth it makes. It shows the table and the payoff in one picture. |
| Files: one yarn list | Two yarn lists and two programs, for the houndstooth. Seven files. |
| "Rigid-heddle looms and sliders for trying colours aren't covered" | Sliders are in "Still missing". Rigid heddle looms are not named: no page behind any sentence I could write about them. The post says what the kit does cover, and that nothing else is. |

## What is behind the weaving facts

Every page the post quotes or leans on was opened and read on 2026-12-16, and each is listed at the top of `b2/check-drafts.ts` with the words read on it: Gist Yarn (how a draft is laid out and read; the 2/2 twill's tie-up), Schacht Spindle (rings for shafts that rise, crosses for shafts that sink), Handwoven magazine (point and broken twill; "tromp as writ"; what WIF is; the count of drafts on Handweaving.net), and Wikipedia (warp, weft, end, pick; the houndstooth recipe).

- **Handweaving.net's own count couldn't be read:** its home page is drawn by script. The post gives Handwoven's count, "over 75,000 weaving drafts", and says whose it is and from when (2022).
- **The draft itself is ours,** a textbook twill. `check-drafts.ts` proves it by arithmetic (34 checks): the kit's cloth equals the rule written a second time; the straight twill is over two and under two with a one-thread step; the point treadling zigzags; a point threading treadled as threaded makes diamonds; four and four makes a check that repeats every eight threads, half dark.

## What the review changed

Twelve findings; ten taken in full, two in part. The three that mattered:

1. **A wrong sentence.** I had written that only the straight treadling gives houndstooth under the new yarns. The reversed one does too. The script now finds the mirror: the same check, upside down.
2. **Six weaving claims with no page behind them** ("planned on squared paper", how sinking-shed drafts read, direct-lift looms, and others). Each is now sourced, reworded to what a source says, or gone.
3. **Two layout numbers hard-coded in a sample,** against the post's own "a program never works out where a square goes". The four parts' names are now lettering the kit returns as a text block, like the numbers.

## The kit, against part 1's conventions

| Convention | Here |
|---|---|
| The kit exports its styles | `lineStyle`, `inkStyle`, `ringStyle`, `titleStyle`, `nameStyle`, `smallStyle`, `numberStyle` |
| Drawing functions take `at` and draw into the open layer | `grids`, `marks`, `rings`, `cloth` |
| Lettering comes back as a text block | `numbers`, `partNames` |
| Layers in variables | every program; the colour layers are made in a loop, `let yarnLayer = PathLayer(…)` |
| Ask for the type you need | `isInteger(shaft) && shaft >= 1 && …` in the kit's `check` |
| A check script for data we wrote | `check-drafts.ts` |
| A table's rows are the craft's own words | `part`, `count`, `colour`, `name`; shafts and treadles numbered from 1 |

New in this post: **declaring a CSV import's columns,** shown by two error messages for the same typo. Declared, the import names the cell. Undeclared, the kit's own check catches it later and its message points at the kit and names the wrong row. This is your point of this morning, made in a post: the means to be explicit are there, and here is what they buy.

## Checks

- `verify-post.ts` on the dev site: **36 of 36.** Includes Open in Playground on two samples, through to workspaces that draw with no error (the browser's compiler has to know `isInteger`, read the CSV with its declared columns, and pass the kit's checks).
- `check-drafts.ts`: 34 of 34.
- `quoted-messages.ts`: 8 cases; every message the post quotes is the compiler's, and the three changes it tells a reader to try compile.
- `validate:samples`: no warnings on the four programs.
- `tests/docs-examples.test.ts`, `tests/blog-json-format.test.ts`, `tests/blog-sample-files.test.ts`: pass.
- Links: see the session's final message.

## Friction (entries 57 to 62)

Two are language gaps you may want on the backlog; I have not added them:

1. **A key can't be set on an object with a dot.** `draft.at = Point(…)` is refused, for a new key and for an existing one, while `draft['at'] = …` is allowed. The kit uses `{ ...draft, at: … }`.
2. **A list has no `.includes`, `.indexOf` or `.join`.** The weaving rule is "is this shaft among those the treadle lifts", which is `.includes`; the kit loops. A string has `.includes`.

## Open with you

1. The read of the post.
2. Whether those two gaps go on the backlog.
3. `if (PI)`: this morning's change made `!PI`, `PI && x` and `PI || x` errors again. `if (PI)` and `PI ? a : b` still take a built-in function as true, as they always have. The same reasoning says they should be errors too, but that changes `if`, so I left it for your word.
