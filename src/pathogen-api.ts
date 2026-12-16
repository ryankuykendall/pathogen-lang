/**
 * Pathogen Language API Surface
 *
 * Formal TypeScript declarations of all runtime-accessible functions, types, and namespaces.
 * Used by scripts/generate-completions.ts to produce completion data.
 *
 * When adding a new stdlib function or evaluator feature, declare it here.
 * Run `npm run generate:completions` to update the generated completion data.
 */
/* eslint-disable @typescript-eslint/method-signature-style --
 * The completion generator distinguishes methods (get snippet templates via
 * iface.getMethods()) from properties. Converting `m(a): R` to `m: (a) => R`
 * silently empties every method set — keep method signature style here. */

// =============================================================================
// Pathogen Type System
// =============================================================================

/** Angle values accept number literals with deg/rad/pi suffixes */
type AngleSuffix = 'deg' | 'rad' | 'pi';
type AngleValue = `${number}${AngleSuffix}` | number;

/**
 * First-class Angle runtime value, produced by angle-suffixed literals
 * (90deg, 1.5pi, 2rad). Coerces to radians in numeric contexts.
 * @type Angle
 */
export interface PathogenAngle {
  /** The angle in degrees */
  readonly deg: number;
  /** The angle in radians */
  readonly rad: number;
  /** The angle in multiples of π (90deg → 0.5) */
  readonly pi: number;
  /** The angle in full circles (1 = 360°) */
  readonly turns: number;
  /** toDeg() — Same angle, displayed in degrees */
  toDeg(): PathogenAngle;
  /** toRad() — Same angle, displayed in radians */
  toRad(): PathogenAngle;
  /** toPi() — Same angle, displayed in multiples of π */
  toPi(): PathogenAngle;
  /** toTurns() — Same angle, displayed in full circles */
  toTurns(): PathogenAngle;
}

// Forward-declared types (interfaces for runtime types defined at end of file)
declare interface PathSegment {
  __brand: 'PathSegment';
}
declare interface ColorValue {
  __brand: 'ColorValue';
}
declare interface CapValue {
  __brand: 'CapValue';
}
declare type Value = string | number | boolean | null;

// =============================================================================
// Constructors
// =============================================================================

/** Point(x, y) — Create a 2D point @boost 15 */
export declare function Point(x: number, y: number): PathogenPoint;
/** PolarVector(angle, distance) — Polar direction/distance @boost 14 */
export declare function PolarVector(angle: AngleValue, distance: number): PathogenPolarVector;
/** Cycler(array, shuffle?) — Round-robin iterator @boost 12 */
export declare function Cycler(array: PathogenArray, shuffle?: boolean): PathogenCycler;
/** CSSVar('name', fallback?) — CSS custom property @boost 10 */
export declare function CSSVar(name: string, fallback?: Value): PathogenCSSVar;

// Layer constructors
/** PathLayer('name') — Path layer constructor @boost 12 */
export declare function PathLayer(name: string): PathogenPathLayer | PathogenTextLayer | PathogenGroupLayer;
/** TextLayer('name') — Text layer constructor @boost 12 */
export declare function TextLayer(name: string): PathogenPathLayer | PathogenTextLayer | PathogenGroupLayer;
/** GroupLayer('name') — Group layer constructor @boost 12 */
export declare function GroupLayer(name: string): PathogenPathLayer | PathogenTextLayer | PathogenGroupLayer;

// Filter constructors — see docs/filters.md
/** NoiseFilter() — Grain/paper/speckle/static/grainy-gradient noise filter @boost 11 @snippet NoiseFilter() {|${1:f}|\n\t$0\n} */
export declare function NoiseFilter(): PathogenNoiseFilter;
/** GlowFilter() — Outer or inner soft glow @boost 11 @snippet GlowFilter() {|${1:f}|\n\t$0\n} */
export declare function GlowFilter(): PathogenGlowFilter;
/** EmbossFilter() — Light-source-based embossed surface @boost 11 @snippet EmbossFilter() {|${1:f}|\n\t$0\n} */
export declare function EmbossFilter(): PathogenEmbossFilter;
/** ElevationShadowFilter() — Material-style layered depth shadow @boost 11 @snippet ElevationShadowFilter() {|${1:f}|\n\t$0\n} */
export declare function ElevationShadowFilter(): PathogenElevationShadowFilter;
/** InnerShadowFilter() — Inset shadow (capability CSS drop-shadow() lacks) @boost 11 @snippet InnerShadowFilter() {|${1:f}|\n\t$0\n} */
export declare function InnerShadowFilter(): PathogenInnerShadowFilter;
/** PixelateFilter(width?, height?, radius?) — Mosaic / pixelation filter @boost 11 @snippet PixelateFilter() {|${1:f}|\n\t$0\n} */
export declare function PixelateFilter(width?: number, height?: number, radius?: number): PathogenPixelateFilter;
/** MotionBlurFilter() — Directional (linear) or progressive blur; configure via trailing block @boost 11 @snippet MotionBlurFilter() {|${1:f}|\n\t$0\n} */
export declare function MotionBlurFilter(): PathogenMotionBlurFilter;

/** Grid(rows, cols, options?) — 2D mutable grid of values mapped to canvas coords. Trailing block runs at construction. @boost 12 @snippet Grid(${1:rows}, ${2:cols}) {|${3:g}|\n\t$0\n} */
export declare function Grid(rows: number, cols: number, options?: PathogenGridOptions): PathogenGrid;

// Defs constructors — masks, clip paths, gradients, patterns, markers
// (see docs/masks.md, docs/gradients.md, docs/markers.md)
/** SVGDocumentFragment(svg) — Parse an SVG string into an insertable fragment @boost 8 */
export declare function SVGDocumentFragment(svg: string): PathogenSVGFragment;
/** Mask('id') — Luminance mask; add shapes with .append(path, styles?) @boost 10 */
export declare function Mask(id: string): PathogenMask;
/** ClipPath('id') — Clipping region; add shapes with .append(path) @boost 10 */
export declare function ClipPath(id: string): PathogenClipPath;
/** LinearGradient('id', x1, y1, x2, y2) {|g| ...} — Linear gradient between two points @boost 11 @snippet LinearGradient('${1:id}', ${2:0}, ${3:0}, ${4:1}, ${5:1}) {|${6:g}|\n\t$0\n} */
export declare function LinearGradient(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): PathogenLinearGradient;
/** RadialGradient('id', cx, cy, r, fx?, fy?) {|g| ...} — Radial gradient from a center point @boost 11 @snippet RadialGradient('${1:id}', ${2:0.5}, ${3:0.5}, ${4:0.5}) {|${5:g}|\n\t$0\n} */
export declare function RadialGradient(
  id: string,
  cx: number,
  cy: number,
  r: number,
  fx?: number,
  fy?: number,
): PathogenRadialGradient;
/** ConicGradient('id', cx, cy) {|g| ...} — Angular sweep gradient (rasterized) @boost 10 @snippet ConicGradient('${1:id}', ${2:cx}, ${3:cy}) {|${4:g}|\n\t$0\n} */
export declare function ConicGradient(id: string, cx: number, cy: number): PathogenConicGradient;
/** MeshGradient('id', width, height, cols, rows) {|g| ...} — Grid of color control points (rasterized; cols/rows >= 2) @boost 10 @snippet MeshGradient('${1:id}', ${2:width}, ${3:height}, ${4:2}, ${5:2}) {|${6:g}|\n\t$0\n} */
export declare function MeshGradient(
  id: string,
  width: number,
  height: number,
  cols: number,
  rows: number,
): PathogenMeshGradient;
/** FreeformGradient('id', width, height) {|g| ...} — Scattered color points with distance falloff (rasterized) @boost 10 @snippet FreeformGradient('${1:id}', ${2:width}, ${3:height}) {|${4:g}|\n\t$0\n} */
export declare function FreeformGradient(id: string, width: number, height: number): PathogenFreeformGradient;
/** TopoGradient('id', width, height) {|g| ...} — Elevation contours blended into a color field (rasterized) @boost 10 @snippet TopoGradient('${1:id}', ${2:width}, ${3:height}) {|${4:g}|\n\t$0\n} */
export declare function TopoGradient(id: string, width: number, height: number): PathogenTopoGradient;
/** Pattern('id', x, y, width, height) {|p| ...} — Repeating tile; add shapes with .append(path, styles?) @boost 10 @snippet Pattern('${1:id}', ${2:0}, ${3:0}, ${4:10}, ${5:10}) {|${6:p}|\n\t$0\n} */
export declare function Pattern(id: string, x: number, y: number, width: number, height: number): PathogenPattern;
/** Marker('id', markerWidth, markerHeight) {|m| ...} — Arrowhead/vertex marker; styles support context-stroke and context-fill @boost 10 @snippet Marker('${1:id}', ${2:10}, ${3:10}) {|${4:m}|\n\t$0\n} */
export declare function Marker(id: string, markerWidth: number, markerHeight: number): PathogenMarker;
/** Marker — also a namespace: Marker.fromPathBlock() fits a marker to a shape's bounding box @kind variable */
export declare namespace Marker {
  /** Marker.fromPathBlock(id, shape, styles?, anchor?) — Marker whose viewBox is the shape's bounding box; refX/refY at the BBoxAnchor (default Center); a numeric stroke-width in styles pads the box */
  function fromPathBlock(id: string, shape: PathogenPathBlock, styles?: Value, anchor?: string): PathogenMarker;
}

// =============================================================================
// Context-Aware Functions (implemented in evaluator, not stdlib)
// =============================================================================

/** circleCircle(c1, r1, c2, r2) — The 0, 1 or 2 points where two circles meet; left of c1→c2 first @boost 6 */
export declare function circleCircle(c1: PathogenPoint, r1: number, c2: PathogenPoint, r2: number): PathogenPoint[];
/** lineCircle(p1, p2, c, r) — Where the line through p1, p2 meets the circle, in order along p1→p2 @boost 5 */
export declare function lineCircle(p1: PathogenPoint, p2: PathogenPoint, c: PathogenPoint, r: number): PathogenPoint[];
/** lineLine(p1, p2, p3, p4) — Where two infinite lines meet, as a one-element array; [] when parallel @boost 5 */
export declare function lineLine(p1: PathogenPoint, p2: PathogenPoint, p3: PathogenPoint, p4: PathogenPoint): PathogenPoint[];
/** polarPoint(angle, distance) — Point at polar offset @boost 14 */
export declare function polarPoint(angle: AngleValue, distance: number): PathogenPoint;
/** polarOffset(angle, distance) — Relative polar offset @boost 14 */
export declare function polarOffset(angle: AngleValue, distance: number): PathogenPoint;
/** polarMove(angle, distance) — Move in polar direction @boost 14 */
export declare function polarMove(angle: AngleValue, distance: number): PathSegment;
/** polarLine(angle, distance) — Line in polar direction @boost 14 */
export declare function polarLine(angle: AngleValue, distance: number): PathSegment;
/** arcFromCenter(dcx, dcy, r, start, end, cw) — Arc from center @boost 12 */
export declare function arcFromCenter(
  dcx: number,
  dcy: number,
  r: number,
  start: AngleValue,
  end: AngleValue,
  cw: boolean,
): PathSegment;
/** arcFromPolarOffset(angle, radius, sweepAngle) — Arc from polar center @boost 12 */
export declare function arcFromPolarOffset(angle: AngleValue, radius: number, sweepAngle: AngleValue): PathSegment;
/** tangentLine(length) — Line following tangent @boost 12 */
export declare function tangentLine(length: number): PathSegment;
/** tangentArc(radius, sweepAngle) — Arc from tangent @boost 12 */
export declare function tangentArc(radius: number, sweepAngle: AngleValue): PathSegment;
/** heading(angle) — Set heading direction @boost 10 */
export declare function heading(angle: AngleValue): void;
/** turn(delta) — Turn heading by delta @boost 10 */
export declare function turn(delta: AngleValue): void;

