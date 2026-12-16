# Standard Library Reference

pathogen-lang includes built-in functions for math operations and common SVG shapes.

These names belong to the language: a program can't use one as the name of a
variable, parameter or function, including in destructuring
(`let { min, max } = range;`). See [Built-in names](#syntax-built-in-names).

## Math Functions

### Trigonometry

All trigonometric functions use radians.

| Function | Description |
|----------|-------------|
| `sin(x)` | Sine |
| `cos(x)` | Cosine |
| `tan(x)` | Tangent |
| `asin(x)` | Arc sine |
| `acos(x)` | Arc cosine |
| `atan(x)` | Arc tangent |
| `atan2(y, x)` | Two-argument arc tangent |
| `polarX(cx, angle, radius)` | `cx + cos(angle) * radius` — the x of a point on a circle |
| `polarY(cy, angle, radius)` | `cy + sin(angle) * radius` — the y of a point on a circle |

```
// Draw a point on a circle
let angle = 0.5rad;
let r = 50;
M calc(100 + cos(angle) * r) calc(100 + sin(angle) * r)

// polarX / polarY say the same thing without the arithmetic
M polarX(100, angle, r) polarY(100, angle, r)
```

`polarX` and `polarY` take one axis each, so they suit path arguments, where a
single coordinate is wanted in each slot. When you need the point as a value —
to measure from, or to pass on — reach for [`polarPoint`](#stdlib-polar-movement)
or [`PolarVector`](#stdlib-polarvector) instead.

### Angle Conversion

| Function | Description |
|----------|-------------|
| `rad(degrees)` | Convert degrees to a plain number of radians |
| `deg(radians)` | Convert radians to a plain number of degrees |
| `normalizeAngle(angle)` | Wrap an angle into the `[0, 2pi)` range — [angle-preserving](#stdlib-angle-preserving-functions) |

```
// Use degrees instead of radians
let angle = rad(45);
M calc(cos(angle) * 50) calc(sin(angle) * 50)
```

These return **plain numbers**, not [Angle values](#syntax-angle-units) — handy when a bare number is what you want (e.g. in a template literal). For carrying an angle through your program, an angle-suffixed literal (`45deg`) does the same job and keeps its unit; its `.deg`/`.rad` members cover most conversion needs.

### Exponential & Logarithmic

| Function | Description |
|----------|-------------|
| `exp(x)` | e raised to power x |
| `ln(x)` | Natural logarithm |
| `log10(x)` | Base-10 logarithm |
| `log2(x)` | Base-2 logarithm |
| `pow(x, y)` | x raised to power y |
| `sqrt(x)` | Square root |
| `cbrt(x)` | Cube root |

`log(...)` is not a math function — it is the console-logging statement (see [Debug & Console](#debug-log-function)). Using it as a value is a compile error that points at `ln()`.

### Rounding

| Function | Description |
|----------|-------------|
| `floor(x)` | Round down |
| `ceil(x)` | Round up |
| `round(x)` | Round to nearest integer |
| `trunc(x)` | Truncate decimal part |

### Utility

| Function | Description |
|----------|-------------|
| `abs(x)` | Absolute value |
| `sign(x)` | Sign (-1, 0, or 1) |
| `min(a, b, ...)` | Minimum value |
| `max(a, b, ...)` | Maximum value |

### Formatting

| Function | Description |
|----------|-------------|
| `toFixed(value, digits)` | Format a number with exactly `digits` decimals, as a string: `toFixed(323.85, 2)` is `'323.85'`, `toFixed(7, 1)` is `'7.0'`, `toFixed(-13.456, 2)` is `'-13.46'`. `digits` is 0–20. |
| `toFixed(angle, digits, unit)` | Format an Angle value in `'deg'` or `'rad'`: `toFixed(fret.startHeading, 2, 'deg')`. An angle without a unit is an error, so a heading never prints as radians by accident. |

The result is a string, so it belongs in a template — `text(x, y)`${toFixed(hole.x, 1)} mm`` — not in arithmetic.

### Type Tests

Each of these takes one value and answers `true` or `false`, whatever the value is. That makes one of them a safe first question to ask of a value read from a [data file](#data-import-data-imports).

| Function | `true` for |
|----------|------------|
| `isNumber(value)` | a number: `6`, `-0.5` |
| `isInteger(value)` | a whole number: `6`, `-2`, `2.0` |
| `isString(value)` | a string, the empty string included |
| `isBoolean(value)` | `true` or `false` |
| `isArray(value)` | an array, an empty one included |
| `isObject(value)` | a plain object: one written with `{ }`, an object in a JSON or YAML file, or a row of a CSV file |
| `isAngle(value)` | an [Angle value](#syntax-angle-units): `30deg`, `0.5pi` |
| `isNull(value)` | `null` |

A table often has gaps, or holds a word in one place where the rest are numbers. Here a guitar chord gives a fret for each of its six strings, with `'x'` for one that isn't played, as chord charts write it. `isNumber` picks out the frets:

```
let frets = ['x', 3, 2, 0, 1, 0];

for ([fret, index] in frets) {
  if (isNumber(fret) && fret > 0) {
    circle(20 + index * 12, 20 + fret * 16, 4);
  }
}
```

`&&` works out `fret > 0` only when `isNumber(fret)` is `true` ([Logical Operators](#syntax-logical-operators)), so the comparison never meets the `'x'`.

- **Ask for the type you need, not for the one you don't want.** `fret != null && fret > 0` stops at a `null`, but lets a string or a list on to the comparison, which then stops the program: `Binary operator > requires numeric operands`. `isNumber(fret) && fret > 0` is `false` for every value that isn't a number.
- **If nothing draws, look at the column.** One word in a CSV column (`x`, `N/A`) makes every cell of that column a string, the digits too ([How cells are read](#data-import-how-cells-are-read)). `isNumber` is then `false` on every row, with no error. Empty that cell, or [declare the column](#data-import-declaring-the-columns) a `Number`, and the import names the cell that isn't one.
- **A key an object doesn't have reads as `null`,** so `isNumber(row.fret)` is `false` for a missing key, and `isNull(row.note)` can't tell a missing key from one whose value is `null`. [`.has()`](#objects-checking-key-existence) can.
- **Every value has one type.** `true` adds as `1` and an angle compares as a number, but `isNumber(true)` and `isNumber(30deg)` are both `false`: ask `isBoolean` and `isAngle` for those. `isNumber('6')` is `false` too, since digits in quotes are a string.
- **`isInteger(2.0)` is `true`:** `2.0` and `2` are the same number. `NaN` and `Infinity` are numbers and not integers, so `isNumber(0 / 0)` is `true`. For a number with a fractional part, write `isNumber(value) && !isInteger(value)`, which those two also pass.
- **`isArray` is `true` for a [range written as a value](#syntax-ranges-as-values),** which is an array. **`isObject` is `false` for a Point, a color, a layer and every other built-in type.**
- **A function named without its parentheses is none of these:** `isNumber(PI)` is `false`, and `isNumber(PI())` is `true`.

### Interpolation & Clamping

| Function | Description |
|----------|-------------|
| `lerp(a, b, t)` | Linear interpolation: `a + (b - a) * t` |
| `clamp(value, min, max)` | Constrain value to range |
| `map(value, inMin, inMax, outMin, outMax)` | Map value from one range to another |
| `smoothstep(edge0, edge1, x)` | Hermite ease from 0 to 1 as `x` crosses from `edge0` to `edge1` |
| `bump(t, center, spread)` | Raised-cosine kernel: 1 at `center`, easing to 0 at `center ± spread` |

```
// Interpolate between two positions
let t = 0.5;
M calc(lerp(0, 100, t)) calc(lerp(0, 50, t))

// Clamp a value
let x = clamp(150, 0, 100);  // Result: 100

// Ease a width profile in over the first quarter of a stroke
let w = smoothstep(0, 0.25, t);  // t = 0.5 → 1 (fully eased in)
```

**smoothstep.** `smoothstep` uses the GLSL argument order and formula: `x`
is clamped into the `[edge0, edge1]` range as
`t = clamp((x - edge0) / (edge1 - edge0), 0, 1)`, then eased as
`t * t * (3 - 2 * t)`. The result rises smoothly from 0 to 1 with zero
slope at both edges. Values of `x` outside the range saturate at 0 or 1.
Swapping the edges reverses the ramp — GLSL leaves that case undefined;
Pathogen defines and tests it. When `edge0 === edge1` the ramp collapses
to a hard step: 0 for `x` below the edge, 1 above it, and `NaN` exactly at
`x === edge0`.

**bump.** `bump(t, center, spread)` is the raised-cosine kernel for
building width envelopes: it peaks at exactly 1 when `t === center`, eases
smoothly down to 0 as `|t − center|` approaches `spread`, and is exactly 0
(with zero slope at the boundary) everywhere outside that window — a
self-contained hill you can sum with other bumps. The formula is
`0.5 * (1 + cos(PI() * clamp(abs(t - center) / spread, 0, 1)))`. `spread`
must be positive: a `spread` of 0 returns 0 everywhere (and `NaN` exactly
at `t === center`), and a negative `spread` clamps the ratio to 0 and
returns 1 everywhere. Because it uses cosine, `bump` is deterministic on
any one engine but not bit-pinned across engines the way the
[hash family](#stdlib-hash-noise) is.

```
// Two bumps summed into one asymmetric envelope (a width profile)
M 20 100
for (i in 1..48) {
  let t = i / 48;
  L calc(20 + t * 160) calc(100 - 10 * bump(t, 0.35, 0.3) - 6 * bump(t, 0.78, 0.18))
}
```

### Angle-Preserving Functions

These functions return a value in the same space as their inputs, so an [Angle](#syntax-angle-units) in means an Angle out — the result keeps its unit for display and for the degree-based color methods. Bare-number inputs produce bare numbers.

| Function | Arguments that set the result's unit |
|----------|--------------------------------------|
| `abs(x)` | `x` |
| `min(a, b, ...)`, `max(a, b, ...)` | all |
| `lerp(a, b, t)` | `a`, `b` |
| `clamp(value, min, max)` | all |
| `map(value, inMin, inMax, outMin, outMax)` | `outMin`, `outMax` |
| `normalizeAngle(angle)` | `angle` |
| `randomRange(min, max)` | `min`, `max` |
| `hashRange(n, min, max, seed?)` | `min`, `max` |

Arguments outside those slots are plain numbers by contract — `lerp`'s `t` is a ratio, and `map`'s result lives in its output range, which is why only `outMin`/`outMax` decide the unit. The display unit comes from the first Angle among the deciding arguments — `lerp(0deg, 0.5pi, t)` prints in degrees. (`randomRange` and `hashRange` are defined under [Random](#stdlib-random) and [Hash & Noise](#stdlib-hash-noise).)

**Don't mix bare numbers and Angles in the deciding slots.** A bare number there is read as **radians**, and the result still takes the Angle's unit — `min(90deg, 1)` is `57.2957795131deg`, not `1deg`. Give every deciding argument a unit, or give none of them one.

```
// Random hue jitter, reproducible on every recompile — the pi-suffixed
// range keeps each hashRange result an Angle, so hueShift reads ±90°
let c = Color('#c00');
for (i in 1..9) {
  let swatch = PathLayer(`jitter-${i}`) #{
    stroke: none;
    fill: c.hueShift(hashRange(i, -0.5pi, 0.5pi));
  };
  swatch.apply { rect(0, calc(i * 24), 20, 20); }
}
```

Everything else is unchanged: functions that *consume* angles into a plain result (`sin`, `cos`, `deg`, `polarX`, the rounding family — `round(90deg)` is `2`, because it rounds the radians) still return bare numbers, and functions that *compute* an angle (`atan2`, `rad`, `mpi`) still return plain radians — see [Angle Units](#syntax-angle-units).

> **Behavior change:** these functions used to flatten angles to bare radians — `c.hueShift(randomRange(-0.5pi, 0.5pi))` shifted by at most ±1.57° because the color methods read bare numbers as degrees. The angle now survives the call, so that program shifts within ±90°. Interpolating such a result also prints with its unit: `${lerp(0deg, 90deg, 0.5)}` is `45deg`, no longer `0.7853981633974483`.

### Easing

The easing trio — `easeIn(t)`, `easeOut(t)`, `easeInOut(t)` — are the
callable forms of the [`Easing` enum](#syntax-built-in-enums) members used
for gradient easing. Same formulas, so the curve `easeInOut(t)` traces is
the curve the gradient renderer applies for `Easing.EaseInOut`:

| Enum member | Callable form | Formula |
|-------------|---------------|---------|
| `Easing.Linear` | — (identity) | `t` |
| `Easing.EaseIn` | `easeIn(t)` | `t²` |
| `Easing.EaseOut` | `easeOut(t)` | `1 − (1−t)²` |
| `Easing.EaseInOut` | `easeInOut(t)` | `2t²` below ½, `1 − 2(1−t)²` above |
| `Easing.Smoothstep` | `smoothstep(0, 1, t)` | `t²(3 − 2t)` |

These are quadratic eases — CSS's `ease-in` family is cubic-bézier, close
but not identical. Inputs outside `[0, 1]` clamp to the nearer end. For
the full named family — sine through bounce — use `ease`; for the CSS
curves themselves, and for any curve you can draw with two handles, use
`cubicBezier`.

#### ease

| Function | Description |
|----------|-------------|
| `ease(curve, t)` | `t` eased through a named curve: any [`Easing`](#syntax-built-in-enums) member or its string, from `'linear'` and the quadratic trio through the sine, cubic, expo, circ, back, elastic and bounce families |

`ease` is the one-call form of the whole named family. The curve comes
first and `t` last, matching `cubicBezier`, and an enum member and its
string are interchangeable:

```
let bounce = {|t| ease(Easing.BounceOut, t)};
let spring = {|t| ease('elastic-out', t)};
for (i in 0..11) {
  let t = i / 11;
  circle(calc(20 + 160 * bounce(t)), 40, 3);
  circle(calc(20 + 160 * spring(t)), 80, 3);
}
```

| Family | `Easing.` members | Strings | Shape |
|--------|-------------------|---------|-------|
| linear | `Linear` | `'linear'` | identity |
| quadratic | `EaseIn`, `EaseOut`, `EaseInOut` | `'ease-in'`, `'ease-out'`, `'ease-in-out'` | the trio above |
| smoothstep | `Smoothstep` | `'smoothstep'` | Hermite S-curve, `smoothstep(0, 1, t)` |
| sine | `SineIn`, `SineOut`, `SineInOut` | `'sine-in'`, `'sine-out'`, `'sine-in-out'` | the gentlest curve: a quarter wave of a cosine |
| cubic | `CubicIn`, `CubicOut`, `CubicInOut` | `'cubic-in'`, `'cubic-out'`, `'cubic-in-out'` | like quadratic, more pronounced |
| expo | `ExpoIn`, `ExpoOut`, `ExpoInOut` | `'expo-in'`, `'expo-out'`, `'expo-in-out'` | nearly flat, then a sudden rush |
| circ | `CircIn`, `CircOut`, `CircInOut` | `'circ-in'`, `'circ-out'`, `'circ-in-out'` | a quarter circle: vertical at one end |
| back | `BackIn`, `BackOut`, `BackInOut` | `'back-in'`, `'back-out'`, `'back-in-out'` | pulls back below 0 before starting, or overshoots past 1 before settling |
| elastic | `ElasticIn`, `ElasticOut`, `ElasticInOut` | `'elastic-in'`, `'elastic-out'`, `'elastic-in-out'` | overshoots with a decaying wobble |
| bounce | `BounceIn`, `BounceOut`, `BounceInOut` | `'bounce-in'`, `'bounce-out'`, `'bounce-in-out'` | bounces against the end like a dropped ball |

- `t` clamps to `[0, 1]`. An unknown curve name is a compile error that
  lists the valid names.
- `back` and `elastic` leave the box: like `cubicBezier`, `ease` does
  **not** clamp its output, so those curves really do return values below
  0 and above 1. Every other family stays within `[0, 1]`.
- The same names drive [`TopoGradient.easing`](#gradients-topogradient),
  where the eased elevation is clamped to the color ramp, so an
  overshooting curve rises to the ramp's ceiling and holds there.
- `ease('ease-in', t)` is exactly `easeIn(t)`, and `ease('smoothstep', t)`
  is `smoothstep(0, 1, t)`. The sine, expo, circ, back, elastic and bounce
  formulas are the standard Penner curves; they use `sin`, `pow` or
  `sqrt`, so they are deterministic per engine only.

#### cubicBezier

| Function | Description |
|----------|-------------|
| `cubicBezier(x1, y1, x2, y2, t)` | CSS `cubic-bezier()` timing curve: `t` eased through the curve with handles `(x1, y1)` and `(x2, y2)` |

`cubicBezier` takes the same four numbers CSS's `cubic-bezier(x1, y1, x2,
y2)` takes — the two handles of a curve pinned at `(0, 0)` and `(1, 1)` —
followed by the value to ease. The four handle numbers come first and `t`
last, so a curve copied from a design tool or a stylesheet pastes straight
in, and the order matches `smoothstep(edge0, edge1, x)`.

```
// CSS ease-in-out: dots bunch at both ends and spread through the middle
for (i in 0..11) {
  let t = i / 11;
  let eased = cubicBezier(0.42, 0, 0.58, 1, t);
  circle(calc(20 + 160 * eased), 40, 3);
}
```

- `t` clamps to `[0, 1]` before evaluation, like the easing trio.
- `x1` and `x2` must be within `[0, 1]`, and all four handle values must be
  finite. A handle outside that range would let the curve double back, so
  one `t` would have two answers; Pathogen reports a compile error instead.
- `y1` and `y2` are unrestricted. Values outside `[0, 1]` make the curve
  leave the box and come back — anticipation before the start, overshoot
  past the end. Unlike `smoothstep`, the result is **not** clamped, so an
  overshooting curve really does return values below 0 and above 1.

```
// Overshoot: dips below 0 before it starts, passes 1 before it settles
let back = {|t| cubicBezier(0.68, -0.6, 0.32, 1.6, t)};
M 20 100
for (i in 1..40) {
  let t = i / 40;
  L calc(20 + 160 * t) calc(100 - 60 * back(t))
}
```

**Name a curve once, then feed it anything that takes a ratio.** A lambda
holding the four handle numbers is the reusable form; the eased `t` goes
into `lerp`, `Color.mix`, a Point's `.lerp()`, a stroke width, a gradient
stop — anything you would otherwise drive with a plain `t`:

```
let smooth = {|t| cubicBezier(0.42, 0, 0.58, 1, t)};
let sky = Color('#a5b8ff');
let sea = Color('#0f3d5c');
for (i in 0..23) {
  let t = i / 23;
  let strip = PathLayer(`strip-${i}`) #{ stroke: none; fill: sky.mix(sea, smooth(t)); };
  strip.apply { rect(calc(20 + 160 * smooth(t)), 20, 6, 60); }
}
```

Handle values for familiar curves, ready to paste (the CSS keywords are
exact; the rest are the standard cubic-bézier fits of the classic sine,
cubic, expo, circ and back eases):

| Curve | `x1, y1, x2, y2` |
|-------|------------------|
| CSS `ease` | `0.25, 0.1, 0.25, 1` |
| CSS `ease-in` | `0.42, 0, 1, 1` |
| CSS `ease-out` | `0, 0, 0.58, 1` |
| CSS `ease-in-out` | `0.42, 0, 0.58, 1` |
| sine in · out · in-out | `0.12, 0, 0.39, 0` · `0.61, 1, 0.88, 1` · `0.37, 0, 0.63, 1` |
| cubic in · out · in-out | `0.32, 0, 0.67, 0` · `0.33, 1, 0.68, 1` · `0.65, 0, 0.35, 1` |
| expo in · out · in-out | `0.7, 0, 0.84, 0` · `0.16, 1, 0.3, 1` · `0.87, 0, 0.13, 1` |
| circ in · out · in-out | `0.55, 0, 1, 0.45` · `0, 0.55, 0.45, 1` · `0.85, 0, 0.15, 1` |
| back in · out · in-out | `0.36, 0, 0.66, -0.56` · `0.34, 1.56, 0.64, 1` · `0.68, -0.6, 0.32, 1.6` |

`cubicBezier` is built only from arithmetic — no `sin`, `cos`, or `pow` —
with a fixed solve, so like the [hash family](#stdlib-hash-noise) it is
bit-identical across engines. `bump` and the easing trio stay
deterministic per engine only.

### Constants

| Function | Returns |
|----------|---------|
| `PI()` | 3.14159... |
| `E()` | 2.71828... |
| `TAU()` | 6.28318... (2π) |
| `mpi(x)` | `x * π` (multiply by π) |

These are functions, so they need the parentheses: `PI()`. A bare `PI` names the function itself. Using it as a number, as in `PI / 2`, is an error that says to call it, and `log(PI)` shows `PI = StdlibFunction(PI)`. For an angle, the `pi` suffix is shorter: π is `1pi`, and `PI() / 2` as an angle is `0.5pi` (see [Angle Units](#syntax-angle-units)).

```
// Draw a semicircle
let r = 50;
for (i in 0..20) {
  let angle = calc(i / 20 * PI());
  L calc(100 + cos(angle) * r) calc(100 + sin(angle) * r)
}
```

### Random

| Function | Description |
|----------|-------------|
| `random()` | Random number between 0 and 1 |
| `randomRange(min, max)` | Random number in range |

**Note**: Random functions are not deterministic. Each call produces a
different value, and recompiling the same program produces different output.
For reproducible randomness use `hash01(i)` with a loop or element index —
`hashRange(i, min, max)` is the deterministic `randomRange` — see
[Hash & Noise](#stdlib-hash-noise).

### Hash & Noise

Deterministic randomness: the same inputs always produce the same output, so
recompiles are repeatable and a "seed" is just another argument.

| Function | Description |
|----------|-------------|
| `hash01(n, seed?)` | Deterministic hash of integer `n` to `[0, 1)`; `seed` defaults to 0 |
| `noise(x, seed?)` | 1D value noise: smooth deterministic wobble of continuous `x`, range `[0, 1)`; `seed` defaults to 0 |
| `noise2(x, y, seed?)` | 2D value noise: the same wobble over an x/y field, range `[0, 1)`; `seed` defaults to 0 |
| `hash11(n, seed?)` | `hash01` remapped to `[-1, 1)` — signed jitter; `seed` defaults to 0 |
| `hashRange(n, min, max, seed?)` | `hash01` scaled to `[min, max)` — the deterministic `randomRange`; `seed` defaults to 0 |

```
// Jittered tick marks — identical on every recompile
for (i in 0..18) {
  let x = i * 10 + hash01(i) * 4;
  M x 0
  L x calc(10 + hash01(i, 1) * 20)
}
```

**Determinism.** `hash01` — and the noise functions built on it — use only
integer bit-mixing and exactly-specified IEEE arithmetic (`floor`, no
trigonometry), so they return identical values for identical arguments on
every machine and JavaScript engine: CLI, playground, and VS Code preview
agree, today and on every future recompile. The hash constants are a fixed
contract; changing them would be a breaking change.

**Seeds.** The optional `seed` (default 0, so `hash01(i)` is `hash01(i, 0)`)
selects an independent stream: `hash01(i, 0)` and `hash01(i, 1)` are two
unrelated sequences over the same indices. Use it to give each layer or
element family its own randomness — `hash01(i, layerIndex)` — instead of
ad-hoc arithmetic like `hash01(i * 7 + layerIndex * 1013)`.

**Ranges.** `hash11(n, seed?)` is `hash01` remapped to `[-1, 1)` — the
natural shape for signed jitter, e.g. `1 + hash11(i, layerIndex) * 0.2`
for a ±20% wobble factor. `hashRange(n, min, max, seed?)` scales the same
hash into `[min, max)`: a drop-in deterministic replacement for
`randomRange(min, max)` — just give it the index you want the value pinned
to.

**Integers only.** Every hash function truncates `n` and `seed` to 32-bit
integers before hashing: `hash01(0.9)` equals `hash01(0)`, and non-finite
inputs (`NaN`, `Infinity`) truncate to 0 rather than propagating. Smoothly varying
a *continuous* input is what `noise()` is for.

**Noise.** `noise(x, seed?)` interpolates `hash01` smoothly along the
number line: at every integer `k`, `noise(k)` equals `hash01(k)` exactly,
and between integers the two neighboring lattice values are blended with a
smoothstep fade, so the result is continuous with zero slope at each
lattice point. This is *value* noise (lattice values interpolated), not
gradient/Perlin noise, so 2D fields show some axis-aligned structure.
Unlike `hash01`, `noise` locates the lattice with `floor` — negative
inputs interpolate as expected, and a non-finite `x` yields `NaN` rather
than truncating to 0 (the `seed` still truncates like `hash01`'s).

**Frequency and seeds.** Scale the input to set the wobble frequency —
`noise(t * 8)` wobbles eight times as fast as `noise(t)` — and pass a seed
for independent streams, exactly as with `hash01`.

**2D noise.** `noise2(x, y, seed?)` extends the same construction to two
dimensions, bilinearly blending the four surrounding lattice corners with
the fade on both axes. At integer corners it returns a hash of the
coordinate pair (there is no exposed 2D hash).

```
// A smooth wandering line — noise wobbles, hash01 jitters
M 10 calc(100 - noise(0) * 40)
for (i in 1..60) {
  let t = i / 60;
  L calc(10 + t * 180) calc(100 - noise(t * 6) * 40)
}
```

**vs. Cycler.** `Cycler` (below) is the other deterministic tool: it assigns
values round-robin by call order, while the hash family assigns them
positionally by index.

### Cycler

A `Cycler` wraps an array and cycles through it sequentially via `.pick()`, returning to the beginning after reaching the end. Useful for deterministic round-robin assignment of colors, layer names, styles, etc.

#### Cycler(array, shuffle?)

Creates a cycler from an array. If the optional `shuffle` argument is truthy, the array is shuffled once at construction (the shuffled order is stable across all cycles).

```
let c = Cycler(['red', 'green', 'blue']);
c.pick()  // 'red'
c.pick()  // 'green'
c.pick()  // 'blue'
c.pick()  // 'red' (wraps around)
```

```
// Shuffled cycler — stable order across wraps
let r = Cycler(['a', 'b', 'c'], true);
```

#### .pick()

Returns the next element in the cycle, advancing the internal index. Wraps around to the beginning after the last element.

#### .length

Returns the number of items in the cycler.

```
let c = Cycler([1, 2, 3]);
log(c.length);  // 3
```

### PolarVector

A `PolarVector` represents a direction and distance in polar coordinates. It is used to define bezier control point positions relative to anchor points — you specify "which direction and how far" rather than computing absolute x, y coordinates.

#### PolarVector(angle, distance)

Creates a polar vector. Angle is in radians (use `rad()` or `deg` suffix for degrees).

```
let pv = PolarVector(0.25 * PI(), 30);
let pv2 = PolarVector(rad(45), 30);      // equivalent
```

#### .angle

Returns the angle as a **plain number** in radians (not an [Angle value](#syntax-angle-units)).

#### .distance

Returns the distance.

#### .turn(deltaAngle)

Returns a new PolarVector with the angle rotated by `deltaAngle`. Distance is unchanged.

```
let pv = PolarVector(0, 20);
let turned = pv.turn(0.5 * PI());  // angle is now π/2, distance still 20
```

#### .scale(factor)

Returns a new PolarVector with the distance multiplied by `factor`. Angle is unchanged.

```
let pv = PolarVector(0, 20);
let wider = pv.scale(1.5);  // angle still 0, distance is now 30
```

#### .mirror()

Returns a new PolarVector with the angle rotated by π (180°). Distance is unchanged. This is the key operation for achieving C1 (smooth) continuity when chaining bezier curves — the outgoing handle mirrors the incoming handle.

```
let pv = PolarVector(0.25 * PI(), 20);
let mirrored = pv.mirror();  // angle is now 1.25π, distance still 20
```

---

## Path Functions

These functions generate complete path segments.

Where a function starts drawing depends on the function:

| Starts | Functions |
|---|---|
| At the coordinates in its arguments: a new subpath, with an absolute `M` | `circle()`, `rect()`, `roundRect()`, `polygon()`, `star()`, `line()`, `quadratic()`, `cubic()`, `moveTo()`, and the [grid functions](#stdlib-grid-functions) |
| From the pen | `arc()`, `lineTo()` and `closePath()` continue the current subpath; `radialWedge()`, `polarCubicBezier()` and the splines begin with a relative `m`, so their first point is measured from the pen |

A move right before a function of the first kind has no effect, so the shape doesn't land where the pen is, and the compiler warns ([`ignored-move`](#debug-a-move-a-shape-ignores)). Put the position in the function's arguments instead.

### circle(cx, cy, r)

Draws a circle centered at (cx, cy) with radius r.

```
circle(100, 100, 50);
```

Output: A full circle using two arc commands.

### rect(x, y, width, height)

Draws a rectangle.

```
rect(10, 10, 80, 60);
```

### roundRect(x, y, width, height, radius)

Draws a rectangle with rounded corners.

```
roundRect(10, 10, 80, 60, 10);
```

### polygon(cx, cy, radius, sides)

Draws a regular polygon.

```
polygon(100, 100, 50, 6);  // Hexagon
polygon(100, 100, 50, 8);  // Octagon
```

### star(cx, cy, outerRadius, innerRadius, points)

Draws a star shape.

```
star(100, 100, 50, 25, 5);  // 5-pointed star
```

### radialWedge(innerRadius, outerRadius, fromAngle, toAngle, cornerRadius)

Draws an **annular sector** — the ring segment that forms one bar of a radial
chart, one slice of a donut, or one band of a gauge. It is bounded by two arcs
(at `innerRadius` and `outerRadius`) and two radial edges (at `fromAngle` and
`toAngle`), with all four junctions rounded by `cornerRadius`.

The centre is **wherever the cursor is**, so position it with a move first:

```
M 100 100
radialWedge(30, 70, -30deg, 30deg, 6);
```

The output is entirely relative (`m`, `a`, `l`, `z`) with no absolute `M`, so it
composes inside a [path block](#path-blocks-path-blocks) and can be transformed
like any other shape.

`fromAngle` and `toAngle` are angles, measured the same way as
[conic gradients](#gradients-conic-gradient) — 0 points right, and increasing
angles sweep clockwise on screen. A `toAngle` below `fromAngle` sweeps the other
way. Sweeps wider than a half turn set the large-arc flag automatically.

**Corner rounding degrades gracefully.** `cornerRadius` is clamped to whatever
the sector can accommodate, so a thin ring or a narrow wedge quietly rounds by
less rather than self-intersecting. Pass `0` for sharp corners — as does a
sector with no radial thickness, which has no corners to round.

```
// A three-bar radial chart
for (i in 0..3) {
  let from = calc(i * 40deg);
  M 100 100
  radialWedge(25, calc(40 + i * 15), from, calc(from + 30deg), 4);
}
```

### line(x1, y1, x2, y2)

Draws a line segment.

```
line(0, 0, 100, 100);
```

### arc(rx, ry, rotation, largeArc, sweep, x, y)

Draws an arc to (x, y). This is a direct wrapper around the SVG `A` command.

```
M 50 100
arc(50, 50, 0, 1, 1, 150, 100);
```

**`rotation` is in degrees, not radians.** This is the one angle in the language
that is not radians, because `arc()` writes the value straight into the SVG `A`
command and [the SVG spec defines that slot as
degrees](https://www.w3.org/TR/SVG2/paths.html#PathDataEllipticalArcCommands). A
bare number is therefore already degrees, and an angle with a unit converts to
degrees rather than to radians:

```
arc(60, 20, 45, 0, 1, 80, 0);      // 45 degrees
arc(60, 20, 45deg, 0, 1, 80, 0);   // the same 45 degrees
arc(60, 20, 0.25pi, 0, 1, 80, 0);  // also 45 degrees
```

The same applies to a raw `A` or `a` command — `A 10 10 45deg 0 1 20 20` emits a
rotation of `45`. Every *other* angle in the standard library is radians; see
[Angle Units](#syntax-angle-units).

### quadratic(x1, y1, cx, cy, x2, y2)

Draws a quadratic bezier curve from (x1, y1) to (x2, y2) with control point (cx, cy).

```
quadratic(0, 100, 50, 0, 100, 100);
```

### cubic(x1, y1, c1x, c1y, c2x, c2y, x2, y2)

Draws a cubic bezier curve.

```
cubic(0, 100, 25, 0, 75, 0, 100, 100);
```

### polarCubicBezier(start, pv1, pv2, end)

Draws a cubic bezier curve where control points are defined as polar vectors relative to the start and end points. `start` and `end` are `Point` values; `pv1` and `pv2` are `PolarVector` values.

- **pv1** — direction and distance from `start` to the first control point
- **pv2** — direction and distance from `end` to the second control point

```
let a = Point(0, 100);
let b = Point(100, 100);
polarCubicBezier(a, PolarVector(rad(-60), 40), PolarVector(rad(-120), 40), b);
```

Output: `m` (relative move) followed by `c` (relative cubic) — matches the spline function convention.

PolarVector methods compose naturally for handle manipulation:

```
let handle = PolarVector(rad(-45), 30);
// Symmetric curve: mirror the handle for the other end
polarCubicBezier(a, handle, handle.mirror(), b);

// Wider version: scale the handle distance
polarCubicBezier(a, handle.scale(1.5), handle.mirror().scale(1.5), b);
```

### moveTo(x, y)

Returns a move command. Useful inside functions.

```
moveTo(50, 50);
```

### lineTo(x, y)

Returns a line command.

```
lineTo(100, 100);
```

### closePath()

Returns a close path command.

```
closePath();
```

### cubicSpline(points)

Draws a chain of cubic bezier curves with explicit tangent angle and handle length at each point. Adjacent curves share a common tangent direction at join points, guaranteeing G1 (smooth) continuity.

**Point schema:**

| Property | Type | Description |
|----------|------|-------------|
| `x` | number | X coordinate |
| `y` | number | Y coordinate |
| `angle` | number | Tangent angle (radians; use `rad()` or `deg` suffix for degrees) |
| `exit` | number | Distance from point along tangent to outgoing control point (omit on last point) |
| `entry` | number | Distance backward along tangent to incoming control point (omit on first point) |

```
cubicSpline([
  { x: 0, y: 100, angle: 0, exit: 30 },
  { x: 50, y: 0, angle: 0, entry: 20, exit: 25 },
  { x: 100, y: 100, angle: 0, entry: 30 }
]);
```

Output: `m` (relative move) followed by one `c` (relative cubic) command per segment. A single-point array emits only `m`. All spline functions use relative commands so they work naturally inside path blocks.

### quadSpline(start, points, end)

Draws a chain of quadratic bezier curves with implicit angle derivation. Only the start point specifies an explicit angle; intermediate points derive their tangent angle from the geometry of the previous control point.

**Start:** `{ x, y, angle, exit }`
**Intermediate:** `{ x, y, exit }`
**End:** `{ x, y }`

```
quadSpline(
  { x: 0, y: 0, angle: 0, exit: 30 },
  [{ x: 60, y: 0, exit: 30 }],
  { x: 120, y: 0 }
);
```

Output: `m` followed by one `q` (relative quadratic) command per segment.

### clippedQuadSpline(start, points, end)

Extends `quadSpline` by splitting the implicit shared control point into two cubic control points using time-based fractions (`exitTime`/`entryTime`). This allows dampening curve eccentricity while preserving the quadratic geometry.

**Start:** `{ x, y, angle, exit, exitTime }`
**Intermediate:** `{ x, y, exit, exitTime, entryTime }`
**End:** `{ x, y, entryTime }`

- `exitTime = 1`, `entryTime = 1`: mathematically equivalent to quadratic
- `exitTime = 0.5`, `entryTime = 0.5`: control points at half arm length (moderate dampening)
- `exitTime = 0`, `entryTime = 0`: linear segments

```
clippedQuadSpline(
  { x: 0, y: 0, angle: 0, exit: 100, exitTime: 0.5 },
  [],
  { x: 200, y: 0, entryTime: 0.5 }
);
```

Output: `m` followed by one `c` (relative cubic) command per segment — not `q`.

### Grid Functions

These functions generate complete grid patterns as path segments. Each accepts a `GridPatternType` enum (or string) that controls the visual style:

> **Not to be confused with** the [`Grid()`](#grid-grid) constructor — that's a data container for 2D values mapped to canvas coordinates (flow fields, heatmaps, sampling). The functions below produce SVG path data for visual lattices.


| Pattern | Description |
|---------|-------------|
| `GridPatternType.Shape` (`'shape'`) | Cell outlines — full grid lines |
| `GridPatternType.Dot` (`'dot'`) | Small circles at grid vertices |
| `GridPatternType.Intersection` (`'intersection'`) | Small cross marks at grid vertices |
| `GridPatternType.Partial` (`'partial'`) | Centered partial segments on each edge |

#### squareGrid(type, x, y, width, height, cellSize)

Generates a square grid pattern within the bounding rectangle starting at (x, y).

- `type` — `GridPatternType` enum value or string (`'shape'`, `'dot'`, `'intersection'`, `'partial'`)
- `x, y` — Top-left origin of the grid
- `width, height` — Bounding dimensions
- `cellSize` — Side length of each square cell

The grid contains `floor(width / cellSize)` columns and `floor(height / cellSize)` rows. Extra space is ignored.

```
gridLayer.apply {
  squareGrid(GridPatternType.Shape, 0, 0, 200, 200, 20);
}
```

#### triangleGrid(type, x, y, width, height, cellSize)

Generates an equilateral triangle grid. `cellSize` is the triangle height (altitude). Triangles have flat bases with alternating up/down orientation.

```
gridLayer.apply {
  triangleGrid(GridPatternType.Shape, 0, 0, 200, 200, 20);
}
```

The triangle side length is derived from the height: `side = 2 * cellSize / sqrt(3)`.

#### hexagonGrid(type, x, y, width, height, cellSize, orientation?)

Generates a hexagonal grid. `cellSize` is the flat-to-flat height of each hexagon.

- `orientation` — Optional. `HexagonOrientation.Edge` (default, flat-top) or `HexagonOrientation.Vertex` (pointy-top)

```
// Flat-top hexagons (default)
gridLayer.apply {
  hexagonGrid(GridPatternType.Shape, 0, 0, 200, 200, 20);
}

// Pointy-top hexagons
gridLayer.apply {
  hexagonGrid(GridPatternType.Shape, 0, 0, 200, 200, 20, HexagonOrientation.Vertex);
}
```

#### Usage with Layers and Transforms

Grid functions return path data and are typically used inside `layer.apply {}` blocks. Rotation and styling are handled via the layer:

```
let gridStyles = #{ stroke: #88f; stroke-width: 0.25; fill: none; };
let gridLayer = PathLayer('grid') << gridStyles;

gridLayer.ctx.transform.rotate.set(0.125pi);
gridLayer.apply {
  squareGrid(GridPatternType.Partial, 0, 0, 400, 400, 20);
}
```

A convenience wrapper for one-line grid drawing:

```
fn drawGridToLayer(targetLayer, gridFn, type, angle, x, y, width, height, spacing) {
  targetLayer.ctx.transform.rotate.set(angle);
  targetLayer.apply { gridFn(type, x, y, width, height, spacing); }
}
```

---

## Context-Aware Functions

Most of these functions work from the pen: where it is and which way it's heading. The ones that draw continue from it, which keeps a shape connected. The [intersection functions](#stdlib-intersections) and `polarOffset` don't use the pen. They're plain math and work anywhere.

A [module](#modules-exporting) has no pen while it loads, so it can't call the others at its top level. Call them inside a path block, which has its own pen, or in an exported fn, which uses the pen of the place that calls it.

### Intersections

Where two circles, or a line and a circle, or two lines meet. Points are `Point(x, y)` values (or anything with `x` and `y`); the results are arrays of Points, empty when there is no intersection, so the length is the test.

| Function | Returns |
|----------|---------|
| `circleCircle(c1, r1, c2, r2)` | The 0, 1 or 2 points where the circles meet. With two, the first is on the left of the direction from `c1` to `c2` as the page shows it, the second on the right. Concentric circles return `[]`. |
| `lineCircle(p1, p2, c, r)` | The 0, 1 or 2 points where the infinite line through `p1` and `p2` meets the circle, in order along the direction from `p1` to `p2`. |
| `lineLine(p1, p2, p3, p4)` | The point where the infinite lines through `p1, p2` and `p3, p4` meet, as a one-element array; `[]` when they are parallel. |

The four-bar solve is the classic use — the coupler's reach from the crank pin meets the rocker's reach from its ground pivot:

```
let both = circleCircle(pinA, coupler, O4, rocker);
if (both.length == 0) {
  log(`cannot assemble at ${theta}`);
}
let pinB = both[0];   // the open configuration; both[1] is the crossed one
```

Compass constructions read the same way: an arc from A of radius r meets an arc from B of radius s at `circleCircle(A, r, B, s)`.

### Polar Movement

#### polarPoint(angle, distance)

Returns a point at a polar offset from current position. Does not emit any path commands.

```
M 100 100
let p = polarPoint(0, 50);
L p.x p.y  // Line to (150, 100)
```

#### polarOffset(angle, distance)

Returns the relative step `{dx, dy}` — `distance` along `angle` — without adding the current position. Does not emit any path commands. `polarPoint` returns the absolute point; `polarOffset` returns the step.

```
M 100 100
let o = polarOffset(0deg, 50);
l o.dx o.dy  // relative line to (150, 100)
```

#### polarMove(angle, distance)

Emits a line command (`L`) moving in the specified direction. Updates position but draws a visible line.

```
M 100 100;
polarMove(0, 50);  // Draws line to (150, 100)
```

#### polarLine(angle, distance)

Emits a line command (`L`) in the specified direction. Same as `polarMove`.

```
M 100 100
polarLine(45deg, 70.7);  // Draws line diagonally
```

### Arc Functions

#### arcFromCenter(dcx, dcy, radius, startAngle, endAngle, clockwise)

Draws an arc defined by center offset and angles. Returns `{point, angle}` with endpoint and tangent.

- `dcx, dcy`: Offset from current position to arc center
- `radius`: Arc radius
- `startAngle, endAngle`: Start and end angles in radians
- `clockwise`: 1 for clockwise, 0 for counter-clockwise

**Warning:** If current position doesn't match the calculated arc start point, a line segment (`L`) will be drawn to the arc start. For guaranteed continuous arcs, use `arcFromPolarOffset`.

```
M 50 50
arcFromCenter(50, 0, 50, 180deg, 270deg, 1);
// Center at (100, 50), arc from (50, 50) to (100, 100)
```

#### arcFromPolarOffset(angle, radius, angleOfArc)

Draws an arc where the center is at a polar offset from current position. The current position is guaranteed to be on the circle, so only an `A` command is emitted (no `M` or `L`). Returns `{point, angle}` with endpoint and tangent.

- `angle`: Direction from current position to arc center (radians)
- `radius`: Arc radius
- `angleOfArc`: Sweep angle (positive = clockwise, negative = counter-clockwise)

This function is ideal for creating continuous curved paths because it never emits extra line segments.

```
M 100 100
arcFromPolarOffset(0, 50, 90deg);
// Center at (150, 100), sweeps 90° clockwise
// Ends at (150, 50)
```

**Comparison with arcFromCenter:**

| Aspect | arcFromCenter | arcFromPolarOffset |
|--------|---------------|-------------------|
| Center defined by | Offset from current position | Polar direction from current position |
| Start point | Calculated from startAngle | Current position (guaranteed) |
| May emit L command | Yes, if position doesn't match | Never |
| Best for | Arcs with known center offset | Continuous curved paths |

### Heading Control

Angles follow SVG coordinate conventions: 0 is rightward, positive angles rotate clockwise (toward the positive y-axis, which points down in SVG).

#### heading(angle)

Sets the heading to an absolute angle. No command is emitted and the cursor does not move. This enables `tangentArc` and `tangentLine` immediately after `M` without needing a dummy segment like `h 0.01`.

```
M 50 100
heading(0);           // Set heading to rightward
tangentArc(20, 90deg); // Works immediately — no dummy segment needed
```

Inside [path blocks](#path-blocks-path-blocks), `heading()` avoids the offset artifacts that `h 0.01` causes with `z` closePath:

```
let cLike = @{
  heading(0);
  tangentArc(20, 90deg);
  tangentArc(20, -90deg);
  z  // Closes cleanly to start — no tiny offset
};
```

#### turn(delta)

Adds `delta` to the current heading (relative change). Requires an existing heading — either from `heading()` or from a previous drawing command. Negative deltas turn counter-clockwise.

```
M 50 100
heading(0);          // Start heading rightward
turn(90deg);         // Now heading downward
tangentLine(30);     // Draws 30px down
```

After drawing commands:

```
M 0 0  L 50 0      // Heading is 0 (rightward)
turn(45deg);         // Heading is now 45°
tangentLine(20);     // Continues at 45°
```

#### ctx.heading

The current heading (read-only), readable via the context object. Set by `heading()`, `turn()`, or any drawing command that establishes direction. `M` (moveTo) clears the heading. Until `heading()` or a drawing command sets a direction (and at the start, before anything has), `ctx.heading` is `null`. Test for it with `ctx.heading == null` (see [Null](#syntax-null)), not truthiness: a rightward heading is `0`, which is also falsy.

```
M 0 0  L 50 0
log(ctx.heading);   // 0 (rightward)
heading(90deg);
log(ctx.heading);   // π/2 (downward)
M 200 200
log(ctx.heading);   // null (M clears the heading)
```

### Tangent Functions

These functions continue from the current heading. Any path command that establishes a direction — including native SVG commands (`L`, `H`, `V`, `C`, `S`, `Q`, `T`, `A`, `Z`) and stdlib path functions — sets a heading that `tangentLine` and `tangentArc` can follow.

You can also set the heading explicitly with `heading()`, adjust it with `turn()`, or read it via `ctx.heading`.

`M` (moveTo) clears the heading since a move does not establish a direction.

#### tangentLine(length)

Draws a line continuing in the tangent direction from the previous command.

```
arcFromPolarOffset(0, 50, 90deg);
tangentLine(30);  // Continues in the arc's exit direction
```

After native SVG commands:

```
M 50 100  L 150 100
tangentLine(30);  // Continues rightward to (180, 100)
```

#### tangentArc(radius, sweepAngle)

Draws an arc continuing tangent to the previous command.

```
arcFromPolarOffset(0, 50, 90deg);
tangentArc(30, 45deg);  // Smooth continuation with a smaller arc
```

After native SVG commands:

```
M 50 100  L 150 100
tangentArc(30, 90deg);  // Smooth arc curving down from the line's endpoint
```

---

---

## Color

The `Color` type provides first-class color manipulation in OKLCH color space. See the full [Color documentation](#color-color-type) for constructor forms, methods, properties, and examples.

```
let c = Color('#e63946');
let lighter = c.lighten(0.2);
let comp = c.complement();
```

---

## CSSVar

The `CSSVar` type creates CSS custom property references (`var()`) for use in style blocks. See the full [CSSVar documentation](#css-var-cssvar-type) for constructor forms, properties, and examples.

```
let fg = CSSVar('--foreground', '#333');
define PathLayer('main') #{ stroke: fg; }
```

---

## Using Functions Inside calc()

Math functions can be used inside `calc()`:

```
M calc(sin(0.5) * 100) calc(cos(0.5) * 100)
L calc(lerp(0, 100, 0.5)) calc(clamp(150, 0, 100))
```

Path functions are called at the statement level:

```
circle(100, 100, calc(25 + 25));  // calc() inside arguments
```
