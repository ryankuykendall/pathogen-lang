/**
 * Shared type definitions for the evaluator.
 *
 * All public interfaces consumed by the playground, CLI, tests, and library
 * users live here. Type guards remain in `./index.ts` alongside the
 * implementation since they are functions.
 */

import type { OKLCH } from '../color';
import type { PathContext, Point, TransformState } from './context';
import type { ColumnTypeName } from '../data/column-types';
import type { SourceLocation, Statement } from '../parser/ast';
import type { SvgDocumentValue, SvgElementValue } from '../svg-file/value';

// Re-export imported types that are part of the public API
export type { SvgDocumentValue, SvgElementValue } from '../svg-file/value';
export type { OKLCH } from '../color';
export type { PathContext, Point, TransformState } from './context';

// ---------------------------------------------------------------------------
// Value union
// ---------------------------------------------------------------------------

export type Value =
  | number
  | string
  | null
  | BooleanValue
  | AngleValue
  | PathSegment
  | UserFunction
  | ContextObject
  | PathWithResult
  | LayerReference
  | StyleBlockValue
  | ArrayValue
  | PointValue
  | PolarVectorValue
  | CapValue
  | CapNamespace
  | VariableOffsetBuilderValue
  | TransformReference
  | TransformPropertyReference
  | ObjectValue
  | ObjectNamespace
  | PathBlockValue
  | EndpointValue
  | CommandValue
  | CallValue
  | SegmentValue
  | SubpathValue
  | SubscriptionValue
  | PathBlockNamespace
  | FontNamespace
  | MarkerNamespace
  | ProjectedPathValue
  | CyclerValue
  | SVGFragmentValue
  | MaskValue
  | ClipPathValue
  | PatternValue
  | MarkerValue
  | GradientValue
  | FilterValue
  | MeshPointValue
  | GridValue
  | ColorValue
  | ColorNamespace
  | CSSVarValue
  | TextBlockValue
  | ProjectedTextValue
  | ViewBoxStructValue
  | ModuleNamespaceValue
  | ColumnTypeValue
  // An imported SVG file and the elements its selectors find (docs/svg-import.md).
  | SvgDocumentValue
  | SvgElementValue;

// ---------------------------------------------------------------------------
// Core value interfaces
// ---------------------------------------------------------------------------

/**
 * A column type: `String`, `Number`, `Integer` or `Boolean`, what a CSV
 * import's `columns` declares (docs/data-import.md "Declaring the columns";
 * src/data/column-types.ts). Its own kind, not an enum's object, so `type:
 * Number` can be told from `{ name: "Number" }`. Printed by its name; two are
 * equal when their names are.
 */
export interface ColumnTypeValue {
  type: 'ColumnTypeValue';
  name: ColumnTypeName;
}

/**
 * Represents a boolean value (semantic subtype of number: true=1, false=0)
 */
export interface BooleanValue {
  type: 'BooleanValue';
  value: 0 | 1;
}

/**
 * Represents an angle value (semantic subtype of number). Radians are the
 * canonical measure; the unit is remembered only for display — 'turns' has
 * no literal form and arises only from .toTurns() re-tagging.
 */
export interface AngleValue {
  type: 'AngleValue';
  radians: number;
  unit: 'deg' | 'rad' | 'pi' | 'turns';
}

/**
 * Represents an array value (reference semantics)
 */
export interface ArrayValue {
  type: 'ArrayValue';
  elements: Value[];
  /** Iteration-lock counter (see evaluator/iteration-lock.ts); >0 means mutations throw */
  iterationLock?: number;
}

/**
 * Represents a 2D point value with geometric operations
 */
export interface PointValue {
  type: 'PointValue';
  x: number;
  y: number;
}

/**
 * Represents a polar vector (angle + distance) for defining bezier control points
 */
export interface PolarVectorValue {
  type: 'PolarVectorValue';
  angle: number;
  distance: number;
}

/**
 * End-cap value for compoundVariableOffset ribbons. Constructed via the `Cap`
 * namespace (Cap.butt / round / elliptical / tapered). See docs/variable-offset.md.
 */
export interface CapValue {
  type: 'CapValue';
  cap: 'butt' | 'round' | 'elliptical' | 'tapered';
  /** elliptical: along-path semi-axis length */
  projection?: number;
  /** tapered: apex distance outward from the cap midpoint */
  length?: number;
  /** tapered: CurveContinuity value ('position' | 'tangent' | 'curvature') for the flanks */
  continuity?: string;
}

/**
 * Represents a cycler that cycles through a list sequentially
 */
export interface CyclerValue {
  type: 'CyclerValue';
  elements: Value[];
  index: number;
}

/**
 * Represents a sanitized SVG document fragment for injection into the workspace
 */
export interface SVGFragmentValue {
  type: 'SVGFragmentValue';
  defsContent: string;
  visualContent: string;
  rawContent: string;
}

/**
 * Entry in a Mask — a path with optional styles
 */
export interface MaskPathEntry {
  d: string;
  styles: Record<string, string>;
}

/** A shape appended to a Marker, with what the `marker-space` check needs (placement audit V7). */
export interface MarkerPathEntry extends MaskPathEntry {
  /** Bounding box of the appended commands, in the marker's content coordinates. */
  bbox?: { x: number; y: number; width: number; height: number };
  /** True when the shape was a ProjectedPath — it kept its page coordinates. */
  projected?: boolean;
  /** Where it was appended, for the warning. */
  loc?: { line?: number; column?: number };
}

/**
 * Represents a <mask> definition with appended path elements
 */
export interface MaskValue {
  type: 'MaskValue';
  id: string;
  paths: MaskPathEntry[];
}

/**
 * Represents a <clipPath> definition with appended path elements
 */
export interface ClipPathValue {
  type: 'ClipPathValue';
  id: string;
  paths: string[];
}

/**
 * Represents a <pattern> definition with appended path elements
 */
export interface PatternValue {
  type: 'PatternValue';
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  paths: MaskPathEntry[]; // reuse {d, styles} type
  patternUnits?: string;
  patternTransform?: string;
  patternContentUnits?: string;
}