// =============================================================================
// Stdlib: Shapes
// =============================================================================

/** circle(cx, cy, r) — Draw circle @boost 15 */
export declare function circle(cx: number, cy: number, r: number): PathSegment;
/** rect(x, y, w, h) — Draw rectangle @boost 15 */
export declare function rect(x: number, y: number, w: number, h: number): PathSegment;
/** roundRect(x, y, w, h, r) — Rounded rectangle @boost 13 */
export declare function roundRect(x: number, y: number, w: number, h: number, r: number): PathSegment;
/** polygon(cx, cy, r, sides) — Regular polygon @boost 13 */
export declare function polygon(cx: number, cy: number, r: number, sides: number): PathSegment;
/** star(cx, cy, outer, inner, points) — Star shape @boost 13 */
export declare function star(cx: number, cy: number, outer: number, inner: number, points: number): PathSegment;

// =============================================================================
// Stdlib: Curves & Path Commands
// =============================================================================

/** quadratic(x1, y1, cx, cy, x2, y2) — Quadratic bezier @boost 10 */
export declare function quadratic(x1: number, y1: number, cx: number, cy: number, x2: number, y2: number): PathSegment;
/** cubic(x1, y1, c1x, c1y, c2x, c2y, x2, y2) — Cubic bezier @boost 10 */
export declare function cubic(
  x1: number,
  y1: number,
  c1x: number,
  c1y: number,
  c2x: number,
  c2y: number,
  x2: number,
  y2: number,
): PathSegment;
/** arc(rx, ry, rot, large, sweep, x, y) — Arc command @boost 10 */
export declare function arc(
  rx: number,
  ry: number,
  rot: AngleValue,
  large: number,
  sweep: number,
  x: number,
  y: number,
): PathSegment;
/** line(x1, y1, x2, y2) — Line segment @boost 10 */
export declare function line(x1: number, y1: number, x2: number, y2: number): PathSegment;
/** moveTo(x, y) — Move command @boost 8 */
export declare function moveTo(x: number, y: number): PathSegment;
/** lineTo(x, y) — Line command @boost 8 */
export declare function lineTo(x: number, y: number): PathSegment;
/** closePath() — Close path (Z) @boost 8 */
export declare function closePath(): PathSegment;

// =============================================================================
// Stdlib: Splines
// =============================================================================

/** cubicSpline(points) — Smooth cubic spline @boost 8 */
export declare function cubicSpline(points: PathogenArray): PathSegment;
/** quadSpline(start, points, end) — Smooth quad spline @boost 8 */
export declare function quadSpline(start: PathogenObject, points: PathogenArray, end: PathogenObject): PathSegment;
/** clippedQuadSpline(start, points, end) — Clipped quad spline @boost 8 */
export declare function clippedQuadSpline(
  start: PathogenObject,
  points: PathogenArray,
  end: PathogenObject,
): PathSegment;
/** polarCubicBezier(start, pv1, pv2, end) — Polar cubic bezier @boost 8 */
export declare function polarCubicBezier(
  start: PathogenPoint,
  pv1: PathogenPolarVector,
  pv2: PathogenPolarVector,
  end: PathogenPoint,
): PathSegment;

// =============================================================================
// Stdlib: Radial Wedge
// =============================================================================

/** radialWedge(innerR, outerR, fromAngle, toAngle, cornerR) — Annular sector @boost 8 */
export declare function radialWedge(
  innerR: number,
  outerR: number,
  fromAngle: AngleValue,
  toAngle: AngleValue,
  cornerR: number,
): PathSegment;

// =============================================================================
// Stdlib: Grids
// =============================================================================

/** squareGrid(type, x, y, w, h, cellSize) — Square grid @boost 8 */
export declare function squareGrid(
  type: string,
  x: number,
  y: number,
  w: number,
  h: number,
  cellSize: number,
): PathSegment;
/** triangleGrid(type, x, y, w, h, cellSize) — Triangle grid @boost 8 */
export declare function triangleGrid(
  type: string,
  x: number,
  y: number,
  w: number,
  h: number,
  cellSize: number,
): PathSegment;
/** hexagonGrid(type, x, y, w, h, cellSize, orient?) — Hex grid @boost 8 */
export declare function hexagonGrid(
  type: string,
  x: number,
  y: number,
  w: number,
  h: number,
  cellSize: number,
  orient?: string,
): PathSegment;

// =============================================================================
// Stdlib: Trig (angles in radians)
// =============================================================================

/** sin(x) — Sine @boost 12 */
export declare function sin(x: AngleValue): number;
/** cos(x) — Cosine @boost 12 */
export declare function cos(x: AngleValue): number;
/** tan(x) — Tangent @boost 8 */
export declare function tan(x: AngleValue): number;
/** asin(x) — Arc sine @boost 6 */
export declare function asin(x: number): number;
/** acos(x) — Arc cosine @boost 6 */
export declare function acos(x: number): number;
/** atan(x) — Arc tangent @boost 6 */
export declare function atan(x: number): number;
/** atan2(y, x) — Two-argument arc tangent @boost 8 */
export declare function atan2(y: number, x: number): number;

// =============================================================================
// Stdlib: Hyperbolic
// =============================================================================

/** sinh(x) — Hyperbolic sine @boost 6 */
export declare function sinh(x: number): number;
/** cosh(x) — Hyperbolic cosine @boost 6 */
export declare function cosh(x: number): number;
/** tanh(x) — Hyperbolic tangent @boost 6 */
export declare function tanh(x: number): number;

// =============================================================================
// Stdlib: Constants
// =============================================================================

/** PI() — Returns pi @boost 12 */
export declare function PI(): number;
/** TAU() — Returns 2*pi @boost 12 */
export declare function TAU(): number;
/** E() — Returns e @boost 8 */
export declare function E(): number;
/** mpi(x) — Multiply by pi @boost 6 */
export declare function mpi(x: number): number;

// =============================================================================
// Stdlib: Angle Conversion
// =============================================================================

/** deg(radians) — Convert radians to degrees @boost 10 */
export declare function deg(radians: AngleValue): number;
/** rad(degrees) — Convert degrees to radians @boost 10 */
export declare function rad(degrees: AngleValue): number;
/** normalizeAngle(angle) — Normalize to [0, 2pi); angle-preserving @boost 6 */
export declare function normalizeAngle(angle: AngleValue): number;

// =============================================================================
// Stdlib: Interpolation
// =============================================================================

/** lerp(a, b, t) — Linear interpolation; angle-preserving (a, b) @boost 14 */
export declare function lerp(a: number, b: number, t: number): number;
/** clamp(value, min, max) — Constrain to range; angle-preserving @boost 14 */
export declare function clamp(value: number, min: number, max: number): number;
/** map(val, inMin, inMax, outMin, outMax) — Map between ranges; angle-preserving (outMin, outMax) @boost 12 */
export declare function map(val: number, inMin: number, inMax: number, outMin: number, outMax: number): number;
/** smoothstep(edge0, edge1, x) — Hermite ease from 0 to 1 between edges @boost 12 */
export declare function smoothstep(edge0: number, edge1: number, x: number): number;
/** bump(t, center, spread) — Raised-cosine kernel: 1 at center, easing to 0 at center ± spread @boost 10 */
export declare function bump(t: number, center: number, spread: number): number;
/** easeIn(t) — Quadratic ease-in: t² over clamped [0, 1] @boost 8 */
export declare function easeIn(t: number): number;
/** easeOut(t) — Quadratic ease-out: 1 − (1−t)² over clamped [0, 1] @boost 8 */
export declare function easeOut(t: number): number;
/** easeInOut(t) — Quadratic ease-in-out over clamped [0, 1] @boost 8 */
export declare function easeInOut(t: number): number;
/** ease(curve, t) — Apply a named Easing curve to t; curve is an Easing member or its string @boost 10 */
export declare function ease(curve: string, t: number): number;
/** cubicBezier(x1, y1, x2, y2, t) — CSS cubic-bezier timing curve; y handles may overshoot @boost 8 */
export declare function cubicBezier(x1: number, y1: number, x2: number, y2: number, t: number): number;

// =============================================================================
// Stdlib: Rounding
// =============================================================================

/** floor(x) — Round down @boost 8 */
export declare function floor(x: number): number;
/** ceil(x) — Round up @boost 8 */
export declare function ceil(x: number): number;
/** round(x) — Round to nearest @boost 8 */
export declare function round(x: number): number;
/** trunc(x) — Truncate decimal @boost 6 */
export declare function trunc(x: number): number;

// =============================================================================
// Stdlib: Utility
// =============================================================================

/** abs(x) — Absolute value; angle-preserving @boost 10 */
export declare function abs(x: number): number;
/** toFixed(value, digits, unit?) — Format a number with exactly `digits` decimals, as a string; an Angle needs a unit, 'deg' or 'rad' @boost 8 */
export declare function toFixed(value: number, digits: number, unit?: string): string;
/** sign(x) — Sign (-1, 0, or 1) @boost 6 */
export declare function sign(x: number): number;
/** min(a, b, ...) — Minimum; angle-preserving @boost 10 */
export declare function min(...values: number[]): number;
/** max(a, b, ...) — Maximum; angle-preserving @boost 10 */
export declare function max(...values: number[]): number;

// =============================================================================
// Stdlib: Type Tests (each takes a value of any type; never an error)
// =============================================================================

/** isNumber(value) — `true` for a number; `false` for a boolean, an angle, a string of digits and `null` @boost 8 */
export declare function isNumber(value: unknown): boolean;
/** isInteger(value) — `true` for a number with nothing after the decimal point (`2.0` is one) @boost 6 */
export declare function isInteger(value: unknown): boolean;
/** isString(value) — `true` for a string, the empty string included @boost 6 */
export declare function isString(value: unknown): boolean;
/** isBoolean(value) — `true` for `true` or `false` @boost 6 */
export declare function isBoolean(value: unknown): boolean;
/** isArray(value) — `true` for an array, an empty one included @boost 6 */
export declare function isArray(value: unknown): boolean;
/** isObject(value) — `true` for an object of keys and values; `false` for a Point, a color and other built-in types @boost 6 */
export declare function isObject(value: unknown): boolean;
/** isAngle(value) — `true` for an Angle value such as `30deg` @boost 6 */
export declare function isAngle(value: unknown): boolean;
/** isNull(value) — `true` for `null`, which a missing key and an empty CSV cell also read as @boost 6 */
export declare function isNull(value: unknown): boolean;

// =============================================================================
// Stdlib: Polar Coordinates
// =============================================================================

/** polarX(cx, angle, radius) — X component of polar coordinate @boost 8 */
export declare function polarX(cx: number, angle: AngleValue, radius: number): number;
/** polarY(cy, angle, radius) — Y component of polar coordinate @boost 8 */
export declare function polarY(cy: number, angle: AngleValue, radius: number): number;

// =============================================================================
// Stdlib: Random
// =============================================================================

/** random() — Random 0-1 @boost 8 */
export declare function random(): number;
/** randomRange(min, max) — Random in range; angle-preserving @boost 8 */
export declare function randomRange(min: number, max: number): number;

// =============================================================================
// Stdlib: Hash & Noise
// =============================================================================

