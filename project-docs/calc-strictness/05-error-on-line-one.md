# 05: An error reported on line 1 that happened on line 15

2026-12-21. Built locally, not committed. Your report, from production: a `2 << 3` inside
`calc()` on line 15, and the error shown on line 1. (The screenshot didn't reach me; this
is from your description, reproduced in `probe-line-one.ts`.)

## What was happening

| Step | What it did |
|---|---|
| The evaluator carried the `<<` out, found two numbers, and raised "Operator << requires matching operand types (…)" | With **no line**. The error took its position from the `<<` expression itself, and a binary expression carries none: only its operands do. The arithmetic operators already looked at the left operand for one; `<<` didn't |
| The editor's diagnostics turned the error into an underline | An error with no position is put at the document's start, line 1, column 1 |
| The error panel read the diagnostic | "Line 1" |

In a path command's argument the same error did say "Line 15" (seen in the probe; I didn't
trace why). In a `let`, a call's argument, a `return`, a condition, a loop's range, a
template and a lambda it said nothing, and so read line 1.

## What changed

| | Before | After |
|---|---|---|
| `calc(2 << 3)` anywhere | The evaluator's error, on line 1 | Never reaches the evaluator: it is refused as the program is read, on its own line and column (note 01) |
| `let both = shape << 5;` (no `calc`), line 15 | "Operator << requires matching operand types…", shown on line 1 | "Line 15: Operator << …", and the editor underlines line 15 |
| **Any** evaluator error raised with no position | Shown on line 1 | Takes the line of the statement that was running |

The third row is the general fix, and it is the same thing an error in an imported file
has always had (its trace says "line N" from the statement that raised it). The evaluator
already kept the line of the running statement for that; it now uses it for the program's
own file too (`placedAtStatement` in `src/evaluator/index.ts`). Two details:

- **After a function returns, the line is the caller's again.** Without that, an error
  raised after `let size = three();` on the same statement would have been placed on the
  last line of `three`'s body.
- **An error that names its place keeps it.** Only a plain evaluator error with no "Line
  N" is touched; a parse error, a trace from another file and a cancelled compile are left
  as they are.

How exact it is: the line is the statement's first line. For a statement that runs over
several lines the error may be a line or two further down. That is still the right
statement, where before it was the top of the file.

## What it touched

One existing test expected a message with no line and now gets "Line 1:" in front of it
(the statement was on line 1; updated). Nothing else in the suite noticed.

## Checks

| Check | Result |
|---|---|
| `tests/error-statement-line.test.ts` (new) | 9 of 9: `<<` between two things that don't merge, in a `let`, a call, a condition and a template, on line 15; inside a function, the line in the body; after a call has returned, the caller's line; an error that names its place keeps it; the editor's underline on that line |
| `probe-line-one.ts` | 14 placements of `calc(2 << 3)` on line 15: every one names line 15, by the new rule and by the evaluator alone |
| The playground on the dev site (`verify-playground.ts`) | 14 of 14, one of them this: `a << size` on line 15, where the two don't merge, and the error panel says "Line 15" |
| Full suite | 364 files, 12,616 pass |

## Still true

Most evaluator errors have a line and no column, and some name the statement's line and
not the exact one. The backlog's "Positions on every evaluator error" is that work; this
closes its worst case, an error with no place at all.