/**
 * Represents a <marker> definition with appended path elements.
 *
 * Attribute string values are validated against BUILTIN_ENUMS at assignment
 * time. Numeric refX/refY/orient values are stored as numbers; orient numbers
 * are interpreted as radians internally and converted to degrees on output.
 */
export interface MarkerValue {
  type: 'MarkerValue';
  id: string;
  viewBox: string;
  markerWidth: number;
  markerHeight: number;
  refX: number | string; // number or MarkerRefX enum value ('left' | 'center' | 'right')
  refY: number | string; // number or MarkerRefY enum value ('top' | 'center' | 'bottom')
  markerUnits: string; // MarkerUnits enum value ('strokeWidth' | 'userSpaceOnUse')
  orient: number | string; // number (radians) or MarkerOrient enum value ('auto' | 'auto-start-reverse')
  preserveAspectRatio: string; // MarkerPreserveAspectRatio enum value
  paths: MarkerPathEntry[];
}

export type GridOutOfBoundsMode = 'clamp' | 'wrap' | 'null';
export type GridInterpolationMode = 'nearest' | 'bilinear';

/**
 * Represents a fixed-shape, mutable, 2D container of values that maps cells
 * to canvas coordinates. Used for flow fields, heatmaps, lookup tables.
 *
 * Cell (r, c) center is at:
 *   origin.x + (c + 0.5) * xDim
 *   origin.y + (r + 0.5) * yDim
 */
export interface GridValue {
  type: 'GridValue';
  rows: number;
  cols: number;
  xDim: number;
  yDim: number;
  origin: PointValue;
  outOfBounds: GridOutOfBoundsMode;
  interpolation: GridInterpolationMode;
  cells: Value[][]; // row-major: cells[row][col]
}

/**
 * Represents a single control point in a mesh gradient grid
 */
export interface MeshPointValue {
  type: 'MeshPointValue';
  x: number;
  y: number;
  color: OKLCH;
  colorCSS: string;
  gridRow: number;
  gridCol: number;
}

/**
 * Represents a single point in a freeform gradient
 */
export interface FreeformPoint {
  x: number;
  y: number;
  color: OKLCH;
  colorCSS: string;
}

/**
 * Represents a single contour in a topological gradient
 */
export interface TopoContour {
  elevation: number; // 0–1 normalized elevation
  commands: PathBlockCommand[]; // absolute coordinates from ProjectedPathValue
  dString: string; // cached absolute SVG d-string
  color: OKLCH; // color at this elevation
  colorCSS: string; // CSS color string
}

/**
 * A color stop in a gradient
 */
export interface GradientStop {
  offset: number;
  color: string; // CSS color string from oklchToCSS() or var() for CSSVar stops
  oklch?: OKLCH; // preserved for interpolation; absent on CSSVar stops
}

/**
 * Represents a <linearGradient> or <radialGradient> definition
 */
export interface GradientValue {
  type: 'GradientValue';
  gradientType: 'linear' | 'radial' | 'conic' | 'mesh' | 'freeform' | 'topo';
  id: string;
  attrs: Record<string, string>; // x1,y1,x2,y2 or cx,cy,r,fx,fy or cx,cy for conic
  stops: GradientStop[];
  spreadMethod?: string;
  gradientUnits?: string;
  gradientTransform?: string;
  href?: string;
  interpolation?: 'srgb' | 'oklch' | 'linearRGB';
  steps?: number;
  // Conic-specific (angles in radians):
  from?: number; // start angle in radians (default 0)
  to?: number; // end angle in radians (default from + 2*PI)
  direction?: 'cw' | 'ccw';
  spread?: 'clamp' | 'repeat' | 'transparent';
  innerRadius?: number; // center plateau radius in px (default 0)
  innerFill?: 'transparent' | 'transparent-blend' | 'center' | ColorValue; // what fills inside innerRadius (default 'transparent')
  // Mesh-specific:
  meshGrid?: MeshPointValue[][];
  meshWidth?: number;
  meshHeight?: number;
  meshCols?: number;
  meshRows?: number;
  // Freeform-specific:
  freeformPoints?: FreeformPoint[];
  freeformWidth?: number;
  freeformHeight?: number;
  falloff?: number;
  // Topo-specific:
  topoContours?: TopoContour[];
  topoWidth?: number;
  topoHeight?: number;
  topoEasing?: string; // any Easing enum value — see src/stdlib/easing-curves.ts EASING_ORDER
  topoMethod?: string; // 'distance' | 'laplace'
  topoIterations?: number; // Jacobi iterations for laplace method (1-2000, default 200)
  topoBlend?: number; // Laplace diffusion spread (0-1, default 1.0)
  topoBaseColor?: OKLCH;
  topoBaseColorCSS?: string;
}

/**
 * Custom filter recipe — synthesizes a `<filter>` definition.
 *
 * Modelled as a tagged union so additional filter kinds can be added as new
 * `kind` arms without disturbing the defs-producer pipeline (style-block
 * url(#id) conversion, CompileResult emission, render/build-defs dispatch,
 * playground 5-file chain).
 */
export type FilterValue =
  | NoiseFilterValue
  | GlowFilterValue
  | EmbossFilterValue
  | ElevationShadowFilterValue
  | InnerShadowFilterValue
  | PixelateFilterValue
  | MotionBlurFilterValue;

export type NoiseFilterStyleName = 'grain' | 'paper' | 'speckle' | 'static' | 'gradient';
export type GlowModeName = 'outer' | 'inner';
export type MotionBlurTypeName = 'linear' | 'progressive';

export interface NoiseFilterValue {
  type: 'FilterValue';
  kind: 'noise';
  id: string;
  style: NoiseFilterStyleName;
  scale: number; // baseFrequency
  octaves: number;
  amount: number; // 0..1
  monochrome: boolean;
  seed: number;
  blend: string; // CSS blend-mode keyword
  contrast: number; // 1.0 = no pump
  stitch: boolean;
}

/**
 * Color storage shared by Glow/Emboss/ElevationShadow/InnerShadow. Mirrors the
 * shape evaluator uses for serialized colors (CSS expression with optional
 * OKLCH source for re-interpolation). Stored as a string after evaluation so
 * the renderer can drop it into flood-color / lighting-color directly.
 */