/** hash01(n, seed?) — Deterministic hash of integer n to [0, 1) @boost 12 */
export declare function hash01(n: number, seed?: number): number;
/** noise(x, seed?) — 1D value noise: smooth deterministic wobble of continuous x, [0, 1) @boost 10 */
export declare function noise(x: number, seed?: number): number;
/** noise2(x, y, seed?) — 2D value noise on the unit lattice, [0, 1) @boost 8 */
export declare function noise2(x: number, y: number, seed?: number): number;
/** hash11(n, seed?) — Deterministic hash of integer n to [-1, 1) @boost 8 */
export declare function hash11(n: number, seed?: number): number;
/** hashRange(n, min, max, seed?) — Deterministic hash of integer n to [min, max); angle-preserving (min, max) @boost 10 */
export declare function hashRange(n: number, min: number, max: number, seed?: number): number;

// =============================================================================
// Statement builtins (see src/evaluator/constructor-registry.ts STATEMENT_BUILTINS)
// =============================================================================

/** log(...values) — Print values to the console; a statement with no value @boost 8 @snippet log(${1:value});$0 */
export declare function log(value: unknown, ...more: unknown[]): void;
/** assert(condition, message?) — Stop compilation with an error when the condition is false; a statement @boost 6 @snippet assert(${1:condition}, '${2:message}');$0 */
export declare function assert(condition: boolean, message?: string): void;

// =============================================================================
// Stdlib: Exp/Log
// =============================================================================

/** exp(x) — e^x @boost 6 */
export declare function exp(x: number): number;
/** ln(x) — Natural logarithm @boost 6 */
export declare function ln(x: number): number;
/** log10(x) — Base-10 log @boost 6 */
export declare function log10(x: number): number;
/** log2(x) — Base-2 log @boost 6 */
export declare function log2(x: number): number;
/** pow(x, y) — x^y @boost 8 */
export declare function pow(x: number, y: number): number;
/** sqrt(x) — Square root @boost 10 */
export declare function sqrt(x: number): number;
/** cbrt(x) — Cube root @boost 6 */
export declare function cbrt(x: number): number;

// =============================================================================
// Namespaces
// =============================================================================

/** Object — Static methods (keys, values, entries) @boost 6 @kind variable */
export declare namespace Object {
  /** Object.keys(obj) — Get keys */
  function keys(obj: PathogenObject): string[];
  /** Object.values(obj) — Get values */
  function values(obj: PathogenObject): Value[];
  /** Object.entries(obj) — Key-value pairs */
  function entries(obj: PathogenObject): [string, Value][];
  /** Object.delete(obj, key) — Remove key */
  function delete_(obj: PathogenObject, key: string): Value;
  /** Object.has(obj, key) — Check if key exists */
  function has(obj: PathogenObject, key: string): boolean;
}

/** Color — Color creation and manipulation @boost 8 @kind variable */
export declare namespace Color {
  /** Color.mix(c1, c2, t) — Interpolate colors */
  function mix(c1: ColorValue, c2: ColorValue, t: number): ColorValue;
  /** Color.palette(color, n) — Generate palette */
  function palette(color: ColorValue, n: number): ColorValue[];
  /** Color.lightDark(light, dark) — Theme-aware color */
  function lightDark(light: ColorValue, dark: ColorValue): ColorValue;
}

/** End-cap constructors for compoundVariableOffset ribbons @boost 6 */
export declare namespace Cap {
  /** Cap.butt() — straight line between the two profile endpoints */
  function butt(): CapValue;
  /** Cap.round() — semicircle bulging outward */
  function round(): CapValue;
  /** Cap.elliptical(projection) — half-ellipse projecting `projection` units outward */
  function elliptical(projection: number): CapValue;
  /** Cap.tapered(length, continuity?) — apex `length` units out; optional CurveContinuity smooths the flanks */
  function tapered(length: number, continuity?: string): CapValue;
}

/** PathBlock — Glyph-outline namespace; path-block literals use @{ ... } syntax @boost 10 @kind variable */
export declare namespace PathBlock {
  /** PathBlock.fromGlyph(text, styles) — Array of glyph-outline PathBlocks (requires font-family in styles) */
  function fromGlyph(text: string, styles: Value): PathogenArray<PathogenPathBlock>;
}

/** Font — what a loaded font contains: Font.info(), Font.characters(), Font.glyphs() (docs/fonts.md) @boost 8 @kind variable */
export declare namespace Font {
  /** Font.info(styles) — Names, metrics (scaled to font-size) and coverage of a font loaded with @font: scripts, blocks and categories with counts */
  function info(styles: Value): PathogenFontInfo;
  /** Font.characters(styles, selection?) — The font's characters as a string, in code-point order; selection is a script, block or category name, an array of code points, or { script, block, category, codePoints } */
  function characters(styles: Value, selection?: Value): string;
  /** Font.glyphs(styles, selection?) — The font's glyphs as glyph PathBlocks in code-point order (the same glyphs PathBlock.fromGlyph builds); warns above 5,000 */
  function glyphs(styles: Value, selection?: Value): PathogenArray<PathogenPathBlock>;
}

/** @type FontInfo */
export interface PathogenFontInfo {
  /** Family name, e.g. "Roboto" */
  readonly family: string;
  /** Style name, e.g. "Regular", "Bold Italic" */
  readonly style: string;
  /** Full name, e.g. "Roboto Bold" */
  readonly fullName: string;
  /** The font's version string */
  readonly version: string;
  /** Designer, or null */
  readonly designer: string | null;
  /** Designer's website, or null */
  readonly designerUrl: string | null;
  /** License description, or null */
  readonly license: string | null;
  /** Link to the license, or null */
  readonly licenseUrl: string | null;
  /** Weight class, 100–900 */
  readonly weight: number;
  /** True for italic and oblique styles */
  readonly isItalic: boolean;
  /** True when every glyph has the same width */
  readonly isMonospace: boolean;
  /** The font's design grid per em (unscaled) */
  readonly unitsPerEm: number;
  /** Height reserved above the baseline, at the style's font-size */
  readonly ascender: number;
  /** Depth below the baseline (negative), at the style's font-size */
  readonly descender: number;
  /** Recommended extra space between lines, at the style's font-size */
  readonly lineGap: number;
  /** Height of a flat capital such as H, at the style's font-size */
  readonly capHeight: number;
  /** Height of a lowercase x, at the style's font-size */
  readonly xHeight: number;
  /** Every glyph, including unmapped ones */
  readonly glyphCount: number;
  /** Characters with their own glyph */
  readonly characterCount: number;
  /** Glyphs no single character maps to (alternates, ligatures, joined forms) */
  readonly unmappedCount: number;
  /** { name, count } per writing system, most characters first */
  readonly scripts: PathogenArray<PathogenFontScript>;
  /** { name, count, size, start, end } per Unicode block, in code-point order */
  readonly blocks: PathogenArray<PathogenFontBlock>;
  /** { name, count } per character category present */
  readonly categories: PathogenArray<PathogenFontCategory>;
}

/** @type FontScript */
export interface PathogenFontScript {
  /** Script name, e.g. "Latin", "Cyrillic", "Common" */
  readonly name: string;
  /** Characters of this script in the font */
  readonly count: number;
}

/** @type FontBlock */
export interface PathogenFontBlock {
  /** Block name, e.g. "Latin-1 Supplement" */
  readonly name: string;
  /** Characters of this block in the font */
  readonly count: number;
  /** Code points the block holds */
  readonly size: number;
  /** First code point of the block */
  readonly start: number;
  /** Last code point of the block */
  readonly end: number;
}

/** @type FontCategory */
export interface PathogenFontCategory {
  /** letter, mark, digit, number, punctuation, symbol, whitespace or other */
  readonly name: string;
  /** Characters of this category in the font */
  readonly count: number;
}

/** @type ColorInstance */
export interface PathogenColorInstance {
  /** CSS color string */
  readonly css: string;
  /** Hex color value */
  readonly hex: string;
  /** OKLCH representation */
  readonly oklch: string;
  /** HSL representation */
  readonly hsl: string;
  /** RGB representation */
  readonly rgb: string;
  /** OKLCH lightness (0-1) */
  readonly lightness: number;
  /** OKLCH chroma */
  readonly chroma: number;
  /** OKLCH hue (degrees) */
  readonly hue: number;
  /** Alpha channel (0-1) */
  readonly a: number;
  /** lighten(amount) — Lighten color */
  lighten(amount: number): PathogenColorInstance;
  /** darken(amount) — Darken color */
  darken(amount: number): PathogenColorInstance;
  /** saturate(factor) — Increase saturation */
  saturate(factor: number): PathogenColorInstance;
  /** desaturate(factor) — Decrease saturation */
  desaturate(factor: number): PathogenColorInstance;
  /** alpha(value) — Set alpha channel */
  alpha(value: number): PathogenColorInstance;
  /** hueShift(degrees) — Rotate hue (degrees; angle-suffixed values like 90deg auto-convert) */
  hueShift(degrees: number): PathogenColorInstance;
  /** complement() — Complementary color */
  complement(): PathogenColorInstance;
  /** mix(other, t) — Mix with another color */
  mix(other: PathogenColorInstance, t: number): PathogenColorInstance;
  /** flatten(background?) — Alpha-composite onto a background color (default white), baking transparency into the result */
  flatten(background?: PathogenColorInstance): PathogenColorInstance;
  /** analogous(angle?) — Analogous color harmony (3 colors; degrees, default 30; angle-suffixed values auto-convert) */
  analogous(angle?: number): PathogenColorInstance[];
  /** triadic() — Triadic color harmony (3 colors) */
  triadic(): PathogenColorInstance[];
  /** tetradic() — Tetradic color harmony (4 colors) */
  tetradic(): PathogenColorInstance[];
  /** splitComplementary(angle?) — Split complementary harmony (3 colors; degrees, default 30; angle-suffixed values auto-convert) */
  splitComplementary(angle?: number): PathogenColorInstance[];
}

/** @type ViewBox */
export interface PathogenViewBox {
  /** ViewBox origin X */
  readonly originX: number;
  /** ViewBox origin Y */
  readonly originY: number;
  /** ViewBox width */
  readonly width: number;
  /** ViewBox height */
  readonly height: number;
}

/** @type DashPiece */
export interface PathogenDashPiece {
  /** The piece's geometry, in subject-local placement (PathBlock from a PathBlock receiver, ProjectedPath from a ProjectedPath) */
  readonly path: PathogenPathBlock;
  /** 'dash' for inked spans, 'gap' for the spaces between them */
  readonly kind: string;
  /** Where the piece starts along the path (arc-length fraction, 0..1) */
  readonly t0: number;
  /** Where the piece ends along the path (arc-length fraction, 0..1) */
  readonly t1: number;
}

/** @type BoundingBox */
export interface PathogenBoundingBox {
  /** X position */
  readonly x: number;
  /** Y position */
  readonly y: number;
  /** Width */
  readonly width: number;
  /** Height */
  readonly height: number;
}

/**
 * An imported SVG file: `import plate from "./art/plate.svg";` (docs/svg-import.md).
 * No built-in name comes with it: the value is what the import binds.
 * @type SvgDocument
 */
export interface PathogenSvgDocument {
  /** The file's viewBox, or one made from its width and height; null when it has neither */
  readonly viewBox: PathogenBoundingBox;
  /** The file's width as written, such as "210mm"; null when it has none */
  readonly width: string;
  /** The file's height as written, such as "120mm"; null when it has none */
  readonly height: string;
  /** querySelector(selector) — The first element the selector matches, or null: a name, #id, .class, [attribute], with spaces, > and commas */
  querySelector(selector: string): PathogenSvgElement;
  /** querySelectorAll(selector) — Every element the selector matches, in the file's order */
  querySelectorAll(selector: string): PathogenArray<PathogenSvgElement>;
  /** toPathBlock() — Every shape the file draws, as one PathBlock placed where the file has it */
  toPathBlock(): PathogenPathBlock;
  /** boundingBox() — The box around every shape the file draws */
  boundingBox(): PathogenBoundingBox;
}

