# The editor's warnings in the playground: content review of four docs changes

2026-12-05. The content reviewer on the four changes that go with note 131, each read in its place: `docs/svg-import.md` and `docs/data-import.md` ("In the editor"), and two in `docs/debug.md` ("Warnings"). Read-only. Three must-fixes and three improvements, all taken; four smaller points answered.

## Before and after

| | As sent to review | Now |
|---|---|---|
| `svg-import.md`, the selector bullet, after the message | The program still compiles, because the query gives `null`. In the playground, hover the underline to read the warning; it's also a **warn** row in the console. The playground checks the program in the preview and the modules it imports, each time that program compiles. | An underlined selector doesn't stop the program: `querySelector` gives `null` for it, and `querySelectorAll` gives no elements. Hover the underline to read the warning; in the playground it's also a **warn** row in the console. The playground checks the program in the preview, and the modules it imports, each time that program compiles without an error; a file it doesn't import isn't checked. |
| `data-import.md`, the key bullet, at its end | The program still compiles, because reading such a key gives `null`. In the playground, hover the underline… (as above) | An underlined name doesn't stop the program: reading it gives `null`. Hover the underline to read the warning; in the playground it's also a **warn** row in the console. The playground checks the program in the preview, and the modules it imports, each time that program compiles without an error; a file it doesn't import isn't checked. |
| `debug.md`, the first bullet of "They appear:" | …and as a yellow squiggle on the line in the editor, which shows the warning when you hover it; | …and as a yellow squiggle on the line in the editor; hover the squiggle to read the warning; |
| `debug.md`, a new paragraph | The editors add warnings of their own about imported files: a key that no item of a data file has, or an id that an SVG file doesn't have (…). They show the same way in the playground and in VS Code. They aren't the compiler's: the CLI doesn't print them, the structured result doesn't list them, and strict mode doesn't count them. | The editors add warnings of their own about imported files: a name the program reads that the file doesn't have, such as a data file's key or column, or an SVG file's id or class (…). Both editors underline them like the compiler's warnings, with the words on hover; the playground also lists them in its console. They aren't the compiler's: the CLI doesn't print them, the structured result doesn't list them, and strict mode doesn't turn them into errors. |

## Must fix

1. **"The query gives `null`" was false for `querySelectorAll`,** which the underline also covers. "Each time that program compiles" took in compiles that fail, which show their error instead. And "In the playground, hover…" read as though VS Code had no hover.
2. **"Such a key" pointed at the wrong key:** the sentence before it is about a key only some items have, the one case that isn't underlined. It also left out the column `columns` leaves out.
3. **"They show the same way in the playground and in VS Code"** read as "identical". VS Code has no console row, and checks the files open in it, not the program in a preview.

## Should improve

4. The new paragraph's list of names left out a CSV column and an SVG class.
5. "Doesn't count them" was vague: strict mode is defined on that page as turning warnings into errors.
6. "Which" could attach to the editor rather than the squiggle.

## Answered, nothing changed

- **The same two sentences on both import pages:** kept. A reader lands on one page.
- **"Modules":** the right word for the files a program imports.
- **"Squiggle" on the debug page, "underline" on the import pages:** the debug page's word is its older text; left.
- **"The modules it imports":** the check covers every module the program reaches, through other modules too. "Imports" was left to cover both.

The reviewer didn't confirm what `querySelectorAll` gives when nothing matches; "gives no elements" is true of the empty list it gives (`docs/svg-import.md`, "Finding elements").