export interface GlowFilterValue {
  type: 'FilterValue';
  kind: 'glow';
  id: string;
  mode: GlowModeName;
  color: string; // CSS color expression
  radius: number; // feGaussianBlur stdDeviation
  spread: number; // feMorphology radius (0 = no morphology)
  opacity: number; // 0..1
}

export interface EmbossFilterValue {
  type: 'FilterValue';
  kind: 'emboss';
  id: string;
  angle: number; // radians internally; emitted as degrees on feDistantLight azimuth
  elevation: number; // radians internally; emitted as degrees on feDistantLight elevation
  depth: number; // surfaceScale
  strength: number; // specularConstant
  shininess: number; // specularExponent
  lightColor: string; // CSS color expression
  smooth: number; // pre-blur stdDeviation
}

export interface ElevationShadowFilterValue {
  type: 'FilterValue';
  kind: 'elevation-shadow';
  id: string;
  elevation: number; // 0..24
  color: string; // CSS color expression
  direction: number; // radians; 0=right, PI/2=down (default)
  tightness: number; // scales per-layer distance/blur ratios
}

export interface InnerShadowFilterValue {
  type: 'FilterValue';
  kind: 'inner-shadow';
  id: string;
  offsetX: number;
  offsetY: number;
  blur: number; // stdDeviation
  color: string; // CSS color expression
  opacity: number; // 0..1
}

export interface PixelateFilterValue {
  type: 'FilterValue';
  kind: 'pixelate';
  id: string;
  width: number; // tile stride x
  height: number; // tile stride y
  radius: number; // feMorphology dilate radius
}

/**
 * Directional/progressive blur, modeled on the CSS motion-blur proposal
 * (w3c/csswg-drafts#11134). Synthesized from SVG filter primitives:
 *  - 'linear': N centered feOffset taps along `angle`, alpha-averaged via
 *    feComponentTransfer (1/samples) + additive feComposite arithmetic.
 *  - 'progressive': a single feGaussianBlur gated by an feImage gradient mask
 *    (objectBoundingBox) so blur ramps across the element's own bounds.
 * `motionType` is the user-facing `type` property; the struct's own `type`
 * field is the 'FilterValue' discriminant, so the two never collide.
 */
export interface MotionBlurFilterValue {
  type: 'FilterValue';
  kind: 'motion-blur';
  id: string;
  motionType: MotionBlurTypeName;
  distance: number; // user-space units (smear length / max blur radius)
  angle: number; // radians; 0 = +x, PI/2 = +y (down)
  samples: number; // integer tap count — Linear only (Progressive ignores)
}

/**
 * Represents a color value with OKLCH internal representation
 */
export interface ColorValue {
  type: 'ColorValue';
  oklch: OKLCH;
  cssVar?: { varName: string; fallback: string };
  cssExpr?: string;
  lightDark?: { lightCSS: string; darkCSS: string };
}

/**
 * Represents a CSS custom property reference: var(--name, fallback)
 */
export interface CSSVarValue {
  type: 'CSSVarValue';
  varName: string;
  fallback: string | null;
}

/**
 * Sentinel for Color namespace (Color.mix, etc.)
 */
export interface ColorNamespace {
  type: 'ColorNamespace';
}

/**
 * Sentinel for Cap namespace (Cap.butt, Cap.round, Cap.elliptical, Cap.tapered)
 */
export interface CapNamespace {
  type: 'CapNamespace';
}

/** One accumulated stop inside a variableOffset / compoundVariableOffset block. */
export interface VariableOffsetStop {
  time: number;
  offset1: number;
  continuity1: string; // CurveContinuity enum value ('position' | 'tangent' | 'curvature')
  offset2?: number; // compound only
  continuity2?: string; // compound only
}

/**
 * Mutable builder handle (`go`) passed to a variableOffset / compoundVariableOffset
 * block. Its methods (stop / startTangent / endTangent / startCap / endCap) mutate
 * this accumulator; the surrounding method reads it after the block runs.
 */
export interface VariableOffsetBuilderValue {
  type: 'VariableOffsetBuilderValue';
  compound: boolean;
  stops: VariableOffsetStop[];
  startTangent?: PolarVectorValue;
  endTangent?: PolarVectorValue;
  startCap?: CapValue; // compound only
  endCap?: CapValue; // compound only
}

/**
 * Represents a plain key-value object (reference semantics)
 */
export interface ObjectValue {
  type: 'ObjectValue';
  properties: Map<string, Value>;
  /**
   * Set on the object an `enum` declares, and on a built-in enum: its name.
   * Such an object's members are fixed (docs/syntax.md "User-Defined Enums").
   * A copy (`{ ...Season }`, `Season << {}`) is a plain object without it.
   */
  enumName?: string;
}

/**
 * Sentinel for Object namespace (Object.keys, Object.values, etc.)
 */
export interface ObjectNamespace {
  type: 'ObjectNamespace';
}

/** `Marker` used as a namespace: Marker.fromPathBlock(...). */
export interface MarkerNamespace {
  type: 'MarkerNamespace';
}

/**
 * Sentinel for PathBlock namespace (PathBlock.fromGlyph, etc.)
 */
export interface PathBlockNamespace {
  type: 'PathBlockNamespace';
}

/**
 * Sentinel for the Font namespace (Font.info, Font.characters, Font.glyphs —
 * docs/fonts.md)
 */
export interface FontNamespace {
  type: 'FontNamespace';
}

// ---------------------------------------------------------------------------
// Path block types
// ---------------------------------------------------------------------------

/**
 * Structured command within a PathBlock — stores command letter, numeric args, and start/end points
 */
/** Authored corner-op intent recorded by a `with <op>(...)` clause; applied at finalization. */
export interface RecordedCornerOp {
  kind: 'fillet' | 'chamfer' | 'ellipticalFillet';
  args: number[]; // evaluated: fillet(r) → [r]; chamfer(d1, d2?) → [d1, d2]; ellipticalFillet(rx, ry, rot?) → [rx, ry, rot]
  loc?: SourceLocation;
}