/**
 * An element of an imported SVG file, found by a selector (docs/svg-import.md "An element").
 * @type SvgElement
 */
export interface PathogenSvgElement {
  /** The element's name: "path", "rect", "g" */
  readonly tagName: string;
  /** The element's id, or null */
  readonly id: string;
  /** The element's classes */
  readonly classes: PathogenArray<string>;
  /** The element's paint as the file draws it, as a style to give a layer: a gradient reads as none, a stroke is scaled with its groups */
  readonly styles: Value;
  /** The same properties as the file writes them, each as text, with nothing converted; null where the file sets none */
  readonly computedStyles: PathogenObject;
  /** getAttribute(name) — The attribute as written, or null */
  getAttribute(name: string): string;
  /** toPathBlock() — The element's shape, or for a group every shape inside it, placed where the file has it */
  toPathBlock(): PathogenPathBlock;
  /** boundingBox() — The box around what the element draws */
  boundingBox(): PathogenBoundingBox;
  /** querySelector(selector) — The first element inside this one that the selector matches, or null */
  querySelector(selector: string): PathogenSvgElement;
  /** querySelectorAll(selector) — Every element inside this one that the selector matches, in the file's order */
  querySelectorAll(selector: string): PathogenArray<PathogenSvgElement>;
}

// =============================================================================
// Built-in Variables
// =============================================================================

/** ctx — Path context (position, start, heading) @boost 16 @kind variable */
export declare const ctx: PathContext;

/** viewbox — Read-only viewBox set by define ViewBox(...) @boost 14 @kind variable */
export declare const viewbox: PathogenViewBox;

// The column types a CSV import declares (docs/data-import.md "Declaring the
// columns"; src/data/column-types.ts): `{ key: "population", type: Integer }`.
// In this file they shadow TypeScript's own String, Number and Boolean values
// (not its types): write no `Number(…)` call below them.

/** A column type: String, Number, Integer or Boolean, for a CSV import's columns */
export interface ColumnType {
  readonly __columnType: true;
}

/** String — a column type: each cell is its text, as written (a CSV import's columns) @boost 2 @kind variable */
export declare const String: ColumnType;

/** Number — a column type: each cell is a number (a CSV import's columns) @boost 2 @kind variable */
export declare const Number: ColumnType;

/** Integer — a column type: each cell is a whole number (a CSV import's columns) @boost 2 @kind variable */
export declare const Integer: ColumnType;

/** Boolean — a column type: each cell is true or false (a CSV import's columns) @boost 2 @kind variable */
export declare const Boolean: ColumnType;

// =============================================================================
// Type Interfaces — extracted by generation script for member completions
// =============================================================================

/** Options object for Grid() constructor */
export interface PathogenGridOptions {
  /** Cell width in canvas units (default 1) */
  xDim?: number;
  /** Cell height in canvas units (default 1) */
  yDim?: number;
  /** Top-left corner of the grid in canvas space (default Point(0, 0)) */
  origin?: PathogenPoint;
  /** Initial value for every cell (default null) */
  defaultValue?: Value;
  /** Out-of-bounds sampling behavior: 'clamp' | 'wrap' | 'null' (default 'clamp') */
  outOfBounds?: string;
  /** Default sample() interpolation mode: 'nearest' | 'bilinear' (default 'nearest') */
  interpolation?: string;
}

/** @type Grid */
export interface PathogenGrid {
  /** Row count */
  readonly rows: number;
  /** Column count */
  readonly cols: number;
  /** Cell width */
  readonly xDim: number;
  /** Cell height */
  readonly yDim: number;
  /** Grid top-left in canvas space */
  readonly origin: PathogenPoint;
  /** Total spatial width (cols * xDim) */
  readonly width: number;
  /** Total spatial height (rows * yDim) */
  readonly height: number;
  /** get(row, col) — Return cell value; throws on out-of-bounds */
  get(row: number, col: number): Value;
  /** set(row, col, value) — Mutate cell; returns the grid */
  set(row: number, col: number, value: Value): PathogenGrid;
  /** getPoint(row, col) — Return cell center as a Point */
  getPoint(row: number, col: number): PathogenPoint;
  /** getRow(row) — Array of cell values across the row */
  getRow(row: number): PathogenArray;
  /** getCol(col) — Array of cell values down the column */
  getCol(col: number): PathogenArray;
  /** cells() — Flat row-major array of every cell */
  cells(): PathogenArray;
  /** fill {|row, col, center| return ...} — Populate every cell from a block (mutates); or fill() << worker @snippet fill {|${1:row}, ${2:col}, ${3:center}|\n\treturn $0;\n} */
  fill(): PathogenGrid;
  /** forEach {|cell, row, col, center| ...} — Side-effect iteration in row-major order; or forEach() << worker @snippet forEach {|${1:cell}, ${2:row}, ${3:col}, ${4:center}|\n\t$0\n} */
  forEach(): void;
  /** map {|cell, row, col, center| return ...} — Return a new grid with transformed cells; or map() << worker @snippet map {|${1:cell}, ${2:row}, ${3:col}, ${4:center}|\n\treturn $0;\n} */
  map(): PathogenGrid;
  /** sample(x, y) — Lookup using grid's default interpolation mode */
  sample(x: number, y: number): Value;
  /** sampleNearest(x, y) — Lookup snapping to nearest cell */
  sampleNearest(x: number, y: number): Value;
  /** sampleBilinear(x, y) — Lookup with bilinear interpolation (numeric or Point cells) */
  sampleBilinear(x: number, y: number): Value;
}

/** @type Point */
export interface PathogenPoint {
  /** X coordinate */
  readonly x: number;
  /** Y coordinate */
  readonly y: number;
  /** translate(dx, dy) — Offset point */
  translate(dx: number, dy: number): PathogenPoint;
  /** rotate(angle, origin?) — Rotate around point */
  rotate(angle: AngleValue, origin?: PathogenPoint): PathogenPoint;
  /** distanceTo(other) — Euclidean distance */
  distanceTo(other: PathogenPoint): number;
  /** angleTo(other) — Angle to other point */
  angleTo(other: PathogenPoint): number;
  /** lerp(other, t) — Interpolate toward point */
  lerp(other: PathogenPoint, t: number): PathogenPoint;
  /** midpoint(other) — Midpoint between two points */
  midpoint(other: PathogenPoint): PathogenPoint;
  /** polarTranslate(angle, distance) — Polar offset */
  polarTranslate(angle: AngleValue, distance: number): PathogenPoint;
  /** offset(other) — Get {dx, dy} delta */
  offset(other: PathogenPoint): { dx: number; dy: number };
}

/** @type array */
export interface PathogenArray<T = Value> {
  /** Number of elements */
  readonly length: number;
  /** First element, or null if the array is empty (non-mutating) */
  readonly first: T | null;
  /** Last element, or null if the array is empty (non-mutating) */
  readonly last: T | null;
  /** push(item) — Add to end; throws while the array is being iterated */
  push(item: T): number;
  /** pop() — Remove and return last element; throws while the array is being iterated */
  pop(): T | null;
  /** shift() — Remove and return first element; throws while the array is being iterated */
  shift(): T | null;
  /** unshift(item) — Add to beginning; throws while the array is being iterated */
  unshift(item: T): number;
  /** empty() — Check if array is empty */
  empty(): boolean;
  /** map {|item| ...} — Transform elements; or map() << worker @snippet map {|${1:item}|\n\treturn $0;\n} */
  map(): PathogenArray;
  /** filter {|item| ...} — Keep elements whose block returns truthy; or filter() << worker @snippet filter {|${1:item}|\n\treturn $0;\n} */
  filter(): PathogenArray<T>;
  /** reduce(init) {|acc, item| ...} — Reduce; or reduce(init) << worker @snippet reduce(${1:init}) {|${2:acc}, ${3:item}|\n\treturn $0;\n} */
  reduce(init: Value): Value;
  /** mapSlice(length, options?) — Sliding windows of exactly `length`; { partial: true } keeps the short trailing windows */
  mapSlice(length: number, options?: { partial?: boolean }): PathogenArray;
  /** slice(start, end?) — Get sub-array */
  slice(start: number, end?: number): PathogenArray<T>;
  /** reverse() — Reversed copy (non-mutating) */
  reverse(): PathogenArray<T>;
  /** sort() — Sorted copy, ascending; comparator via trailing block or sort() << cmp */
  sort(): PathogenArray<T>;
  /** seams() — On a cut() result: each physical healed seam exactly once (subject-local placement) */
  seams(): PathogenArray<PathogenPathBlock>;
}

/** @type string */
export interface PathogenString {
  /** String length */
  readonly length: number;
  /** split() — Split into character array */
  split(): PathogenArray<string>;
  /** append(str) — Concatenate */
  append(str: string): string;
  /** prepend(str) — Prepend string */
  prepend(str: string): string;
  /** includes(str) — Check if contains */
  includes(str: string): boolean;
  /** slice(start, end?) — Get substring */
  slice(start: number, end?: number): string;
  /** empty() — Check if empty */
  empty(): boolean;
}

// =============================================================================
// Path query results — query(sel) / queryAll(sel) on PathBlock, ProjectedPath,
// and layer references (docs: Path Queries). The noun of the selector's
// rightmost compound names the result type; .commands elements are Commands.
// =============================================================================

/** @type Command */
export interface PathogenCommand {
  /** Direction of travel as the command begins */
  readonly startHeading: AngleValue;
  /** Direction of travel as the command ends (the same as startHeading for a line) */
  readonly endHeading: AngleValue;
  /** Command letter, lowercase */
  readonly command: string;
  /** Authored with an uppercase (absolute) letter — layer sources only; blocks and projections are always relative */
  readonly absolute: boolean;
  /** Numeric arguments as recorded */
  readonly args: PathogenArray<number>;
  /** Pen position before the command */
  readonly start: PathogenPoint;
  /** Pen position after the command */
  readonly end: PathogenPoint;
  /** Position among the path's commands, 0-based */
  readonly index: number;
  /** Index of the subpath this command belongs to */
  readonly subpath: number;
  /** Arc length of the command */
  readonly length: number;
  /** The command on its own as a block (a ProjectedPath on layer and projected sources) */
  readonly block: PathogenPathBlock;
  /** Segment label carried by this command, or null */
  readonly segment: string;
  /** Endpoint label on this command's end, or null */
  readonly endpoint: string;
  /** First control point (cubic commands; s resolved to its implied point) */
  readonly cp1: PathogenPoint;
  /** Second control point (cubic commands) */
  readonly cp2: PathogenPoint;
  /** Control point (quadratic commands; t resolved to its implied point) */
  readonly cp: PathogenPoint;
  /** Arc x radius (arc commands) */
  readonly rx: number;
  /** Arc y radius (arc commands) */
  readonly ry: number;
  /** Arc x-axis rotation in degrees (arc commands) */
  readonly rotation: number;
  /** Arc large-arc flag (arc commands) */
  readonly largeArc: boolean;
  /** Arc sweep flag (arc commands) */
  readonly sweep: boolean;
  /** Computed arc center (arc commands) */
  readonly center: PathogenPoint;
}

