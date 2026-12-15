# 15: A4, "Files Other Tools Write: GeoJSON, TopoJSON and FOLD": drafted, reviewed, ready for you to read

2026-12-12. The fourth post of *A Program Is a Set of Files*, from the synopsis you
approved in note 09. Nothing is committed.

- **The post:** `website/blog/files-other-tools-write.md`, at
  `http://localhost:3000/blog/files-other-tools-write`. Dated 2026-12-17.
- **The review:** `reviews/a4-files-other-tools-write-review.md`. Sixteen findings,
  fourteen taken.

## What there is

| | |
|---|---|
| **Samples** (`samples/post61/`) | `01-coast`: Iceland's coast from a GeoJSON file. `02-places`: the coast and six towns, each feature's `kind` choosing its layer. `03-world`: the world's 177 countries from a TopoJSON file, through a reader module; and a second program, Iceland alone from the same file. `04-crease-pattern`: the bird base as a sheet to print, from a FOLD file. |
| **The module** | `03-world/parts/topojson.pathogen`, 74 lines: `arcsOf` and `ringsOf`. The synopsis guessed thirty. |
| **Screenshots** (2, each light and dark) | New data file… with its list open; hover on the imported `.fold` file. |

## The data, and where it came from

**This is the one thing in the post I'd ask you to look at before anything else.**

| File | Source | Licence |
|---|---|---|
| `countries.topojson` (108 KB) | `world-atlas` 2.0.2's `countries-110m.json`, byte for byte | ISC, © Michael Bostock; its notice is beside the file as `LICENSE-world-atlas.txt`. The data is Natural Earth's, which is public domain. |
| `iceland.geojson` | Iceland's main island taken out of the same package's `countries-50m.json` and written as GeoJSON; six towns added, their positions typed in | The same |
| `bird-base.fold` | Worked out in `a4/build-data.ts` on a unit square | Ours |

- **I downloaded the package.** The post is about files other tools write, and a file I
  wrote by hand wouldn't be one. I fetched the npm registry's public tarball (nothing
  about this project went with the request), unpacked it under `tmp/`, and built the
  three files with `a4/build-data.ts`, which is the record. Say if you'd rather the
  data came another way.
- **Committing it puts a third-party file in the repository,** with its licence beside
  it. The licence asks that its notice travel with copies; a `.txt` isn't a file a
  workspace holds, so the notice is in the repository and not in the embed. The post
  credits world-atlas and Natural Earth by name, with links.
- **The six towns' positions** are typed from memory of their published coordinates, to
  two places. Unchecked by a second source.

## The crease pattern

The synopsis said "the crane's crease pattern". The file holds the **bird base**, the
folded shape every crane starts from: a crane's own pattern has more creases, and I
wouldn't draw those from memory. The post says "bird base" throughout, and the series
lists in all four posts now say "a paper crane's first folds".

I derived which creases are mountain and which valley by reasoning about how the base
stacks, and `build-data.ts` checks the result against Maekawa's and Kawasaki's rules at
every vertex inside the paper (it stops if either fails). Those rules are necessary,
not sufficient. **The reviewer agreed with the assignment and put its confidence at
about 85%.** If you know a folder, this is worth five minutes of their time; if it's
wrong, it is wrong by swapping letters, and the drawing code doesn't change.

## Two things that differ from the synopsis

- **A crossing at 180°.** Russia and Fiji cross the line where longitude starts again,
  and the published file doesn't cut them there. Drawn as it comes, each drags a streak
  across the map. The module carries such a shape on past 180, and the post says so.
- **The editor's rung is one hover,** as the synopsis's screenshot list had it. The
  review asked for completion and the misspelt-key underline too; I didn't check those
  for a `.fold` file, so the post doesn't claim them.

## Checked

- `a4/verify-post.ts`: 19 of 19 pass on the final build. It holds the post's listings
  and counts to the files, and takes the world map through Open in Playground to a
  workspace with both programs.
- `format:samples` clean; `compile:samples -- --post=61`, five programs;
  `validate:samples`, no warnings.
- The full suite, run by itself after the review's changes: 353 files, 11,898 tests
  pass.
- Gallery pages for the five programs: `website/bbwp/2026-12-12-16:11:51` to
  `16:12:02`, `--modules-articles--a4-…`.

## Found while making it (friction log, entries 27 to 31)

- `polygon` and `arc` are built-in names, as `star` was.
- The world's 8,246 places compile at once; the finer files weren't tried, and one
  country's ring there may pass the evaluator's 32,000 turns of a loop.

## For you

1. **Read the post.**
2. **The data:** is the downloaded world-atlas file acceptable to commit, with its
   licence beside it?
3. **The crease pattern:** publish on the checks above, or have a folder look first?
