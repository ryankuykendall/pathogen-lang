# 23: After your second round of answers (2026-12-16)

Nothing here is committed. Note 22 is the round before; where the two disagree, this one
is right.

## What you said, and what was done

| You said | Done |
|---|---|
| 1. "Yes, let's make the wider fix" (`&&`, `\|\|`, `!`) | **Fixed.** They decide the way `if` does; `&&` and `\|\|` work out the right side only when it is needed; the result is always `true` or `false`. Docs first (`docs/syntax.md`, "Logical Operators"), 46 tests, a code review, a content review of the docs. Hover shows the result as a boolean |
| 2. "It is fine for modules to return functions that can draw directly within a PathLayer.apply block, we should keep that behavior" | **The kit's four line functions draw directly again.** I had over-applied your earlier answer (note 22). Lettering still comes back as a text block the program places, which you confirmed |
| 3. "Let's do that now" (the two out-of-date drawings) | **Recompiled.** Only those two changed; both looked at; their posts' words already describe what is drawn now |
| Layers in variables, in the example style guide | **In the guide** (`website/guidelines/code-example-guidelines.md`, section 6) and in this post's three programs: `let lines = PathLayer('lines') << kit.lineStyle;` then `lines.apply { … }` |
| `??` on the backlog | **Added** (`project-docs/modules/backlog.md`, "Language") |
| "Should we also add `?.`?" | **Yes, and added,** after `??`. Why is below |
| Functions that ask a value's kind (`isNumber`, …) | **Not built: a proposal,** below. They are new built-in names, which need a check of stored workspaces first, and that needs your word |

## The chord post now

- The kit: `grid`, `marks`, `dots` and `neck` take the box's corner and draw into the
  open layer; `fingering` and `neckNotes` return text blocks; `dots` reads
  `if (fret != null && fret > 0)`.
- The programs keep their layers in variables. No `define` for a layer, no
  `layer('name')`.
- The post's section on the kit is "Lines are drawn, lettering is placed". The section on
  the `&&` workaround stays gone: there is no workaround now. One sentence where the
  table is introduced says the kit asks about a gap and a number in one condition, and
  links the docs.

## One call I made inside the `&&` fix

A function named without its parentheses, `!PI`, used to stop with "`PI` is a function,
not a number — call it". That was only because `!` wanted a number. `if (PI)` has always
taken a function as true. I kept the rule whole ("they decide the way `if` does"), so
`!PI` is now `false`, and `after && after()` works for an optional callback. The cost: a
forgotten `()` in a condition is silent, as it already was in `if`. If you would rather
have the message in all four places (`if`, `!`, `&&`, `||`), that is a small separate
change, and it would stop `if (callback)` from working.

## `?.`: yes, and why after `??`

Checked today: a key an object doesn't have is `null`, with no error. One step further is
an error. `row.maker.name`, where `row` has no `maker`, stops with "Cannot access
property 'name' on non-object value", and the message has no line number. So a table can
have gaps one level down and not two, which is exactly where nested data (an order's
customer's address) has them.

`??` is the smaller job and the one wanted more often (a default for a gap). `?.` has one
real cost: telling `a?.b` from a ternary followed by a number that starts with a dot
(`a ?.5 : b`). Both entries say what each needs.

## Asking what kind of value something is: the proposal

You suggested `isNumber`, `isInt`, `isFloat` or `isDecimal`, `isAngle`, `isArray`, to read
better than `!= null`. I agree, and there is a second reason: `!= null` is the wrong
test. It passes a string, a list and an object, and the comparison after it then fails
("Binary operator > requires numeric operands"). A table that has `"x"` where a number
belongs gets past it. `isNumber(fret) && fret > 0` is both clearer and right.

Proposed set, each taking any value and answering `true` or `false`, never an error:

| Function | True for |
|---|---|
| `isNumber(v)` | a number |
| `isInteger(v)` | a number with no fraction |
| `isString(v)` | a string |
| `isBoolean(v)` | `true` or `false` |
| `isArray(v)` | a list |
| `isObject(v)` | an object, as a JSON `{ }` or a `{ key: value }` |
| `isAngle(v)` | an angle (`30deg`, `0.5pi`) |
| `isNull(v)` | `null` |

Four questions for you:

1. **`isInt` or `isInteger`?** I'd spell it out, as the blog spells "function".
2. **Is a "decimal" test wanted** (`isFloat` / `isDecimal`: a number that isn't whole)?
   I'd leave it out: `isNumber(v) && !isInteger(v)` says it, and "float" means something
   else to a programmer (2.0 is one).
3. **Is `true` a number?** In arithmetic it is (`true + 1` is 2). For a table I'd say no:
   `isNumber(true)` false, `isBoolean(true)` true.
4. **Is an angle a number?** It adds and compares as one. I'd say `isNumber(30deg)` is
   false and `isAngle` true, so each value has one kind; the cost is that a column of
   angles needs `isAngle`.

**What it needs before any code:** these are new built-in names, and a program that
already declares one would stop compiling. No program in the repository does (1,581
checked today). Stored workspaces need a read-only export of production to check, which
needs your go-ahead.

## Checks

See the reply that came with this note for the final numbers.