/** @type Call */
export interface PathogenCall {
  /** The stdlib function, method, or user function whose statement emitted this geometry */
  readonly name: string;
  /** Emitted commands, in order */
  readonly commands: PathogenArray<PathogenCommand>;
  /** The emitted geometry as one block (a ProjectedPath on layer and projected sources) */
  readonly block: PathogenPathBlock;
  /** Pen position before the statement */
  readonly start: PathogenPoint;
  /** Pen position after the statement */
  readonly end: PathogenPoint;
  /** Position among the path's calls */
  readonly index: number;
}

/** @type Segment */
export interface PathogenSegment {
  /** The `as segment('...')` name */
  readonly label: string;
  /** The labeled run as one block — what segment('name') returns directly */
  readonly block: PathogenPathBlock;
  /** Its commands */
  readonly commands: PathogenArray<PathogenCommand>;
  /** Where the run starts */
  readonly start: PathogenPoint;
  /** Where the run ends */
  readonly end: PathogenPoint;
  /** Total arc length */
  readonly length: number;
  /** Run index within its label group */
  readonly index: number;
}

/** @type Subpath */
export interface PathogenSubpath {
  /** Position among the path's subpaths */
  readonly index: number;
  /** Ends in z */
  readonly closed: boolean;
  /** The run as one block (a ProjectedPath on layer and projected sources) */
  readonly block: PathogenPathBlock;
  /** Its commands */
  readonly commands: PathogenArray<PathogenCommand>;
  /** Where the pen landed */
  readonly start: PathogenPoint;
  /** Where the pen finished */
  readonly end: PathogenPoint;
}

/** @type Subscription */
export interface PathogenSubscription {
  /** Source layer name */
  readonly source: string;
  /** The selector as written */
  readonly selector: string;
  /** The window is open and the subscription has not been cancelled */
  readonly active: boolean;
  /** Matches delivered so far (meaningful inside callbacks) */
  readonly count: number;
  /** unsubscribe() — Close the window; during delivery, cancel the remaining matches */
  unsubscribe(): PathogenSubscription;
}

/** @type Endpoint */
export interface PathogenEndpoint {
  /** X coordinate */
  readonly x: number;
  /** Y coordinate */
  readonly y: number;
  /** Where the command finished, as a Point */
  readonly point: PathogenPoint;
  /** The `as endpoint('...')` name, or null */
  readonly label: string;
  /** Position among the path's endpoints */
  readonly index: number;
  /** The command that ends here */
  readonly command: PathogenCommand;
  /** The command leaving this point (wraps to the first drawing command on a closed subpath), or null */
  readonly next: PathogenCommand;
  /** Signed change of direction at this point, wrapped to (−π, π] */
  readonly turn: AngleValue;
  /** A drawing command arrives and another leaves */
  readonly isJoint: boolean;
  /** The direction the incoming command is travelling as it reaches this point */
  readonly arriving: AngleValue;
  /** The direction the next command sets off in, or null at an open end */
  readonly leaving: AngleValue;
  /** The direction that points away from both commands at a joint (arriving + turn/2 − 90°); at an open end, arriving */
  readonly outward: AngleValue;
  /** fillet(radius) — Round this corner; returns a PathBlock */
  fillet(radius: number): PathogenPathBlock;
  /** chamfer(d1, d2?) — Bevel this corner; returns a PathBlock */
  chamfer(d1: number, d2?: number): PathogenPathBlock;
  /** ellipticalFillet(rx, ry, rotation?) — Elliptical round of this corner; returns a PathBlock */
  ellipticalFillet(rx: number, ry: number, rotation?: AngleValue): PathogenPathBlock;
}

/** @type PathBlock */
export interface PathogenPathBlock {
  // Properties
  /** Path length */
  readonly length: number;
  /** Vertex points */
  readonly vertices: PathogenArray<PathogenPoint>;
  /** Number of subpaths */
  readonly subPathCount: number;
  /** Command structs per subpath command (alias of commands) */
  readonly subPathCommands: PathogenArray<PathogenCommand>;
  /** Every executed command as a Command struct — the same values queryAll('command') returns */
  readonly commands: PathogenArray<PathogenCommand>;
  /** Relative path data as .draw() emits it at the origin */
  readonly d: string;
  /** First point */
  readonly startPoint: PathogenPoint;
  /** Last point */
  readonly endPoint: PathogenPoint;
  /** Glyph advance width */
  readonly advanceWidth: number;
  /** The shift a re-basing operation removed from its result — offset, variableOffset/compoundVariableOffset, subPath, segment, reverse, translateStartPointTo/translateCenterPointTo; drawTo(anchor.x, anchor.y) puts the result back. An error on any other PathBlock */
  readonly anchor: PathogenPoint;
  /** Per-contour PathBlocks */
  readonly contours: PathogenArray<PathogenPathBlock>;
  /** True when the block has no path commands (e.g. a space glyph) */
  readonly isEmpty: boolean;
  /** Source character of a glyph (glyphs from fromGlyph or Font.glyphs only) */
  readonly char: string;
  /** True when the source character is whitespace (glyphs from fromGlyph or Font.glyphs only) */
  readonly isWhitespace: boolean;
  /** True when the source character is a horizontal space — space, no-break space, ideographic space, … (glyphs from fromGlyph or Font.glyphs only) */
  readonly isSpace: boolean;
  /** True when the source character is a tab (glyphs from fromGlyph or Font.glyphs only) */
  readonly isTab: boolean;
  /** True when the source character is a line break — \n, \r, U+2028, … (glyphs from fromGlyph or Font.glyphs only) */
  readonly isNewline: boolean;
  /** True when the source character is a combining mark that overlays the previous glyph (glyphs from fromGlyph or Font.glyphs only) */
  readonly isMark: boolean;
  /** Unicode code point of the source character (glyphs from fromGlyph or Font.glyphs only) */
  readonly codePoint: number;
  /** Writing system of the source character, e.g. "Latin", "Cyrillic", "Common" (glyphs only) */
  readonly script: string;
  /** Unicode block of the source character, e.g. "Latin-1 Supplement" (glyphs only) */
  readonly block: string;
  /** Category of the source character: letter, mark, digit, number, punctuation, symbol, whitespace, other (glyphs only) */
  readonly category: string;
  /** True when the source character is a letter (glyphs only) */
  readonly isLetter: boolean;
  /** True when the source character is a decimal digit (glyphs only) */
  readonly isDigit: boolean;
  /** True when the source character is punctuation (glyphs only) */
  readonly isPunctuation: boolean;
  /** True when the source character is a symbol — math, currency, arrows, … (glyphs only) */
  readonly isSymbol: boolean;
  /** The font's name for the glyph, e.g. "Aacute"; null when the font omits names (glyphs only) */
  readonly glyphName: string | null;

  // Core methods
  /** draw() — Emit path at the current pen position; returns a ProjectedPath */
  draw(): PathogenProjectedPath;
  /** drawTo(x, y) — Draw path translated to (x, y); returns a ProjectedPath */
  drawTo(x: number, y: number): PathogenProjectedPath;
  /** get(t) — Sample point at t */
  get(t: number): PathogenPoint;
  /** tangent(t) — Point and direction of travel at t; angle in (−π, π] radians, y down (0 right, 0.5pi down, pi left, -0.5pi up) */
  tangent(t: number): { point: PathogenPoint; angle: number };
  /** normal(t) — Point and left-hand normal at t: tangent turned a quarter turn right, wrapped into (−π, π] like tangent(t) */
  normal(t: number): { point: PathogenPoint; angle: number };
  /** partition(n) — Split into segments */
  partition(n: number): PathogenArray;
  /** reverse() — Reverse direction */
  reverse(): PathogenPathBlock;
  /** boundingBox() — Bounding box of everywhere the pen goes: a move draws nothing, but both of its ends count, so a block that starts with a move reaches back to its (0, 0) */
  boundingBox(): { x: number; y: number; width: number; height: number };
  /** centerPoint() — Center of the bounding box as a Point. Moves count: @{ circle(50, 50, 20); }.centerPoint() is (35, 35), not (50, 50) */
  centerPoint(): PathogenPoint;
  /** translateStartPointTo(x, y) — The same geometry shifted so its first drawn point (startPoint) is at (x, y); translateStartPointTo(0, 0) makes a cut or dash piece start at the pen. The result carries anchor */
  translateStartPointTo(x: number, y: number): PathogenPathBlock;
  /** translateCenterPointTo(x, y) — The same geometry shifted so the centre of its drawn shape is at (x, y); translateCenterPointTo(0, 0) centres a piece on the pen. The result carries anchor */
  translateCenterPointTo(x: number, y: number): PathogenPathBlock;

  // Transforms
  /** offset(distance, options?) — Parallel path, re-based to the start of its first command; options: { join: 'miter' | 'bevel' | 'round' }. The result carries anchor */
  offset(distance: number, options?: { join?: string }): PathogenPathBlock;
  /** variableOffset() {|go, pb| ...} — Trace a smooth offset path with per-stop distance + continuity; or variableOffset() << worker @blockparams VariableOffsetBuilder, PathBlock @snippet variableOffset() {|${1:go}, ${2:pb}|\n\t$0\n} */
  variableOffset(): PathogenPathBlock;
  /** compoundVariableOffset() {|go, pb| ...} — Trace a two-profile (closeable) offset ribbon; or compoundVariableOffset() << worker @blockparams CompoundVariableOffsetBuilder, PathBlock @snippet compoundVariableOffset() {|${1:go}, ${2:pb}|\n\t$0\n} */
  compoundVariableOffset(): PathogenPathBlock;
  /** mirror(angle) — Mirror path */
  mirror(angle: AngleValue): PathogenPathBlock;
  /** scale(sx, sy) — Scale path */
  scale(sx: number, sy?: number): PathogenPathBlock;
  /** rotate(angle, origin?) — Rotate about a point (default: the block origin); the result keeps its frame */
  rotate(angle: AngleValue, origin?: PathogenPoint): PathogenPathBlock;
  /** rotateAtVertexIndex(index, angle) — Rotate at vertex */
  rotateAtVertexIndex(index: number, angle: AngleValue): PathogenPathBlock;
  /** subPath(startT, endT) — Extract sub-path */
  subPath(startT: number, endT: number): PathogenPathBlock;
  /** dash(styles) — Partition into dash/gap centerline pieces per stroke-dasharray (+ optional stroke-dashoffset); returns [{ path, kind: 'dash' | 'gap', t0, t1 }] in path order */
  dash(styles: Value): PathogenArray<PathogenDashPiece>;
  /** outline(styles) — Closed stroke outline (stroke-to-path, boolean-ready); styles: stroke-width (required), stroke-linecap, stroke-linejoin, stroke-miterlimit */
  outline(styles: Value): PathogenPathBlock;
  /** startAt(t) — Re-anchor to start at arc-length fraction t (0..1 or percent, wraps); seamless on closed paths, two runs on open ones */
  startAt(t: number): PathogenPathBlock;
  /** project(x, y) — Project to absolute position without drawing; returns a ProjectedPath */
  project(x: number, y: number): PathogenProjectedPath;

  // Fillets and chamfers
  /** chamfer(distance) — Chamfer all corners */
  chamfer(distance: number): PathogenPathBlock;
  /** chamferAtVertex(index, distance) — Chamfer at vertex */
  chamferAtVertex(index: number, distance: number): PathogenPathBlock;
  /** fillet(radius) — Round all corners */
  fillet(radius: number): PathogenPathBlock;
  /** filletAtVertex(index, radius) — Round at vertex */
  filletAtVertex(index: number, radius: number): PathogenPathBlock;
  /** ellipticalFillet(rx, ry, rotation?) — Elliptical fillet */
  ellipticalFillet(rx: number, ry: number, rotation?: AngleValue): PathogenPathBlock;
  /** ellipticalFilletAtVertex(index, rx, ry, rotation?) — Elliptical fillet at vertex */
  ellipticalFilletAtVertex(index: number, rx: number, ry: number, rotation?: AngleValue): PathogenPathBlock;

