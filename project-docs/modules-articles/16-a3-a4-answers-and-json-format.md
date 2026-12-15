# 16: your answers on A3 and A4, a source for each table, and one way to write JSON

2026-12-13 and 14. Your answers to notes 14 and 15, and what each led to. Nothing is
committed.

## Your answers

| Question | Answer | What was done |
|---|---|---|
| A3's title order | "title order is fine" | Nothing. |
| A3's star data | "Add or cite a source for the data" | The table is now the Bright Star Catalogue's, and the post names and links it. Below. |
| A4: commit the downloaded world-atlas file? | "fine so long as the license allows for this" | It does. Below. |
| A4: the crease pattern | "we should be able to trust this result" | Published on the checks in note 15. |
| JSON in the samples | Display it as `JSON.stringify(data, null, 2)` would, everywhere | One rule, a formatter, a test. Below. |

## The star table has a source now, and eight rows changed

The first table was typed from memory. Checked against the **Bright Star Catalogue,
5th revised edition** (Hoffleit and Warren, 1991; VizieR V/50), eight of its twelve
rows differed:

| Star | Was | The catalogue |
|---|---|---|
| Betelgeuse | ra 5.919 | 5.920 |
| Rigel | mag 0.13 | 0.12 |
| Alnilam | mag 1.69 | 1.70 |
| Alnitak | mag 1.77 | 2.05 |
| Meissa | mag 3.33 | 3.54 |
| Hatysa | ra 5.590 | 5.591 |
| Procyon | dec 5.22, mag 0.34 | 5.23, 0.38 |
| Aldebaran | mag 0.86 | 0.85 |

- **Alnitak and Meissa are the two that matter.** Each is a double star. The catalogue
  gives the brighter star's magnitude; the numbers I had typed were the pair's
  together. Both are dimmer in the chart now.
- **`a3/star-data.ts` is the record.** It holds each row as the catalogue prints it
  (hours, minutes and seconds), works the table's numbers out, and checks every star
  row in the four samples and in the post, the row the post gives a reader to add
  (Alhena) included. `--write` rewrites the rows that differ.
- **The post links the same twelve rows on VizieR,** so a reader can check the table
  against its source, which is the post's own argument for keeping a table in a file.
- **How it was read:** VizieR's main host answered 404 to the fetch tool; its mirror at
  the Center for Astrophysics answered. The link in the post is the mirror's.
- **Nothing else moved:** the five named stars are the same five, the three at
  `nameBelow: 0.4` the same three, and every quoted compiler message is unchanged
  (`a3/quoted-messages.ts`). Four screenshots retaken, since the table is in them.

## The world-atlas licence allows it

world-atlas is under the **ISC licence**: "Permission to use, copy, modify, and/or
distribute this software for any purpose with or without fee is hereby granted,
provided that the above copyright notice and this permission notice appear in all
copies." Natural Earth's data, which it packages, is in the public domain.

The condition is that the notice travels with the copies, so it is now in three places:

- **beside the file** in the repository (`03-world/data/LICENSE-world-atlas.txt`), as
  before;
- **at the end of the post,** in full, under "The map data", since the post's page
  carries the file's text;
- **in each map program's first comment,** as the copyright line, the licence's name
  and the project's address, since a workspace made from a sample holds no `.txt`.

The same section now says where the six towns' positions come from: their Wikipedia
articles. Three of the six I had typed were off by 0.01 of a degree; `a4/build-data.ts`
holds each article's printed value.

## JSON, written one way

Your request was `JSON.stringify(data, null, 2)`, "so that object keys are sorted and
the data is more readable". Two things in it needed your word, and you gave it:

- **Keys stay in the file's order.** `JSON.stringify` doesn't sort; a star's row still
  starts with its name, and GeoJSON with its `type`.
- **A list of only numbers or strings stays on one line.** Exact `stringify` puts every
  number on a line of its own: the FOLD file went from 11 lines to 248, and Iceland's
  coast to 1,832.

| | Before | After |
|---|---|---|
| A star's row in `stars.json` | one line, laid out by hand | six lines, a key to a line |
| A place in `iceland.geojson` | 453 places run together on one line | `[-15.543, 66.229]`, one to a line |
| `bird-base.fold` | 11 lines, each list on one line | 66 lines, a point or a crease to a line |
| `countries.topojson` (108 KB) | as world-atlas publishes it | **the same**: indented it is 433 KB, over a sample's limit, and nobody reads it in the panel. A file over 64 KB is left alone. |
| A post's ```` ```json ```` listings | laid out by hand | the same rule; part 4's three changed |

- **The rule is in one place,** `scripts/lib/format-json.ts`.
- **`npm run format:samples -- website/blog/samples/postN`** now writes a sample's JSON
  files this way as it formats its programs. **`scripts/format-post-json.ts`** does a
  post's listings.
- **`tests/blog-json-format.test.ts`** holds every such file and every listing to it,
  in the full suite.
- **Written up** in `website/blog/CLAUDE.md`, "JSON in posts and samples".

Part 4 prints the FOLD file whole, so that listing is 66 lines in the post where it
was 11. Say if you'd rather the post showed it cut short.

## A mistake of mine, undone

To format the JSON files I ran `format:samples` over all of `website/blog/samples`
instead of the four posts' folders. It rewrote **156 programs of older posts** that
aren't clean under the current formatter. I put every one back: a script formatted each
file's committed text, found it equal to what was on disk (so the sweep was its only
change), and wrote the committed text back. `git status` shows no sample of an older
post changed.

Two things from it:

- **156 older sample programs aren't formatter-clean today.** The formatter has moved
  since they were written. `validate:samples` reports that as a warning for each. Not
  touched; it is a sweep of its own if you want it.
- The trap is written into `scripts/CLAUDE.md` and the blog's checklist: name one
  post's folder.

## Checked after all of it

- `a3/star-data.ts`: every row matches the catalogue.
- `a2`, `a3` and `a4` `verify-post.ts`: 17, 21 and 19 of their checks pass.
- `validate:samples` on posts 60 and 61: no warnings.
