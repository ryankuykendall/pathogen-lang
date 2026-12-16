# 21: "One Chord Box, Twelve Keys" (B1), the draft for your read

2026-12-15. The first post of the second series, "A Kit and a Table", written to the
synopsis you approved (note 20, B1). Nothing here is committed.

## Where to read it

- The post: `website/blog/one-chord-box-twelve-keys.md`, at
  `http://localhost:3000/blog/one-chord-box-twelve-keys` on the dev site (built).
- Its samples: `website/blog/samples/post64/` (`01-box`, `02-chords`, `03-twelve-keys`).
- Its screenshots: `website/blog/images/one-chord-box-twelve-keys-{files,table}[.dark].png`.
- The review: `reviews/b1-one-chord-box-twelve-keys-review.md` (21 findings, 19 taken).
- The post as built, whole: `b1/post-light.png`, `b1/post-dark.png`, `b1/post-phone.png`.

## What it is

| The synopsis asked for | The draft has |
|---|---|
| A kit: a chord box (strings, frets, dots, a barre, open and muted marks, a position number) and a fretboard map | `parts/fretboard.pathogen`: `grid`, `marks`, `dots`, `fingering`, `chordName`, and the neck strip (`neck`, `neckNotes`, placed by the formula from "The Fretboard Is a Formula") |
| `chords.json`: frets and fingers per string | Five open chords and four movable shapes, each with `frets`, `fingers`, `root` (the string's number as players count it) and `suffix` |
| `tunings.yaml`: standard, drop D, ukulele | Those three, as note numbers with the note names in comments |
| One movable barre chord in all twelve keys, each box named by the kit | A page of twelve boxes from one line of the program; four programs that differ by that line |
| Still missing: no multi-page PDF; staff notation isn't attempted | Those two, said once |
| Two screenshots: the tree; the chords file beside the page | Those two, light and dark |

Three samples ladder to it: one box (the kit alone), five chords from the table, the
page.

## How it was checked

- **The chords:** `b1/check-chords.ts` works out the notes each shape sounds, at every
  fret from 1 to 12 for the movable ones, and compares them with the chord it is named
  for. All pass. The tunings are compared with the three Wikipedia pages the post links,
  which were opened and read (2026-12-15).
- **The post against the samples:** `b1/verify-post.ts`, 28 checks, all pass: the JSON
  and YAML the post prints are the files'; the kit functions it prints are in the kit to
  the letter; the three compiler messages are what the compiler says; the row it tells a
  reader to add compiles into the page it describes; the embeds draw in light, dark and
  on a phone; another program opened in the last embed shows that program's page; Open in
  Playground makes a workspace with every file that draws the page.
- **Samples:** formatter-clean, `validate:samples` 0 warnings on all six drawings.
- **Tests:** `tests/docs-examples.test.ts` and `tests/blog-json-format.test.ts` pass.

## What I changed from the synopsis, and why

- **"Fretboard map" is a strip, not a full neck.** One string, twelve frets, the note at
  each: the string the chord is named from. It is what makes the page teach ("the note
  under the barre names the chord"). A full six-string map would be a second page.
- **Drop D has its own shape.** The synopsis said "the same shapes, another tuning". A
  barre shape for standard tuning isn't a chord in drop D, so the drop D page is the
  one-finger power chord, which is what drop D is used for. Each movable shape's row
  names the tuning it is for, and the kit refuses a shape and a tuning that disagree.

## Three things about the language, for you to decide

Writing the kit ran into these. The post works around each and tells the reader, early.
They are entries 46 to 48 of the friction log.

1. **`&&` works out both sides.** `fret != null && fret > 0` is an error when `fret` is
   null. The first data file with a gap hits it.
2. **A function can't write text into a text layer.** Called as a statement there, it is
   refused with "Path commands cannot be used inside a TextLayer apply block", though it
   holds only `text()`. The kit returns a text block for the program to place.
3. **The formatter writes a six-number list on eight lines.** The first sample is a third
   lists. The rule you chose for JSON (a short list of numbers or strings stays on one
   line) would fix it, and would change what "formatted" means for every published sample
   that has such a list.

If any of them changes, the post gets simpler: a bullet in "What to know first" and a
section ("A gap in a list", or "A function that returns its lettering") go or shrink.

## Not done

- The other seven posts of the series.
- The series list at the top names the seven crafts to come without titles or links;
  each post adds its line as it is written.