  // Boolean operations
  /** union(other) — Boolean union */
  union(other: PathogenPathBlock): PathogenPathBlock;
  /** difference(other) — Boolean difference */
  difference(other: PathogenPathBlock): PathogenPathBlock;
  /** intersection(other) — Boolean intersection */
  intersection(other: PathogenPathBlock): PathogenPathBlock;
  /** xor(other) — Boolean XOR */
  xor(other: PathogenPathBlock): PathogenPathBlock;
  /** intersects(other) — Check for intersections */
  intersects(other: PathogenPathBlock): boolean;
  /** intersectionPoints(other) — Get intersection points */
  intersectionPoints(other: PathogenPathBlock): PathogenArray<PathogenPoint>;
  /** cut(cutter) — Slice along the cutter(s): one PathBlock/ProjectedPath or an array of them; returns the healed pieces. Seams are labeled 'cut' — or 'cut.<name>' when the cutter edge was named as segment('name') */
  cut(cutter: PathogenPathBlock | PathogenProjectedPath | (PathogenPathBlock | PathogenProjectedPath)[]): PathogenArray<PathogenPathBlock>;

  // Path queries — one grammar for commands, calls, endpoints, segments, and subpaths (docs: Path Queries)
  /** query(selector) — First match of a path query. Nouns: command(a) · call(circle) · endpoint(label) · segment(label) · subpath(k); add [filters] and :first/:last/:nth(...); a space scopes the right side inside the left. Errors when nothing matches */
  query(selector: string): PathogenCommand | PathogenCall | PathogenEndpoint | PathogenSegment | PathogenSubpath;
  /** queryAll(selector) — Every match of a path query in authoring order; [] when nothing matches */
  queryAll(
    selector: string,
  ): PathogenArray<PathogenCommand | PathogenCall | PathogenEndpoint | PathogenSegment | PathogenSubpath>;

  // Named queries — look up geometry labeled via `as segment('...')` / `as endpoint('...')`
  /** segment(name) — First labeled sub-path matching name; returns a PathBlock. Accepts pseudo-selectors (name:last, name:nth(k)) */
  segment(name: string): PathogenPathBlock;
  /** segmentAll(name) — Every labeled sub-path matching name (querySelectorAll-style); returns an array. The umbrella 'cut' matches every seam sub-label; 'cut.<name>' is exact. Pseudo-selectors: ':atomic' (per drawing command), ':first'/':last'/':nth(k)' (0-indexed run selection) */
  segmentAll(name: string): PathogenArray<PathogenPathBlock>;
  /** point(name) — First labeled point matching name; returns a Point */
  point(name: string): PathogenPoint;
  /** pointAll(name) — Every labeled point matching name; returns an array of Points */
  pointAll(name: string): PathogenArray<PathogenPoint>;
  /** vertex(name) — First labeled vertex matching name; returns an Endpoint */
  vertex(name: string): PathogenEndpoint;
  /** vertexAll(name) — Every labeled vertex matching name; returns an array of Endpoints */
  vertexAll(name: string): PathogenArray<PathogenEndpoint>;
}

/** @type VariableOffsetBuilder */
export interface PathogenVariableOffsetBuilder {
  /** stop(time, offset, continuity) — Place an offset stop along the spine (time 0..1, non-decreasing; continuity is a CurveContinuity value) @snippet stop(${1:time}, ${2:offset}, ${3:CurveContinuity.G2})$0 */
  stop(time: number, offset: number, continuity: string): PathogenVariableOffsetBuilder;
  /** startTangent(vector) — Force the offset path's launch direction at the spine start */
  startTangent(vector: PathogenPolarVector): PathogenVariableOffsetBuilder;
  /** endTangent(vector) — Force the offset path's arrival direction at the spine end */
  endTangent(vector: PathogenPolarVector): PathogenVariableOffsetBuilder;
}

/** @type CompoundVariableOffsetBuilder */
export interface PathogenCompoundVariableOffsetBuilder {
  /** stop(time, offset1, continuity1, offset2, continuity2) — Place a two-profile stop along the spine (time 0..1, non-decreasing; continuities are CurveContinuity values) @snippet stop(${1:time}, ${2:offset1}, ${3:CurveContinuity.G2}, ${4:offset2}, ${5:CurveContinuity.G2})$0 */
  stop(
    time: number,
    offset1: number,
    continuity1: string,
    offset2: number,
    continuity2: string,
  ): PathogenCompoundVariableOffsetBuilder;
  /** startCap(cap) — Shape the ribbon's start end (Cap.butt/round/elliptical/tapered) */
  startCap(cap: CapValue): PathogenCompoundVariableOffsetBuilder;
  /** endCap(cap) — Shape the ribbon's end (Cap.butt/round/elliptical/tapered) */
  endCap(cap: CapValue): PathogenCompoundVariableOffsetBuilder;
}

/** @type PolarVector */
export interface PathogenPolarVector {
  /** Angle in radians */
  readonly angle: number;
  /** Distance magnitude */
  readonly distance: number;
  /** turn(delta) — Turn by angle delta */
  turn(delta: AngleValue): PathogenPolarVector;
  /** scale(factor) — Scale distance */
  scale(factor: number): PathogenPolarVector;
  /** mirror() — Flip direction */
  mirror(): PathogenPolarVector;
}

/** @type Cycler */
export interface PathogenCycler {
  /** Number of elements */
  readonly length: number;
  /** pick() — Get next element */
  pick(): Value;
}

/** @type SVGFragment */
export interface PathogenSVGFragment {
  /** insert() — Insert fragment into layer */
  insert(): void;
}

/** @type TextLayer */
export interface PathogenTextLayer {
  /** Layer name */
  readonly name: string;
  /** Style block */
  readonly styles: Value;
  /** apply { } — Send text commands to this layer @snippet apply {\n\t$0\n} */
  apply(): void;
}

/** @type PathLayer */
export interface PathogenPathLayer {
  /** Layer name */
  readonly name: string;
  /** Style block */
  readonly styles: Value;
  /** Path context (position, heading, transform) */
  readonly ctx: PathContext;
  /** apply { } — Send path commands to this layer @snippet apply {\n\t$0\n} */
  apply(): void;
  /** subscribe(selector) {|match, i, sub| ...} — Run the block once per query match at program end, in drawing order (docs: Subscriptions); or subscribe(selector) << worker @snippet subscribe('${1:endpoint}') {|${2:match}, ${3:i}, ${4:sub}|\n\t$0\n} */
  subscribe(selector: string): PathogenSubscription;

  // Path queries — one grammar for commands, calls, endpoints, segments, and subpaths (docs: Path Queries)
  /** query(selector) — First match of a path query. Nouns: command(a) · call(circle) · endpoint(label) · segment(label) · subpath(k); add [filters] and :first/:last/:nth(...); a space scopes the right side inside the left. Errors when nothing matches */
  query(selector: string): PathogenCommand | PathogenCall | PathogenEndpoint | PathogenSegment | PathogenSubpath;
  /** queryAll(selector) — Every match of a path query in authoring order; [] when nothing matches */
  queryAll(
    selector: string,
  ): PathogenArray<PathogenCommand | PathogenCall | PathogenEndpoint | PathogenSegment | PathogenSubpath>;

  // Named queries — look up geometry labeled via `as segment('...')` / `as endpoint('...')`
  /** segment(name) — First labeled sub-path matching name; returns a ProjectedPath (absolute coords). Accepts pseudo-selectors (name:last, name:nth(k)) */
  segment(name: string): PathogenProjectedPath;
  /** segmentAll(name) — Every labeled sub-path matching name (querySelectorAll-style); returns an array. The umbrella 'cut' matches every seam sub-label; 'cut.<name>' is exact. Pseudo-selectors: ':atomic' (per drawing command), ':first'/':last'/':nth(k)' (0-indexed run selection) */
  segmentAll(name: string): PathogenArray<PathogenProjectedPath>;
  /** point(name) — First labeled point matching name; returns a Point */
  point(name: string): PathogenPoint;
  /** pointAll(name) — Every labeled point matching name; returns an array of Points */
  pointAll(name: string): PathogenArray<PathogenPoint>;
  /** vertex(name) — First labeled vertex matching name; returns an Endpoint */
  vertex(name: string): PathogenEndpoint;
  /** vertexAll(name) — Every labeled vertex matching name; returns an array of Endpoints */
  vertexAll(name: string): PathogenArray<PathogenEndpoint>;
}

/** @type GroupLayer */
export interface PathogenGroupLayer {
  /** Layer name */
  readonly name: string;
  /** Style block */
  readonly styles: Value;
  /** Path context (position, heading, transform) */
  readonly ctx: PathContext;
  // No apply(): GroupLayer rejects apply blocks at runtime ("use .append() to add children").
  /** append(layer) — Add child layer */
  append(layer: PathogenPathLayer | PathogenTextLayer | PathogenGroupLayer): void;
}

/** @type PathContext */
export interface PathContext {
  /** Current pen position {x, y} */
  readonly position: PathogenPoint;
  /** Subpath start position {x, y} */
  readonly start: PathogenPoint;
  /** Current heading angle @boost 10 */
  readonly heading: number;
  /** Tangent angle at current position */
  readonly tangentAngle: number;
  /** Layer transform state */
  readonly transform: Value;
  /** Array of executed commands */
  readonly commands: PathogenArray;
}

/** @type ObjectValue */
export interface PathogenObject {
  /** Number of properties */
  readonly length: number;
  /** has(key) — Check if key exists */
  has(key: string): boolean;
}

/** @type TextBlock */
export interface PathogenTextBlock {
  /** Number of text elements */
  readonly elementCount: number;
  /** Style block */
  readonly styles: Value;
  /** boundingBox() — Estimated bounding box of the composed text */
  boundingBox(): PathogenBoundingBox;
  /** project(x, y) — Offset every element to absolute coordinates */
  project(x: number, y: number): PathogenProjectedText;
  /** polarProject(px, py, angle, distance, anchor) — Place along a polar vector; `anchor` is a BBoxAnchor value naming which point of the bbox lands on the target @snippet polarProject(${1:px}, ${2:py}, ${3:angle}, ${4:distance}, ${5:BBoxAnchor.Center})$0 */
  polarProject(px: number, py: number, angle: AngleValue, distance: number, anchor: Value): PathogenProjectedText;
  /** radialProject(cx, cy, angle, distance [, anchor, autoFlip, verticalAlign]) — Position, rotate, hemisphere-flip and font-metric-align a label around a centre. `anchor` is 'start' (away from centre) or 'end'; `autoFlip` 1 keeps left-hemisphere text readable; `verticalAlign` is a VerticalAnchor value @snippet radialProject(${1:cx}, ${2:cy}, ${3:angle}, ${4:distance}, ${5:'start'}, ${6:1}, ${7:VerticalAnchor.Midline})$0 */
  radialProject(
    cx: number,
    cy: number,
    angle: AngleValue,
    distance: number,
    anchor?: Value,
    autoFlip?: number,
    verticalAlign?: Value,
  ): PathogenProjectedText;
  /** drawTo(x, y, rotation?) — Emit to the active TextLayer at a position */
  drawTo(x: number, y: number, rotation?: AngleValue): PathogenProjectedText;
  /** toPathBlock() — Flatten glyph outlines into a single PathBlock (requires an @font) */
  toPathBlock(): PathogenPathBlock;
  /** toCodeSnippetBlock(name [, fontSize, padding]) — Build a syntax-highlighted code snippet as a GroupLayer */
  toCodeSnippetBlock(name: string, fontSize?: number, padding?: number): PathogenGroupLayer;
}

