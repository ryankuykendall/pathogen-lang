# 14: A3, "The Table Says Where: JSON, YAML and CSV Files": drafted, reviewed, ready for you to read

2026-12-12. The third post of *A Program Is a Set of Files*, from the synopsis you
approved in note 09. Nothing is committed.

- **The post:** `website/blog/the-table-says-where.md`, at
  `http://localhost:3000/blog/the-table-says-where`. Dated 2026-12-16.
- **The review:** `reviews/a3-the-table-says-where-review.md`. Twenty-six findings,
  twenty-three taken.

## What there is

| | |
|---|---|
| **Subject** | A star chart of Orion. |
| **Samples** (`samples/post60/`) | `01-json`: seven stars from a JSON file. `02-csv`: the same from a CSV table; the same program but for one path. `03-figure`: the table with its columns declared, and a second file, `lines.json`, for the constellation's lines. `04-chart`: Orion with Sirius, Procyon and Aldebaran, from the table, the lines and a YAML settings file. |
| **Screenshots** (4, each light and dark) | The table in the editor; hover on the imported name; New data file…; the error for a cell that isn't a number. |

## The ladder, as written

1. The numbers in the program (the contrast).
2. One JSON file.
3. The same table as a CSV file.
4. When a cell is read wrong: declared columns.
5. The editor knows the file.
6. A second file joins the first.
7. YAML for the settings, its two traps first.
8. A mistake in a data file.
9. Orion and its neighbours.

## Three things that differ from the synopsis

- **The cell read wrong is a magnitude, not a catalogue number.** The synopsis had "a
  catalogue number with a leading zero". The real catalogue numbers of these stars have
  no leading zeros, and I wouldn't invent padding. Betelgeuse is a variable star, and
  some lists do mark its magnitude with a `v`: `0.5v` makes the column text and the
  program fails far from the table, which is the case for declaring columns. The
  leading zero is stated as a rule, with `02134`.
- **The checks between files are new.** A name in `lines.json` that the table lacks, or
  a class with no colour in the settings, stopped the program with a message that named
  neither file, or drew nothing. Both samples now check with `assert`, and the post
  quotes what the check says. (The review's first finding.)
- **A row can't be called `star`.** It's the built-in that draws a star shape. The
  programs say `row`, and the post says why in its opening list.

## The star data

Right ascension in hours and declination in degrees (J2000), and magnitudes, rounded
to the table's two or three places. I typed them from catalogue values and checked
three of the less familiar ones (Meissa, Hatysa, Saiph) against published pages; they
agree to the rounding. **The other nine are unchecked by a second source.** Say if you'd
like each one checked and cited.

## Checked

- `a3/verify-post.ts`: see the session's report for the final count. Beyond the page,
  the embeds and the screenshots, it holds each listing in the post to the sample it
  comes from, makes the three changes the post invites and draws each with the command
  line, and takes the last sample through Open in Playground.
- `a3/quoted-messages.ts` prints the seven compiler messages the post quotes, from the
  post's own samples. All seven match the post.
- `format:samples` clean; `compile:samples -- --post=60`, four programs;
  `validate:samples`, no warnings.

## Found while making it (friction log, entries 23 to 26)

- **New data file…'s list of kinds is cut off in a short window** (780 px): its first
  row is above the top of the window. A small product defect, not fixed.
- **A text cell in a number column fails far from the table,** with a message that names
  no file.
- **An unquoted colour in YAML is silent all the way through:** the value is `null`, and
  a style that uses it draws with no warning.

## Not taken from the review

- **Naming VS Code** for hover and completion: that release isn't out.
- **Reordering the title to "JSON, CSV and YAML"**, the order the post teaches them in.
  The title is yours; say if you want it.
- **Hiding the workspace's id** in the screenshots' breadcrumb: it is the product's.

## For you

1. **Read the post.**
2. **The title's order:** "JSON, YAML and CSV" as approved, or "JSON, CSV and YAML" as
   taught?
3. **The star data:** fine as checked, or cite a source for each row?