/** Per-command metadata attached by `as` / `with` clauses. */
export interface PathCommandMeta {
  segmentLabel?: string; // inherited from the owning record's `as segment(...)`
  endVertex?: {
    label?: string; // `as endpoint(...)` on the command that creates this vertex
    cornerOp?: RecordedCornerOp; // `with <op>(...)` on the FOLLOWING command (this vertex is the joint)
  };
  /** Physical-seam identity stamped by cut(): both twin halves of a healed
   *  seam share one id, powering pieces.seams(). Carried through derived
   *  ops but only meaningful on fresh cut results. */
  seamId?: number;
  /** Statement provenance for the `call(fn)` query noun: the stdlib fn, method,
   *  or user fn whose statement emitted this command, plus a per-statement id so
   *  adjacent same-fn statements stay distinct. Stamped by recordPath(). */
  call?: { fn: string; id: number };
  /** Global record sequence of the statement that emitted this command (stamped by
   *  recordPath; program order across layers). Subscriptions window on it. */
  record?: number;
}

export interface PathBlockCommand {
  command: string; // command letter — lowercase inside PathBlocks; case-preserved in layer records
  args: number[]; // evaluated numeric arguments
  start: Point; // cursor position before command
  end: Point; // cursor position after command
  meta?: PathCommandMeta;
}

/**
 * One emitted path fragment: the byte-exact string pushed to the accumulator
 * paired with its structured commands. Statement granularity — a stdlib call
 * like circle() produces one record holding many commands.
 */
export interface PathRecord {
  raw: string; // exact fragment joined into LayerOutput.data
  commands: PathBlockCommand[];
  label?: string; // segment label ('as segment(...)')
  loc?: SourceLocation; // source location of the emitting statement
  fn?: string; // emitting stdlib fn / method / user fn name, when the statement was a call
}

/**
 * The structured accumulator for a path context (layer, root, or path
 * block). All writes go through recordPath() in segments.ts; emit joins the
 * records' byte-exact raw fragments.
 */
export interface PathStore {
  records: PathRecord[];
  /**
   * The root drawing of a module while it loads (docs/modules.md "Exporting"):
   * recordPath refuses to add to it. A block's own store is never sealed.
   */
  sealed?: boolean;
}

/**
 * Represents a path block value — a reusable, introspectable path definition in relative coordinates
 */
/**
 * The receiver a query ran on, plus the finalized commands it answered from.
 * Every query result struct points back at one of these so its members can be
 * computed lazily (struct-properties.ts) without copying geometry.
 */
export interface QuerySource {
  kind: 'pathblock' | 'projected' | 'layer';
  /** PathBlockValue, ProjectedPathValue, or LayerReference. */
  value: Value;
  /** Finalized commands (corner ops applied) in the receiver's coordinate frame. */
  commands: PathBlockCommand[];
}

/**
 * A live `subscribe()` registration: a window over a layer's records plus the
 * callback to run per match at program end (src/evaluator/subscriptions.ts).
 */
export interface SubscriptionValue {
  type: 'SubscriptionValue';
  layerName: string;
  selector: string;
  callback: {
    params: string[];
    body: Statement[];
    closure?: Scope;
    // A named fn applied with `<<`: the scope subscribe() was called in, which
    // the pre-step-3 rule read its free names from. Only the miss hint reads it.
    calledFn?: CalledFn;
    subscribedIn?: Scope;
  };
  windowStart: number; // global record sequence when subscribed
  windowEnd: number | null; // set by a top-level unsubscribe()
  cancelled: boolean; // set by unsubscribe() during delivery
  count: number; // matches delivered so far
  fired: Set<string>; // match keys delivered (later rounds only add new ones)
  loc?: SourceLocation;
}

/** One SVG command — the `command` query noun and the element type of `.commands`. */
export interface CommandValue {
  type: 'CommandValue';
  source: QuerySource;
  index: number; // position in source.commands
}

/** Everything one statement emitted — the `call` query noun. */
export interface CallValue {
  type: 'CallValue';
  source: QuerySource;
  fn: string;
  from: number; // first command index (inclusive)
  to: number; // last command index (exclusive)
  index: number; // position among the path's calls
}

/** One labeled run — the `segment` query noun. */
export interface SegmentValue {
  type: 'SegmentValue';
  source: QuerySource;
  label: string;
  from: number;
  to: number;
  index: number; // run index within its label group
}

/** One pen-down run between moves (SVG rule) — the `subpath` query noun. */
export interface SubpathValue {
  type: 'SubpathValue';
  source: QuerySource;
  from: number;
  to: number;
  index: number;
  closed: boolean;
}

/**
 * Where one drawing command finishes — the `endpoint` query noun, and what the
 * legacy `.vertex('label')` returns. Exposes corner operations (joints only).
 */
export interface EndpointValue {
  type: 'EndpointValue';
  source: QuerySource;
  commandIndex: number; // the command that ends here
  nextIndex: number | null; // the command leaving this point (wraps on closed subpaths)
  index: number; // position among the path's endpoints
  label: string | null;
  point: Point; // finalized end, or the authored vertex for legacy vertex() handles
  cornerIndex: number; // corner index in the source's command space (-1 if not a corner)
}

export interface PathBlockValue {
  type: 'PathBlockValue';
  commands: PathBlockCommand[]; // structured command list (finalized geometry)
  records: PathRecord[]; // statement-granularity authored store (raw fragments + commands)
  startPoint: Point; // FIRST INKED POINT: last leading-m's end, else commands[0].start — (0,0) for on-origin blocks (B2; the day-one m-exception, finally implemented)
  endPoint: Point; // final cursor position (relative)
}

/**
 * Represents a projected path — a PathBlock projected into absolute coordinate space
 */
export interface ProjectedPathValue {
  type: 'ProjectedPathValue';
  commands: PathBlockCommand[]; // commands with absolute coordinates
  startPoint: Point;
  endPoint: Point;
}

// ---------------------------------------------------------------------------
// Text block types
// ---------------------------------------------------------------------------

/**
 * A single text element within a TextBlock — position relative to block origin
 */
