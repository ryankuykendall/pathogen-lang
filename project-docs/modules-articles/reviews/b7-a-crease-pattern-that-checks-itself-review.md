# Review: "A Crease Pattern That Checks Itself" (B7), 2026-12-21

The four-persona content review (`website/guidelines/agentic-review.md`), run on the first
full draft with its samples, `b7/sources.md`, and a description in words of the two
screenshots and the recording, which the reviewer can't see. 18 findings, all taken; two
were taken further than asked (F5, F16). The reviewer was asked six questions, the first
at the user's word.

## The title (the user: "you could also ask the reviewers which title they think is best")

| Persona | Rank | Why |
|---|---|---|
| UXD | a, b, c | (a) names what the green and orange picture shows. |
| UXE | a, b, c | The program really does stop on a broken rule. |
| PM | a, b, c | (a) is the only one that says why to read it. |
| ID | b, a, c | (b) promises nothing the rules can't keep. |

(a) "A Crease Pattern That Checks Itself", (b) "One Fold Unit, a Whole Sheet", (c)
"Molecules: a Crease Pattern from Parts". **(a), three to one,** and the title kept. The
dissent is worth keeping in mind: "checks" is not "proves", and the reviewer held the post
to that in F2. (c) is out on the evidence: "molecule" is in neither the post nor a page
read.

## The other questions

- **Does the post overclaim?** Yes, in two places (F2, F3), now reworded.
- **Is the order right?** Yes. Two names were used before they were explained (F7, F15).
- **Can a reader follow "Watch it fold" from the post alone?** Not as first written (F1).
  With the new first step, yes, and the text and alt text are enough for a reader who
  never plays the recording.
- **The samples' names:** `fold`, `byCount` and `byAngle` read well. Four others didn't
  (F16).
- **Terms that switch:** "unit" for a length as well as for the folds (F8), and two more
  (F17). "Tile" never appears.

## Findings

