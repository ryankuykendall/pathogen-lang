# Review: the `// format-ignore` docs section, its use in two posts, and the sample guideline

2026-12-17. One change-scope pass by the content-reviewer agent (four personas, cross-critique, synthesis), over:

1. `docs/syntax.md`, the new section "Keeping code as you wrote it: `// format-ignore`";
2. `website/blog/a-sampler-from-a-thread-list.md`: a paragraph after the first sample, and the alphabet passage under "Motifs from a module"; with the samples' in-code comments;
3. `website/blog/a-weaving-draft-is-three-lists.md`: the yarn rows passage;
4. `website/guidelines/code-example-guidelines.md`: the new bullet in section 6.

The reviewer checked the claims against `formatter.ts` and the docs' anchor against `slugify`. Confirmed: the docs' heart (36 characters) goes on one line; the pair example is ten commands; a yarn row goes over six lines; a letter (63 characters) is packed four rows and three; there are 26 letters; the anchor matches.

## The personas, briefly

- **UXD:** the docs section is well ordered (what it does, the example, before and after, the pair, the gotchas). The post's first paragraph came after its section's closing line and read as an aside.
- **UXE:** the eleven-square heart's rows are 13 characters with their quotes, over the packing limit of 12, and the list is over the one-line limit. Format Document already leaves it one row to a line. The comment did nothing on that heart, on the second sample's, or on the module's.
- **PM:** each post explains the comment in its own terms (a picture, a table), and the weaving aside returns to its story cleanly.
- **ID:** the docs say what each comment does, where it goes and how to check it. Two gaps: packing is never shown, though the post links there for "the rest"; and the section never points at the paragraph just above it, which says a comment inside a statement already stops a reflow.
- **Cross-critique:** all four agreed the heart paragraph was the main defect.

## Findings and what was done

| # | Weight | Finding | Done |
|---|---|---|---|
| 1 | must | **The post said Format Document would pack the heart, and it would not.** "It packs a list of short strings several to a line, and a picture written as rows would come back as a row of text" was written over a heart the formatter leaves alone. The reviewer gave two ways out: say so in the paragraph, or take the comment off the hearts and introduce it at the alphabet, where it does something. | **The second.** The comment is off all three hearts (the first two samples are as committed again), and the paragraph is gone. The post introduces the comment at the alphabet, and says in so many words that the heart's rows are long enough to be left alone. `b3/verify-post.ts` now asks the formatter itself: without the comment a letter comes back four rows and three, and the heart comes back as it is. |
| 2 | should | The docs show only the one-line case, not packing. | **Added:** "A longer list of short strings is packed several to a line, which loses a picture the same way." |
| 3 | should | "The next statement is the whole of it." | **Reworded:** "The comment keeps the whole of the next statement. Before a `fn`, a loop or an `if`, that is everything down to the closing brace." |
| 4 | should | No link to the paragraph above, on a comment inside a statement. | **Added** as a point under "What to know". |
| 5 | should | "all 26 letters stay seven rows to seven lines" didn't say what would happen otherwise. | **Rewritten** with the passage (finding 1): what Format Document does to a letter, then "each of the 26 letters keeps its seven rows on seven lines". |
| 6 | should | In the guideline the code block split the list, so "Not to get round a wrap" read as a third allowed case, and "a table" overlapped "a list of data". | **Restructured:** two cases "and no others", the code block under the table, a table defined as a list of objects with the same keys read across as rows, and the "never" as a sentence of its own. |
| 7 | should | The guideline had no test for whether the comment is needed. | **Added:** take it out and run `format:samples`; if nothing moves, leave it out. This is the rule finding 1 broke. |
| 8 | could | Three wordings for the in-code explanation. | **One form:** "The next line keeps…" in both samples that still carry the comment. |
| 9 | could | "in VS Code" is vague; the docs example lacks the "say why" line its own first point asks for. | **Both taken:** "in VS Code it is the Format Document command"; the example has a comment line above the comment, and the point refers to it. |
| 10 | could | Both posts said "tidies a file's spacing and line breaks". | **The cross-stitch post now says** "gives a file one style of spacing and line breaks". |
| 11 | could | Move the heart paragraph before the section's closing line. | **Moot:** the paragraph is gone. |

All eleven are answered: ten taken, one moot.

## What this changed about the work

The first pass put the comment on every motif "for consistency". The review's arithmetic showed that was a comment that did nothing three times out of four, in the very post that taught it. The comment is now on two statements in two posts: the cross-stitch alphabet (a picture) and the weaving post's two yarns (a table).
