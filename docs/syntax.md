# Syntax Reference

pathogen-lang is a superset of SVG path syntax that adds variables, expressions, control flow, functions, and [path blocks](#path-blocks-path-blocks).

## Path Commands

All standard SVG path commands are supported:

| Command | Name | Parameters |
|---------|------|------------|
| `M` / `m` | Move to | `x y` |
| `L` / `l` | Line to | `x y` |
| `H` / `h` | Horizontal line | `x` |
| `V` / `v` | Vertical line | `y` |
| `C` / `c` | Cubic bezier | `x1 y1 x2 y2 x y` |
| `S` / `s` | Smooth cubic | `x2 y2 x y` |
| `Q` / `q` | Quadratic bezier | `x1 y1 x y` |
| `T` / `t` | Smooth quadratic | `x y` |
| `A` / `a` | Arc | `rx ry rotation large-arc sweep x y` |
| `Z` / `z` | Close path | (none) |

Uppercase commands use absolute coordinates; lowercase use relative coordinates.

```
M 0 0 L 100 100 Z
```

## Variables

Declare variables with `let`, or with `const` for one that is never given a new
value:

```
let width = 200;
let height = 100;
const margin = 10;
```

`let` is always fine. `const` says a value stays put (a size, a color, a step
count, a font name) and catches an accidental reassignment early.

Use variables directly in path commands:

```
let x = 50;
let y = 75;
M x y L 100 100
```

**Four naming rules:**

- **Built-in names can't be declared.** `let line = @{ h 100 };` is a compile
  error, because `line` is a standard-library function. See
  [Built-in names](#syntax-built-in-names).
- **Keywords can't be names.** `let const fn for in if else return switch case
  default where break continue enum define layer apply text tspan ViewBox
  import export` can't be used for a variable or a parameter, or as a bare object key or
  property: `let o = { text: 1 };` doesn't parse. Quote the key instead:
  `{ 'text': 1 }`, read back with `o['text']`. `from` is a keyword only inside an
  import, `with` only after an import's path or a path command, and `module` only
  in the [`module;`](#modules-exporting) line at the top of a file, so all three
  still work as names.
- **`pi`, `deg`, and `rad` are reserved.** They are [angle unit suffixes](#syntax-angle-units), and only that: `let pi = …`, `fn deg(…) { }`, or using one as a loop or function parameter is a compile error, and referencing one standalone (`calc(pi)`) errors with a pointer at the forms that do exist — the suffix (`0.5pi`, `90deg`, `1.5rad`) and the standard-library calls (`PI()`, [`deg(x)` / `rad(x)`](#stdlib-angle-conversion)), which remain untouched. The error lands on the name itself — even inside a function you never call — so `let rad = 50;` for a radius is flagged on the line you wrote it; call it `radius`. The rule covers every declared name, as for [built-in names](#syntax-built-in-names) (`deg` and `rad` are also standard-library functions; as names they get this unit message). An enum member (`AngleUnit.deg`) and an object key (`{ rad: 1 }`, read back as `units.rad`) are fine.
- **Single letters that are path commands** (`m l h v c s q t a z`, either case) *can* be declared, but cannot be referenced bare in path-argument position — there they always read as commands. `let m = 25; L m 40` is a compile error naming this rule; `L calc(m) 40` works. Prefer longer names.

### Built-in names

A name the language already defines can't be declared again, so it always
means the built-in. That covers:

- every [standard-library function](#stdlib-standard-library-reference), such as `min`,
  `max`, `sign`, `round`, `line`, `arc`, `circle`, `heading` and `hash01`, plus
  `log` and `assert`;
- the constructors, such as `Point`, `Color`, `Grid`, `Marker`,
  `LinearGradient` and `PathLayer`;
- the [built-in enums](#syntax-built-in-enums) and namespaces, such as
  `Direction`, `Easing`, `Object`, `PathBlock` and `Font`;
- the column types `String`, `Number`, `Integer` and `Boolean`, used in
  `columns` to [declare a CSV file's columns](#data-import-declaring-the-columns);
- `ctx` (the [drawing context](#debug-ctx-object)) and
  [`viewbox`](#viewbox-reading-the-viewbox).

```pathogen invalid
let line = @{ h 100 };
```

```text
Cannot use line as a name — it is a built-in function. Use another name
```

```
let edge = @{ h 100 };
```

Names are case-sensitive: `let point = Point(20, 20);` and `let number = 3;` are fine.

Every way of declaring a name follows the rule: `let` and `const`, a `fn`'s
name and its parameters, lambda and block parameters (`{|line| … }`), loop
variables (`for (arc in arcs)`), destructured names,
[`case` bindings](#syntax-destructuring-patterns), an `enum`'s name and a name you
[import](#modules-importing) (`import * as Color …`). The error is reported before the program runs, at the name,
even inside a function that is never called. In the playground and VS Code
each such name is underlined, and F2 renames it everywhere it's used. VS Code
also offers a quick fix that picks a free name, such as `lineValue`. For an
import, the quick fix changes the name after `as` instead (`import * as colorKit …`),
and F2 can't rename it yet; see [In each tool](#modules-in-each-tool).

A destructured property with a built-in's name needs a new name for its
variable. Write the property, a colon, then the new name:

```pathogen invalid
let range = { min: 2, max: 8 };
let { min, max } = range;
```

```text
Cannot use min as a name — it is a built-in function. Take the property under another name: { min: minValue }
```

(`max` gets the same error.)

```
let range = { min: 2, max: 8 };
let { min: low, max: high } = range;
```

Only names you declare are checked. Elsewhere a built-in's name is free: an
object key (`{ min: 2 }`), a property (`range.min`), an enum member, a string
and a style property.

When a release adds a built-in, its changelog entry names it, since a program
that declares that name stops compiling.

### const

A `const` can't be given a new value. Assigning to it is an error:

```pathogen invalid
const margin = 10;
margin = 12;
```

```text
Cannot assign to margin — it is a const. Declare it with let if it needs to change
```

A const's name can't be declared again in the same scope, with `let`, `const`
or `fn`:

```pathogen invalid
const margin = 10;
let margin = 12;
```

```text
Cannot declare margin again in this scope — it is a const. Use another name
```

And a const can't take a name that scope already has:

```pathogen invalid
let margin = 10;
const margin = 12;
```

```text
Cannot declare margin as a const — it is already declared in this scope. Use another name
```

These mistakes are reported before the program runs, on the line you wrote,
even in a function that is never called. A few are reported only when the line
runs, so not at all in a function that is never called: a function written
above the const that assigns to it; a const whose name is also used for a
parameter or loop variable elsewhere; and a const in a function or loop body
that takes the name of that function's parameter or that loop's variable
(`for (i in 0..<3) { const i = 5; }` — the same error as declaring `i` twice).

Two `let`s of the same name are fine: the second replaces the first. A
function, loop or block can declare its own variable with a const's name;
inside it, the name means its own variable:

```
const size = 10;
fn ownSize() {
  let size = 20;   // this function's own size
  return size;
}
let both = [size, ownSize()];   // [10, 20]
```

`const` locks which value the name points to, not what's inside it. A const
array stays the same array, and you can still change it, as in JavaScript:

```
const steps = [];
steps.push(10);
steps[0] = 20;   // steps is [20]
```

A `const` written in a loop body or a function is a new const each time that
code runs, so it can hold a different value on each pass:

```
for (i in 0..<3) {
  const rowY = i * 20;
  M 0 rowY h 40
}
```

Destructuring works the same way: `const [first, second] = pair;` and
`const { x, y } = point;` (see [Destructuring](#syntax-destructuring)).

## Strings and Template Literals

String values use double quotes:

```
let name = "World";
```

Template literals use backticks with `${expression}` interpolation:

```
let greeting = `Hello ${name}!`;          // "Hello World!"
let msg = `Score: ${2 + 3}`;             // "Score: 5"
let pos = `(${ctx.position.x}, ${ctx.position.y})`;
let word = `${n > 1 ? 'pieces' : 'piece'}`;   // any expression works,
                                              // ternaries included
```

Template literals are the sole string construction mechanism — the `+` operator stays strictly numeric. String equality works with `==` and `!=`:

```
let mode = "dark";
if (mode == "dark") { log("dark mode"); }
if (mode != "light") { log("not light mode"); }
```

### `.length`

Returns the number of characters in the string:

```
let str = `Hello`;
log(str.length);  // 5
```

### `.empty()`

Returns `true` if the string has no characters, `false` otherwise:

```
let str = ``;
if (str.empty()) {
  // string is empty
}
```

### Index Access

Access individual characters by zero-based index using `[expr]`:

```
let str = `Hello`;
let first = str[0];   // "H"
let last = str[4];     // "o"
```

Out-of-bounds access throws an error.

### `.split()`

Splits a string into an array of individual characters:

```
let str = `abc`;
let chars = str.split();  // ["a", "b", "c"]
for (ch in chars) {
  log(ch);
}
```

### `.append(value)`

Returns a new string with the given value appended to the end:

```
let str = `Hello`;
let result = str.append(` World`);  // "Hello World"
```

### `.prepend(value)`

Returns a new string with the given value prepended to the beginning:

```
let str = `World`;
let result = str.prepend(`Hello `);  // "Hello World"
```

### `.includes(substring)`

Returns `true` if the string contains the given substring, `false` otherwise:

```
let str = `Hello World`;
if (str.includes(`World`)) {
  // found it
}
```

### `.slice(start, end)`

Returns a substring from `start` (inclusive) to `end` (exclusive). Negative indices count from the end:

```
let str = `Hello World`;
let sub = str.slice(0, 5);    // "Hello"
let end = str.slice(6, 11);   // "World"
let last3 = str.slice(-3, 11); // "rld"
```

## Color Literals

Hex color codes and CSS color functions are first-class expressions:

```
let c = #cc0000;                      // 6-digit hex
let c = #f00;                         // 3-digit shorthand
let c = #cc000080;                    // 8-digit with alpha
let c = rgb(255, 0, 0);              // CSS color function
let c = hsl(0, 100%, 50%);           // % is literal inside parens
let c = oklch(0.6 0.15 30);          // any CSS color space
let lighter = (#cc0000).lighten(20%); // method chaining via parens
```

See the [Color documentation](#color-color-type) for full details.

## Percent Suffix

The `%` suffix converts a number to a fraction: `50%` becomes `0.5`.

```
let half = 50%;          // 0.5
let third = 33.3%;       // 0.333
let c = (#ff0000).lighten(20%);  // lighten by 0.2
```

**Disambiguation**: `20%` (no space) is a percent literal (= 0.2). `20 % 5` (with spaces) is the modulus operator (= 0).

## Expressions with calc()

In the arguments of a path command (`M`, `L`, `C`, …), wrap mathematical expressions in `calc()`:

```
let r = 50;
M calc(100 - r) 100
L calc(100 + r) 100
```

Everywhere else an expression is expected — a `let` or `const` value, a `return`, the arguments of a function or method call — arithmetic is written directly (`let half = width / 2;`). `calc()` is accepted there too, but not required.

`calc()` works out a number or an [angle](#syntax-angle-units); anything else is an error. See [What calc() gives back](#syntax-what-calc-gives-back) and [calc() and the merge operator](#syntax-calc-and-the-merge-operator).

`calc()` computes on **values**. Percent suffixes are converted at the literal (`20%` → 0.2), so they always produce plain numbers. Angle suffixes (`deg`, `rad`, `pi`) are different: an angle-suffixed literal produces an **Angle value**, and `calc()` arithmetic keeps angle-ness where it makes sense — scaling an angle by a plain number is still an angle, a ratio of two angles is a plain number. **An angle is an angle wherever it flows**: it survives being stored in a variable, put in an array, or passed through a function. See [Angle Units](#syntax-angle-units).

Separately, the compiler still reads the expression *as written* to reject nonsense at compile time, like `calc(0.25pi + 5)` — see the mismatch rules under [Angle Units](#syntax-angle-units).

### Supported Operators

| Operator | Description |
|----------|-------------|
| `+` | Addition |
| `-` | Subtraction |
| `*` | Multiplication |
| `/` | Division |
| `%` | Modulo (use spaces: `a % b`) |
| `<` | Less than |
| `>` | Greater than |
| `<=` | Less than or equal |
| `>=` | Greater than or equal |
| `==` | Equal |
| `!=` | Not equal |
| `&&` | And: `true` when both sides count as true; skips the right side when the left counts as false ([Logical Operators](#syntax-logical-operators)) |
| `\|\|` | Or: `true` when either side counts as true; skips the right side when the left counts as true. Gives `true` or `false`, not one of its sides |
| `!` | Not (unary): `true` when the value after it counts as false |
| `-` | Negation (unary) |
| `<<` | Merge (objects, style blocks, path blocks, text blocks) — or [apply a worker function](#syntax-applying-workers) to a callback builtin: `arr.map() << f`. Can't be an operator of `calc()`: see [below](#syntax-calc-and-the-merge-operator) |
| `?:` | Conditional (ternary): `cond ? a : b` — see below |

These are the operators of any expression, not only of `calc()`. Inside `calc()` the result must be a number or an angle, so a comparison or a logical operator can't be the result, though it can be a ternary's test. `<<` can't be an operator of `calc()` at all.

Operator precedence follows standard mathematical conventions.

### What calc() gives back

`calc()` works out a number or an [angle](#syntax-angle-units), and nothing else. That holds wherever it is written: a path command's argument, a `let`, a `return`, an argument, a condition.

```
let wide = 120;
let half = calc(wide / 2);
let quarter = calc(2 * 45deg);
let gap = calc(wide > 100 ? 8 : 4);
```

`half` is 60 and `quarter` is an angle. In `gap` the comparison is a [ternary](#syntax-conditional-ternary-expressions)'s test, which chooses between two numbers, so `calc()` still gives a number.

A comparison, text, a list, an object or a block as the value of `calc()` is an error:

```pathogen invalid
let wide = 120;
let fits = calc(wide > 100);
```

```text
Parse error at line 2, column 17: calc() works out a number or an angle, and this gives true or false. If that is the value you want, leave out calc(); if you want a number, give calc() one
```

Here the fix is to leave out `calc()`: `let fits = wide > 100;`. The message names what `calc()` was handed, such as true or false, text, a list, an object, a path block or `null`.

- **What the compiler can tell by reading, it reports before the program runs:** a comparison, `&&`, `||` or `!`, text in quotes, a list, an object, a block, `true`, `false`, `null`. The same goes for each value a ternary or a `switch` chooses between: `calc(wide > 100 ? 'wide' : 4)` is refused for its text. You get the error even in a function that nothing calls, and the editor underlines the spot. These errors start `Parse error at line …`.
- **The rest it finds as the program runs:** a name that holds a list, a call that hands back text. `let sizes = [10, 20];` followed by `let half = calc(sizes);` stops with `Line 2, col 12: calc() works out a number or an angle, and this gives a list. …`. Leaving out `calc()` there would leave a list, so give `calc()` a number: `calc(sizes[0] / 2)`. These errors start `Line …`, and appear only if that `calc()` runs.
- **A true or false on its own is not a number to `calc()`.** It counts as 1 or 0 in arithmetic ([Numeric Equivalence](#syntax-numeric-equivalence)), so `calc(isWide + 1)` is a number, but the result of `calc()` can't be true or false. With `let isWide = wide > 100;`, the path command `h calc(isWide)` is an error. Say which number you mean: `h calc(isWide ? 80 : 40)`.

### calc() and the merge operator

`<<` merges two things, joins two paths end to end or [applies a worker](#syntax-applying-workers). None of that is arithmetic, so `<<` can't be an operator of `calc()`. Write it on its own, give the result a name, and use the name:

```
let top = @{ h 50 };
let side = @{ v 30 };
let corner = top << side;
M 10 10
h calc(corner.length / 2)
```

With `<<` as an operator inside `calc()`, the program doesn't compile:

```pathogen invalid
let top = @{ h 50 };
let side = @{ v 30 };
let corner = calc(top << side);
```

```text
Parse error at line 3, column 19: '<<' can't be an operator in calc(). Write it on its own first, as in `let joined = first << second;`, then use a number in calc(): the name itself if it is a number, or one read from it, as in calc(joined.length)
```

You get this error wherever the `calc()` is written — a `let`, a `return`, a condition, a path command's argument — even in a function that nothing calls, and the editor underlines the spot.

The rule is about the operator, not about what it makes:

- **Parentheses alone don't change it.** `calc((top << side))` is the same error.
- **A `<<` that makes a number is refused too.** A [worker applied to `reduce`](#syntax-applying-workers) gives a number, and `calc(sizes.reduce(0) << add)` is still an error. Name the result first, `let whole = sizes.reduce(0) << add;`, and write `calc(whole / 2)`.

Two forms do work, because in each `calc()` is handed a number and never carries out the `<<` itself:

- **A number read from a join in parentheses,** in one line: `h calc((top << side).length)`.
- **A join passed to a function of your own** that returns a number. With `fn lengthOf(shape) { return shape.length; }` in your program, `calc(lengthOf(top << side) * 2)` works.

### Conditional (Ternary) Expressions

`cond ? a : b` evaluates to `a` when the condition is truthy, `b` otherwise — and the branches can be **any** values, strings included:

```
let count = 2;
let label = count > 1 ? 'pieces' : 'piece';

// Works inside template interpolation…
let caption = `${count} ${count > 1 ? 'pieces' : 'piece'} total`;

// …and inside style-block values:
let hot = PathLayer('mark') #{ stroke-width: count > 1 ? 4 : 1; };
```

Ternaries also work inside a path argument's `calc()` — `L calc(count > 1 ? 40 : 10) 0`.

The alternative to a ternary is plain reassignment — variables are mutable, and reassigning inside an `if` branch is the natural spelling when the choice takes more than one expression:

```
let tone = 'cool';
if (temperature > 30) {
  tone = 'warm';
}
```

## Style Blocks

Style blocks are CSS-like key-value maps wrapped in `#{ }` — the hash is the CSS mnemonic, and it keeps the block opener distinct from `${ }`, which is always an interpolation. They're used for layer styles but are also first-class values — you can store them in variables, merge them, and read their properties.

> **Migrating from `${ }`:** before September 2026 style blocks opened with `${`. A `${` that is not inside a backtick template or a style value is now a parse error that says so — `Style blocks open with '#{ … }' — '${ … }' is only template interpolation now` — and the playground and VS Code offer *Change '${' to '#{'* and *Convert all legacy '${' style blocks to '#{'* quick fixes. Interpolations (`` `${x}` ``, `stroke-width: ${w};`) are unchanged.

### Literals

```
let styles = #{
  stroke: #cc0000;
  stroke-width: 3;
  fill: none;
};
```

Each property is a `name: value;` declaration. The trailing `;` is required on **every** declaration, including the last one before `}` — a declaration missing its `;` is a compile error. Values are try-evaluated as expressions — if the value parses as a valid expression (like a variable reference, backtick template literal, arithmetic, a [ternary](#syntax-conditional-ternary-expressions), a function call, or `calc()`), its result is used. Otherwise the raw string is kept (e.g., `rgb(...)`, `#hex`). See [Variables and Interpolation in Values](#layers-variables-and-interpolation-in-values) for dynamic values.

### CSS Function Values

Style-block values are **native CSS syntax**, not Pathogen call syntax. This matters for CSS functions whose grammar is space-separated — the CSS filter functions (`blur`, `brightness`, `contrast`, `drop-shadow`, `grayscale`, `hue-rotate`, `invert`, `opacity`, `saturate`, `sepia`) take space-separated arguments, and commas inside them are a compile error:

```text
// ✗ Compile error — Pathogen-style commas are not valid CSS here
filter: drop-shadow(4px, 4px, 4px, shadowColor);
// drop-shadow() uses space-separated CSS syntax:
// drop-shadow(4px 4px 4px color) — remove the commas

// ✓ Native CSS syntax — space-separated
filter: drop-shadow(4px 4px 4px shadowColor);
```

Filter chains are also space-separated: `filter: blur(2px) brightness(1.2);` — a comma between chained filter functions is likewise a compile error.

Functions whose CSS grammar genuinely uses commas keep them, exactly as in CSS: `rgba(0, 0, 0, 0.5)`, `color-mix(in oklch, red, blue)`, `translate(10px, 20px)`, `cubic-bezier(0.4, 0, 0.2, 1)`, `polygon(0 0, 100% 0, 50% 100%)`, and `font-family` fallback lists.

Pathogen variables still work anywhere inside a CSS function value — `drop-shadow(4px 4px 4px shadowColor)` resolves `shadowColor` to its CSS color at compile time, and a numeric variable substitutes as a bare number (`brightness(level)` → `brightness(1.4)`). Substitution is not unit-aware, and the compiler checks the result — arguments that need a unit want a template fragment instead: `` blur(${softness}px) ``. See [Argument Units](#syntax-argument-units) below and [Variables and Interpolation in Values](#layers-variables-and-interpolation-in-values).

#### Argument Units

CSS is strict about units per function, and a wrong one makes the browser drop the whole declaration silently. Pathogen checks the final value — after any variable substitution or interpolation — and fails with a fix-it message instead:

| Group | Functions | Numeric arguments |
|-------|-----------|-------------------|
| Filter | `blur`, `drop-shadow` | A **length** — unit required (`px`, `em`, `rem`, `pt`, `in`, `cm`, `vw`, …). No percentages. |
| Filter | `hue-rotate` | An **angle** — unit required (`deg`, `rad`, `turn`). |
| Filter | `brightness`, `contrast`, `grayscale`, `invert`, `opacity`, `saturate`, `sepia` | A plain number **or** percentage. Units are an error. |
| Shape | `inset`, `circle`, `ellipse`, `polygon` | A **length or percentage** — one or the other is required. |
| Transform | `scale`, `scaleX`, `scaleY`, `scaleZ`, `scale3d`, `matrix`, `matrix3d` | Plain numbers only. Any unit, including `%`, is an error. |
| Timing | `cubic-bezier`, `steps` | Plain numbers only. Any unit, including `%`, is an error. |

The table above is the **complete** list of checked functions. Any CSS function not listed — including `rotate`, `translate`, `skew`, `perspective`, the color functions, and `path()` — passes through unchecked.

```text
filter: blur(4);              // ✗ blur() takes a length — "4" needs a unit (try 4px)
filter: blur(4px);            // ✓
filter: hue-rotate(90);       // ✗ hue-rotate() takes an angle — "90" needs a unit (try 90deg)
filter: hue-rotate(90deg);    // ✓
filter: opacity(50%);         // ✓ percentages are fine for filter amounts
transform: scale(2px);        // ✗ scale() takes plain numbers — "2px" must not have a unit
transform: scale(0.5);        // ✓

let softness = 4;
filter: blur(softness);       // ✗ substituted values are checked the same way
filter: blur(${softness}px); // ✓
```

**Zero is always allowed bare** — `blur(0)` and `polygon(0 0, 100% 0, 50% 100%)` are valid CSS and pass unchanged.

#### Why Some Functions Are Unchecked

Pathogen checks a function's units only where CSS and SVG agree on the right answer.

**Color functions** (`oklch`, `rgb`, `color-mix`, …) accept numbers, percentages, and angles interchangeably depending on the channel, so there is no single rule to enforce — they are left alone.

**Most transform functions** are emitted into SVG's `transform` attribute, whose grammar takes unitless user units. `transform: rotate(45)` and `translate(100, 200)` are correct there and are exactly what Pathogen's own [transform convenience properties](#layers-transform-convenience-properties) generate, while the CSS grammar for the same functions requires units. Because the two grammars disagree, Pathogen accepts both forms and checks neither — `translate(10px, 20px)` is accepted too.

**`scale*` and `matrix*` are the exception**, which is why they appear in the table. A unit is invalid in *both* grammars — SVG's is `scale(<number>)` and `matrix(<number>×6)` — so there is one correct answer and Pathogen enforces it.

#### Functions Must Match the Property

A function also has to belong to the property it is used on — `fill: rotate(45);` is a compile error, since a transform function means nothing to `fill`:

```text
fill: rotate(45);             // ✗ rotate() is not valid on "fill" — that property takes color functions
fill: oklch(0.7 0.15 240);    // ✓
clip-path: blur(4px);         // ✗ blur() is not valid on "clip-path" — that property takes basic shapes
clip-path: circle(50%);       // ✓
```

The mapping is:

| Property | Accepts |
|----------|---------|
| `filter` | Filter functions |
| `clip-path` | Basic shapes |
| `transform` | Transform functions |
| `fill`, `stroke`, `stop-color`, `flood-color`, `lighting-color` | Color functions |
| `transition-timing-function`, `animation-timing-function` | Timing functions |

Any property not in this table accepts any allow-listed function. Nesting is unaffected: `drop-shadow(4px 4px 8px oklch(0.65 0.26 357))` is fine, because only the outermost function is matched against the property.

### Merge (`<<`)

The `<<` operator merges two values of the same type. The right side overrides the left on key conflicts:

```
// Style blocks
let base = #{ stroke: red; stroke-width: 2; };
let merged = base << #{ stroke-width: 4; fill: blue; };
// Result: stroke: red, stroke-width: 4, fill: blue

// Objects
let a = { x: 1, y: 2 };
let b = a << { y: 99, z: 3 };
// Result: {x: 1, y: 99, z: 3}
```

Multiple merges can be chained: `a << b << c`. See also [Objects — Merging](#objects-merging-objects).

### Applying workers (`<<`)

`<<` has a second job: it applies a **worker function** to a callback
builtin. The parentheses parameterize the call; `<<` supplies the function
that does the work. (The shape rhymes with `PathLayer('name') << styles` —
though that one is mechanically a merge, the reading "feed the right side
into the left" is the same.)

```
let doubler = {|v| return calc(v * 2); };
let doubled = [1, 2, 3].map() << doubler;

let addCell = {|row, col| return calc(row * 4 + col); };
let cells = Grid(4, 4, { xDim: 25, yDim: 25 });
cells.fill() << addCell;

let sum = {|acc, v| return calc(acc + v); };
let total = [1, 2, 3].reduce(0) << sum;

fn haloProfile(go, pb) {
  go.stop(0, 4, CurveContinuity.G1);
  go.stop(1, 12, CurveContinuity.G1);
}
let spine = @{ l 120 0 };
let ribbon = spine.variableOffset() << haloProfile;
```

A worker is applied on its own, never inside `calc()`, even when the
result is a number: `calc([1, 2, 3].reduce(0) << sum)` is a compile
error ([calc() and the merge operator](#syntax-calc-and-the-merge-operator)).
Name the result, as `total` is above, and write `calc(total / 2)`.

The right side of `<<` must be a *name* (a lambda variable or a named
`fn`) — a lambda literal written directly after `<<` is a compile
error, because the inline spelling already exists: the trailing block
(`cells.fill {|row, col| ... }`).

The rule is structural: when the **left side is one of the nine callback
builtins** — array `.map`/`.filter`/`.reduce`/`.sort`, `Grid.fill`/`.forEach`/`.map`,
`variableOffset`/`compoundVariableOffset` — written **without** a trailing
block, `<<` provides its callback. Anywhere else, `<<` is the ordinary
merge above.

Evaluation order: the receiver, then the parenthesized arguments (e.g.
`reduce`'s initial value), then the worker expression, then the iteration.

A few consequences of the structural rule:

- **A trailing block and a `<<` worker are mutually exclusive.** If the
  call already carries a literal block, `<<` falls back to merge — so
  `spine.variableOffset() {|go, pb| ... } << edge` still means "build the
  offset, then concatenate the `edge` path block", exactly as before.
  (And `arr.map {|v| ... } << f` errors: the block completed the call, and
  a function is not a mergeable value.)
- **Application happens once.** `arr.map() << f << g` applies `f`, and the
  second `<<` then sees an array on its left — already a value, so the
  error says exactly that. Apply then merge is fine when the types line
  up: `spine.compoundVariableOffset() << mk << tail` builds the ribbon and
  concatenates `tail`.
- Passing the worker *inside* the parentheses (`map(f)`) is not supported —
  the error message points you to `<<`.

### Property Access

Use dot notation with camelCase names to read kebab-case properties:

```
let s = #{ stroke-width: 4; };
let sw = s.strokeWidth;  // "4" (reads 'stroke-width')
```

Property values are always strings.

### Usage in Layers

Style blocks are used in layer definitions and can be passed as per-element styles on `text()` and `tspan()`. See [Layers](#layers-layers) for full details.

## Null

The `null` literal represents the absence of a value. It is returned by `.pop()` and `.shift()`, and by the `.first` and `.last` properties, on empty arrays, and can be used in variable assignments and conditionals.

```
let x = null;
```

### Truthiness

`null` is falsy in conditionals:

```
let x = null;
if (x) {
  // not reached
} else {
  M 0 0  // this branch runs
}
```

`&&`, `||` and `!` count `null` as false too: `!x` is `true` here, and `x != null && x > 0` is `false` with no error, because `x > 0` is never worked out ([Logical Operators](#syntax-logical-operators)).

### Equality

`null` is only equal to itself:

```
if (x == null) { log("x is null"); }
if (x != null) { log("x has a value"); }
```

`null == 0` evaluates to `0` (false) — null is distinct from zero.

### Error Behavior

Using `null` in arithmetic or as a path argument throws a descriptive error:

```
let x = null;
let y = x + 1;     // Error: Cannot use null in arithmetic expression
M x 0               // Error: Cannot use null as a path argument
```

The same holds for every function that draws — the [path functions](#stdlib-path-functions) (`circle`, `rect`, `polygon`, …) and the [context-aware functions](#stdlib-context-aware-functions) (`polarLine`, `tangentArc`, …). The error names the function, the argument position, and — when the argument is a plain variable — the binding to chase:

```
let innerRadius = null;
circle(50, 50, innerRadius);  // Error: circle(): argument 3 (`innerRadius`) is null — path functions need a number here
circle(50);                   // Error: circle() expects 3 arguments, got 1
```

`NaN` and `Infinity` are treated differently, because a formula produces them where a mistake produces a `null`. In a path argument, or handed to a function that draws, they produce a [warning](#debug-numbers-svg-cannot-draw) and the path is still emitted — that layer simply stops drawing where the bad number lands. [Strict mode](#debug-strict-mode) turns that into an error.

One `NaN` stays an error whatever the mode, because it is always a mistake: the one a *missing* argument produces in a context-aware function. There is no argument for the compiler to point at, so it reports what the call produced and how many arguments arrived — `polarLine() produced a non-numeric coordinate (NaN) — check its arguments (it received 1 argument)`.

A `null` usually arrives by accident rather than from a literal: [destructuring](#syntax-destructuring) an array shorter than its pattern, `.first`/`.last` on an empty array, or the short windows from [`.mapSlice(length, { partial: true })`](#syntax-mapslicelength-options).

## Booleans

The `true` and `false` keywords represent boolean values. They are a semantic subtype of number — `true` is `1`, `false` is `0` — but display as `true`/`false` in logs and template literals.

```
let flag = true;
let check = false;
```

### Numeric Equivalence

Booleans participate in arithmetic as their numeric values:

```
true + 1;     // 2
true + true;  // 2
false + 1;    // 1
true == 1;    // true
false == 0;   // true
```

### Display

Booleans display as `true` or `false`, and comparisons return booleans:

```
log(true);       // true
log(5 > 3);      // true
log(1 > 5);      // false
log(`${true}`);  // true
```

### Truthiness

`false` is falsy (like `0` and `null`); `true` is truthy:

```
if (true) { log("runs"); }
if (false) { log("skipped"); }

let result = 5 > 3;  // true (BooleanValue)
if (result) { log("runs"); }
```

### Logical Operators

```
!true;         // false
!false;        // true
true && false; // false
false || true; // true
```

**They decide the way `if` does.** `null`, `false`, the empty string and zero (`0`, or a zero angle such as `0deg`) count as false. Everything else counts as true: any other number, any other string, and every array, object, point, layer, block and function. An empty array or object counts as true too, unlike in Python; to ask whether a list has anything in it, write `rows.length > 0`. (JavaScript calls these "truthy" and "falsy".)

```
log(5 && 'yes');   // true (in JavaScript: 'yes')
log(null || 0);    // false
log(!null);        // true
log(![]);          // false
```

**The result is `true` or `false`, never one of the two sides,** unlike JavaScript and Python. So `name || 'untitled'` is `true`, not a fallback. For a fallback, write a [conditional](#syntax-conditional-ternary-expressions): `name != null ? name : 'untitled'` replaces only a missing value, and `name ? name : 'untitled'` replaces anything that counts as false, `0` and the empty string included.

**The right side is worked out only when it is needed** ("short-circuiting"). `a && b` stops at `a` when `a` counts as false, and `a || b` stops at `a` when `a` counts as true. So a test can guard the one after it:

```
let row = { string: 6 };  // a row with no fret
if (row.fret != null && row.fret > 0) {
  log('pressed');  // not reached, and no error: row.fret > 0 was never worked out
}
if (row.fret == null || row.fret > 12) {
  log('nothing to draw');  // reached, by the first test alone
}
```

By itself, `row.fret > 0` is an error when `row.fret` is `null`: `Cannot use null in arithmetic expression` ([Error Behavior](#syntax-error-behavior)). So is `row.fret > 0 && row.fret != null`: the test for the gap goes first. This is how a program reads a table that has gaps, since a key an object doesn't have and an empty cell of a CSV file both read as `null` ([How cells are read](#data-import-how-cells-are-read)). Test for a gap with `!= null`, not with the value itself: `row.fret && …` also stops at `0`, which is often a real value.

When the cell must be a number, `isNumber(row.fret) && row.fret > 0` asks for one, and also turns away a string or a list that `!= null` would let through ([Type Tests](#stdlib-type-tests)).

What a skipped side would have done doesn't happen: a `log()` in it prints nothing, and a call that draws draws nothing.

`&&` binds tighter than `||`, so `a || b && c` is `a || (b && c)`. A function is a value, and counts as true whatever it would return. That lets a program test a variable that may hold a function or `null`: `if (after && after() > 0)`. To test what a function returns, call it: `!ready()`, not `!ready`.

A built-in function's name written without its parentheses is the one thing a test refuses. That holds in `if`, in a conditional (`? :`), in a `case`'s `where`, in `assert()`, after `!`, and on either side of `&&` or `||`. `PI` is a function, not a constant, and it can never be `null`, so testing it can only be a forgotten `()`. `if (PI)` and `!PI` both stop with ``` `PI` is a built-in function, so it always counts as true — call it: `PI()` ```. For a function that takes arguments, the hint reads `sin(…)`. A side or a branch that is skipped is not checked: `false && PI` is `false`.

A variable or a parameter that holds a function, even a built-in one, can still be tested, as `after` is above. So can a function your program defines, with no error: `if (ready)` is always true, so write `if (ready())`.

### Arc Flags

Booleans can be used directly as arc flag arguments, converting to `1`/`0` in the SVG output:

```
let largeArc = true;
let sweep = false;
M 0 0 A 50 50 0 largeArc sweep 100 0
// → M 0 0 A 50 50 0 1 0 100 0
```

## Enums

### Built-in Enums

Pathogen provides built-in enums for gradient and geometry properties. Enum members resolve to the string values accepted by these properties:

| Enum | Members |
|------|---------|
| `Easing` | `Linear`, `Smoothstep`, `EaseIn`, `EaseOut`, `EaseInOut`, then `In` / `Out` / `InOut` for each of `Sine`, `Cubic`, `Expo`, `Circ`, `Back`, `Elastic`, `Bounce` (`SineIn`, `SineOut`, `SineInOut`, … `BounceInOut`) |
| `Interpolation` | `SRGB`, `OKLCH`, `LinearRGB` |
| `SpreadMethod` | `Pad`, `Reflect`, `Repeat` |
| `GradientUnits` | `ObjectBoundingBox`, `UserSpaceOnUse` |
| `Direction` | `CW`, `CCW` |
| `CurveContinuity` | `G0`, `G1`, `G2` |
| `ConicSpread` | `Clamp`, `Repeat`, `Transparent` |
| `InnerFill` | `Transparent`, `TransparentBlend`, `Center` |
| `TopoMethod` | `Distance`, `Laplace` |
| `BBoxAnchor` | `TopLeft`, `Top`, `TopRight`, `Right`, `BottomRight`, `Bottom`, `BottomLeft`, `Left`, `Center` |
| `GridPatternType` | `Shape`, `Dot`, `Intersection`, `Partial` |
| `HexagonOrientation` | `Edge`, `Vertex` |
| `VerticalAnchor` | `Descender`, `Baseline`, `Midline`, `CapHeight` |
| `MarkerUnits` | `StrokeWidth`, `UserSpaceOnUse` |
| `MarkerOrient` | `Auto`, `AutoStartReverse` |
| `MarkerRefX` | `Left`, `Center`, `Right` |
| `MarkerRefY` | `Top`, `Center`, `Bottom` |
| `MarkerPreserveAspectRatio` | `None`, plus every `X{Min,Mid,Max}Y{Min,Mid,Max}{Meet,Slice}` combination (`XMidYMidMeet`, `XMinYMaxSlice`, …) |
| `NoiseFilterStyle` | `Grain`, `Paper`, `Speckle`, `Static`, `Gradient` |
| `NoiseFilterScale` | `Fine`, `Medium`, `Coarse` |
| `GlowMode` | `Outer`, `Inner` |
| `MotionBlurType` | `Linear`, `Progressive` |
| `BlendMode` | `Normal`, `Multiply`, `Screen`, `Overlay`, `ColorBurn`, `ColorDodge`, `HardLight`, `SoftLight`, `Darken`, `Lighten`, `Difference`, `Exclusion` |

```
topo.easing = Easing.Smoothstep;       // equivalent to 'smoothstep'
topo.easing = Easing.BounceOut;        // equivalent to 'bounce-out'
grad.interpolation = Interpolation.OKLCH;
```

Enum values are interchangeable with their string equivalents:

```
Easing.Linear == 'linear';  // true
```

The `Easing` curves are also callable as stdlib functions — the quadratic
trio as `easeIn`, `easeOut`, `easeInOut`, `smoothstep` as `smoothstep`,
and every member through `ease(curve, t)` — and the enum↔function mapping
is documented in [the stdlib's Easing section](#stdlib-easing).

### User-Defined Enums

Define custom enums with `enum`:

```
// Auto-valued — member name lowercased to a string
enum Symmetry { None, Bilateral, Radial, Rotational }
log(Symmetry.Bilateral);  // bilateral

// Explicit string values
enum Season { Spring = 'vernal', Summer = 'estival' }

// Explicit typed values — number, angle, color, boolean
enum Turn { Quarter = 90deg, Half = 180deg, Full = 360deg }
enum Palette { Primary = #0066ff, Accent = #ff6600, Muted = #999 }
enum Weight { Thin = 1, Normal = 2, Bold = 4 }
enum Toggle { On = true, Off = false }
```

Auto-valued members always produce the lowercase string of the member name. Other types require an explicit `= value`.

Enum members are accessed with dot notation and can be used in conditionals:

```
let d = Dir.Up;
if (d == 'up') { M 10 20 }
```

An enum's members are fixed, for the built-in enums and for yours. Giving one a new value, adding one or deleting one is an error:

```pathogen invalid
enum Season { Spring = 'vernal', Summer = 'estival' }
Season.Spring = 'early';
```

```text
Cannot change Season — it is an enum, and an enum's members are fixed. For values that change, copy it into an object: { ...Season }
```

## Points

Points represent 2D coordinates and provide geometric operations for SVG path construction.

### Constructor

Create a point with `Point(x, y)`:

```
let center = Point(200, 200);
let origin = Point(0, 0);
```

### Properties

| Property | Returns | Description |
|---|---|---|
| `.x` | number | X coordinate |
| `.y` | number | Y coordinate |

```
let pt = Point(100, 200);
M pt.x pt.y           // M 100 200
L calc(pt.x + 10) pt.y  // L 110 200
```

### Methods

All angles are in radians, consistent with the standard library. [Angle values](#syntax-angle-units) are accepted anywhere an angle goes in (`.rotate(90deg, c)`); angles that come *out* (`.angleTo()`) are plain numbers in radians.

#### `.translate(dx, dy)`

Returns a new point offset by the given deltas:

```
let pt = Point(100, 100);
let moved = pt.translate(10, -20);  // Point(110, 80)
```

#### `.polarTranslate(angle, distance)`

Returns a new point offset by angle and distance:

```
let pt = Point(100, 100);
let moved = pt.polarTranslate(0, 50);     // Point(150, 100)
let up = pt.polarTranslate(-0.5pi, 30);   // 30 units upward
```

#### `.midpoint(other)`

Returns the midpoint between two points:

```
let a = Point(0, 0);
let b = Point(100, 100);
let mid = a.midpoint(b);  // Point(50, 50)
```

#### `.lerp(other, t)`

Linear interpolation between two points. `t=0` returns this point, `t=1` returns the other:

```
let a = Point(0, 0);
let b = Point(100, 200);
let quarter = a.lerp(b, 0.25);  // Point(25, 50)
```

#### `.rotate(angle, origin)`

Rotates this point around a center point:

```
let pt = Point(100, 0);
let center = Point(0, 0);
let rotated = pt.rotate(90deg, center);  // Point(0, 100) approximately
```

#### `.distanceTo(other)`

Returns the Euclidean distance between two points:

```
let a = Point(0, 0);
let b = Point(3, 4);
log(a.distanceTo(b));  // 5
```

#### `.angleTo(other)`

Returns the angle in radians from this point to another:

```
let a = Point(0, 0);
let b = Point(1, 0);
log(a.angleTo(b));  // 0 (pointing right)
```

#### `.offset(other)`

Returns an object with `dx` and `dy` properties representing the vector from this point to `other`. Useful for applying the same relative displacement to multiple points:

```
let ref = Point(200, 200);
let target = Point(100, 300);
let off = ref.offset(target);
// off.dx = -100, off.dy = 100

// Apply the same offset to a different point
let other = Point(50, 75);
M calc(other.x + off.dx) calc(other.y + off.dy)
```

### Display

`log()` shows points in a readable format:

```
let pt = Point(100, 200);
log(pt);  // Point(100, 200)
```

### Template Literals

Points display as `Point(x, y)` when interpolated in template literals:

```
let pt = Point(42, 99);
let msg = `position: ${pt}`;  // "position: Point(42, 99)"
```

## Arrays

Arrays hold ordered collections of values. Elements can be values of any type — numbers, strings, colors, Points, objects, style blocks, other arrays, or `null`.

### Literals

```
let empty = [];
let nums = [1, 2, 3];
let mixed = [10, "hello", [4, 5]];
```

### Spread (`...`)

Use the spread operator to expand an array's elements into another array literal:

```
let a = [1, 2, 3];
let b = [0, ...a, 4, 5];     // [0, 1, 2, 3, 4, 5]
let c = [...a, ...b];         // combine two arrays
```

Spread works anywhere inside an array literal and can be mixed with regular elements:

```
let head = [10, 20];
let tail = [40, 50];
let full = [...head, 30, ...tail];  // [10, 20, 30, 40, 50]
```

### Ranges as Values

Put a range in parentheses and it becomes an array: `(1..5)` is `[1, 2, 3, 4, 5]`. Think of it as a [`for` loop](#syntax-for-loops) that hands you its counter values as a list instead of running a body — the same numbers, in the same order.

```
let steps = (1..5);   // [1, 2, 3, 4, 5]

log((0..<4));    // [0, 1, 2, 3]       ..< stops before the end
log((5..1));     // [5, 4, 3, 2, 1]    counts down when start > end
log((0..<0));    // []                 nothing to visit, so an empty array
log((0.5..3));   // [0.5, 1.5, 2.5]    steps by one from the start
```

Five things to know before you lean on it:

- **Steps are always one, counted from the start.** From a whole-number start, `..` reaches the end bound; from a fractional one it can stop short — `(0.5..3)` is `[0.5, 1.5, 2.5]`, because the next step would overshoot 3.
- **The parentheses are part of the spelling.** `let steps = 1..5;` is a compile error: `A range used as a value needs parentheses — write (1..5)`. A `for` header and a `case` arm keep their bare form — `for (i in 1..5)` and `case 1..5` need no extra parentheses and never build an array. Path-command arguments are the one place a range is rejected outright: `L (1..3) 5` is a compile error, since an array is not a coordinate. Read a single number out of it inside `calc()` instead — `L calc((1..3).last) 5`.
- **Both ends are required.** The open-ended forms `100..` and `..<0` only exist as [case patterns](#syntax-range-patterns); a list has to stop somewhere.
- **Bounds are read as plain numbers.** An [angle](#syntax-angle-units) bound counts in radians, so `(0deg..90deg)` is `[0, 1]` — not ninety steps. Count whole steps and scale inside the block instead: `(0..<4).map {|quarter| return quarter * 90deg; }`.
- **There is a ceiling.** A range value holds at most 32,000 numbers; asking for more is a compile error (`range would produce 32001 elements (max 32000)`), not a slow compile. It is the same limit `for` loops get.

The result is an ordinary array, so everything in this section works on it. The most common use is building a list of numbers without a loop and an accumulator:

```
// Before: an empty array, a loop, and a push
let doubledByLoop = [];
for (index in 1..100) {
  doubledByLoop.push(index * 2);
}

// After: the range is the list
let doubled = (1..100).map {|index|
  return index * 2;
};
// doubled is [2, 4, 6, ..., 200]
```

`.filter`, `.reduce`, and the other array methods follow the same shape:

```
let evens = (0..<20).filter {|value|
  return value % 2 == 0;
};
// evens is [0, 2, 4, ..., 18]

let total = (1..10).reduce(0) {|sum, value|
  return sum + value;
};
// total is 55
```

Because a range is a value, it can be held in a variable and used more than once. Here one list of column numbers produces two others — where each circle sits and how big it is — and the spacing comes from the list's own length and the [viewBox](#viewbox-reading-the-viewbox) rather than hand-picked numbers:

```
define ViewBox(0, 0, 240, 60);

let columns = (0..<8);
let spacing = viewbox.width / (columns.length + 1);

let centers = columns.map {|column|
  return Point((column + 1) * spacing, viewbox.height / 2);
};
let radii = columns.map {|column|
  return 3 + column;
};

for ([center, index] in centers) {
  circle(center.x, center.y, radii[index]);
}
// 8 evenly spaced circles, each one unit larger than the last
```

Change `(0..<8)` to `(0..<5)` and everything follows: five circles, respaced to fill the same width.

A range value also spreads, destructures, and iterates like any other array:

```
let padded = [0, ...(1..3), 10];             // [0, 1, 2, 3, 10]
let [first, second, ...others] = (10..14);   // 10, 11, [12, 13, 14]

for ([value, index] in (10..12)) {
  log(index, value);                         // index 0 is 10, then 1 is 11, then 2 is 12
}
```

The parentheses are doing work in that last loop: the bare header `for (value in 10..12)` binds one counter and nothing else, so destructuring `[value, index]` needs the array that `(10..12)` produces. Leave them off and you get the same compile error as above.

Both bounds are ordinary expressions, exactly as in a `for` header: `(0..<points.length)`, `(first..limits.max)`. Each time a range value is evaluated it produces a fresh array, so pushing onto one never changes another.

### Index Access

Access elements by zero-based index using `[expr]`:

```
let list = [10, 20, 30];
let first = list[0];         // 10
let second = list[1];        // 20
M list[0] list[1]            // M 10 20
```

Out-of-bounds access throws an error.

### `.length`

Returns the number of elements:

```
let list = [1, 2, 3];
log(list.length);  // 3
```

### `.first`

Returns the first element, or `null` if the array is empty (see [Null](#syntax-null)) — unlike `list[0]`, which throws when the array is empty. The array is not modified (unlike `.shift()`, which removes the element it returns).

```
let list = [10, 20, 30];
log(list.first);   // 10

let empty = [];
log(empty.first);  // null
```

> **Note:** If the first element is itself `null`, the result is indistinguishable from the empty-array case (the same is true of `.last`, `.pop()`, and `.shift()`). Check `.length` when the distinction matters.

### `.last`

Returns the last element, or `null` if the array is empty (see [Null](#syntax-null)) — unlike `list[list.length - 1]`, which throws when the array is empty. The array is not modified (unlike `.pop()`, which removes the element it returns). The empty-vs-`null`-element ambiguity noted under [`.first`](#syntax-first) applies here too.

```
let list = [10, 20, 30];
log(list.last);    // 30

let empty = [];
log(empty.last);   // null
```

### `.empty()`

Returns `true` if the array has no elements, `false` otherwise:

```
let list = [];
if (list.empty()) {
  // list is empty
}
```

### Methods

The four mutating methods — `.push()`, `.pop()`, `.unshift()`, and `.shift()` — throw if called while the array is being iterated (see [Reference Semantics](#syntax-reference-semantics)).

#### `.push(value)`

Appends a value to the end. Returns the new length.

```
let list = [1, 2];
let len = list.push(3);  // list is now [1, 2, 3], len is 3
```

#### `.pop()`

Removes and returns the last element. Returns `null` if the array is empty.

```
let list = [1, 2, 3];
let last = list.pop();   // last is 3, list is now [1, 2]
let empty = [];
let x = empty.pop();     // x is null
```

#### `.unshift(value)`

Prepends a value to the start. Returns the new length.

```
let list = [2, 3];
list.unshift(1);  // list is now [1, 2, 3]
```

#### `.shift()`

Removes and returns the first element. Returns `null` if the array is empty.

```
let list = [1, 2, 3];
let first = list.shift();  // first is 1, list is now [2, 3]
```

#### `.slice(start, end?)`

Returns a new array containing elements from `start` to `end` (inclusive). Negative indexes count from the end. If `end` is omitted, returns from `start` to the end of the array.

> **Note:** Array `.slice()` uses inclusive end indexes, while string `.slice()` uses exclusive end indexes (matching JavaScript string behavior).

```
let arr = [10, 20, 30, 40, 50];

let mid = arr.slice(1, 3);    // [20, 30, 40] — indices 1, 2, 3
let tail = arr.slice(3);      // [40, 50]     — from index 3 to end
let last2 = arr.slice(-2);    // [40, 50]     — last 2 elements
let head = arr.slice(0, -2);  // [10, 20, 30, 40] — up to second-to-last
```

#### `.map {|item| ... }` / `.map {|item, index, arrayRef| ... }`

Transforms each element using a trailing block, returning a new array. Use `return` to specify the mapped value. If no `return` is executed, the element maps to `null`. A reusable worker applies with `<<` — `prices.map() << f;` (see [Applying workers](#syntax-applying-workers)).

The block receives up to three parameters:
- `item` — the current element
- `index` (optional) — the zero-based index
- `arrayRef` (optional) — a reference to the original array (reading is fine; mutating it throws — see [Reference Semantics](#syntax-reference-semantics))

```
let prices = [10, 25, 50];
let doubled = prices.map {|price|
  return calc(price * 2);
};
// doubled is [20, 50, 100]

// Block body supports full language features
let labels = [1, 2, 3].map {|n|
  let prefix = `item-`;
  return `${prefix}${n}`;
};
// labels is ["item-1", "item-2", "item-3"]
```

Use the index parameter for position-aware transforms:

```
let items = [10, 20, 30];
let indexed = items.map {|val, i|
  return calc(val + i);
};
// indexed is [10, 21, 32]
```

Use the array reference for look-ahead or look-behind:

```
let arr = [1, 2, 3, 4];
let pairs = arr.map {|item, idx, ref|
  if (idx < ref.length - 1) {
    return calc(item + ref[idx + 1]);
  }
  return item;
};
// pairs is [3, 5, 7, 4]
```

The block has access to variables from the enclosing scope:

```
let offset = 100;
let shifted = [1, 2, 3].map {|x|
  return calc(x + offset);
};
// shifted is [101, 102, 103]
```

#### `.filter {|item| ... }` / `.filter {|item, index, arrayRef| ... }`

Returns a new array containing only the elements for which the trailing block returns a truthy value. Filtering is how you keep only the points inside a region, drop whitespace glyphs before layout, or cull segments below a size threshold before drawing.

`null`, `0`, and `false` are falsy; non-zero numbers, `true`, and non-empty strings are truthy (see [Null](#syntax-null) and [Booleans](#syntax-booleans)). The original array is not modified. If no `return` is executed, the block produces `null`, which is falsy — the element is dropped. A reusable worker applies with `<<` — `nums.filter() << isPositive;` (see [Applying workers](#syntax-applying-workers)).

The block receives up to three parameters:
- `item` — the current element
- `index` (optional) — the zero-based index
- `arrayRef` (optional) — a reference to the original array (reading is fine; mutating it throws — see [Reference Semantics](#syntax-reference-semantics))

```
let nums = [4, -2, 7, 0, -5];
let positive = nums.filter {|n|
  return n > 0;
};
// positive is [4, 7]
// nums is still [4, -2, 7, 0, -5]
```

Use the index parameter for position-aware filtering:

```
let items = [10, 20, 30, 40];
let evens = items.filter {|val, i|
  return calc(i % 2) == 0;
};
// evens is [10, 30] — elements at even indexes
```

Use the array reference to compare against neighbors:

```
let arr = [1, 5, 3, 8, 2];
let rising = arr.filter {|item, idx, ref|
  if (idx == 0) { return true; }
  return item > ref[idx - 1];
};
// rising is [1, 5, 8] — elements greater than their predecessor
```

#### `.reduce(initialValue) {|accumulator, item, index, arrayRef| ... }`

Iterates the array, threading an accumulator through each step. The `initialValue` argument sets the starting accumulator. The block must `return` the new accumulator value; if no `return` is executed, the accumulator becomes `null`.

The block receives up to four parameters:
- `accumulator` — the current accumulated value
- `item` (optional) — the current element
- `index` (optional) — the zero-based index
- `arrayRef` (optional) — a reference to the original array (reading is fine; mutating it throws — see [Reference Semantics](#syntax-reference-semantics))

```
let sum = [1, 2, 3, 4].reduce(0) {|acc, n|
  return calc(acc + n);
};
// sum is 10

let csv = ['a', 'b', 'c'].reduce('') {|acc, s, i|
  if (i == 0) { return s; }
  return `${acc},${s}`;
};
// csv is "a,b,c"
```

On an empty array, `reduce` returns `initialValue` unchanged:

```
let result = [].reduce(42) {|acc, n| return calc(acc + n); };
// result is 42
```

A reusable worker applies with `<<` — the initial value stays in the
parentheses: `values.reduce(0) << sumFn;` (see
[Applying workers](#syntax-applying-workers)).

#### `.mapSlice(length, options?)`

Slides a window of `length` elements along the array; each position it stops at becomes one window in the result. Every window is exactly `length` long, so an array of `n` elements gives `n - length + 1` windows — and none at all when the array is shorter than the window: `[1, 2].mapSlice(5)` is `[]`.

```
let arr = [1, 2, 3, 4];
let windows = arr.mapSlice(2);
// windows is [[1, 2], [2, 3], [3, 4]]

let triples = [10, 20, 30, 40, 50].mapSlice(3);
// triples is [[10, 20, 30], [20, 30, 40], [30, 40, 50]]
```

> **Behavior change:** `mapSlice` used to include the short windows at the end of the array — `[1, 2, 3, 4].mapSlice(2)` returned `[[1, 2], [2, 3], [3, 4], [4]]`. It now returns only full windows; pass `{ partial: true }` for the old result.

This is how you pair neighbors — consecutive radii into rings, consecutive points into segments. Every window is full, so each one destructures cleanly:

```
let radii = [120, 80, 40];
for (pair in radii.mapSlice(2)) {
  let [outer, inner] = pair;
  log(`ring from ${inner} to ${outer}`);
}
// ring from 80 to 120
// ring from 40 to 80
```

Pass `{ partial: true }` to also keep the windows that run off the end of the array. There is then one window per element, and any window that reaches past the end is cut short:

```
let arr = [1, 2, 3, 4];
let windows = arr.mapSlice(2, { partial: true });
// windows is [[1, 2], [2, 3], [3, 4], [4]]
```

`length` must be a positive integer — `mapSlice(2.6)` is an error rather than a guess at 2 or 3, so wrap a computed length in `round()`. `partial` is the only option key; any other key is an error.

Take care destructuring partial windows: a short one leaves its later bindings `null` (see [Null](#syntax-null)), so check the window's `.length` first.

#### `.reverse()`

Returns a new array with the elements in reverse order. The original array is not modified.

```
let arr = [1, 2, 3];
let rev = arr.reverse();
// rev is [3, 2, 1]
// arr is still [1, 2, 3]
```

#### `.sort()` / `.sort {|a, b| ... }`

Returns a new array with the elements sorted. Sorting is how you z-order shapes by area, order gradient stops by offset, or arrange points by angle before drawing.

> **Note:** Unlike JavaScript, `.sort()` and `.reverse()` do not sort or reverse in place — they return new arrays and leave the original untouched. Of the array methods, `.push()`, `.pop()`, `.unshift()`, and `.shift()` mutate the array; `.slice()`, `.map()`, `.filter()`, `.mapSlice()`, `.reverse()`, and `.sort()` return copies. The mutating methods throw while the array is being iterated — see [Reference Semantics](#syntax-reference-semantics) for the iteration lock and why the mutate-vs-copy distinction matters when an array has more than one binding.

Called without a block, `.sort()` sorts in natural ascending order — numbers sort numerically, strings by character code order:

```
let source = [10, 2, -1];
let nums = source.sort();
// nums is [-1, 2, 10] — numeric, not lexicographic
// source is still [10, 2, -1]

let names = ["cherry", "apple", "banana"].sort();
// names is ["apple", "banana", "cherry"]
```

String order compares character codes, not locale rules — uppercase letters sort before lowercase, and digits before letters:

```
let mixed = ["apple", "Banana"].sort();
// mixed is ["Banana", "apple"] — "B" (66) precedes "a" (97)
```

For locale-aware or any other custom ordering, supply a comparator block.

The natural order is only defined when every element is a number, or every element is a string. Sorting anything else without a comparator — Points, Colors, `null`, or mixed types — is an error:

```
let mixed = [1, "two", Point(0, 0)];
let bad = mixed.sort();
// Error: sort() without a comparator requires all-number or all-string
// elements — use sort {|a, b| return ...; } to define the order
```

`NaN` has no defined order, so a numeric array containing `NaN` is also an error. An empty array sorts to an empty array. A single-element array of an unsortable type still errors — the element check does not depend on the array's size.

For custom ordering, supply a comparator as a trailing block or apply one
with `<<` (`values.sort() << cmp` — see
[Applying workers](#syntax-applying-workers)). `.sort()` takes no
parenthesized arguments:

```
let points = [Point(30, 0), Point(10, 0), Point(20, 0)];
let byX = points.sort {|a, b|
  return calc(a.x - b.x);
};
// byX is [Point(10, 0), Point(20, 0), Point(30, 0)]
```

The comparator block receives exactly two parameters — unlike `.map` and `.reduce`, there is no index or array reference:

- `a` — the first element being compared
- `b` — the second element being compared

The block must `return` a number:

- negative — `a` sorts before `b`
- positive — `b` sorts before `a`
- zero — keep the original relative order

The sort is stable: elements that compare equal keep their original relative order.

> **Note:** The comparator must return a number — a comparison operator will not do. `return a < b;` can only produce two outcomes, but a comparator needs three: `a` first, `b` first, or equal. Subtract instead: `return calc(a - b);`
>
> Returning anything other than a number (including `NaN`) raises: `sort() comparator must return a number (negative = a first, positive = b first, zero = keep order) — e.g. return calc(a - b);`

```
let descending = [3, 1, 2].sort {|a, b|
  return calc(b - a);
};
// descending is [3, 2, 1]
```

The comparator can read variables from the enclosing scope, but any path commands it emits are discarded — a comparator is for ordering only. The array being sorted is locked while comparators run: mutating it from inside the block is an error (see [Reference Semantics](#syntax-reference-semantics)).

### Reference Semantics

Arrays are passed by reference. Mutations through one binding are visible through all others:

```
let a = [1, 2, 3];
let b = a;
b.push(4);
log(a.length);  // 4 — same underlying array
```

#### Iteration Lock

Because every binding — including the `arrayRef` parameter that `.map`, `.filter`, and `.reduce` pass to their blocks — refers to the same array, an array is **read-only while it is being iterated**. Calling `.push()`, `.pop()`, `.shift()`, or `.unshift()` on it, or assigning to an element (`arr[i] = x`), from inside a `.map`/`.filter`/`.reduce`/`.sort` block or a `for (item in arr)` body is an error:

```
let nums = [1, 2, 3];
let bad = nums.filter {|n, i, ref|
  ref.push(99);  // Error!
  return n > 1;
};
```

> Cannot call push() on an array while it is being iterated — callbacks and for-each bodies receive the array read-only. Iterate a copy with .slice(0) if you need to mutate.
>
> Assigning to an element raises the same guidance: `Cannot assign to an element of an array while it is being iterated — ...`

The lock belongs to the array value, not to the syntax you wrote: it is held until every in-progress iteration of that array finishes, it applies equally to callbacks applied with `<<` workers, and a mutation throws wherever it happens — including inside a helper `fn` called from the loop body. Reading is always fine — nested iteration of the same array is legal (the lock stacks) — and so is mutating a *different* array (building a result array inside a callback is the normal pattern). Unlike JavaScript — where `map`/`filter` capture the length up front so appended elements are silently never visited, and `for...of` or index loops can skip or revisit elements after a `shift`/`unshift` — Pathogen fails loudly. If you need to append while walking an array, iterate a snapshot:

```
let queue = [1, 2, 3];
for (item in queue.slice(0)) {
  queue.push(calc(item * 10));  // fine — the loop iterates the copy
}
// queue is [1, 2, 3, 10, 20, 30]
// The loop ran three times: appended elements belong to queue,
// not the snapshot, so they are never visited.
```

### For-Each Iteration

Iterate over array elements with `for (item in list)`:

```
let points = [10, 20, 30];
for (p in points) {
  M p 0
}
// Produces: M 10 0 M 20 0 M 30 0
```

Destructure to get both item and index with `for ([item, index] in list)`:

```
let sizes = [5, 10, 15];
for ([size, i] in sizes) {
  circle(calc(i * 40 + 20), 50, size);
}
```

The array is locked during the loop — mutating it from inside the body (`points.push(...)`, `points[i] = x`) is an error. To append to an array while walking it, iterate a snapshot — `for (p in list.slice(0))` — but note the loop visits only the elements the snapshot captured; anything appended during the loop is not visited (see [Reference Semantics](#syntax-reference-semantics)).

Iterating over an empty array produces no output.

### Destructuring

Extract array elements into individual variables with destructuring in `let` and `const` declarations:

```
let [a, b, c] = [1, 2, 3];
log(a);  // 1
log(b);  // 2
log(c);  // 3
```

If the array has more elements than bindings, extras are silently ignored:

```
let [first, second] = [10, 20, 30, 40];
// first is 10, second is 20 — 30 and 40 ignored
```

If the array has fewer elements than bindings, missing values are `null`:

```
let [x, y, z] = [1, 2];
// x is 1, y is 2, z is null
```

Use the rest pattern (`...name`) to collect remaining elements into a new array:

```
let [head, ...tail] = [1, 2, 3, 4, 5];
// head is 1, tail is [2, 3, 4, 5]

let [only, ...rest] = [42];
// only is 42, rest is []
```

The rest pattern must be the last binding in the destructuring pattern.

Object destructuring works on object literals and on fixed-shape struct
values such as `Point`, `Grid`, `Color`, and `ctx.position` —
see [Destructuring](#objects-destructuring) in the Objects guide:

```
let { x, y } = Point(20, 20);
```

The one-name syntax also works in the other direction: `{ x, y }` builds an
object with those variables as values — see
[Shorthand Properties](#objects-shorthand-properties) in the Objects guide.

## Angle Units

Numbers can have angle unit suffixes:

| Suffix | Description |
|--------|-------------|
| `45deg` | Degrees |
| `1.5rad` | Radians |
| `0.25pi` | Multiplied by π (i.e. `0.25 * π`) |

The three suffix names are **reserved words**: they exist only as suffixes, so `pi`, `deg`, and `rad` cannot be declared as variables or referenced standalone (see [Variables](#syntax-variables)). The spellings that exist: `0.5pi` (an Angle), `PI()` (the number π), `deg(x)`/`rad(x)` (the unit converters).

An angle-suffixed literal produces an **Angle value** — radians on the inside, with the written unit remembered for display. **An angle is an angle wherever it flows**: it survives variables, arrays, function parameters, return values, and [angle-preserving standard-library functions](#stdlib-angle-preserving-functions) like `clamp`, `lerp`, and `randomRange`. In angle-accepting positions — path arguments, trig and polar functions, comparisons, loop bounds, `calc()` arithmetic, rotation and orient properties, gradient `from`/`to`, filter angles — an Angle reads as its radians value, so `sin(45deg)` and `sin(rad(45))` are identical. Slots that want a plain count or dimension still reject an Angle: `Grid(90deg, 4)` errors with *"must be a positive integer"*. Two places read **degrees** instead of radians: the degree-based color API — see [Angle Display](#syntax-angle-display) below — and the SVG arc rotation slot, because `arc(rx, ry, rotation, …)` and a raw `A`/`a` command write that value straight into SVG, which defines it as degrees (see [arc()](#stdlib-arcrx-ry-rotation-largearc-sweep-x-y)).

> **Behavior change:** Angle units used to be consumed at the literal — `let t = 0.5pi; c.hueShift(t)` shifted 1.57°, not 90°. Angles are now values that survive variables, so that program shifts 90°. Likewise `Color(0.6, 0.15, 90deg)` now stores hue 90 (was 1.5708), interpolating an Angle prints `90deg` rather than a radians number, and `sort()` orders Angle arrays instead of erroring. Angle-preserving standard-library calls now pass the angle through too — `randomRange(-0.5pi, 0.5pi)` returns an Angle, not bare radians.

```
let quarter = 90deg;      // an Angle — prints "90deg", auto-converts for hue methods
M sin(quarter) cos(quarter)

// Only inside sin() are these equivalent — an Angle reads as radians there.
// rad(45) itself returns a plain number, not an Angle:
M sin(rad(45)) cos(rad(45))
```

The `pi` suffix multiplies the number by π. This is especially convenient for polar coordinates and angles expressed as fractions of π:

```
let eighth = 0.25pi;   // π/4
let half = 0.5pi;      // π/2
let full = 2pi;        // 2π
M sin(eighth) cos(eighth)
```

### Angle Literals Require a Unit

A **literal** in an angle position must carry `deg`, `rad`, or `pi`:

```
sq.rotate(45deg);          // fine
sq.rotate(0.7853rad);      // fine — the same rotation
sq.rotate(45);             // error
```

> `rotate() takes an angle — 45 needs a unit. As written it means 45 radians
> (2578.31deg). Write 45deg for degrees, or 45rad to keep radians.`

The rule exists because a bare number here means **radians**, and the failure is
silent: `#{ rotate: 45; }` used to render as `rotate(2578.31)` — seven full turns
— with no diagnostic at all. Every position that reads radians is covered:
`rotate`, `mirror`, `rotateAtVertexIndex`, `ellipticalFillet` and their
`AtVertex` forms, the polar family (`polarPoint`, `polarOffset`, `polarMove`,
`polarLine`, `polarX`, `polarY`, `PolarVector`), `heading`, `turn`,
`tangentArc`, `arcFromCenter`, `arcFromPolarOffset`, `radialWedge`,
`normalizeAngle`, the spline `angle` fields, `Point.rotate`,
`Point.polarTranslate`, `text()` and `tspan()` rotation, the TextBlock and
ProjectedText projections and their `drawTo` rotation, `Marker.orient`,
`ConicGradient.from` / `.to`, the filter angles,
`ctx.transform.rotate.set()`, and the layer `rotate:` shorthand. The full list
lives in `src/angle-params.ts`.

**Zero is exempt** — 0 is 0 in any unit:

```
label.polarProject(100, 100, 0, 60, BBoxAnchor.Left);   // fine
```

**Degrees positions are exempt too**, because a bare number there already means
what it says and there is nothing to get wrong:

```
Color(0.7, 0.2, 240);                   // hue is degrees
swatch.hueShift(30);                    // degrees
arc(50, 50, 45, 1, 1, 150, 100);        // the SVG A rotation slot is degrees
```

#### It is a rule about literals

The check reads the expression you wrote, not the value that flows through it.
Anything that is not a literal — a variable, a member access, a function result
— passes, and a plain number there still means radians:

```
let spin = 45;
sq.rotate(spin);       // compiles; still means 45 RADIANS
```

So the rule closes the trap of *typing* a bare angle, not every way a wrong
number can reach a rotation. When a value is computed, multiply by a unit to say
which one you meant:

```
sq.rotate(calc(spin * 1deg));    // 45 degrees
sq.rotate(calc(spin * 1rad));    // 45 radians
```

`rad()` and `deg()` are **converters that return plain numbers**, not Angle
values. A call is not a literal, so `rotate(rad(45))` compiles — and it is
correct, since `rad(45)` is 45 degrees expressed in radians and `rotate` reads
radians. `rotate(45deg)` says the same thing without the round trip.

### Angle Members

An Angle value exposes its measure in whichever unit you need:

| Member | Description |
|--------|-------------|
| `.deg` | The angle in degrees |
| `.rad` | The angle in radians |
| `.pi` | The angle in multiples of π (`90deg.pi` is `0.5`) |
| `.turns` | The angle in full circles (1 = 360°) |

All members return **plain numbers**:

```
let a = 90deg;
log(a.deg);    // 90
log(a.rad);    // 1.5707963267948966
log(a.pi);     // 0.5
log(a.turns);  // 0.25
```

### Unit Re-tagging

`.toDeg()`, `.toRad()`, `.toPi()`, and `.toTurns()` return the **same angle**
with a different display unit — the value is unchanged (it still compares
equal and reads as the same radians everywhere), only how it prints changes:

```
let a = 90deg;
log(a.toPi());          // 0.5pi
log(a.toRad());         // 1.5707963267948966rad
log(a.toTurns());       // 0.25turns
log(a.toPi() == 0.5pi); // true — same angle, different label
```

`turns` exists only as a display unit — there is no `0.25turns` literal; write
`calc(0.25 * 2pi)` (or `90deg`) and re-tag with `.toTurns()` when you want it
displayed that way.

**Where Angles come from.** Only angle-suffixed literals — plus `calc()` arithmetic over them and [angle-preserving standard-library functions](#stdlib-angle-preserving-functions) fed an Angle (`clamp(90deg, 0deg, 1pi)` is an Angle) — produce Angle values. Standard-library functions that *compute* an angle return **plain numbers in radians**: `atan2()`, `.angleTo()`, `tangent(t).angle`, `normal(t).angle`, `PolarVector.angle`, and [`deg()`/`rad()`](#stdlib-angle-conversion)/`mpi()`. The sampled ones (`atan2`, `.angleTo()`, `tangent(t)`, `normal(t)`) lie in `(−π, π]` — see [Parametric Sampling](#path-blocks-parametric-sampling) for the screen-space orientation table; `PolarVector.angle` and `ctx.heading` accumulate turns and are not wrapped. That matters most for the degree-based color methods below, which read a bare number as **degrees** — write `c.hueShift(deg(p.angleTo(q)))`, not `c.hueShift(p.angleTo(q))`.

### Angle Arithmetic

`calc()` arithmetic keeps angle-ness where it makes sense:

- Adding or subtracting angles gives an angle: `calc(90deg + 0.5pi)`.
- Scaling an angle by a plain number keeps the angle: `calc(2 * 45deg)`, `calc(2pi / 4)`, and `calc(i / 9 * 2pi)` are all angles.
- A ratio of two angles is a plain number: `calc(1pi / 2pi)` is `0.5`.
- Everything else (`%`, comparisons, boolean logic) reads the radians value and produces a plain number.

Unit mismatch checking rejects nonsense at compile time, reading the expression *as written*:

- `calc(0.25pi + 5)` throws — adding an angle to a unitless number is ambiguous (`%` counts as unitless for this check).
- `calc(90deg * 45deg)` throws — multiplying two angles has no meaning here.
- Angle-ness propagates through a product: `calc((90deg * 2) + 5)` throws, because the product is still an angle.
- The static check only sees literals: `calc(x + 5)` is never rejected, even when `x` holds an angle. At runtime the result is still an angle — the plain `5` is read as radians.

### Angle Display

Interpolating an Angle into a [template literal](#syntax-strings-and-template-literals) or `log()` shows it in its written unit — `90deg`, `0.5pi`, `1.5708rad` — not the raw radians number. Use `.rad` or `.deg` when you need a bare number in text.

**Degree-based color methods**: `hueShift`, `analogous`, and `splitComplementary` read a **bare number** argument in degrees. An Angle value — however it arrives: literal, variable, array element, or the return value of a function you defined — is converted exactly, so `hueShift(90deg)`, `hueShift(90)`, and `let quarter = 0.5pi; hueShift(quarter)` all shift by 90°. Everywhere else in the language, a bare number is radians.

`Color(L, C, H)` follows the same rule: a bare `H` is degrees, and an Angle `H` auto-converts — `Color(0.6, 0.15, 90deg)` stores a hue of 90. The `.hue` property returns a plain number in degrees. See [Color § Hue](#color-hue).

**Note**: The `pi` suffix only works on numeric literals. To scale π by a variable, multiply inside `calc()` — `calc(x * 1pi)` — which keeps the result an Angle. `mpi(x)` also multiplies by π but returns a **plain number**, so it reads as radians in numeric slots and as *degrees* in the color methods above.

## For Loops

Repeat path commands with `for`:

```
for (i in 0..10) {
  L calc(i * 20) calc(i * 10)
}
```

The range `0..10` includes both endpoints (0 through 10, giving 11 iterations). Both bounds are ordinary expressions — variables, member accesses, indexes, and function calls all work without a `calc()` wrapper: `for (i in 1..points.length)`, `for (i in first[0]..limits.max)`. To visit array indexes, use a half-open range (`for (i in 0..<points.length)`, below) or iterate the array directly with `for (point in points)` or `for ([point, i] in points)`. To get the numbers themselves as an array — for `.map`, `.filter`, or spreading — wrap the range in parentheses: see [Ranges as Values](#syntax-ranges-as-values).

### Half-Open Ranges

`a..<b` stops before `b`, so for whole-number bounds `0..<n` visits exactly `n` values and pairs naturally with array lengths:

```
let points = [Point(10, 10), Point(50, 30), Point(90, 10)];

for (i in 0..<points.length) {
  circle(points[i].x, points[i].y, 4);
}
// 3 circles: i = 0, 1, 2
```

An empty range such as `0..<0` runs zero times.

### Descending Ranges

Ranges automatically count down when start > end:

```
// Countdown from 5 to 1
for (i in 5..1) {
  M calc(i * 20) 0
}
// Produces: M 100 0 M 80 0 M 60 0 M 40 0 M 20 0
```

`5..<0` counts down too, stopping before 0: 5, 4, 3, 2, 1.

### Nested Loops

```
for (row in 0..2) {
  for (col in 0..2) {
    circle(calc(col * 50 + 25), calc(row * 50 + 25), 10);
  }
}
```

This creates a 3x3 grid (rows 0, 1, 2 and cols 0, 1, 2).

### Loop Control: continue and break

`continue;` skips the rest of the current iteration and moves to the next one; `break;` exits the loop entirely:

```
// Draw circles at 0, 20, 40, 80, 100 — skipping 60
for (i in 0..5) {
  if (i == 3) {
    continue;
  }
  circle(calc(i * 20), 50, 8);
}

// Stop the first time a threshold is crossed
for (i in 0..100) {
  if (calc(i * i) > 500) {
    break;
  }
  M calc(i * 10) calc(i * i)
}
```

Both work in range loops and for-each loops (over arrays and objects), and inside loops in `text` blocks. A typical use with glyph layout — skip whitespace without drawing:

```
for (g in glyphs) {
  if (g.isWhitespace) {
    x = calc(x + g.advanceWidth);
    continue;
  }
  M x y
  g.draw()
  x = calc(x + g.advanceWidth);
}
```

**Placement rules:**

- In nested loops, `continue`/`break` control the **innermost** enclosing loop.
- They may appear directly in a loop body or inside `if`/`else` branches and `switch` cases nested in it.
- Everything else is a boundary: `fn` bodies, lambdas, callback blocks (`Grid.fill`, `.map`, …), `apply { }` blocks, path blocks (`@{ }`), and text blocks (outside their own loops). Using `continue` or `break` there — or outside any loop — is a compile error: `'continue' is only valid inside a for loop`.
- `break` and `continue` are reserved words and cannot be used as variable names.

Note: the loop-size safety limit (32,000 iterations) is checked against the range *before* the loop runs, so a `break` cannot make an over-limit range acceptable. The same limit caps a [range value](#syntax-ranges-as-values) at 32,000 numbers.

## Conditionals

Use `if`, `else if`, and `else` for conditional path generation:

```
let size = 100;

if (size > 75) {
  M 0 0 L 100 100
} else if (size > 50) {
  M 0 0 L 75 75
} else {
  M 0 0 L 50 50
}
```

You can chain as many `else if` blocks as needed. Comparison results are booleans (`true` or `false`; see [Booleans](#syntax-booleans)). When every branch compares the same value, a [switch](#syntax-switch-statements) says it once. A condition can be any value; [Logical Operators](#syntax-logical-operators) lists what counts as false, and why `if (PI)` is an error.

## Switch Statements

Match one value against a list of patterns with `switch`. Write it like a call, `switch(value)`, with the parenthesis against the keyword:

```
let kind = "square";

// kind is "square", so this draws the rect
switch(kind) {
  case "circle" {
    circle(50, 50, 20);
  }
  case "square", "rect" {   // one body, several patterns
    rect(30, 30, 40, 40);
  }
  default {
    star(50, 50, 20, 8, 5);
  }
}
```

The value in parentheses is evaluated once. Cases are tested in order, the first one that matches runs its body, and the switch ends. There is no fallthrough, so no `break` is needed, and a `break;` written out of C habit is not harmless: inside a loop it exits that loop, and outside one it fails to compile. If nothing matches and there is no `default`, the switch does nothing. A `switch` can also produce a value; see [Switch Expressions](#syntax-switch-expressions) below. `switch`, `case`, and `where` are reserved words and cannot be used as variable names.

### Value Patterns

A case pattern can be any expression — a number, string, boolean, `null`, an [enum](#syntax-enums) member, a variable, or arithmetic — except array and object literals, which are read as [destructuring patterns](#syntax-destructuring-patterns) instead. The value matches when it equals the pattern under the same rules as `==`:

```
enum Shape { Circle, Square, Star }

let shape = Shape.Square;
let cols = 4;
let column = 3;

switch(shape) {
  case Shape.Circle {
    circle(50, 50, 20);
  }
  case Shape.Square {
    rect(30, 30, 40, 40);
  }
}

switch(column) {
  case 0 {
    M 0 0 L 0 100
  }
  case cols - 1 {
    M 100 0 L 100 100
  }
}
```

A bare name in a pattern is always the variable's current value, never a new binding. Values that `==` cannot compare (a Point against a number, two colors, arrays) simply do not match, so they fall through to later cases or `default` without an error.

List several patterns separated by commas to share one body:

```
let kind = "dot";

switch(kind) {
  case "circle", "dot", "ring" {
    circle(50, 50, 20);
  }
  case "square", "rect" {
    rect(30, 30, 40, 40);
  }
}
```

### Range Patterns

`a..b` matches every number from `a` through `b` inclusive, and `a..<b` excludes the upper bound, so adjacent bands never both claim a boundary. Both are the spellings `for` loops use, but a range pattern always reads low to high: `case 5..<0` matches nothing, where the same range in a `for` loop counts down. Parentheses around a two-ended range change nothing here: `case (1..5)` is the same pattern as `case 1..5`. It tests whether the value lies between the two numbers; it never compares against the array that `(1..5)` is as a [range value](#syntax-ranges-as-values). The open-ended forms below are written bare — `case (100..)` is a compile error that tells you to drop the parentheses.

```
let t = 0.4;

switch(t) {
  case 0..<0.25 {
    circle(25, 50, 5);
  }
  case 0.25..<0.75 {
    circle(50, 50, 5);
  }
  default {
    circle(75, 50, 5);
  }
}
```

Leave off a bound to make a range open-ended: `..<0` matches everything below zero and `100..` matches everything from 100 up. Ranges work over [angles](#syntax-angle-units) too, using the same comparison as `<` and `<=`:

```
let bearing = 135deg;

switch(bearing) {
  case 0deg..<90deg {
    M 50 50 L 100 0
  }
  case 90deg..<180deg {
    M 50 50 L 0 0
  }
  default {
    M 50 50 L 50 100
  }
}
```

A range never matches a string, a Point, or any other value without a numeric reading; booleans count as numeric (`false` is 0, `true` is 1). The bounds themselves must be numeric: `case "a".."b"` is a runtime error, `Range pattern bounds must be numeric`.

### Destructuring Patterns

An object pattern matches any object or struct value that has every named property, and binds those properties for the body. An array pattern matches an array of exactly that length, or at least that length when it ends in `...rest`:

```
let target = Point(30, 70);

switch(target) {
  case {x, y} {
    M 0 0 L x y
  }
}

let stops = [10, 40, 90];

switch(stops) {
  case [] {
    circle(50, 50, 4);
  }
  case [only] {
    circle(only, 50, 4);
  }
  case [first, ...others] {
    M first 50 L 100 50
  }
}
```

Use `key: name` to bind under a different name (`case {x: px, y: py}`), and `...rest` to collect the remaining properties. Bindings exist only inside that case body. Everything [`let` destructuring](#syntax-destructuring) accepts (`Point`, `Color`, `Grid`, plain objects, arrays) works here; when the value has a different shape, the case simply does not match.

These patterns bind names; they do not match literal contents. `case [1, 2]` is a parse error. To match on the elements, bind them and test in a guard: `case [first, second] where first == 1 && second == 2`.

### Guards

Add `where` and a condition after the pattern to narrow a match. The guard runs after the pattern's bindings are made, so it can use them:

```
let target = Point(30, 70);

switch(target) {
  case {x, y} where x > y {
    M 0 0 L x y
  }
  case {x, y} {
    M 0 100 L x y
  }
}
```

A false guard skips the whole case and matching continues with the next case, which is how the second `{x, y}` case above catches everything the first one turned down; a pattern that matches under a failing guard is not a match at all. The guard belongs to the case rather than to one pattern: with several comma-separated patterns it runs once, against the bindings from the first pattern that matched, and a false result does not send the switch back to try the rest. Every pattern in such a case must bind the same names, or the program fails to parse: `Every pattern in a case must bind the same names`.

### Default

`default` runs when no case matched. It must be the last clause and may appear at most once: a case after it is a parse error (`'default' must be the last clause in a switch`), and so is a second one (`A switch may have only one 'default' clause`). A `switch` without `default` is fine; it just does nothing when nothing matches.

### Scope and Loop Control

Each case body is a block with its own scope, like an `if` branch: a `let` or `const` inside a case stays inside it. `continue` and `break` inside a case act on the enclosing loop, exactly as they do inside `if`, and are a compile error when there is no loop:

```
for (i in 0..9) {
  switch(i % 3) {
    case 0 {
      continue;
    }
    case 2 where i > 5 {
      break;
    }
  }
  circle(calc(i * 10), 50, 3);   // circles at x = 10, 20, 40, 50, 70
}
```

A `break;` inside a case never ends the case: inside a loop it exits that loop, and with no loop around the switch it is a compile error, `'break' is only valid inside a for loop`.

`return` inside a case returns from the enclosing function. `switch` works everywhere `if` does: at the top level, in functions, lambdas and callback bodies, loops, `apply` blocks, path blocks, and text blocks.

### Switch Inside Text Blocks

Inside a `text(x, y) { }` body, case bodies hold text items — template literals and `tspan` — instead of path commands:

```
let level = 4;

text(10, 30) {
  switch(level) {
    case 1, 2 {
      `Low`
    }
    case 3..<7 {
      tspan()`Medium`
    }
    default {
      `High`
    }
  }
}
```

A `switch` works inside a `&{ }` text block too, but a `&{ }` body holds ordinary statements, so its case bodies hold `text(x, y)` statements rather than bare template literals:

```
let kind = "b";

let block = &{
  switch(kind) {
    case "a" {
      text(0, 16)`A`
    }
    default {
      text(0, 16)`Other`
    }
  }
};
```

### Switch Expressions

A `switch` can also produce a value. Put one expression inside each pair of braces, end with a `default` arm, and use the whole thing anywhere an expression goes:

```
let level = 4;

let radius = switch(level) {
  case 1, 2 { 4 }
  case 3..<7 { 8 }
  default { 12 }
};

let label = switch(level) {
  case ..<3 { "low" }
  case 3..<7 { "medium" }
  default { "high" }
};

circle(50, 50, radius);
log(label);   // medium
```

Each arm is a `case` clause and one expression. The clauses are the statement form's clauses: the same value, range, and destructuring patterns, comma alternatives, and `where` guards. A pattern's bindings are visible in that arm's expression (`case {x, y} { x + y }`). Only the chosen arm's expression runs. An arm holds exactly one expression; a semicolon after it is allowed but not required, so `case 1 { 4; }` and `case 1 { 4 }` are the same arm (the formatter prints the second). Two expressions in one arm are a parse error, and so is omitting `default` (`A switch expression needs a 'default' arm so it always produces a value`). A switch expression works on the right of `let`, in function arguments, in a backtick template's `${ }`, and inside `calc()`, which is also how it goes into a path command's arguments:

```
let target = Point(70, 30);

M 0 0
L calc(switch(target) { case {x, y} where x > y { x } default { 100 } }) 50
// L 70 50
```

At the start of a statement, `switch` is always the statement form (a trailing `;` after its closing brace is tolerated); to use the value, put the switch where a value is expected. Two places cannot hold one directly: a style value's `${ }` interpolation allows only one level of braces, and a bare path argument outside `calc()` accepts only simple values. In both, compute the value with `let` first.

## Functions

### Defining Functions

Create reusable path generators with `fn`:

```
fn square(x, y, size) {
  rect(x, y, size, size);
}
```

### Calling Functions

```
square(10, 10, 50);
square(70, 10, 50);
```

Functions can call other functions and use all language features.

Functions are values: pass one to another function by name and call it through
the parameter.

```
fn double(x) { return calc(x * 2); }
fn callWith(f, v) { return f(v); }

let n = callWith(double, 5);   // 10
```

(Note: `apply` is reserved for layer blocks and can't be used as a function
name.)

A function body may either `return` a value, or fall through after emitting
path commands — in that case the call produces a path segment that can be used
directly in path context:

```
fn square(x, y, size) {
  rect(x, y, size, size);
}
square(10, 10, 50);          // emits the rect's path commands
```

<a id="syntax-scoping-functions-vs-lambdas"></a>

### Scoping: where a function finds its names

A function sees the variables **where it is written**, not where it is called
(lexical scope). A name in the body that isn't a parameter or a local `let` or
`const` resolves against the scope around the definition, the same for named functions
and lambdas:

```
fn f() { return amt; }
fn g() { let amt = 7; return f(); }
let amt = 1;
let a = f();   // 1 — the top-level amt
let b = g();   // 1 — g's own amt is not visible inside f
```

Look at `g()`: its own `amt` never reaches `f`, and because a top-level `amt`
exists where `f` is written, `f` uses that one, with no error. (Until October
2026 a named function looked names up where it was called, and `g()` gave 7.)

A top-level name only has to exist by the time the function runs, so `amt` can
be declared after `f`, and two functions can call each other in either order.
A function written inside another function, or inside a loop, keeps the
variables of that call or that pass:

```
fn make(k) {
  fn times(x) { return calc(x * k); }
  return times;
}
let triple = make(3);
let fifteen = triple(5);   // 15
```

A function that uses a name that exists only where it is called stops with an
error that says so and shows the fix. Without `let amt = 1;`, the first
example's `g()` stops with:

```text
Undefined variable: amt — a function sees the variables where it is written, not where it is called. Pass it in: add amt to f's parameters, fn f(amt), and pass it where f is called
```

That is, give `f` a parameter for it and pass the value in:

```
fn scaled(x, amt) { return calc(x * amt); }
fn g() { let amt = 7; return scaled(2, amt); }
let b = g();   // 14
```

If the variable is several calls away, the error also names the functions in
between, which have to take it and pass it along.

Assigning works the same way. A function can't assign to a caller's variable:

```pathogen invalid
fn reset() { count = 0; }
fn run() { let count = 5; reset(); return count; }
let n = run();
```

```text
Cannot assign to count here — a function sees the variables where it is written, not where it is called. Return the new value instead: count = reset();
```

That is, return the value and let the caller assign it:

```
fn reset() { return 0; }
fn run() { let count = 5; count = reset(); return count; }
let n = run();   // 0
```

A function applied as a [worker](#syntax-applying-workers) gets the arguments the
builtin chooses (`map` passes each item, its index and the array), so a
parameter can't carry the value in:

```pathogen invalid
fn scale(v) { return calc(v * k); }
fn run() {
  let k = 3;
  return [1, 2].map() << scale;
}
let xs = run();
```

```text
Undefined variable: k — a function sees the variables where it is written, not where it is called. scale is applied with <<, so it can't take k as a parameter: write it where k is visible, as a trailing block or a let-bound lambda
```

That is, write the worker inside `run`, where `k` is, either as a trailing
block or as a lambda in a `let` or `const` (a lambda written directly after `<<` is not
allowed):

```
fn run() {
  let k = 3;
  let scale = {|v| return calc(v * k); };
  return [1, 2].map() << scale;   // or: [1, 2].map {|v| return calc(v * k); }
}
let xs = run();   // [3, 6]
```

A `subscribe(…) << onMatch` callback written as a named function gets the same
error and fix.

The names a function doesn't take from where it is written are `ctx` and
`viewbox`: a function draws with the pen of the place that calls it, so its path
commands, `ctx` and `viewbox` follow the caller (see [Path Context](#syntax-path-context-ctx) and
[Lambdas](#syntax-lambdas)). Within one file, `viewbox` is the same either way.
It matters for a function [imported from another file](#modules-imported-fns-draw-with-your-pen),
which finds its names in its own file and draws into yours.

### Lambdas

A lambda is a function literal, written with the same block syntax used by
[array methods](#syntax-map-item-map-item-index-arrayref) and other builders, and stored or passed
like any other value:

```
let add = {|a, b| return a + b; };
let one = {|| return 1; };          // zero parameters

let three = add(1, 2);
```

A lambda whose whole body is one expression can drop the `return` and the
semicolon — the expression's value is returned:

```
let add = {|a, b| a + b};
let isDash = {|piece| piece.kind == 'dash'};

let inked = pieces.filter() << isDash;
```

The two forms are equivalent; the expression body is sugar for a single
`return`. A body with statements (a `let`, a loop, path commands) still
uses the full statement form.

Like named functions, lambdas are **lexically scoped**: the body captures the
scope where the lambda was written (a closure), not the caller's scope.

```
let scale = 3;
let times = {|x| return calc(x * scale); };

fn caller() {
  let scale = 100;      // does NOT affect the lambda
  return times(2);
}
let six = caller();     // 6
```

Capture is by reference — if a captured variable is reassigned later, the
lambda sees the new value. Loops create a fresh scope per iteration, so
lambdas created inside a loop each capture that iteration's values:

```
let fns = [];
for (i in 1..3) {
  fns.push({|| return i; });
}
let first = fns[0];
let last = fns[2];
// first() is 1, last() is 3  (bind to a name before calling — see limitations)
```

Lambda bodies have the same dual mode as named functions: `return` a value, or
fall through after path commands to produce a path segment.

A lambda takes its *names* from where it is written, but it *draws* where it
is called, just as in a named function: its path commands and its
[`ctx`](#syntax-path-context-ctx) use the pen of the place that calls it.
`ctx` is the one name a lambda doesn't capture; it always means the pen that
is drawing now. Called inside a path block, a lambda draws into the block:

```
let tick = {|| polarLine(0deg, 10); };
M 50 50
let ticks = @{ tick(); };
log(ticks.d);          // "l 10 0" — drawn from the block's cursor
log(ctx.position.x);   // 50 — the program's pen didn't move
```

The same goes for a lambda applied to a callback builtin (see
[Applying workers](#syntax-applying-workers) under the `<<` operator) and for a
trailing block such as `.map {|v| … }`. Because it runs inside the block, the
block's [restrictions](#path-blocks-restrictions) apply to what is written in
it, as they do in a named function called there. For example, an uppercase
command, `define PathLayer`, `.draw()` or a nested `@{ }` in its body is an
error; a stdlib shape such as `circle()` still works.

**Applying workers with `<<`.** Anywhere a **callback builtin** accepts a
trailing block, a lambda (or a named function) can do the same job —
applied with the `<<` operator, never passed inside the parentheses.
(Constructor binding blocks are the exception — see the limitations
below.) `<<` exists for callbacks *defined elsewhere*: writing a lambda
literal directly after `<<` is a compile error — an inline callback is
what the trailing block form is for. A worker earns its keep when it's
reused:

```
let sCurve = {|t| return calc(t * t * (3 - 2 * t)); };
let rows = [0.2, 0.5, 0.9].map() << sCurve;
let cols = [0.1, 0.6].map() << sCurve;
```

```
let doubler = {|v| return calc(v * 2); };

let a = [1, 2, 3].map() << doubler;      // same as .map {|v| ...}
let b = [1, 2, 3].map {|v| calc(v * 2)};  // inline callbacks use the trailing block

let grid = Grid(4, 4, { xDim: 25, yDim: 25 });
grid.fill {|row, col| calc(row * 4 + col)};
```

This works for array `.map`/`.filter`/`.reduce`/`.sort`, `Grid.fill`/`.forEach`/`.map`,
and `variableOffset`/`compoundVariableOffset`. The parentheses keep their
ordinary parameters — `reduce(init) << f` — and the worker stays outside
them. The full rules (evaluation order, chaining, interaction with merge)
live in [Applying workers](#syntax-applying-workers) under the `<<`
operator. The old argument form (`map(f)`) was removed before any
production use; it now errors with a pointer to `<<`.

**Current limitations:**

- A lambda must be called through a plain name (`f(1, 2)`). Calling the result
  of an expression — `fns[0](5)`, `obj.f(1)`, or an immediately-invoked
  literal — is not yet supported: bind it with `let` or `const` first.
- A lambda *literal* cannot appear inside a call in path-argument position
  (`M use({|x| ...}) 0`) — path arguments stop at `|`. Bind the lambda to a
  variable and pass the name instead.
- A lambda literal directly after `<<` is a compile error by design —
  `<<` applies a worker defined elsewhere; the inline spelling is the
  trailing block (`arr.filter {|x| ... }`).
- Constructor binding blocks (`LinearGradient(...) {|g| ...}`, `Marker`,
  `Pattern`, filters, `Grid(...) {|g| ...}`) still require a literal trailing
  block — `<<` worker application is a possible future extension there.

## Comments

Line comments start with `//` and run to the end of the line:

```
// This is a comment
let size = 50;  // inline comment
M size 0
```

A comment can go anywhere a space or a line break can. So the everyday move works everywhere: put `//` in front of something to switch it off.

Switch off one `case` of a `switch`:

```
switch (mode) {
  case 0 {
    circle(50, 50, 20);
  }
  // case 1 {
  //   rect(30, 30, 40, 40);
  // }
  default {
    polygon(50, 50, 20, 6);
  }
}
```

Switch off, or annotate, one entry of a list that is spread over several lines — an array, an object, an `enum` body, or the arguments of a call:

```
let palette = [
  #e63946,   // accent
  // #f1faee,
  #1d3557,
];

let size = {
  width: 120,   // in viewBox units
  // height: 80,
};

let clamped = clamp(
  value,   // what to limit
  0,
  100
);
```

Explain one step of a method chain, or one line of a text body:

```
let ordered = scores
  // highest first
  .sort {|left, right| return right - left; };

text(10, 20) {
  // the heading
  tspan()`Totals`
  // tspan(0, 16)`(draft)`
}
```

Style blocks take comments too, on their own line or after a declaration:

```
define PathLayer('outline') #{
  // thin, unfilled
  stroke: #333;
  stroke-width: 1;   // hairline
  fill: none;
}
```

The one place `//` is **not** a comment is inside a string or a template, where it is ordinary text: `"https://example.com"` and `` `a // b` `` keep their slashes.

There is no block-comment form (`/* … */`). To switch off several lines, put `//` on each one — the playground editor, VS Code, and most other editors do this with one keystroke (Cmd+/ or Ctrl+/).

**Formatting keeps every comment, where you put it.** A comment on its own line between statements, between the cases of a `switch`, or between the items of a text body is re-indented with its neighbours, and a comment at the end of a line stays at the end of that line. A statement that has a comment *inside* it — in the middle of a list or a chain — is never reflowed: the formatter re-indents the whole statement if its block moves, but leaves its insides exactly as you wrote them, so the comment stays attached to the thing it describes.

### Keeping code as you wrote it: `// format-ignore`

**Format Document** gives a file one style of spacing, indentation and line breaks. It is in the playground's workspace menu, and in VS Code it is the Format Document command. Sometimes the layout you typed carries meaning the formatter can't see: a list written as a picture, a table with its columns lined up. A comment tells the formatter to leave such code alone, in one of two forms.

**`// format-ignore`** keeps the next statement as written. The rows of this motif stay one to a line:

```
// A heart, one row of squares to a line.
// format-ignore
let heart = [
  '.X.X.',
  'XXXXX',
  '.XXX.',
  '..X..',
];
```

Without the comment, the formatter puts a short list of plain values on one line, and the picture is gone:

```
let heart = ['.X.X.', 'XXXXX', '.XXX.', '..X..'];
```

A longer list of short strings is packed several to a line, which loses a picture the same way.

The comment keeps the whole of the next statement. Before a `fn`, a loop or an `if`, that is everything down to the closing brace. Other comments may sit between `// format-ignore` and its statement. A path command is a statement on its own, so the comment before `M 0 0 L 10 10` keeps only the `M 0 0`; for a run of statements, use the pair.

**`// format-ignore-start`** and **`// format-ignore-end`** keep everything between them as written: several statements on a line, values lined up with spaces, blank lines.

```
// format-ignore-start
M 10 10   h 80   v 60   h -80   z
M 30 30   h 40   v 20   h -40   z
// format-ignore-end
```

Without the pair, the formatter writes those ten commands on ten lines. A `// format-ignore-start` with no end comment after it reaches the end of the block it is in, or the end of the file.

What to know:

- **The comment goes on a line of its own, with exactly these words.** At the end of a line of code, or with other words after it, it is an ordinary comment. Say why on another comment line, as the heart above does.
- **A comment inside a statement already keeps that statement as written,** as the paragraph before this section says. Use `// format-ignore` when there is nothing to say inside, and the pair for a run of statements.
- **It works between statements and between the items of a text body.** Between the cases of a `switch` it is an ordinary comment: put it before the `switch`, or inside a case.
- **Kept code still moves with its block.** If formatting changes the indentation around it, the first kept line takes the new indentation and the lines after it shift by the same amount. Spaces at the end of a line are removed.
- **The pair is matched within one block.** A `// format-ignore-end` in a deeper or an outer block doesn't end it.
- **It changes nothing about what the program draws.** The comments are read only by the formatter.
- **Hover over the comment to check it.** In the playground and in VS Code, a comment the formatter will act on says what it keeps. An ordinary comment says nothing.

## Path Context (ctx)

When using `compileWithContext()`, a `ctx` object tracks the current drawing state:

```
M 10 20
L 30 40
L calc(ctx.position.x + 10) ctx.position.y  // L 40 40
```

`ctx` is an ambient global — so is `viewbox`, which exposes the dimensions set by `define ViewBox(…)`; see [Reading the viewbox](#viewbox-reading-the-viewbox).

`ctx` is always the pen drawing right now: inside a path block, the block's cursor; inside `layer(…).apply { }`, that layer's pen; elsewhere, the program's pen. In a function, lambda or callback, it is the pen of the place that calls it. See [ctx Object](#debug-ctx-object).

### ctx Properties

| Property | Type | Description |
|----------|------|-------------|
| `ctx.position.x` | number | Current X coordinate |
| `ctx.position.y` | number | Current Y coordinate |
| `ctx.start.x` | number | Subpath start X (set by M, used by Z) |
| `ctx.start.y` | number | Subpath start Y |
| `ctx.commands` | array | History of executed commands |

### How Position Updates

- **M/m**: Sets position and subpath start
- **L/l, H/h, V/v**: Updates position to endpoint
- **C/c, S/s, Q/q, T/t**: Updates position to curve endpoint
- **A/a**: Updates position to arc endpoint
- **Z/z**: Returns to subpath start

Lowercase (relative) commands add to current position; uppercase (absolute) set it directly.

### log() Function

Use `log()` to inspect the context during evaluation:

```
M 10 20
log(ctx);           // Logs full context as JSON
log(ctx.position);  // Logs just position object
log(ctx.position.x); // Logs just the x value
L 30 40
```

The logs are captured in the `logs` array returned by `compileWithContext()`.

### Example: Drawing Relative to Current Position

```
M 100 100
L 150 150
// Continue from current position
L calc(ctx.position.x + 50) ctx.position.y
L ctx.position.x calc(ctx.position.y + 50)
Z
```

## Complete Example

```
// Draw a grid of circles with varying sizes
let cols = 5;
let rows = 5;
let spacing = 40;

for (row in 0..rows) {
  for (col in 0..cols) {
    let x = calc(col * spacing + 20);
    let y = calc(row * spacing + 20);
    let r = calc(5 + col + row);
    circle(x, y, r);
  }
}
```