export interface TextBlockElement {
  x: number;
  y: number;
  rotation?: number; // radians
  styles?: Record<string, string>;
  children: TextChild[];
}

/**
 * Represents a text block value — a reusable, measurable text composition in relative coordinates
 */
export interface TextBlockValue {
  type: 'TextBlockValue';
  elements: TextBlockElement[];
  styles: Record<string, string>; // block-level styles (font-size, font-family, etc.)
}

/**
 * Represents a projected text block — a TextBlock projected into absolute coordinate space
 */
export interface ProjectedTextValue {
  type: 'ProjectedTextValue';
  elements: TextBlockElement[]; // elements with absolute coordinates
  styles: Record<string, string>;
  origin: Point; // projection origin
}

/**
 * Represents an object value that supports property access (like ctx)
 */
export interface ContextObject {
  type: 'ContextObject';
  value: Record<string, unknown>;
}

/**
 * Represents a function result that includes both path output AND a result value.
 * Used by functions like arcFromCenter that emit path and return arc info.
 */
export interface PathWithResult {
  type: 'PathWithResult';
  path: string; // The path string to emit
  result: Value; // The result value (for assignments)
  commands?: PathBlockCommand[]; // structured commands for `path`, captured at tracking time
}

/**
 * Represents a style block value (CSS-like key-value map)
 */
export interface StyleBlockValue {
  type: 'StyleBlockValue';
  properties: Record<string, string>;
}

// ---------------------------------------------------------------------------
// Log types
// ---------------------------------------------------------------------------

/**
 * Represents a single log entry with metadata
 */
export interface LogEntry {
  line: number | null;
  parts: LogPart[];
  /** Set on the log mirror of a compiler warning (see CompileWarning). */
  severity?: 'warn';
  /** The imported file it came from, as a path from the project folder (docs/modules.md); absent for the compiled file. */
  file?: string;
  /**
   * The column of what it's about, on a row a host adds for one place on a
   * line (the playground's rows for the names an imported file lacks). Two
   * such rows on a line are two places, so groupWarnLogEntries never counts
   * them as one. The compiler's own entries have none.
   */
  column?: number;
}

/** What kind of situation a compiler warning reports. */
/**
 * Every warning code, at runtime — the CLI validates `--strict=<codes>` against
 * it. `WarningCode` is DERIVED from this list, so the two cannot drift.
 */
export const WARNING_CODES = [
  'corner-op', // fillet / chamfer / ellipticalFillet clamped or skipped
  'cut', // cut() stroke that did not separate anything
  'annotation-transfer', // labels / corner ops dropped in a path block
  'font-glyph', // characters with no glyph in the loaded font
  'gradient', // gradient definition that will render degenerate
  'non-finite', // NaN / Infinity reaching path data — SVG cannot represent it
  'layer-transform', // a subscription annotated across layers whose transforms differ
  'marker-space', // a shape appended to a Marker lies outside the marker's viewBox
  'ignored-move', // a move right before a stdlib shape, which starts its own subpath (ignored-move.ts)
  'font-weight', // font loader: the requested weight wasn't available, the nearest was used
  'font-load', // font loader: a family was skipped because downloads are off
  'imported-id', // a raw url(#…) in the compiled file that only matches an imported file's id
  'font-name', // a style names a font file by the font's own name instead of the file's (font-name-check.ts)
] as const;

export type WarningCode = (typeof WARNING_CODES)[number];

/**
 * Strict mode: which warnings stop compilation as errors (positioned when the
 * warning itself carries a position — not all do).
 * `true` = all of them; a list = only those codes; absent / false / [] = none.
 */
export type StrictOption = boolean | readonly WarningCode[];

/**
 * A non-fatal problem the compiler worked around. Surfaces on the CLI's
 * stderr, in the playground console, and as an editor warning diagnostic;
 * also mirrored into `logs` as a `[warn] …` entry with `severity: 'warn'`.
 */
export interface CompileWarning {
  code: WarningCode;
  message: string;
  /** 1-based source line, when the warning can be tied to a statement. */
  line?: number;
  /** 1-based source column. */
  column?: number;
  /** The imported file it came from, as a path from the project folder (docs/modules.md); absent for the compiled file. */
  file?: string;
}

/**
 * A single part of a log entry (either a label string or a labeled value)
 */
export interface LogPart {
  type: 'string' | 'value';
  label?: string; // For values: the expression that was logged (e.g., "ctx.position")
  value: string; // The stringified value
}

// ---------------------------------------------------------------------------
// Layer types
// ---------------------------------------------------------------------------

export type LayerStyle = Record<string, string>;

// --- Text element types ---

export type TextChild =
  | { type: 'run'; text: string }
  | { type: 'tspan'; text: string; x?: number; dx?: number; dy?: number; rotation?: number; styles?: Record<string, string> }; // rotation in radians; x starts a new chunk (tab stops)

export interface TextElement {
  x: number;
  y: number;
  rotation?: number; // Radians — converted to degrees at render time
  styles?: Record<string, string>;
  children: TextChild[];
}

// --- Layer state (discriminated union) ---

export interface PathLayerState {
  name: string;
  layerType: 'PathLayer';
  isDefault: boolean;
  styles: LayerStyle;
  pathContext: PathContext;
  accum: PathStore;
  transformState: TransformState;
}

export interface TextLayerState {
  name: string;
  layerType: 'TextLayer';
  isDefault: boolean;
  styles: LayerStyle;
  textElements: TextElement[];
}

export interface FragmentLayerState {
  name: string;
  layerType: 'FragmentLayer';
  isDefault: false;
  styles: LayerStyle;
  defsContent: string;
  visualContent: string;
}

export interface GroupLayerState {
  name: string;
  layerType: 'GroupLayer';
  isDefault: false;
  styles: LayerStyle;
  transformState: TransformState;
  children: string[]; // Child layer names, in append order
}

export type LayerState = PathLayerState | TextLayerState | FragmentLayerState | GroupLayerState;

export interface LayerReference {
  type: 'LayerReference';
  layer: LayerState;
}

export interface TransformReference {
  type: 'TransformReference';
  state: TransformState;
}

