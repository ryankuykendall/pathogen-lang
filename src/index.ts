import { evaluate, evaluateWithContext } from './evaluator';
import { parse } from './parser';

import type { CompileResult, StrictOption } from './evaluator';
import type { ModuleGraph } from './host/load-modules';

export {
  LEGACY_STYLE_OPENER_MESSAGE,
  lezerParser,
  parse,
  parseLezer,
  parseWithComments,
  styleDeclarationsIn,
} from './parser';
export type { StyleDeclarationSpan } from './parser';
export { editorParser, styleParser } from './parser/editor-parser';
// The tags the editor parser gives a
// function's and a method's name, for a host's highlight style to key on.
export { FUNCTION_NAME_TAG, METHOD_NAME_TAG } from './parser/highlight';
export { resolveFontDirectives } from './parser/font-directives';
export type { ResolvedFontDirective, FontDirectiveError } from './parser/font-directives';
export { highlightPathogenTokens } from './highlight';
export type { HighlightToken } from './highlight';
export { evaluate, evaluateWithContext, BUILTIN_ENUMS } from './evaluator';
export { stdlib } from './stdlib';
export { buildEasingWgsl, EASING_CURVES, EASING_ORDER, EASING_SPECS, easingModeIndex } from './stdlib/easing-curves';
export type { EasingCurveSpec } from './stdlib/easing-curves';
export { generateSvg } from './svg-generator';
// Conic gradient rules shared by every renderer (the playground's Canvas 2D
// fallback draws the same wedges the CLI emits — see src/conic-param.ts).
export { renderConic, renderConicToWedges, sampleConicRamp } from './conic-renderer';
export type { ConicRender, ConicRenderSpec, ConicWedge, ConicStop } from './conic-renderer';
export { conicParamForAngle, innerFillMode, INNER_BLEND_STOPS, resolveConicPlacement, smoothstep01 } from './conic-param';
export type { ConicDirection, ConicPlacement, ConicSpread, ConicViewport } from './conic-param';
export { cssToRGBA, mixRGBA, rgbaToCSS } from './color';
export type { RGBA } from './color';
export type { SvgGeneratorOptions } from './svg-generator';
export {
  buildDefs,
  buildLayers,
  buildSingleLayer,
  buildSvgTree,
  mountInto,
  toJsonDocument,
  toSvgString,
} from './render';
export type { BuildDefsOptions, BuildLayersOptions, BuildTreeOptions, VNode, VNodeChild } from './render';
export {
  addFont,
  addFontData,
  createFontRegistry,
  ensureOpentype,
  getFont as getFontFromRegistry,
} from './evaluator/font-provider';
// Shared loader (docs/projects.md, docs/path-blocks.md § Font Loading by
// Environment). Pure: no Node or DOM APIs — hosts supply I/O; the Node hosts
// are in the `pathogen-lang/node` entry (src/node).
export {
  buildFontRegistry,
  FONT_CACHE_TTL_MS,
  planFontDirectives,
  resolveFonts,
  resolveFontsInFiles,
} from './host/load-fonts';
export type {
  FontDirectivePlan,
  FontLoadMessage,
  FontSourceFile,
  PlannedFontDirective,
  ResolvedFont,
  ResolveFontsOptions,
  ResolveFontsResult,
} from './host/load-fonts';
export type { FontCache, FontHost, HostReadResult, LocalFontMatch, ProjectFileHost, ReadOptions } from './host/types';
// An error raised in an imported file: names that file, then each call or import back to the compiled one.
export { ModuleTraceError } from './evaluator/module-runtime';
// Imports (docs/modules.md): read every imported file before the compile, as for fonts.
export {
  formatModuleLoadError,
  graphForMessage,
  graphFromMessage,
  importPathMistake,
  isModuleSource,
  planImports,
  resolveModules,
  resolveModulesWithoutReadingData,
  unsavedImportErrors,
  withOpenDocuments,
} from './host/load-modules';
export type {
  DataFile,
  DataFileMessage,
  ImportForm,
  ImportSite,
  ModuleFile,
  ModuleGraph,
  ModuleGraphMessage,
  ModuleLoadError,
  PlannedImport,
  ResolveModulesOptions,
  ResolveModulesResult,
  ResolveModulesWithoutReadingDataResult,
} from './host/load-modules';
// The playground's compile (phase 3b step 6): its main thread records a walk's
// answers; its worker reads the imports again from them and compiles.
export { recordingHost, replayHost } from './host/recorded-host';
export type { RecordedAnswer, RecordedAnswers, RecordedImports } from './host/recorded-host';
export { answerCompileRequest } from './compile-request';
export type { CompileRequestOptions, FontBuffer, WorkerRequest, WorkerResponse } from './compile-request';
// The editor's check of an open data file (phase 3b step 6b): how the imports
// read it, worked out on the page; the reads, in the worker.
export { dataFileReadings } from './host/data-readings';
export type { DataFileReading, DataFileReadings } from './host/data-readings';
export { answerDataCheck } from './data-check';
export type { DataCheckRequest, DataCheckResponse, DataCheckResult, DataMistake } from './data-check';
// Data imports (docs/data-import.md): the data extensions, and the JSON reader
// a graph sent as text (the VS Code preview's webview) reads its data with.
export { DEFAULT_MAX_DATA_BYTES } from './host/load-modules';
// suggestedImportName: the name a message, or the playground's SVG view, suggests for importing a file by a name.
export { DATA_EXTENSIONS, dataFormatOf, suggestedDataName as suggestedImportName } from './data/data-files';
// What an import reads by a name: a data file's format, or `svg` (docs/svg-import.md). The language server asks it of a changed file.
export { importFormatOf, PAGE_YAML_READ_LIMIT } from './data/data-extensions';
export type { DataFormat } from './data/data-files';
export { readJson } from './data/json-reader';
export type { DataValue, JsonReadResult } from './data/json-reader';
// A CSV cell as the reader reads it on its own, and a format's default hints:
// the editors' CSV highlighting (phase 3b step 7).
export { csvCellKind } from './data/csv-reader';
export { defaultHintsOf } from './data/import-hints';
export type { FullHints as CsvHints } from './data/import-hints';
export {
  classifyFontSource,
  GENERIC_FONT_FAMILIES,
  projectDirname,
  projectPathStem,
  resolveProjectPath,
} from './host/paths';
// How a file writes the path to another (`./`, `../`), as completion offers it: the playground's font pickers.
export { relativeImportPath } from './language-services/module-exports';
export { CONVENTIONAL_MAIN, parseProjectFile, PROJECT_FILE_NAME, projectMain } from './host/project';
export type { ParsedProjectFile, ProjectEntry, ProjectFile, ProjectMain } from './host/project';
// Moving files: the import edits that keep every import reaching the same file.
export { applyImportEdits, importEditsForMoves, pathAfterMoves } from './host/move-imports';
export type { FileImportEdits, ImportPathEdit, PathMove } from './host/move-imports';
// The @font paths and font-family names a move or a rename changes (docs/workspace-files.md "Font files").
export { applyFontEdits, fontEditsForMoves, fontRefsIn } from './host/move-fonts';
export { familyNameInStyle, needsFamilyQuotes } from './font-family-names';
export { formatBytes } from './format-bytes';
export type { FileFontEdits, FontRef, FontTextEdit } from './host/move-fonts';
// A project held in memory: the playground's workspace (note 51).
export { createMemoryProjectHost } from './host/memory-host';
export type { MemoryProjectOptions } from './host/memory-host';
// A workspace's files: names, limits and the manifest hash, shared with the
// API Worker (website/api/workspace-files.ts) so the two can't drift apart.
// Prefixed here, since the browser bundle's names share one namespace.
export {
  checkManifest as checkWorkspaceManifest,
  contentHashOf as workspaceContentHash,
  entryForBytes as workspaceFileEntryForBytes,
  entryForText as workspaceFileEntry,
  FONT_EXTENSIONS as WORKSPACE_FONT_EXTENSIONS,
  fileKind as workspaceFileKind,
  isCarriedAsData as workspaceFileIsCarriedAsData,
  isJustMain as isJustMainWorkspace,
  KINDS_HELD as WORKSPACE_KINDS_HELD,
  LIMITS as WORKSPACE_LIMITS,
  MAIN_FILE as WORKSPACE_MAIN_FILE,
  nameProblem as workspaceNameProblem,
  pathProblem as workspacePathProblem,
  projectFileText as workspaceProjectFileText,
} from './workspace/files';
export type { FileEntry as WorkspaceFileEntry, WorkspaceManifest } from './workspace/files';
// An SVG file coming into a workspace (docs/workspace-files.md "SVG files"): why it's left out, in the import's words.
export { svgFileProblem } from './svg-file/value';
// An SVG file's details, for the playground: answered in its worker, or by the same code where no worker starts.
export { answerSvgDetails } from './svg-request';
export type { SvgDetailsRequest, SvgDetailsResponse } from './svg-request';
export { SVG_VIEW_NAMES, svgNamedNote } from './svg-file/summary';
export type { SvgDetailsAnswer, SvgFileDetails, SvgFileSummary, SvgNamedElement } from './svg-file/summary';
// Sizes as every message says them (rounded up to a tenth): the playground's refused saves too.
// A CSV or TSV file's advice when it isn't UTF-8: the playground's uploads give the import's words.
export { megabytes, notUtf8Advice, WORKSPACE_FONT_FILE_HINT } from './module-messages';
export {
  CURATED_GOOGLE_FONTS,
  curatedVariants,
  formatWeightSubstitution,
  lookupGoogleFont,
  nearestWeight,
} from './host/google-fonts';
export type { HostFetch, HostFetchResponse, WeightSubstitution } from './host/google-fonts';
// The loader's checks on a font file's bytes, for a font being added to a workspace.
export { checkFontFile, FONT_COLLECTION_PROBLEM, fontFileKind } from './host/font-file-check';
export type { DecodeWoff2, FontFileCheck, FontFileKind } from './host/font-file-check';
// A font file's details, read in the worker (font files, note 110), and its requests.
export { fontFileDetails } from './host/font-details';
export type { FontDetailsAnswer, FontFileDetails } from './host/font-details';
export { answerFontRequest } from './font-request';
export type { FontRequest, FontResponse } from './font-request';
export { fontFaceCss, toBase64 } from './host/font-face-css';
export type { FontFaceSource } from './host/font-face-css';

