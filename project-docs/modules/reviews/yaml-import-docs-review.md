# YAML import: content review of the docs draft and the messages

2026-12-06. The content reviewer (four personas) on `yaml-import-drafts/data-import-yaml.md` and `yaml-import-drafts/messages.md`, read beside `docs/data-import.md`. Read-only. Ten findings, every one taken except one naming of a tool, which I couldn't check.

Every example the review added or relied on was measured before it went in (`tmp/yaml/check-review-claims.ts`, `check-review-2.ts`): `02134` reads as 2134, `0930` as 930, `"12"` as a string, `title: Gear #2` as `"Gear"`, `- -1` as -1, `items:` with `- a` at its column as a list, a file of only `---` as `null`. Measuring also found two traps the draft didn't have: `&x` alone silently makes the value `null`, and `1e400` reads as infinity in the library (now a mistake, as in a JSON file).

## Must fix, all taken

| # | Finding | Done |
|---|---|---|
| 1 | **The traps list was introduced as 1.1 against 1.2,** but most of it isn't, and the one silent loss, the colour, sat fifth | "Text without quotes: the traps", the colour first; 1.1 in a paragraph of its own; a colour bullet in "Know these before you start" |
| 2 | **Two rules reverse the CSV section on the same page:** a CSV cell keeps a leading zero and reads `"12"` as 12; YAML does neither | Two bullets, each naming the CSV difference |
| 3 | **`gears[0]` in the merge example didn't resolve:** the file's top level is a mapping | The example is imported as `shop`, and `shop.defaults` is named |
| 4 | **"Each message says what to write instead" wasn't true** of six messages | Each gained its advice: remove one, close it or quote it, set the anchor (or `Did you mean`), remove the bracket, the tags it reads, flatten or split. "as radius: 4" is "such as" |
| 7 | **The `-1` trap was in the message notes but not the docs,** and the punctuation bullet didn't say `&` is silent | A bullet for each |
| 8 | **"Document" and "tag" were used before they were explained** | One sentence for each where it first appears; the empty-file bullet covers a file of only `---` |

## Should improve and consider, taken

- **5, comments:** the rule stated before the trap that depends on it, and `title: Gear #2` reading as `"Gear"`.
- **6, indentation:** a paragraph, "Indentation is the structure", which now holds "a tab can't indent".
- **9, the table:** exact rows: `+12`, `0x1F` (31), `0o17` (15); `True`/`TRUE` and that other mixes are strings; "anything in quotes".
- **10:** the editor line reworded; the alias limit shortened.

## Not taken

- **Naming a tool that reads YAML 1.1** (the review suggested one, marked "confirm before publishing"). I can't check it here, so the paragraph says "a tool that reads the older 1.1".