export interface TransformPropertyReference {
  type: 'TransformPropertyReference';
  state: TransformState;
  property: 'translate' | 'rotate' | 'scale';
}

// ---------------------------------------------------------------------------
// Layer output types
// ---------------------------------------------------------------------------

/**
 * Where a fragment of a path layer's data came from. Present on path layers
 * only when compiling with `trace: true`.
 */
export interface PathRecordOutput {
  /** Source location of the emitting statement, when known. */
  loc?: SourceLocation;
  /** `as segment('…')` label, when the statement carried one. */
  label?: string;
  /** Emitting stdlib fn / method / user fn name, when the statement was a call. */
  fn?: string;
  /** The authored fragment as emitted (corner ops apply at finalization). */
  raw: string;
  commandCount: number;
}

/** One executed path command with the cursor before and after it. */
export interface CommandTraceEntry {
  command: string;
  args: number[];
  start: { x: number; y: number };
  end: { x: number; y: number };
}

export interface LayerOutput {
  name: string;
  type: 'path' | 'text' | 'fragment' | 'group';
  data: string; // Path: d-attribute. Text: concatenated plain text. Fragment/Group: empty.
  /** Per-fragment provenance; path layers, `trace: true` only. */
  records?: PathRecordOutput[];
  /** Executed command history of this layer's context; path layers, `trace: true` only. */
  commands?: CommandTraceEntry[];
  textElements?: TextElement[]; // Only present when type === 'text'
  fragmentDefs?: string; // Only present when type === 'fragment'
  fragmentVisuals?: string; // Only present when type === 'fragment'
  children?: LayerOutput[]; // Only present when type === 'group'
  styles: Record<string, string>; // SVG attribute name → value
  isDefault: boolean;
  transform?: string; // SVG transform attribute value
  /**
   * Path layers with `marker-scope: subpath`: one d-string per subpath, each
   * starting with its own absolute move. Emitters write a <g> of <path>s so
   * markers apply per run; `data` still holds the whole layer.
   */
  subpaths?: string[];
}

export interface MaskOutput {
  id: string;
  elements: { pathData: string; styles: Record<string, string> }[];
}

export interface ClipPathOutput {
  id: string;
  elements: { pathData: string }[];
}

export interface CSSPropertyDeclaration {
  name: string; // '--base-color'
  syntax: string; // '<color>'
  inherits: boolean; // true
  initialValue: string; // '#e63946'
}

export interface PatternOutput {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  elements: { pathData: string; styles: Record<string, string> }[];
  patternUnits?: string;
  patternTransform?: string;
  patternContentUnits?: string;
}

export interface MarkerOutput {
  id: string;
  viewBox: string;
  markerWidth: number;
  markerHeight: number;
  refX: string; // stringified number or keyword
  refY: string;
  markerUnits?: string; // omitted when value matches SVG default
  orient?: string; // stringified degrees or keyword; omitted when matches SVG default
  preserveAspectRatio?: string; // omitted when matches SVG default
  elements: { pathData: string; styles: Record<string, string> }[];
}

export interface GradientOutput {
  id: string;
  type: 'linear' | 'radial' | 'conic' | 'mesh' | 'freeform' | 'topo';
  attrs: Record<string, string>;
  stops: { offset: number; color: string }[];
  spreadMethod?: string;
  gradientUnits?: string;
  gradientTransform?: string;
  href?: string;
  colorInterpolation?: string;
  // Conic-specific:
  cx?: number;
  cy?: number;
  from?: number;
  to?: number; // radians
  direction?: 'cw' | 'ccw';
  spread?: 'clamp' | 'repeat' | 'transparent';
  innerRadius?: number;
  innerFill?: string; // 'transparent' | 'transparent-blend' | 'center' | CSS color string
  stopsWithOklch?: { offset: number; color: string; oklch?: OKLCH }[];
  // Mesh-specific:
  meshGrid?: { x: number; y: number; color: string }[][];
  meshWidth?: number;
  meshHeight?: number;
  // Freeform-specific:
  freeformPoints?: { x: number; y: number; color: string }[];
  freeformWidth?: number;
  freeformHeight?: number;
  falloff?: number;
  // Topo-specific:
  topoContours?: { elevation: number; path: string; color: string; oklch?: OKLCH }[];
  topoWidth?: number;
  topoHeight?: number;
  topoEasing?: string;
  topoMethod?: string;
  topoIterations?: number;
  topoBlend?: number;
  topoBaseColor?: string;
  topoBaseColorOklch?: OKLCH;
}

/**
 * Renderer-facing shape for a custom filter. Mirrors each FilterValue minus
 * the `type` tag.
 */
export type FilterOutput =
  | NoiseFilterOutput
  | GlowFilterOutput
  | EmbossFilterOutput
  | ElevationShadowFilterOutput
  | InnerShadowFilterOutput
  | PixelateFilterOutput
  | MotionBlurFilterOutput;

export interface NoiseFilterOutput {
  kind: 'noise';
  id: string;
  style: NoiseFilterStyleName;
  scale: number;
  octaves: number;
  amount: number;
  monochrome: boolean;
  seed: number;
  blend: string;
  contrast: number;
  stitch: boolean;
}

export interface GlowFilterOutput {
  kind: 'glow';
  id: string;
  mode: GlowModeName;
  color: string;
  radius: number;
  spread: number;
  opacity: number;
}

export interface EmbossFilterOutput {
  kind: 'emboss';
  id: string;
  angle: number; // radians
  elevation: number; // radians
  depth: number;
  strength: number;
  shininess: number;
  lightColor: string;
  smooth: number;
}

export interface ElevationShadowFilterOutput {
  kind: 'elevation-shadow';
  id: string;
  elevation: number;
  color: string;
  direction: number; // radians
  tightness: number;
}

export interface InnerShadowFilterOutput {
  kind: 'inner-shadow';
  id: string;
  offsetX: number;
  offsetY: number;
  blur: number;
  color: string;
  opacity: number;
}

export interface PixelateFilterOutput {
  kind: 'pixelate';
  id: string;
  width: number;
  height: number;
  radius: number;
}