export type {
  ArrayLiteral,
  BooleanLiteral,
  Comment,
  EnumDefinition,
  Expression,
  FontDirective,
  ForEachLoop,
  IndexedAssignmentStatement,
  IndexExpression,
  LayerApplyBlock,
  LayerDefinition,
  MethodCallExpression,
  Node,
  NullLiteral,
  ObjectLiteral,
  PathBlockExpression,
  Program,
  SourceLocation,
  Statement,
  StyleBlockLiteral,
  StyleProperty,
  TemplateLiteral,
  TextBlockExpression,
  TextBodyItem,
  TextStatement,
  TspanStatement,
} from './parser/ast';
export type {
  ArrayValue,
  BooleanValue,
  CallValue,
  ClipPathOutput,
  ClipPathValue,
  ColorValue,
  CommandHistoryEntry,
  CommandTraceEntry,
  CommandValue,
  CompileResult,
  CompileWarning,
  CSSPropertyDeclaration,
  CSSVarValue,
  EndpointValue,
  EvaluateWithContextOptions,
  EvaluateWithContextResult,
  FontData,
  FontRegistry,
  FragmentLayerState,
  GradientOutput,
  GradientStop,
  GradientValue,
  GroupLayerState,
  LayerOutput,
  LayerStyle,
  LogEntry,
  LogPart,
  MaskOutput,
  MaskPathEntry,
  MaskValue,
  ObjectValue,
  PathBlockCommand,
  PathBlockValue,
  PathCommandMeta,
  PathContext,
  PathLayerState,
  PathRecord,
  PathRecordOutput,
  PathStore,
  Point,
  PointValue,
  PolarVectorValue,
  ProjectedPathValue,
  ProjectedTextValue,
  QuerySource,
  RecordedCornerOp,
  SegmentValue,
  StrictOption,
  StyleBlockValue,
  SubpathValue,
  SubscriptionValue,
  SVGFragmentValue,
  TextBlockElement,
  TextBlockValue,
  TextChild,
  TextElement,
  TextLayerState,
  WarningCode,
} from './evaluator';
export { WARNING_CODES } from './evaluator/types';
export {
  isBooleanValue,
  isClipPathValue,
  isColorValue,
  isCSSVarValue,
  isGradientValue,
  isMaskValue,
  isObjectValue,
  isPathBlockValue,
  isPointValue,
  isPolarVectorValue,
  isProjectedPathValue,
  isProjectedTextValue,
  isSVGFragmentValue,
  isTextBlockValue,
} from './evaluator';