/** @type ProjectedText */
export interface PathogenProjectedText {
  /** Number of text elements */
  readonly elementCount: number;
  /** Style block */
  readonly styles: Value;
  /** Origin point */
  readonly origin: PathogenPoint;
  /** boundingBox() — Estimated bounding box, in absolute coordinates */
  boundingBox(): PathogenBoundingBox;
  /** paddedBoundingBox(blockPad, inlinePad) — Bounding box grown by block (vertical) and inline (horizontal) padding */
  paddedBoundingBox(blockPad: number, inlinePad: number): PathogenBoundingBox;
  /** anchor(BBoxAnchor) — The point at a named position on the bounding box @snippet anchor(${1:BBoxAnchor.Center})$0 */
  anchor(position: Value): PathogenPoint;
  /** polarProject(px, py, angle, distance, anchor) — Re-place along a polar vector; `anchor` is a BBoxAnchor value @snippet polarProject(${1:px}, ${2:py}, ${3:angle}, ${4:distance}, ${5:BBoxAnchor.Center})$0 */
  polarProject(px: number, py: number, angle: AngleValue, distance: number, anchor: Value): PathogenProjectedText;
  /** intersects(other) — Whether this text's bounding box overlaps another ProjectedText or ProjectedPath */
  intersects(other: Value): boolean;
  /** intersectionPoints(other) — Where the bounding box crosses a ProjectedPath */
  intersectionPoints(other: Value): PathogenPoint[];
  /** draw() — Emit to the active TextLayer at the projected position */
  draw(): PathogenProjectedText;
  /** drawTo(x, y, rotation?) — Emit to the active TextLayer at a different position */
  drawTo(x: number, y: number, rotation?: AngleValue): PathogenProjectedText;
  /** translate(dx, dy) — Offset projected text */
  translate(dx: number, dy: number): PathogenProjectedText;
}

/** @type CSSVar */
export interface PathogenCSSVar {
  // CSSVar values are opaque — no member access
}

// =============================================================================
// Filter types — bound-parameter shape inside `FilterCtor() {|f| ... }`
// =============================================================================

/** @type NoiseFilter */
export interface PathogenNoiseFilter {
  /** Filter id (auto-generated as pathogen-noise-N) */
  readonly id: string;
  /** Preset chain + parameter baseline */
  style: Value;
  /** baseFrequency — 'fine' | 'medium' | 'coarse' | number */
  scale: Value;
  /** numOctaves — 1..10 */
  octaves: number;
  /** Visible intensity 0..1 */
  amount: number;
  /** Strip color variance via luminanceToAlpha */
  monochrome: boolean;
  /** feTurbulence seed (auto-derived from id by default) */
  seed: number;
  /** Final blend mode against SourceGraphic */
  blend: Value;
  /** Post-noise contrast pump (1 = no pump) */
  contrast: number;
  /** stitchTiles toggle */
  stitch: boolean;
}

/** @type GlowFilter */
export interface PathogenGlowFilter {
  /** Filter id (auto-generated as pathogen-glow-N) */
  readonly id: string;
  /** Outer halo or inner edge light */
  mode: Value;
  /** Glow color */
  color: ColorValue;
  /** Blur stdDeviation */
  radius: number;
  /** Pre-blur morphology radius (0 = no morphology) */
  spread: number;
  /** Glow strength 0..1 */
  opacity: number;
}

/** @type EmbossFilter */
export interface PathogenEmbossFilter {
  /** Filter id (auto-generated as pathogen-emboss-N) */
  readonly id: string;
  /** Light azimuth */
  angle: AngleValue;
  /** Light elevation @boost 10 */
  elevation: AngleValue;
  /** surfaceScale — visual depth of the bevel */
  depth: number;
  /** specularConstant — highlight brightness */
  strength: number;
  /** specularExponent — highlight sharpness (>= 1) */
  shininess: number;
  /** Simulated light color */
  lightColor: ColorValue;
  /** Pre-blur stdDeviation for softer bevel edges */
  smooth: number;
}

/** @type ElevationShadowFilter */
export interface PathogenElevationShadowFilter {
  /** Filter id (auto-generated as pathogen-elevation-shadow-N) */
  readonly id: string;
  /** Depth from the surface, 0..24 */
  elevation: number;
  /** Shadow color */
  color: ColorValue;
  /** Shadow direction (default 90deg = down) */
  direction: AngleValue;
  /** Scales the per-layer distance/blur ratios (1.0 = Material defaults) */
  tightness: number;
}

/** @type InnerShadowFilter */
export interface PathogenInnerShadowFilter {
  /** Filter id (auto-generated as pathogen-inner-shadow-N) */
  readonly id: string;
  /** Horizontal offset */
  offsetX: number;
  /** Vertical offset */
  offsetY: number;
  /** Blur stdDeviation */
  blur: number;
  /** Shadow color */
  color: ColorValue;
  /** Shadow strength 0..1 */
  opacity: number;
}

/** @type PixelateFilter */
export interface PathogenPixelateFilter {
  /** Filter id (auto-generated as pathogen-pixelate-N) */
  readonly id: string;
  /** Horizontal stride between samples */
  width: number;
  /** Vertical stride between samples */
  height: number;
  /** Dilation radius */
  radius: number;
}

/** @type MotionBlurFilter */
export interface PathogenMotionBlurFilter {
  /** Filter id (auto-generated as pathogen-motion-blur-N) */
  readonly id: string;
  /** MotionBlurType.Linear (directional smear) or MotionBlurType.Progressive (spatial ramp) */
  type: string;
  /** Smear length (Linear) / max blur radius (Progressive), in user-space units */
  distance: number;
  /** Direction angle (use a unit, e.g. 30deg); 0deg = horizontal, 90deg = down */
  angle: number;
  /** Tap count / quality — Linear only (2–32, default 12) */
  samples: number;
}

// =============================================================================
// Defs types — masks, clip paths, gradients, patterns, markers
// =============================================================================

/** @type ProjectedPath */
export interface PathogenProjectedPath {
  /** Path length */
  readonly length: number;
  /** Vertex points */
  readonly vertices: PathogenArray<PathogenPoint>;
  /** Number of subpaths */
  readonly subPathCount: number;
  /** Command structs per subpath command (alias of commands) */
  readonly subPathCommands: PathogenArray<PathogenCommand>;
  /** Every executed command as a Command struct — the same values queryAll('command') returns */
  readonly commands: PathogenArray<PathogenCommand>;
  /** Absolute path data of the projected commands */
  readonly d: string;
  /** First point (absolute) */
  readonly startPoint: PathogenPoint;
  /** Last point (absolute) */
  readonly endPoint: PathogenPoint;
  /** True when the path has no commands */
  readonly isEmpty: boolean;
  /** First point of a variableOffset/compoundVariableOffset result — equal to startPoint, since a projected result is already registered on its spine */
  readonly anchor: PathogenPoint;
  /** draw() — Draw the path exactly where it lies (anchored on its first command) */
  draw(): PathogenProjectedPath;
  /** drawTo(x, y) — Re-draw translated to a new origin; returns a ProjectedPath */
  drawTo(x: number, y: number): PathogenProjectedPath;
  /** get(t) — Sample point at t */
  get(t: number): PathogenPoint;
  /** tangent(t) — Point and direction of travel at t; angle in (−π, π] radians, y down (0 right, 0.5pi down, pi left, -0.5pi up) */
  tangent(t: number): { point: PathogenPoint; angle: number };
  /** normal(t) — Point and left-hand normal at t: tangent turned a quarter turn right, wrapped into (−π, π] like tangent(t) */
  normal(t: number): { point: PathogenPoint; angle: number };
  /** partition(n) — Split into segments */
  partition(n: number): PathogenArray;
  /** reverse() — Reverse direction */
  reverse(): PathogenProjectedPath;
  /** boundingBox() — Bounding box of everywhere the pen goes: a move draws nothing, but both of its ends count, so a path whose block starts with a move reaches back to the point it was projected to */
  boundingBox(): { x: number; y: number; width: number; height: number };
  /** centerPoint() — Center of the bounding box as a Point. Moves count, as in boundingBox(): the point the path was projected to is in the box */
  centerPoint(): PathogenPoint;
  /** translateStartPointTo(x, y) — The same geometry shifted so its first drawn point (startPoint) is at (x, y); translateStartPointTo(0, 0) makes a cut or dash piece start at the pen. The result carries anchor */
  translateStartPointTo(x: number, y: number): PathogenProjectedPath;
  /** translateCenterPointTo(x, y) — The same geometry shifted so the centre of its drawn shape is at (x, y); translateCenterPointTo(0, 0) centres a piece on the pen. The result carries anchor */
  translateCenterPointTo(x: number, y: number): PathogenProjectedPath;
  /** offset(distance, options?) — Parallel path; options: { join: 'miter' | 'bevel' | 'round' } */
  offset(distance: number, options?: { join?: string }): PathogenProjectedPath;
  /** variableOffset() {|go, pb| ...} — Trace a smooth offset path with per-stop distance + continuity, registered on this path's own coordinates; or variableOffset() << worker @blockparams VariableOffsetBuilder, ProjectedPath @snippet variableOffset() {|${1:go}, ${2:pb}|\n\t$0\n} */
  variableOffset(): PathogenProjectedPath;
  /** compoundVariableOffset() {|go, pb| ...} — Trace a two-profile offset ribbon with per-stop distances + continuities, registered on this path's own coordinates; or compoundVariableOffset() << worker @blockparams CompoundVariableOffsetBuilder, ProjectedPath @snippet compoundVariableOffset() {|${1:go}, ${2:pb}|\n\t$0\n} */
  compoundVariableOffset(): PathogenProjectedPath;
  /** toPathBlock() — The same geometry re-based to its own first point, as a free-floating PathBlock; the position is still readable as startPoint */
  toPathBlock(): PathogenPathBlock;
  /** mirror(angle) — Mirror path */
  mirror(angle: AngleValue): PathogenProjectedPath;
  /** rotate(angle, origin?) — Rotate about an absolute point (default: the projection start) */
  rotate(angle: AngleValue, origin?: PathogenPoint): PathogenProjectedPath;
  /** rotateAtVertexIndex(index, angle) — Rotate at vertex */
  rotateAtVertexIndex(index: number, angle: AngleValue): PathogenProjectedPath;
  /** scale(sx, sy) — Scale path */
  scale(sx: number, sy?: number): PathogenProjectedPath;
  /** subPath(startT, endT) — Extract sub-path; the slice keeps its page coordinates, so draw() lands it where it was cut from */
  subPath(startT: number, endT: number): PathogenProjectedPath;
  /** dash(styles) — Partition into dash/gap centerline pieces per stroke-dasharray (+ optional stroke-dashoffset); returns [{ path, kind: 'dash' | 'gap', t0, t1 }] in path order (pieces stay projected) */
  dash(styles: Value): PathogenArray<PathogenDashPiece>;
  /** outline(styles) — Closed stroke outline (stroke-to-path, boolean-ready) in absolute coordinates; styles: stroke-width (required), stroke-linecap, stroke-linejoin, stroke-miterlimit */
  outline(styles: Value): PathogenProjectedPath;
  /** startAt(t) — Re-anchor to start at arc-length fraction t (0..1 or percent, wraps); seamless on closed paths, two runs on open ones */
  startAt(t: number): PathogenProjectedPath;
  /** chamfer(distance) — Chamfer all corners */
  chamfer(distance: number): PathogenProjectedPath;
  /** chamferAtVertex(index, distance) — Chamfer at vertex */
  chamferAtVertex(index: number, distance: number): PathogenProjectedPath;
  /** fillet(radius) — Round all corners */
  fillet(radius: number): PathogenProjectedPath;
  /** filletAtVertex(index, radius) — Round at vertex */
  filletAtVertex(index: number, radius: number): PathogenProjectedPath;
  /** ellipticalFillet(rx, ry, rotation?) — Elliptical fillet */
  ellipticalFillet(rx: number, ry: number, rotation?: AngleValue): PathogenProjectedPath;
  /** ellipticalFilletAtVertex(index, rx, ry, rotation?) — Elliptical fillet at vertex */
  ellipticalFilletAtVertex(index: number, rx: number, ry: number, rotation?: AngleValue): PathogenProjectedPath;
  /** union(other) — Boolean union */
  union(other: PathogenPathBlock): PathogenProjectedPath;
  /** difference(other) — Boolean difference */
  difference(other: PathogenPathBlock): PathogenProjectedPath;
  /** intersection(other) — Boolean intersection */
  intersection(other: PathogenPathBlock): PathogenProjectedPath;
  /** xor(other) — Boolean XOR */
  xor(other: PathogenPathBlock): PathogenProjectedPath;
  /** cut(cutter) — Slice along the cutter(s): one PathBlock/ProjectedPath or an array of them; returns the healed pieces. Seams are labeled 'cut' — or 'cut.<name>' when the cutter edge was named as segment('name') */
  cut(cutter: PathogenPathBlock | PathogenProjectedPath | (PathogenPathBlock | PathogenProjectedPath)[]): PathogenArray<PathogenProjectedPath>;
  /** intersects(other) — Check for intersections */
  intersects(other: PathogenPathBlock): boolean;
  /** intersectionPoints(other) — Get intersection points */
  intersectionPoints(other: PathogenPathBlock): PathogenArray<PathogenPoint>;

