# Review: "Move a fn into a Module" (A1)

2026-12-12. The four-persona review of `website/guidelines/agentic-review.md`
(content-reviewer), on the first draft of `website/blog/move-a-fn-into-a-module.md`.
Seventeen findings over five messages; every one was taken. The reviewer found
no "library" slips and no rung dropped against the synopsis (note 09).

## The roundtable's four

| # | Finding | What changed |
|---|---|---|
| 1 | **The opening promised more sharing than a module gives.** "A module is a file that holds the petal once, for every drawing that wants it." A module is shared within one project; a drawing in another workspace can't import it. | The sentence now ends "for every drawing in the same workspace or project folder", and "What to know first" has the docs' rule, with why the wreath is a second program in the flower's workspace. |
| 2 | **The module changed without the post saying so.** `petal(length, spread)` became `petal(shape)` and `ring` appeared, both unannounced; the prose said `size: 120` where the samples have 100. | The section says what changes and shows the module's shape: both consts, `petal(shape)` and `ring`. 100 throughout. |
| 3 | **The reason imports are fixed was wrong.** "Depending on which program ran first": two programs never run together. | Rewritten for one compile: the module runs once and every file that imports the value shares it. |
| 4 | **Both screenshots and the error example came from the wreath, before the post reached it.** | The first screenshot is retaken on the second sample (the flower's module open, the flower in the preview). The check moved into the fourth sample's module, and the error example and its screenshot use that sample, so nothing points ahead. |

## Instructional design

| # | Finding | What changed |
|---|---|---|
| ID-1 | **"Finds its names" was stated and never shown.** | "Your pen, not the module's" now answers two questions in two places (what its words mean; where it draws). After the fourth sample, a paragraph points inside `ring`, which calls `petal` by its bare name. |
| ID-2 | **"The file that called it" is false one call deeper** (`main` → `ring` → `petal`). | "In your layer, however many of the module's fns the call passes through." |
| ID-3 | **No physical picture for a module.** | The docs' workshop: `export` puts a tool on the counter; the tools draw at your bench, with your pen. One picture for the post and the reference. |
| ID-4 | **The likeliest mistake wasn't named:** calling `petal(…)` at the module's top level to try it. "Open a layer" was also loose. | The section names that call and quotes the message the compiler really gives for it (run in `tmp/modules-articles/a1/toplevel/`). |

## Engineering

| # | Finding | What changed |
|---|---|---|
| UXE-1 | **The petal's three puzzling pieces weren't explained:** `tangentArc`'s two arguments, the one line of trigonometry, why `-90deg` is up. | `tangentArc(radius, sweep)` and the direction of `turn` are said; the fn's five lines are tied to the prose; the radius line is offered as a recipe; `heading(-90deg)` gets its sentence. |
| UXE-2 | **The `round` error is in the module, not at the import.** | Rewritten: a built-in's name can't be declared anywhere, and a namespace doesn't help. |
| UXE-3 | **"A little wider" could miss the wreath,** which sets its own `size`. | The edit is named: `spread` from `40deg` to `50deg`, and why `size` wouldn't reach. |
| UXE-4 | **"The pen faces along the ring" wasn't what the code did** (`around + 55deg`, then `turn(70deg)`). | The sample has a named `lean`: `heading(around + 90deg - lean)`, `turn(lean * 2)`, with a comment. The prose says 35 degrees each way. |
| new | **With the error on the fourth sample, the call goes through `ring`.** | Checked: only main's call is listed. The post says "calls inside one file never are". |

## Product

| # | Finding | What changed |
|---|---|---|
| PM-1 | **"The fourth section"** was the fifth heading, and breaks when a section is added. | Named: "*What you import is fixed*, below". |
| PM-2 | **"Change together" isn't what the reader sees:** the preview shows one program. | The ending walks it: the wreath redraws; the program list marks both programs; choose `flower`. |
| PM-3 | **"With four exports, the list is getting long"** rang false. | The reason is the real one: each use says where it comes from. |

## Design

| # | Finding | What changed |
|---|---|---|
| UXD-1 | **No series table of contents,** which `website/blog/CLAUDE.md` asks for. | "Part 1 of 6", and the six titles with their subjects. Titles are linked as each is published. |
| UXD-2 | **The error screenshot hid the cause and the call,** and its "stale preview" was an empty grid. | The shoot script lets the flower draw, makes the edit in the editor, and scrolls to it: the bad line, the marked call, the last good flower and the panel are all in the picture. |

## The user's read (2026-12-12), after the review

Approved, with these changes. Each is made.

| # | What the user said | What changed |
|---|---|---|
| U-1 | **The workshop is the wrong picture, and it is carried too far.** A workshop is where things are made; a toolbox or toolshed is where tools are kept. And "The workshop never draws anything itself", a section later, should just say "module". This reverses the wording of ID-3, which took the picture from `docs/modules.md`. | The post says toolbox once, where `export` is introduced: "`export` puts a tool in it for other files to take out and use." "Your pen, not the module's" now opens "The module never draws anything itself… Its fns draw where your program calls them, with your pen." `docs/modules.md` had the same picture in two places, so it changed too, to keep one picture for the post and the reference: the introduction says toolbox, and "Imported fns draw with your pen" drops its "counter" and "bench" sentence. The docs change is the user's to approve. |
| U-2 | **`assert` was a surprise:** does it exist? | It does: `docs/debug.md` "assert()", shipped in 0.8.0 (2026-09-04). The post used it with no introduction. It now links the docs and says what it does in one sentence, before the code. |
| U-3 | **Is the series list styled as earlier ones were?** | Not quite. The five earlier series write "Title — what it covers" with a dash, and link every other part. This one used a colon, which also ran into the colons in two titles. Now a dash, as before. The links come as each post is written; all six posts go out in one push, so every list is fully linked by then. |
| U-4 | **A fn's name and a variable's name are the same colour in a post's code.** | A follow-up for this effort: friction log, entry 13. |

### The review of those changes

A change-scoped pass by the content-reviewer over the four changed passages (two in `docs/modules.md`, two in the post).

| # | Finding | Disposition |
|---|---|---|
| R-1 | **"Its tools draw" clashes with "In each tool"** two lines on in the docs, where a tool is the CLI, VS Code or the playground. | Taken. Docs: "its fns draw where you call them, with your pen", which also matches the post. |
| R-2 | **"Take out and use" suggests the tool leaves the box,** or that each importer gets a copy; importers share one value. | Taken in both: "for other files to use". |
| R-3 | **"So an imported fn answers two questions"**: the first question, about names, doesn't follow from the sentences before it. | Taken: "An imported fn answers two questions, in two places:". |
| R-4 | **A bare "checks"** read choppily beside the new sentence about `assert`. | Taken: "checks this". |
| R-5 | **`docs/modules.md` line 42, "A module makes things; it doesn't draw",** is an echo of the workshop. | **Not taken, and for the user to rule on.** It isn't the picture: it states what a module's top level does (it declares fns and builds values), and the sentence after it says so. It is outside what the user raised and outside this change. |
| — | The docs section "Imported fns draw with your pen" opens well without its first sentence; the `assert` sentence is accurate against `docs/debug.md` and its link resolves; no "workshop", "counter" or "bench" is left in either file. | Nothing to do. |

### The user's second read (2026-12-12)

| # | What the user said | What changed |
|---|---|---|
| U-5 | **"fn" should be the full word "function",** in the title and in the prose ("Its fns draw where your program calls them"): there is SEO benefit in spelling it out. And the first use in the body should link the docs' section on functions, as a foothold. | The title is "Move a Function into a Module" and the slug `move-a-function-into-a-module` (the post was unpublished, so the address could still change; the file, its four screenshots and its shoot script are renamed to match). Every "fn" in the prose and the captions is "function". The first use outside the Prerequisites callout links `/docs#syntax-defining-functions` and says Pathogen writes one with the keyword `fn`, so `export fn` in the code is no surprise. Left as `fn`: the code, the keyword where the keyword is meant ("Only `fn`, `const` and `enum` can be exported", "a `fn petal` of your own"), and the compiler's own message, quoted word for word. This file keeps its old name; it is a record. |
| U-6 | **The toolbox in `docs/modules.md`: approved.** | Nothing more to do. |
| U-7 | **R-5 should read "A module *defines* things":** "in modules we define things, in programs we draw or apply things." | `docs/modules.md`: "A module defines things; it doesn't draw." The post's matching line says "It defines functions… and values for other files to use." |

## Found by the screenshots, outside the review

Two defects in the playground, both fixed (friction log, entries 10 and 12): the
error panel was see-through in the dark theme, and it could sit over the file
tree when an error showed as a workspace loaded.