// Export-time path optimization passes (playground Export with Legend)
export { trimPathDataPrecision } from './evaluator/path-precision';
export { decimatePathData } from './evaluator/path-decimate';
export type { DecimateResult } from './evaluator/path-decimate';

// Warning grouping shared by the playground console, CLI stderr, LSP diagnostics, and debug capture
export {
  groupWarnings,
  groupWarnLogEntries,
  WARNING_GROUP_INSTANCE_LIMIT,
  warningFamily,
} from './evaluator/warning-groups';
export type { LogRow, WarningGroup } from './evaluator/warning-groups';
export { commandsToAbsoluteD, parsePathDataExpanded } from './evaluator/path-data';

// Language Services — shared intelligence layer for VS Code extension and playground
export {
  StringTextDocument,
  DiagnosticSeverity,
  getDiagnostics,
  findLegacyStyleOpeners,
  getDocumentSymbols,
  SymbolKind,
  analyzeScopes,
  getCompletions,
  isStylePropertyNamePosition,
  getStyleValueKeywordRun,
  getHoverInfo,
  getDefinition,
  getReferences,
  getSignatureHelp,
  prepareRename,
  getRenameEdits,
  renameRefusal,
  getSemanticTokens,
  encodeSemanticTokens,
  TOKEN_TYPES,
  TOKEN_MODIFIERS,
  formatDocument,
  getCodeActions,
  getRefactorActions,
  getCodeLenses,
  getImportedFileWarnings,
  getInlayHints,
  InlayHintKind,
} from './language-services';
export type {
  TextDocument,
  Diagnostic,
  DiagnosticsOptions,
  Position,
  Range,
  DocumentSymbol,
  ScopeInfo,
  Scope,
  Declaration,
  Reference,
  DeclarationKind,
  CompletionItem,
  HoverInfo,
  LanguageServiceOptions,
  Location,
  SignatureHelp,
  SignatureInformation,
  ParameterInformation,
  TextEdit,
  PrepareRenameResult,
  SemanticToken,
  FormatEdit,
  FormatOptions as DocumentFormatOptions,
  CodeAction,
  CodeLens,
  InlayHint,
} from './language-services';