  // Path queries — one grammar for commands, calls, endpoints, segments, and subpaths (docs: Path Queries)
  /** query(selector) — First match of a path query. Nouns: command(a) · call(circle) · endpoint(label) · segment(label) · subpath(k); add [filters] and :first/:last/:nth(...); a space scopes the right side inside the left. Errors when nothing matches */
  query(selector: string): PathogenCommand | PathogenCall | PathogenEndpoint | PathogenSegment | PathogenSubpath;
  /** queryAll(selector) — Every match of a path query in authoring order; [] when nothing matches */
  queryAll(
    selector: string,
  ): PathogenArray<PathogenCommand | PathogenCall | PathogenEndpoint | PathogenSegment | PathogenSubpath>;

  // Named queries — look up geometry labeled via `as segment('...')` / `as endpoint('...')`
  /** segment(name) — First labeled sub-path matching name; returns a ProjectedPath (absolute coords). Accepts pseudo-selectors (name:last, name:nth(k)) */
  segment(name: string): PathogenProjectedPath;
  /** segmentAll(name) — Every labeled sub-path matching name (querySelectorAll-style); returns an array. The umbrella 'cut' matches every seam sub-label; 'cut.<name>' is exact. Pseudo-selectors: ':atomic' (per drawing command), ':first'/':last'/':nth(k)' (0-indexed run selection) */
  segmentAll(name: string): PathogenArray<PathogenProjectedPath>;
  /** point(name) — First labeled point matching name; returns a Point */
  point(name: string): PathogenPoint;
  /** pointAll(name) — Every labeled point matching name; returns an array of Points */
  pointAll(name: string): PathogenArray<PathogenPoint>;
  /** vertex(name) — First labeled vertex matching name; returns an Endpoint */
  vertex(name: string): PathogenEndpoint;
  /** vertexAll(name) — Every labeled vertex matching name; returns an array of Endpoints */
  vertexAll(name: string): PathogenArray<PathogenEndpoint>;
}

/** @type Mask */
export interface PathogenMask {
  /** Mask id (reference with mask: 'id' in a style block) */
  readonly id: string;
  /** append(path, styles?) — Add a PathBlock/ProjectedPath shape to the mask (white reveals, black hides) */
  append(path: PathogenPathBlock, styles?: Value): void;
}

/** @type ClipPath */
export interface PathogenClipPath {
  /** ClipPath id (reference with clip-path: 'id' in a style block) */
  readonly id: string;
  /** append(path) — Add a PathBlock/ProjectedPath shape to the clipping region */
  append(path: PathogenPathBlock): void;
}

/** @type LinearGradient */
export interface PathogenLinearGradient {
  /** Gradient id (reference with fill: 'id' or stroke: 'id') */
  readonly id: string;
  /** stop(offset, color) — Add a color stop at offset 0..1 */
  stop(offset: number, color: ColorValue): void;
  /** inherit(newId) — New gradient that href-inherits this one's stops */
  inherit(newId: string): PathogenLinearGradient;
  /** 'pad' | 'reflect' | 'repeat' */
  spreadMethod: string;
  /** 'objectBoundingBox' | 'userSpaceOnUse' */
  gradientUnits: string;
  /** SVG transform list string */
  gradientTransform: string;
  /** Color interpolation space: 'srgb' | 'oklch' | 'linearRGB' */
  interpolation: string;
  /** Quantize into N discrete bands */
  steps: number;
}

/** @type RadialGradient */
export interface PathogenRadialGradient {
  /** Gradient id (reference with fill: 'id' or stroke: 'id') */
  readonly id: string;
  /** stop(offset, color) — Add a color stop at offset 0..1 */
  stop(offset: number, color: ColorValue): void;
  /** inherit(newId) — New gradient that href-inherits this one's stops */
  inherit(newId: string): PathogenRadialGradient;
  /** 'pad' | 'reflect' | 'repeat' */
  spreadMethod: string;
  /** 'objectBoundingBox' | 'userSpaceOnUse' */
  gradientUnits: string;
  /** SVG transform list string */
  gradientTransform: string;
  /** Color interpolation space: 'srgb' | 'oklch' | 'linearRGB' */
  interpolation: string;
  /** Quantize into N discrete bands */
  steps: number;
}

/** @type ConicGradient */
export interface PathogenConicGradient {
  /** Gradient id (reference with fill: 'id' or stroke: 'id') */
  readonly id: string;
  /** stop(offset, color) — Add a color stop at offset 0..1 */
  stop(offset: number, color: ColorValue): void;
  /** inherit(newId) — New gradient that href-inherits this one's stops */
  inherit(newId: string): PathogenConicGradient;
  /** Start angle (requires angle unit, e.g. 0deg) */
  from: AngleValue;
  /** End angle (requires angle unit, e.g. 360deg) */
  to: AngleValue;
  /** Sweep direction: 'cw' | 'ccw' */
  direction: string;
  /** Out-of-range behavior: 'clamp' | 'repeat' | 'transparent' */
  spread: string;
  /** Inner radius of the swept ring (>= 0) */
  innerRadius: number;
  /** Center fill: 'transparent' | 'transparent-blend' | 'center' | Color */
  innerFill: Value;
  /** Color interpolation space: 'srgb' | 'oklch' | 'linearRGB' */
  interpolation: string;
  /** Quantize into N discrete bands */
  steps: number;
}

/** @type MeshGradient */
export interface PathogenMeshGradient {
  /** Gradient id (reference with fill: 'id' or stroke: 'id') */
  readonly id: string;
  /** Control-point columns */
  readonly cols: number;
  /** Control-point rows */
  readonly rows: number;
  /** Mesh width in user units */
  readonly width: number;
  /** Mesh height in user units */
  readonly height: number;
  /** getPoint(row, col) — Control point (set .color, call .translate()) */
  getPoint(row: number, col: number): PathogenMeshPoint;
  /** getRow(row) — Array of control points across a row */
  getRow(row: number): PathogenArray<PathogenMeshPoint>;
  /** getCol(col) — Array of control points down a column */
  getCol(col: number): PathogenArray<PathogenMeshPoint>;
  /** colorAll(color) — Set every control point to one color */
  colorAll(color: ColorValue): void;
  /** inherit(newId) — New gradient that href-inherits this one */
  inherit(newId: string): PathogenMeshGradient;
}

/** @type MeshPoint */
export interface PathogenMeshPoint {
  /** X position in mesh space */
  readonly x: number;
  /** Y position in mesh space */
  readonly y: number;
  /** Control-point color (assignable) */
  color: ColorValue;
  /** translate(dx, dy) — Move the control point (mutates) */
  translate(dx: number, dy: number): void;
}

/** @type FreeformGradient */
export interface PathogenFreeformGradient {
  /** Gradient id (reference with fill: 'id' or stroke: 'id') */
  readonly id: string;
  /** Canvas width in user units */
  readonly width: number;
  /** Canvas height in user units */
  readonly height: number;
  /** Distance falloff exponent (> 0, default 2) */
  falloff: number;
  /** point(x, y, color) — Add a color point to the field */
  point(x: number, y: number, color: ColorValue): void;
  /** inherit(newId) — New gradient that href-inherits this one */
  inherit(newId: string): PathogenFreeformGradient;
}

/** @type TopoGradient */
export interface PathogenTopoGradient {
  /** Gradient id (reference with fill: 'id' or stroke: 'id') */
  readonly id: string;
  /** Canvas width in user units */
  readonly width: number;
  /** Canvas height in user units */
  readonly height: number;
  /** Elevation easing: any Easing member or its string — 'linear', 'smoothstep', 'ease-in-out', 'sine-in-out', … 'bounce-in-out'; overshooting curves clamp to the ramp */
  easing: string;
  /** Solver: 'distance' | 'laplace' */
  method: string;
  /** Laplace solver iterations (1–2000, default 200) */
  iterations: number;
  /** Contour blend strength 0..1 */
  blend: number;
  /** Base color beneath all contours */
  baseColor: ColorValue;
  /** contour(projectedPath, elevation, color) — Add a closed contour at elevation 0..1 (use .project(x, y)) */
  contour(projectedPath: PathogenProjectedPath, elevation: number, color: ColorValue): void;
  /** inherit(newId) — New gradient that href-inherits this one */
  inherit(newId: string): PathogenTopoGradient;
}

/** @type Pattern */
export interface PathogenPattern {
  /** Pattern id (reference with fill: 'id' or stroke: 'id') */
  readonly id: string;
  /** 'userSpaceOnUse' | 'objectBoundingBox' */
  patternUnits: string;
  /** SVG transform list string */
  patternTransform: string;
  /** 'userSpaceOnUse' | 'objectBoundingBox' */
  patternContentUnits: string;
  /** append(path, styles?) — Add a PathBlock/ProjectedPath shape to the tile */
  append(path: PathogenPathBlock, styles?: Value): void;
}

/** @type Marker */
export interface PathogenMarker {
  /** Marker id (reference with marker-start/mid/end: 'id') */
  readonly id: string;
  /** Marker viewport width */
  readonly markerWidth: number;
  /** Marker viewport height */
  readonly markerHeight: number;
  /** Marker viewBox (default '0 0 markerWidth markerHeight') */
  viewBox: string;
  /** Anchor X within the viewBox (default markerWidth / 2) */
  refX: number;
  /** Anchor Y within the viewBox (default markerHeight / 2) */
  refY: number;
  /** 'strokeWidth' | 'userSpaceOnUse' */
  markerUnits: string;
  /** 'auto' | 'auto-start-reverse' | angle */
  orient: Value;
  /** SVG preserveAspectRatio value */
  preserveAspectRatio: string;
  /** append(path, styles?) — Add a PathBlock/ProjectedPath shape; styles support context-stroke and context-fill */
  append(path: PathogenPathBlock, styles?: Value): void;
}
