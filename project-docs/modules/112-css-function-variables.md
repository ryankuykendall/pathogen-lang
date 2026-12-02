# A variable inside a CSS function's arguments

2026-12-02. Found during font files step 6 (note 111, "Found, not fixed"); you asked for the fix before step 7.

## The bug

docs/syntax.md "CSS Function Values" says: "Pathogen variables still work anywhere inside a CSS function value." Two kinds of value broke that, silently. The name went into the SVG as written, which no browser reads, and nothing complained.

| Written | Before | After |
|---|---|---|
| `fill: color-mix(in oklch, v, red);` (`v` a CSSVar) | `color-mix(in oklch, v, red)` | `color-mix(in oklch, var(--c, #000000), red)` |
| `fill: color-mix(in oklch, c, white);` (`c` a Color) | `color-mix(in oklch, c, white)` | `color-mix(in oklch, #ff0000, white)` |
| `fill: color-mix(in oklch,v,red);` | unchanged | `color-mix(in oklch,var(--c, #000000),red)` |
| `fill: oklch(0.5 0.1 alpha);` (`alpha` a number) | `oklch(0.5 0.1 alpha)` | `oklch(0.5 0.1 0.4)` |
| `fill: rgba(255, alpha, 0, 1);` | unchanged | `rgba(255, 0.4, 0, 1)` |

**Two causes:**

1. **A name before a comma.** The resolver (src/evaluator/css-function-resolve.ts) splits a function's arguments on spaces only, so `v,` stayed one token, which never parsed as a name. A name in the last argument resolved, which is why `drop-shadow(4px 4px 4px c)` always worked.
2. **A color written as a literal.** A whole value such as `oklch(0.5 0.1 alpha)` or `rgba(255, 0, 0, alpha)` parses as a Pathogen color literal. The style evaluator stores a color literal's text as written, trusted, and so skips the resolver and the style checker.

## The fix

- **`splitTopLevelCommas`** (src/css-value-utils.ts): it splits on commas outside parentheses and quotes, keeping each part's spaces.
- **The resolver** splits each space-separated argument on its top-level commas, and resolves each part. The commas and spaces stay where they were written.
- **The style checker's list check** (`isAllowedToken`) splits on top-level commas too. Otherwise the compiler's `var(--c, #000000),` would be torn at its inner comma and refused. A token that a quote leaves unsplittable (`'Raleway,` from a space-split `'Raleway, Bold'`) is checked as it is, rather than recursing on itself. That recursion overflowed the stack during the fix; the test pins the old clean refusal.
- **A color literal holding a name the resolver fills in** is filled in and checked like any value. Every other color literal is stored as written, trusted, as before.

## Safety

- A value with a nested function never parses as a color literal, so the checker sees it. tmp/fonts/probe-colorliteral-bypass.ts tried `var()`, `url()`, `attr()` and `expression()` inside one: each is refused.
- The compiler's own `var()` substitutions are still listed exactly, and a hand-typed `var()` beside them is still refused (6d's rule).

## Checks

- **Tests** in tests/layers.test.ts ("a variable anywhere in a CSS function's arguments"):
  - names before commas, with and without spaces;
  - names inside color literals;
  - values without names left as written;
  - a hand-typed `var()` still refused;
  - the quoted name with a comma refused as before.
- **Stored programs** (tmp/fonts/audit-112.ts): every source in the read-only production export of 2026-11-30, 232 of them, compiled with HEAD's build and with the fix, with `Math.random` seeded alike. **0** change their styles or errors.
- **No docs change:** the docs already promise it.

## Code review (43b81aa7)

No safety issue: a color literal's body can't hold `)`, so no nested function fits inside one. Two warnings, both taken:

| # | Finding | Done |
|---|---|---|
| 1 | **A relative color names its channels with words programs use for variables.** `oklch(from red l c h)` with `let c = Color(#ff0000)` became `oklch(from red l #ff0000 h)` | **Fixed:** a color literal whose first argument is `from` stays as written. `none` (a color keyword) is never filled in either (`COLOR_KEYWORDS`). Tested |
| 2 | **The fill-in relied on evaluating the literal failing.** A literal that still parses with its name (`none` is a keyword the color reader knows) would overwrite the filled-in text | **Fixed:** a filled-in literal now skips evaluation altogether, in its own branch |
| — | Suggested tests | **Added:** a relative color with variables named after its channels; `none`; a filled-in color that's still refused (`rgb(alpha 0 0 ; x)`); `cubic-bezier(.1,.2,.3,.4)`, `drop-shadow(… rgba(0, 0, 0, .5)) blur(1px)` and `polygon(…)` as written; a quoted family in a list |

The stored programs again: 0 changed, compared with the first version of the fix.

## A color literal with nothing to fill in (the advisor's probe)

A function color literal with no name to fill in was still stored as written, trusted, and never checked. Its grammar keeps out only `)`, so forms that need no parentheses got through (tmp/fonts/probe-colorliteral-trusted.ts). Each reached the SVG as written:
- `fill: rgb(0 0 0 \75\72\6c);`, an escape;
- `rgb(0 0 0 /* x */)`, a comment;
- `rgb(@import x)`;
- `rgb(javascript:x)`;
- `rgb(0 0 0 ; stroke: red)`;
- `rgb(0 0 0 <x)`, as `&lt;x`.

docs/security.md's contract says none of these reach a style value. This is older than this phase, and probably harmless: the value is one attribute, and an invalid color. It's the same kind as 6d.

**Fixed:**
- A function color literal is now checked like any value, and still stored exactly as written, never converted. A hex literal keeps its short path: its grammar holds only hex digits.
- The resolver's later pass skips a color literal, so a relative color's channels and `none` stay as they are.

**Checked:**
- **Tests** (tests/layers.test.ts):
  - each of the six forms refused;
  - colors as people write them kept: `oklch(0.5 0.1 120 / 50%)`, `rgb(255 0 0)`, `hsl(120deg 50% 50%)`, `oklch(70% 0.1 120)`, `rgb(none 0 0)`, `rgba(0,0,0,.5)` and `#ff0000`;
  - the filled-in test now uses `<x`, which reaches the checker (the old `; x` stopped at the style splitter).
- **Stored programs:** 0 changed (audit-112.ts).
- `validate:samples`: no errors.
- **The full suite:** 10,679.

For step 8's CHANGELOG, under Fixed.

**Found, not fixed (older than this):** `font-family: Arial, "Times New Roman", serif;` (CSS's own form, a quoted name with spaces in a list) is refused. The space split isn't quote-aware, so `"Times` arrives alone. The same was true before note 112. The form the docs use, one Pathogen string (`font-family: "Times New Roman, serif";`), works.