/**
 * Options for compile and compileWithContext
 */
export interface CompileOptions {
  /** Fixed decimal precision for number formatting (0-20) */
  toFixed?: number;
  /** Font registry with loaded font data for precise metrics and glyph extraction */
  fonts?: import('./evaluator/types').FontRegistry;
  /**
   * Keep provenance in the result: per-fragment `records` and the executed
   * `commands` on every path layer, plus the default layer's `commands` on
   * the result. Off by default so per-keystroke compiles stay small.
   */
  trace?: boolean;
  /**
   * Strict mode: warnings stop compilation as errors, each carrying the
   * warning's position when it has one (`gradient` and `font-glyph` warnings
   * have none). `true` for every warning, or a list of codes (`['non-finite']`)
   * to keep the warnings a program has accepted. Off by default; `false` and
   * `[]` also mean off. See docs/debug.md "Strict mode".
   */
  strict?: StrictOption;
  /**
   * Every file the program imports, read before the compile by
   * `resolveModules` through a host (docs/modules.md). Without it, an
   * `import` is an error saying the program has no project folder.
   */
  modules?: ModuleGraph;
}

/**
 * Compile extended SVG path syntax to structured output with layers.
 *
 * @param source - The extended SVG path source code
 * @param options - Optional compilation options
 * @returns A CompileResult with layers, logs, and called stdlib functions
 *
 * @example
 * ```ts
 * import { compile } from 'pathogen-lang';
 *
 * const result = compile(`
 *   let r = 50;
 *   M 100 100
 *   A r r 0 1 1 calc(100 + r * 2) 100
 * `);
 * // result.layers[0].data => "M 100 100 A 50 50 0 1 1 200 100"
 * ```
 */
export function compile(source: string, options?: CompileOptions): CompileResult {
  const ast = parse(source);
  return evaluate(ast, options);
}

/**
 * Options for compileWithContext
 */
export interface CompileWithContextOptions {
  /** Whether to track command history (default: false for performance) */
  trackHistory?: boolean;
  /** Keep per-fragment records and per-layer command histories in the result (implies trackHistory). */
  trace?: boolean;
  /** Fixed decimal precision for number formatting (0-20) */
  toFixed?: number;
  /** Font registry with loaded font data for precise metrics and glyph extraction */
  fonts?: import('./evaluator/types').FontRegistry;
  /** Strict mode: warnings stop compilation as errors — see CompileOptions.strict. */
  strict?: StrictOption;
  /** Every file the program imports — see CompileOptions.modules. */
  modules?: ModuleGraph;
}

/**
 * Compile extended SVG path syntax with context tracking.
 * Returns path string, layers, final context state, and any log() outputs.
 *
 * The context tracks:
 * - `position`: Current pen position { x, y }
 * - `start`: Subpath start position (set by M, used by Z)
 * - `commands`: History of executed commands with start/end positions (when trackHistory: true)
 *
 * @param source - The extended SVG path source code
 * @param options - Optional settings (trackHistory defaults to false for performance)
 * @returns Object containing path, layers, context, and logs
 *
 * @example
 * ```ts
 * import { compileWithContext } from 'pathogen-lang';
 *
 * const result = compileWithContext(`
 *   M 10 20
 *   L 30 40
 *   log(ctx)
 *   L calc(ctx.position.x + 10) ctx.position.y
 * `);
 *
 * console.log(result.path);     // "M 10 20 L 30 40 L 40 40"
 * console.log(result.context.position);  // { x: 40, y: 40 }
 * console.log(result.logs);     // [JSON of context at log() call]
 * ```
 */
export function compileWithContext(source: string, options: CompileWithContextOptions = {}) {
  const ast = parse(source);
  return evaluateWithContext(ast, options);
}
