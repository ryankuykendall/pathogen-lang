# Note 38: the crease pattern post after your answers to note 37 (2026-12-22)

Nothing is committed. The post is at http://localhost:3000/blog/a-crease-pattern-that-checks-itself.

## Your answers, and what was done

| You said | Done |
|---|---|
| 1. "The recording is pretty good. Let's go with what you captured" | Kept as it is. The recording feature stays as built |
| 2. "if you changed the linecap to round that would make the nubs a little cleaner" | `stroke-linecap: round` on the kit's two fold styles, on the same styles in the three one-file samples, and on the check program's grey creases. Each fold line now ends as a rounded tip inside the black outline. The dashes round too. Both screenshots retaken |
| 3. "let's go ahead and add it now, and then update affected blog posts to use the updated syntax" | **`obj.key = value` is built** (below), and two posts use it: this one's kit, and part 2's (the weaving draft), which is live |
| 4. "Let's wait for a final review until you address items 2 and 3" | Both are addressed. The post is ready for that read |

## `obj.key = value`

| | Before | After |
|---|---|---|
| `tally.count = 5;` on an object | `Cannot assign to property 'count'` | sets the key, as `tally['count'] = 5;` does |
| `tally.length = 5;` | the same error | an error that says why, and what to write: `length` is the number of keys, and brackets set a key of that name |
| A write to an `enum`, with a dot | the same error | an error that says an enum's members are fixed, and how to copy it |
| A write to an `enum`, with brackets, or `Object.delete` on one | **changed the enum, silently** | the same error as with a dot |
| `corner.x = 5;` on a Point | `Cannot assign to property 'x'` | unchanged |

- Docs first: `docs/objects.md`, "Writing Properties", rewritten; a paragraph in `docs/syntax.md`, "User-Defined Enums".
- The whole change is in the evaluator. The grammar, the formatter and the editor already had the statement, since a layer's `styles` is set with it.
- Command line and playground: checked (below). VS Code: see "Still open", 3.
- **One decision I made without asking: an enum is now fixed.** A dot write would have been a second way to change one, and the bracket write that already could was an oversight. No program writes to an enum: none of the 237 stored ones, none of the 759 in the repository. It is one test's worth of change to take back.
- The code review found one more thing, there before and fixed now: a path function that also gives a result (`arcFromPolarOffset`), written to a key or to an item of a list, drew nothing and kept the wrong thing.
- The full record is `project-docs/object-property-assignment/01-what-was-built.md`.

## What changed in the two posts

**This post's kit** counts as it was first written:

```pathogen
fn arrive(points, point, other, kind) {
  let here = meeting(points, point);
  if (kind == 'mountain') {
    here.mountains = here.mountains + 1;
  }
  if (kind == 'valley') {
    here.valleys = here.valleys + 1;
  }
  here.directions.push(deg(atan2(other.y - point.y, other.x - point.x)));
}
```

- `check` writes what it finds onto each point (`here.byCount = …`), where it built a second object with seven keys. Its listing in the post went from 27 lines to 17, and a helper with a block is gone.
- The post shows `arrive` and says how `here.mountains = here.mountains + 1;` reads.
- The review asked for one rename, taken: a point's `angles` are its creases' `directions`, since the rule's angles are the gaps between them.
- The kit's message moved from line 235 to line 231; the post's error listing and the checks follow.

**Part 2's kit** (live): `sampler` gives a draft its place with `draft.at = at;` and `draft.nameAt = …;`, where it spread the draft into a new object. Its drawings are the same bytes, and the post's text never showed those lines.

Part 3's `{ ...thread, stitches: … }` stays: `thread` comes from an imported file, which is fixed, so a copy is the right thing there.

## Reviews of this round

Both in `reviews/b7-round-2-property-writes-review.md`.

- **Code:** no defect in the change; the path-function gap above, fixed; two test gaps, filled.
- **Content** (the docs section and the post's reworded passages): eleven findings, all taken. Three were wrong statements: a spread copy doesn't protect an object inside it; "two pieces of one kind in opposite directions" also described every unit's centre; and "the simulator ignores the rest" isn't so, since it reads a line's opacity.

## Checks

All on the final state of the code, the samples and the text.

| Check | Result |
|---|---|
| `tests/object-property-assignment.test.ts` (new) | 39 tests |
| Full suite (`npm run test:run`) | 365 files, 12,677 pass (12,630 before this round) |
| The dot write in the playground, `object-property-assignment/verify-playground.ts`, dev site | 13 of 13: a counting loop draws what the command line draws; `tally.length = 5`, a write to an enum (both forms) and `corner.x = 5` each show their message in the error panel on their line; the page's compiler, formatter and editor diagnostics agree with the command line's to the letter |
| `b7/check-creases.ts`, the kit rewritten | **2,503 of 2,503,** and every number in `facts.json` is what it was; only the messages' line numbers moved |
| `b7/quoted-messages.ts` | 21 cases, as expected (lines 231 and 232 for the two rules) |
| `validate:samples` post70 | 0 warnings, five drawings |
| `b7/verify-post.ts`, dev site | **158 of 158,** with the recording's time bar still a note there. It now also holds the kit to round line ends and to the dot write the post describes, and `arrive` to being an exact run of the kit's lines. The exported file, with its round line ends, opened in Origami Simulator: no warning, 64 valley, 66 mountain, 28 edge, 96 faces, as before |
| Part 2 (the weaving draft), its kit rewritten | Its three drawings are the same bytes; `b2/check-drafts.ts` passes; `b2/quoted-messages.ts` gives the same lines; `b2/verify-post.ts` **37 of 37,** which opens the sample in the playground and draws it |
| `check-links` | 68 pages, 2,333 links, 0 broken (one more link than before: the post's to "Writing Properties") |

## Still open

1. **Your final read of the post.**
2. **The enum decision** above: keep, or take back?
3. **The VS Code extension** hasn't been rebuilt since before the `calc()` rules, so the installed one has neither those nor this. It needs `npm run build:vscode` and an install to check.
4. After a push: the production check that the recording answers a request for part of the file (206).

## Your answers (2026-12-22, later)

| Question | You said |
|---|---|
| 1. The final read of the post | "approved" |
| 2. The enum decision | "solid defensive updates to enum" (kept) |
| 3. The VS Code extension | "I'll do a check on the extension once we get the series completed" (so: no rebuild now; it is owed after part 8 and the status article) |

Item 4 still waits on a push. You have not said to commit or to push, so nothing is committed. Next: part 8, the route, synopsis first (note 39).