export interface MotionBlurFilterOutput {
  kind: 'motion-blur';
  id: string;
  motionType: MotionBlurTypeName;
  distance: number;
  angle: number; // radians
  samples: number;
}

export interface ViewBoxValue {
  originX: number;
  originY: number;
  width: number;
  height: number;
}

/**
 * Runtime struct returned by reads of the ambient `viewbox` global. Kept
 * separate from ViewBoxValue so the discriminant never leaks into the public
 * CompileResult.viewBox shape or EvaluationState storage.
 */
export interface ViewBoxStructValue extends ViewBoxValue {
  type: 'ViewBoxStructValue';
}

export interface CompileResult {
  layers: LayerOutput[];
  masks: MaskOutput[];
  clipPaths: ClipPathOutput[];
  gradients: GradientOutput[];
  patterns: PatternOutput[];
  markers: MarkerOutput[];
  filters: FilterOutput[];
  cssProperties: CSSPropertyDeclaration[];
  logs: LogEntry[];
  /** Non-fatal problems the compiler worked around, with source lines where known. */
  warnings: CompileWarning[];
  calledStdlibFunctions: string[];
  viewBox?: ViewBoxValue;
  /** Executed command history of the default layer's context; `trace: true` only. */
  commands?: CommandTraceEntry[];
  /**
   * Characters that had no glyph in any registered variant of the font they
   * were rendered with. Hosts use this to fetch additional Google Fonts
   * unicode-range subsets and recompile; anything still missing after that is
   * genuinely absent from the font.
   */
  missingGlyphs?: Array<{ family: string; weight: number; chars: string[] }>;
  /**
   * Code-point ranges `Font.*` calls read from a family that arrived as
   * unicode-range slices (null = the whole font). The playground host fetches
   * the slices covering them and recompiles. Absent when no call needed it.
   */
  fontCoverageRequests?: Array<{ family: string; weight: number; ranges: [number, number][] | null }>;
}

// ---------------------------------------------------------------------------
// Font types
// ---------------------------------------------------------------------------

/**
 * Parsed font data from a font file (TTF/OTF/WOFF)
 */
export interface FontData {
  family: string;
  weight: number; // 100-900
  style: 'normal' | 'italic';
  buffer: ArrayBuffer;
  /**
   * Inclusive codepoint ranges this buffer claims to cover (from the
   * @font-face unicode-range of a Google Fonts subset slice). Absent means
   * the buffer makes no claim and its cmap is the arbiter.
   */
  unicodeRanges?: Array<[number, number]>;
  /**
   * The host knows this family has more unicode-range slices than are
   * loaded (playground Google Fonts). The Font namespace then asks the host
   * for the slices it needs (EvaluationState.fontCoverageRequests).
   */
  partial?: boolean;
  _parsed?: unknown; // lazily parsed opentype.js Font object
}

/**
 * Registry of loaded font data, injected into compilation via CompileOptions
 */
export interface FontRegistry {
  fonts: Map<string, FontData[]>; // family → variants
  get(family: string, weight?: number, style?: string): FontData | null;
}

// ---------------------------------------------------------------------------
// Function / evaluation types
// ---------------------------------------------------------------------------

export interface PathSegment {
  type: 'PathSegment';
  value: string;
  commands?: PathBlockCommand[]; // structured commands for `value`, captured at tracking time
}

export interface UserFunction {
  type: 'UserFunction';
  params: string[];
  body: Statement[];
  // The scope the function was written in. Named fns and lambdas both resolve
  // free names here (lexical scope, phase 0a step 3; docs/syntax.md
  // "Scoping"); where the body DRAWS is the caller's (callScope).
  closure: Scope;
  isLambda?: true;
  name?: string; // a named fn's own name, for error hints
}

/**
 * A named fn's call, kept on its call scope so a lookup miss can say what the
 * pre-step-3 rule (free names resolve where the fn is called) would have found.
 */
export interface CalledFn {
  name: string;
  params: string[];
  viaWorker: boolean; // applied with << (gets the builtin's arguments)
}

/**
 * Evaluation state for context-aware evaluation
 */