| # | Where | What was wrong | Done |
|---|---|---|---|
| F1 | "Watch it fold", step 1 | A reader working in order still has the units stacked and `check` on the chip, and Export takes the program the preview shows: they would export the check's drawing, or find main refusing to draw. | Step 1 says to put `bricks` back, choose **main** on the chip, open the `⋮` menu, and press **Download**. |
| F2 | "Watch it fold", "Still missing" | "Passing both rules means a sheet could fold flat" contradicts "necessary, and not enough". Passing both doesn't settle even one point. | "Neither rule stands in the way of a flat fold"; "the kit says whether any point breaks a rule, and the simulator shows this one sheet folding, here as far as 96 percent"; "even one point can pass both and not fold flat", with its page. |
| F3 | Five sentences with no page behind them | What a valley and a mountain fold are; "found out with the paper in your hands"; FOLD as "the format origami tools exchange"; "the simulator doesn't check the two rules"; "some origami is taught as a sequence of folds". | Two more pages read (the Yoshizawa–Randlett page again, for the two definitions, and FOLD's specification). The first is now the page's words; the second is cut; FOLD is "a file format for origami models" with its three keys; "the simulator's page mentions no check". The last one stays: the paper says it, and its sentence is now quoted in `sources.md`. |
| F4 | "The kit", "Change it" | "The kit wouldn't change" for a second unit, when the kit fixes a unit at two steps square; "expect rings at first", when `join` can stop the program instead. | "A second unit two steps square"; "or a message that two units disagree about a crease". |
| F5 | Every sample, in the dark theme | The embed's canvas is transparent over a near-black page: dark lettering, a black edge and pure blue valleys nearly vanish. Read from code; confirmed on the page (`tmp/b7/dark-embed-4.png`). | **Further than asked.** A pale `page` behind samples 1 to 3 and the check. For `main.pathogen`, which goes to the simulator, the sheet is now one rectangle with a pale fill and a black outline (`kit.outline`, layer `paper`) in place of the `edge` layer's 32 pieces. Tried in the simulator before it was kept: the same 64 valley, 66 mountain and 28 border edges, 96 faces, no warning. |
| F6 | "When a rule is broken" | Three sections ask for edits and never say where: an embed can't be edited. | A paragraph on **Open in Playground** before the first edit. |
| F7 | Two listings | `ofKind` is called and never mentioned; `kit.`, `waterbomb.` and `table.` are used and the imports never shown. | A sentence for `ofKind`; the listing in "The sheet" starts with the three imports, and a paragraph explains them. |
| F8 | "One unit is a millimetre" | "Unit" is the post's word for the repeated folds; here it meant a length. | "A length of 1 in a drawing is a millimetre"; "not in millimetres"; "Millimetres, again"; two comments in the samples. |
| F9 | "The kit" | "One thing the samples didn't have": the kit has several, and two of its functions differ from the samples'. | The paragraph names the two changes and says what else is there. |
| F10 | The recording's caption | It gave the one count that matched. | "It read all 64 valley folds. It counts fewer mountain folds than the program drew, 66 for 80, because it joins pieces that run straight on." |
| F11 | "Two rules at every point" | "Half the corners": 11 of 21 on the sampler. | "About half". |
| F12 | "What to know first" | "Every sheet from one unit to sixty-four" reads as every sheet of up to 64 units. | "From one unit by one to eight by eight". |
| F13 | "Units laid like bricks" | "Lower end first": `nameOf` puts the left end first, or the upper one. | Said as it is. |
| F14 | "What to know first", an alt text | "Dash-dot": the mountain's line is a dash and two dots. | "Lines of a dash and two dots". |
| F15 | "The sheet" | `at` isn't in the listing, and earlier it was a different point. | A sentence. |
| F16 | Names in the samples | `mustFold` and `folds` promise what F2 took back; `end` is a number in `unit` and a point in `crease`; `for (unit in units)` hides the function `unit` in sample 2; `here` reads as a point and is a record. | `mustPass`, `passes`; `stepX`, `stepY`; `unitCreases`; a sentence for `here`. **Further than asked:** the check's drawing says "N of them break a rule". |
| F17 | Terms that switch | A piece counted as a crease without saying so; "the first rule", `byCount` and "Maekawa's rule" for one thing. | "The program counts each piece as a crease"; the rules by name, with their fields beside them. |
| F18 | Both mistakes break the same rule | The reader never sees the angle rule fail. (The independent check's author had said the same.) | "Break the other rule" in "Change it", with the one-line change and its message; `b7/quoted-messages.ts` produces it. |
| | Left over, "Still missing" | "Checks what can be checked point by point" (untrue after F2); "any unit on a grid" (contradicts F4). | "Checks two things at each point"; "a unit two steps square". |

## What the independent check's author found, outside the review

Not a reviewer, and the most useful reading the kit had: the agent that wrote
`b7/check-creases.ts` tried inputs where a reviewer reads.

| What | Done |
|---|---|
| Both mistakes in the post break Maekawa's rule only, and the message didn't say which rule had failed. | Two asserts, one a rule. F18 above. |
| `across: "4"` in quotes, a missing `down` and `width: -160` each got a message that read wrongly. | `measure`, with a message for a missing value and "above 0, digits alone and no quotes" for the rest. |
| With an odd number of creases the kit's angle sum depends on where it starts, so `byAngle` could be true by accident (the count still failed). | `byAngle` needs an even number of creases. |
| `runsThrough` never changes a verdict: a crease that runs straight through passes both rules alone. | Kept, for what it is for: such a point isn't a meeting, and without it the sampler would show 49 marks where 35 points meet. The post says "isn't a meeting at all" and no more. |
| "The two kinds of point": by direction there are three, since about half the corners are upside down. | F11. |
| The kit rounds its sum of angles to a whole degree. | "Still missing" says so. |
| The outline is the 'edge' creases' line by arithmetic, not because it is built from them. | True, and the check now reads the 'edge' creases from the kit and compares them with the outline, since no program draws them any more. |
