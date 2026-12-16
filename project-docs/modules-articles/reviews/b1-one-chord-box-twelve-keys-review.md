# Review: "One Chord Box, Twelve Keys" (B1)

2026-12-15. The four-persona review of `website/guidelines/agentic-review.md`
(content-reviewer), on the first draft of `website/blog/one-chord-box-twelve-keys.md`,
its three samples and their six drawings. The two screenshots were being taken while it
read; it reviewed their alt text and captions. Twenty-one findings in two messages.
Nineteen were taken, two were not.

## What the reviewer checked and found right

"A strong post." The C major sum, the real error messages and the barre explanation
teach well, and every shape and fingering in the six drawings is right. To keep as they
were: the opening chore; "No row has a name"; the `&&` example with its real error; the
barre and finger-renumbering bullets; the neck strip as "the key to the page"; the
A-shape row as an exercise; the tunings linked to Wikipedia; the screenshots' alt text
and captions.

## Must fix

| # | Finding | What changed |
|---|---|---|
| 1 | **Two ways of numbering strings.** The prose called the A string "String 1" (counting from 0 on the left), while the page says "string 6" in players' numbering (1 is the highest). A teacher reads the first as wrong; a non-player can't find string 6. | **The table speaks the teacher's language now.** `root` is the string's number as players count it (C major's is 5, the E shape's 6, the ukulele shape's 1), in the data, the first sample and the post's row. The kit's `rootIndex` turns it into a place in the lists. "What to know first" says how players number strings. |

## Also taken

| # | Finding | What changed |
|---|---|---|
| 2 | **"C sharp" in the prose, `Db` in every drawing;** `#` and `b` never explained. | A bullet: five notes have two names, written `C#` or `Db`, and the kit writes one for each. The YAML's comment no longer says "C sharp". |
| 3 | **"The lowest-sounding on the left" is false on the ukulele's page** (its left string is higher than the next two). | "In the order they sit on the neck; on a guitar that puts the lowest-sounding string on the left." |
| 4 | **On the twelve-key pages a chord's name sat nearer the box above than its own.** | The kit places names: `nameRise` is 14 over a box with no rings or crosses and 24 over one with them, and `twelveKeys` gives each box a `nameAt`. Rows are 148 apart, from the box's own height. |
| 5 | **"Change the table, not the program" changed the program;** "bigger boxes are `gap` and `fretHeight`" broke the page; the left-handed bullet named the wrong functions. | The section is "A new page from a new row". `twelveKeys` takes a `page` (width, top, how many across) and works the row spacing out from the measures; the bullet says the page's size is the program's. Left-handed: `marks`, `dots` and `fingering`. |
| 6 | **Music terms left untranslated:** key, major and minor, "a tone lower", the nut, the "fret N" label, "one fret lower". | Each said once: "in all twelve keys" where the chore is told; major and minor at `suffix`; "two frets lower"; the nut in the first bullet; the fret label as the second thing a barre changes; "one row further down". |
| 7 | **"Open it" came after Still missing,** and the assert quoted `ukulele.pathogen` before it was introduced. | The post ends on Still missing and what is next. Open in Playground starts the section that uses the workspace; the assert follows the table of programs. |
| 8 | **"Path commands cannot be used…" for a function that writes only text** would puzzle a reader; "an error in a module always names…" wasn't true of the message above it. | A sentence on why the message says that; "always" gone. |
| 9 | **Still missing repeated the two language quirks,** with "harder than it should have been" and "yet". | That paragraph is cut. Still missing is what the craft lacks: several pages as one PDF, and staff notation. |
| 10 | **The file tree was an h3 in the middle of the barre section;** the template puts the files second. | "The project's files" is the second section, with the tree screenshot and a line on each file. "The finished project" is a section of its own. |
| 11 | **A sixth row runs off the page,** and the post didn't say what to do. | "Make the `ViewBox` and the paper's `rect` 662 wide where they are 560." |
| 12 | **The shape that moves, E major, was never drawn open:** the table had E minor. | E major is the table's fifth open chord, in E minor's place. "The last box above, E major." |
| 14 | **A first-fret barre box had no nut.** | `dots` draws the nut when the barre is at fret 1, and the post says so. |
| 15 | **"What the kit holds" left out five functions** and that `dots` draws the nut. | Both added. |
| 16 | **"`null > 0` is a sum on nothing":** a comparison isn't a sum. | "Arithmetic on nothing", the message's own word. |
| 17 | **The `fingering` listing leaves out the unplayed-string test** without saying so. | Its comment says so. |
| 18 | **"Written with a 5" wasn't explained.** | "The note 7 above it, called its fifth, so the name ends in a 5." |
| 19 | **"A shape is six numbers"** against the four things a chord is. | "A shape is a fret for each string. A key is one number more." |
| 20 | **"34 for the note beside it"** in the kit: "note" reads as a musical note. | "The fret label". |

## Not taken

| # | Finding | Why |
|---|---|---|
| 13 | **Two rows titled "The A-shape major chord"** (the ukulele's, and the guitar row the post has a reader add). | Each is its page's heading, and the line under it names the instrument. "The ukulele's A-shape major chord" over "Ukulele, standard tuning" says it twice. |
| 21 | **Real ♭ and ♯ in the names.** | Tried first, before the review: in the name's serif face the signs came from another font, set wide of the letter, and which font differs from one reader's machine to the next. `Bb` and `F#` draw the same everywhere. The post says how the kit writes them, and that the list is one place to change. |

## Found on the way

- **The New Workspace page counts seven files where the embed counts eight** (friction
  log 52). The post said eight; it says what the page shows.
- **The screenshots were retaken** after findings 1, 4 and 14 changed the page and the
  table.