export interface EvaluationState {
  pathContext: PathContext;
  logs: LogEntry[];
  warnings: CompileWarning[];
  /** Strict mode, resolved: `true` = every code, a set = those codes, undefined = off. See warn(). */
  strictWarnings?: true | ReadonlySet<WarningCode>;
  /** Keep per-fragment records and command histories for the result (compile `trace` option). */
  trace?: boolean;
  calledStdlibFunctions: Set<string>; // Stdlib function names invoked during evaluation
  layers: Map<string, LayerState>; // Layer definitions by name
  layerOrder: string[]; // Definition order for z-index
  activeLayerName: string | null; // Currently inside layer().apply
  defaultLayerName: string | null; // Default layer name
  rootAccum?: PathStore; // Top-level command accumulator (the default layer adopts this)
  transformState: TransformState; // Transform state for implicit default layer
  masks: Map<string, MaskValue>; // Mask definitions by ID
  clipPaths: Map<string, ClipPathValue>; // ClipPath definitions by ID
  gradients: Map<string, GradientValue>; // Gradient definitions by ID
  patterns: Map<string, PatternValue>; // Pattern definitions by ID
  markers: Map<string, MarkerValue>; // Marker definitions by ID
  filters: Map<string, FilterValue>; // Filter definitions by ID
  cssProperties: Map<string, CSSPropertyDeclaration>; // @property declarations from Color(CSSVar(...))
  fontRegistry?: FontRegistry; // Loaded font data for precise metrics and glyph extraction
  missingGlyphs?: Map<string, Set<string>>; // "family:weight" → chars with no glyph in any variant
  fontCoverageRequests?: Map<string, [number, number][] | null>; // "family:weight" → ranges Font.* read (null = all)
  viewBox?: ViewBoxValue & { loc?: SourceLocation }; // Resolved viewBox from `define ViewBox(...)`
  subscriptions?: SubscriptionValue[]; // registration order; dispatched at program end
  dispatching?: SubscriptionValue | null; // the subscription whose callback is running
  // Tracked commands of the path-emitting arguments (block.draw(), drawTo())
  // of the statement being recorded, so their labels and identity survive the
  // record site's re-parse of the emitted text. Null outside a statement.
  // Only evaluate such arguments inside withTrackedArgs; a re-evaluation
  // outside it would push into whatever statement is being recorded.
  argTracked?: PathBlockCommand[] | null;
  /**
   * The compile's imported files, run and ready, by project path
   * (docs/modules.md). Shared by every file's state, so an import anywhere
   * finds its file. Absent when the compile was given no files.
   */
  modules?: Map<string, ModuleRecord>;
  /**
   * The compile's imported data files' values, fixed, by data key: a file's
   * project path, or with hints, its path and their key (docs/data-import.md;
   * src/host/load-modules.ts). Shared like `modules`; absent when the
   * compile has no data files.
   */
  dataImports?: Map<string, Value>;
  /**
   * Which data key each data import reads: by the file it's written in, then
   * by where its statement starts (ModuleGraph.dataKeys). Without the map (a
   * graph made before 3b), an import's key is its path.
   */
  dataKeys?: ReadonlyMap<string, ReadonlyMap<number, string>>;
  /**
   * Each data file's key when the compile reads it one way, by path; null
   * when it reads it two or more ways (other hints). An import whose
   * statement `dataKeys` doesn't find (a graph built from an earlier text of
   * the file, where the import started elsewhere) still finds a file read one
   * way, as every JSON file is.
   */
  dataOnlyKey?: ReadonlyMap<string, string | null>;
  /** Ids across files (docs/modules.md "Ids from other files"). Shared like `modules`; absent without files. */
  moduleDefs?: ModuleDefs;
  /**
   * The `font-name` check (font-name-check.ts): every file's `@font` lines,
   * and each `font-family` a style wrote, by where. Shared like `moduleDefs`;
   * absent when the compile loaded no fonts.
   */
  fontNames?: { context: FontNameContext; refs: Map<string, FontFamilyRef> };
  /**
   * A module's own drawing (docs/modules.md "Exporting"): a module can't draw
   * while it loads, so layers, `apply`, text, `define ViewBox`, subscriptions
   * and reading `ctx` or `viewbox` are errors on this state. Block states
   * don't inherit it (BlockLocalField), and a fn called from another file runs
   * in that file's state, so neither is ever sealed.
   */
  drawingSealed?: boolean;
}

/** What a compile's `@font` lines load, from every file in it (font-name-check.ts). */
export interface FontNameContext {
  /** Families loaded by name, lower-cased. */
  byName: Set<string>;
  files: {
    /** The path as its `@font` line writes it. */
    written: string;
    /** The family it's loaded as: the file's name without its extension. */
    stem: string;
    weight: number;
  }[];
}

/** A `font-family` as a style wrote it, with where (font-name-check.ts). */
export interface FontFamilyRef {
  value: string;
  weight: number;
  line?: number;
  column?: number;
  /** The imported file it's in, for the warning (absent for the compiled file). */
  file?: string;
}

/** The six maps of defs on an EvaluationState, by name. */
export type DefsMapName = 'masks' | 'clipPaths' | 'gradients' | 'patterns' | 'markers' | 'filters';

/** A def made by an imported file's code, which reaches the SVG only when something there refers to it. */
export interface ImportedDef {
  kind: DefsMapName;
  value: MaskValue | ClipPathValue | GradientValue | PatternValue | MarkerValue | FilterValue;
  /** The id as written (or the auto id), before the file's prefix. */
  written: string;
  file: ModuleIdentity;
  line?: number;
}

/** What a compile with files knows about ids across its files. */
export interface ModuleDefs {
  /** The compiled file's label, for messages. */
  entryLabel: string;
  /** Defs made by imported files' code, by full id. */
  imported: Map<string, ImportedDef>;
  /** Where the compiled file made each of its own ids, for the clash message. */
  ownOrigins: Map<string, { line?: number; column?: number }>;
  /** Raw `url(#…)` ids the compiled file wrote, once per id and position, checked at the end against imported ids. */
  rawRefs: Map<string, { id: string; line?: number; column?: number }>;
  /** `@property` rules imported files' code registered (Color(CSSVar(…))), by name; the first wins. */
  cssProperties: Map<string, CSSPropertyDeclaration>;
  /** Variable names the compiled file's own code made a CSSVar for; an imported rule for one never joins. */
  ownVarNames: Set<string>;
}

/** The project path and label of the file a root scope runs (docs/modules.md). */
export interface ModuleIdentity {
  /** Project path: `/parts/gears.pathogen`. */
  path: string;
  /** For messages: `parts/gears.pathogen`. */
  label: string;
  /** The compiled file, as opposed to one it imports. */
  entry: boolean;
  /** The prefix the file's ids get (`parts-gears--`); imported files only. */
  idPrefix?: string;
}

/** An imported file after it has run. */
export interface ModuleRecord extends ModuleIdentity {
  /** Its exported names and their values. */
  exports: Map<string, Value>;
  /** Every name its top level declares, exported or not, for "declares hub but doesn't export it". */
  declared: Set<string>;
}

/** `import * as gears from …`: every export of a file under one name. */
export interface ModuleNamespaceValue {
  type: 'ModuleNamespaceValue';
  /** The file, for messages: `parts/gears.pathogen`. */
  label: string;
  exports: ReadonlyMap<string, Value>;
}

export interface Scope {
  variables: Map<string, Value>;
  parent: Scope | null;
  evalState?: EvaluationState; // Shared across all scopes during evaluation
  // A named fn's call scope: the caller, which the pre-step-3 rule used as the
  // parent, and the fn. Read only when a lookup misses, to explain the error.
  dynamicParent?: Scope;
  calledFn?: CalledFn;
  // Names declared with `const` in this scope (phase 0a step 4). Created on
  // the first const; most scopes never have one.
  consts?: Set<string>;
  // Names an import bound here (always a root scope), with the path as
  // written and the import's line, so assigning or declaring one again names
  // the file (docs/modules.md). Imported names are also in `consts`.
  imports?: Map<string, { written: string; line?: number }>;
  // On a file's root scope when the compile has files: which file this scope
  // runs. Code finds its own file by walking `parent` to the root.
  module?: ModuleIdentity;
}
