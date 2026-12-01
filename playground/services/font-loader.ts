// Font Loader Service
// Fetches font binaries from Google Fonts and caches them for compilation

import { isKnownGoogleFont, getKnownVariants, nearestWeight } from '../utils/google-fonts.js';

export interface FontBinaryEntry {
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  buffer: ArrayBuffer;
  /** Codepoint coverage claim when this entry is a Google Fonts subset slice. */
  unicodeRanges?: Array<[number, number]>;
  /** Source URL of the subset slice — dedup identity across recompiles. */
  subsetUrl?: string;
  /** More slices of this family exist than this set carries (see FontData.partial). */
  partial?: boolean;
  /**
   * A workspace's font file (font files, note 109), loaded through the shared
   * loader: whole, never a slice, and never looked up on Google by its name
   * (its file's name, which a Google family may share).
   */
  fromFile?: true;
  /** Names the font across compiles: the worker keeps it by this, and the preview adds its face once. */
  id?: string;
  /** Its bytes' format (`ttf`, `otf`): the `@font-face` names it. Absent means TrueType. */
  kind?: 'ttf' | 'otf' | 'woff' | 'woff2';
}

export interface FontResolutionFailure {
  family: string;
  weight: number;
  reason: string;
  /** Structured discriminant for failures callers branch on (avoids string-matching `reason`). */
  code?: 'generic-family';
}

/** A requested weight the family doesn't offer, snapped to the nearest available one. */
export interface FontWeightSubstitution {
  family: string;
  requested: number;
  used: number;
  available: number[];
}

export interface FontResolutionResult {
  binaries: FontBinaryEntry[];
  failures: FontResolutionFailure[];
  substitutions: FontWeightSubstitution[];
}

type FontFetchOutcome =
  | { ok: true; buffer: ArrayBuffer; weightUsed: number }
  | { ok: false; reason: string; code?: 'generic-family' };

// CSS generic font families — not fetchable from Google Fonts. Must equal
// src/host/paths.ts GENERIC_FONT_FAMILIES (tests/host/google-fonts-parity.test.ts).
export const GENERIC_FONT_FAMILIES = new Set([
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy',
  'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded',
  'emoji', 'math', 'fangsong',
]);

// Legacy file-path @font directives register fonts under the filename stem
// (e.g. `@font "../fonts/Raleway-Bold.ttf"` → family `Raleway-Bold`). Style
// blocks in those samples reference the same literal name. Such names are
// not Google Fonts families — skip them so we don't emit failing fetches.
const LEGACY_FILENAME_FAMILY = /-(?:Thin|ExtraLight|UltraLight|Light|Regular|Medium|SemiBold|DemiBold|Bold|ExtraBold|UltraBold|Black|Heavy|Italic|Oblique)$/;

// Cache: "family:weight" → ArrayBuffer (only successful fetches are cached)
const fontBinaryCache: Map<string, ArrayBuffer> = new Map();

// In-flight fetch dedup: "family:weight" → Promise<FontFetchOutcome>
const pendingFetches: Map<string, Promise<FontFetchOutcome>> = new Map();

// TTL negative cache for unknown (non-curated) families only. css2 error
// responses carry no CORS headers, so a missing font is indistinguishable
// from a network blip ("Failed to fetch"); the TTL lets transient failures
// recover while stopping per-keystroke refetch storms for bad names.
// Curated-family failures are never cached — a subsequent compile re-attempts.
const FAILURE_TTL_MS = 60_000;
const fontFailureCache: Map<string, { reason: string; expires: number }> = new Map();

// "family:weight" requests (outside the curated catalog) that only resolved
// at their css2 default weight → the weight actually served. Keyed like the
// sibling caches — per requested weight, NOT per family — so a different
// weight of the same family that succeeded directly is never misattributed.
// Consulted on cache hits so the substitution warning survives recompiles
// (the curated equivalent is recomputed from getKnownVariants; unknown
// families have no catalog entry).
const defaultWeightServed: Map<string, number> = new Map();

/** One unicode-range slice of a family:weight from a multi-block css2 response. */
interface FontSubsetSlice {
  url: string;
  unicodeRanges: Array<[number, number]> | null;
  label: string | null;
  /** The slice extractFontUrlFromGoogleFontsCss picked — its buffer is the primary binary. */
  primary: boolean;
  fetched: boolean;
  buffer?: ArrayBuffer;
}

// "family:weight" → subset slices, populated only when a css2 response has
// multiple @font-face blocks (Google splits CJK fonts into ~100 slices).
// Keyed with the same key pairs as fontBinaryCache so lookups by requested
// weight always hit. Single-block responses (and non-browser-UA full TTFs)
// store nothing.
const fontSubsetIndex: Map<string, FontSubsetSlice[]> = new Map();

// In-flight slice fetch dedup, keyed by slice URL.
const pendingSliceFetches: Map<string, Promise<ArrayBuffer>> = new Map();

// Slice URL → when its last fetch failed. Failed slices wait this long before
// the next attempt, so an offline session doesn't re-request on every compile.
const failedSliceAt: Map<string, number> = new Map();
const SLICE_RETRY_AFTER_MS = 60_000;

/**
 * Fetch a font binary from Google Fonts CDN.
 *
 * Returns a tagged outcome: `{ ok: true, buffer }` on success or
 * `{ ok: false, reason }` on every recoverable failure (CSS fetch error,
 * URL extraction failure, binary fetch error, WOFF2 decode error). Errors
 * are reported up the stack rather than silently swallowed so the caller
 * can surface them to the user instead of letting compilation continue
 * with an empty registry and produce a misleading downstream error.
 *
 * Successful results are cached for the session. Curated-family failures are
 * never cached, so a subsequent compile re-attempts the fetch. Non-curated
 * (unknown) family failures are negative-cached for FAILURE_TTL_MS — see the
 * cache declarations above.
 */
export async function fetchFontBinary(
  family: string,
  weight: number = 400,
): Promise<FontFetchOutcome> {
  // Skip CSS generic font families — these are not real fonts on Google Fonts
  if (GENERIC_FONT_FAMILIES.has(family)) {
    return {
      ok: false,
      reason: `'${family}' is a CSS generic family and cannot be fetched from Google Fonts`,
      code: 'generic-family',
    };
  }

  // Snap to the nearest catalog weight before any network access: the css2
  // API returns 400 Bad Request for weights a family lacks, and the error is
  // unobservable cross-origin (no CORS headers → bare "Failed to fetch").
  // Unknown families (null variants) pass through unvalidated.
  // Strict null check to match the retry/negative-cache gates below —
  // getKnownVariants never returns [] today, but a truthy check here would
  // silently disagree with the `=== null` sites if that ever changes.
  const variants = getKnownVariants(family);
  const weightUsed = variants !== null ? nearestWeight(weight, variants) : weight;

  // Check cache under both the requested and the snapped weight — a cache hit
  // must still report the substitution so the warning survives recompiles.
  // The weightUsed fallback is load-bearing: when concurrent requests for
  // different unavailable weights share one in-flight fetch, only the leader
  // writes its requested-weight key; followers rely on this fallback.
  const cached = fontBinaryCache.get(`${family}:${weight}`) ?? fontBinaryCache.get(`${family}:${weightUsed}`);
  if (cached) {
    // Non-curated requests that fell back to their default weight have no
    // catalog entry to recompute the substitution from — recover it here.
    const servedWeight =
      variants === null
        ? (defaultWeightServed.get(`${family}:${weight}`) ??
           defaultWeightServed.get(`${family}:${weightUsed}`) ??
           weightUsed)
        : weightUsed;
    return { ok: true, buffer: cached, weightUsed: servedWeight };
  }

  const failed =
    fontFailureCache.get(`${family}:${weight}`) ?? fontFailureCache.get(`${family}:${weightUsed}`);
  if (failed) {
    if (failed.expires > Date.now()) {
      return { ok: false, reason: failed.reason };
    }
    fontFailureCache.delete(`${family}:${weight}`);
    fontFailureCache.delete(`${family}:${weightUsed}`);
  }

  // Dedup in-flight fetches on the weight actually fetched, so e.g. requests
  // for 900 and 800 of a single-variant family share one network round trip.
  const cacheKey = `${family}:${weightUsed}`;
  const inflight = pendingFetches.get(cacheKey);
  if (inflight) return inflight;

  const fetchPromise = (async (): Promise<FontFetchOutcome> => {
    try {
      const { buffer, slices } = await fetchFontBinaryUncached(family, weightUsed);
      fontBinaryCache.set(cacheKey, buffer);
      fontBinaryCache.set(`${family}:${weight}`, buffer);
      if (slices) {
        fontSubsetIndex.set(cacheKey, slices);
        fontSubsetIndex.set(`${family}:${weight}`, slices);
      }
      return { ok: true, buffer, weightUsed };
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      if (variants !== null) {
        // Curated family: pre-snapped weight, so this is a genuine CDN /
        // decode failure. Never negative-cached — recompiles re-attempt.
        return { ok: false, reason };
      }
      // Unknown family: the requested weight may simply not exist (css2
      // rejects it opaquely). Retry without ":wght@…" so css2 serves the
      // family's default style — a real family with a wrong weight must not
      // masquerade as "font not found".
      try {
        const { buffer, cssWeight, slices } = await fetchFontBinaryUncached(family, null);
        const served = cssWeight ?? 400;
        defaultWeightServed.set(`${family}:${weight}`, served);
        defaultWeightServed.set(`${family}:${weightUsed}`, served);
        fontBinaryCache.set(`${family}:${served}`, buffer);
        fontBinaryCache.set(`${family}:${weight}`, buffer);
        if (slices) {
          fontSubsetIndex.set(`${family}:${served}`, slices);
          fontSubsetIndex.set(`${family}:${weight}`, slices);
        }
        return { ok: true, buffer, weightUsed: served };
      } catch {
        // Report the ORIGINAL reason — it corresponds to the request the
        // user actually made; the bare retry exists only to rule out a
        // wrong-weight rejection.
        const expires = Date.now() + FAILURE_TTL_MS;
        fontFailureCache.set(`${family}:${weight}`, { reason, expires });
        fontFailureCache.set(`${family}:${weightUsed}`, { reason, expires });
        return { ok: false, reason };
      }
    } finally {
      pendingFetches.delete(cacheKey);
    }
  })();

  pendingFetches.set(cacheKey, fetchPromise);
  return fetchPromise;
}

async function fetchFontBinaryUncached(
  family: string,
  weight: number | null, // null → omit ":wght@…" so css2 serves the family default
): Promise<{ buffer: ArrayBuffer; cssWeight: number | null; slices: FontSubsetSlice[] | null }> {
  // Browsers ignore custom User-Agent headers in fetch (per Fetch spec
  // forbidden-header rules), so Google Fonts always returns multi-block
  // WOFF2 for browser UAs. We pick the latin block (ASCII glyphs) and
  // decompress WOFF2 → TTF on the fly via wawoff2 — opentype.js v1 cannot
  // parse WOFF2 directly.
  const familyParam = encodeURIComponent(family) + (weight === null ? '' : `:wght@${weight}`);
  const cssUrl = `https://fonts.googleapis.com/css2?family=${familyParam}&display=swap`;
  const cssRes = await fetch(cssUrl);

  if (!cssRes.ok) {
    throw new Error(`Google Fonts CSS fetch failed: ${cssRes.status}`);
  }

  const css = await cssRes.text();

  const fontUrl = extractFontUrlFromGoogleFontsCss(css);
  if (!fontUrl) {
    throw new Error(`Could not extract font URL from Google Fonts CSS for ${family}`);
  }

  const fontRes = await fetch(fontUrl);
  if (!fontRes.ok) {
    throw new Error(`Font binary fetch failed: ${fontRes.status}`);
  }

  let buffer = await fontRes.arrayBuffer();
  if (isWoff2(buffer)) {
    try {
      buffer = await decompressWoff2(buffer);
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(`WOFF2 decode failed: ${detail}`);
    }
  }

  // Multi-block responses (one @font-face per unicode-range subset) are
  // indexed so fetchFontSubsetsForChars can pull non-latin slices on demand.
  const cssBlocks = parseGoogleFontsCss(css);
  const slices: FontSubsetSlice[] | null =
    cssBlocks.length > 1
      ? cssBlocks.map((b) => ({
          url: b.url,
          unicodeRanges: b.unicodeRanges,
          label: b.label,
          primary: b.url === fontUrl,
          fetched: b.url === fontUrl,
          ...(b.url === fontUrl ? { buffer } : {}),
        }))
      : null;

  // Report the weight css2 actually served (its @font-face declares it) so a
  // default-weight fallback can attribute the substitution accurately.
  const weightMatch = css.match(/font-weight:\s*(\d+)/);
  return { buffer, cssWeight: weightMatch ? parseInt(weightMatch[1], 10) : null, slices };
}

/**
 * Locate the subset slice list for a family+weight, mirroring the
 * requested/snapped-weight key fallback used by fontBinaryCache lookups.
 */
function lookupSubsetSlices(family: string, weight: number): FontSubsetSlice[] | null {
  const variants = getKnownVariants(family);
  const weightUsed = variants !== null ? nearestWeight(weight, variants) : weight;
  return (
    fontSubsetIndex.get(`${family}:${weight}`) ??
    fontSubsetIndex.get(`${family}:${weightUsed}`) ??
    null
  );
}

function sliceToEntry(family: string, weight: number, slice: FontSubsetSlice): FontBinaryEntry {
  return {
    // Register under the REQUESTED weight (same policy as resolveFontBinaries):
    // the source's font-weight reaches the SVG verbatim and must match.
    family,
    weight,
    style: 'normal',
    buffer: slice.buffer!,
    ...(slice.unicodeRanges ? { unicodeRanges: slice.unicodeRanges } : {}),
    subsetUrl: slice.url,
  };
}

/**
 * Download every not-yet-fetched slice in `slices` (deduplicated with
 * concurrent requests for the same URL). Never throws: a failed slice is
 * left unfetched.
 */
async function fetchSlices(slices: FontSubsetSlice[]): Promise<void> {
  const now = Date.now();
  await Promise.all(
    slices
      .filter((slice) => !slice.fetched)
      // A slice that just failed isn't retried on every keystroke compile.
      .filter((slice) => now - (failedSliceAt.get(slice.url) ?? -Infinity) > SLICE_RETRY_AFTER_MS)
      .map(async (slice) => {
        try {
          let promise = pendingSliceFetches.get(slice.url);
          if (!promise) {
            promise = (async () => {
              const res = await fetch(slice.url);
              if (!res.ok) throw new Error(`Font subset fetch failed: ${res.status}`);
              let buf = await res.arrayBuffer();
              if (isWoff2(buf)) buf = await decompressWoff2(buf);
              return buf;
            })();
            pendingSliceFetches.set(slice.url, promise);
          }
          slice.buffer = await promise;
          slice.fetched = true;
          failedSliceAt.delete(slice.url);
        } catch {
          // Leave unfetched — a subset failure must not abort a compile.
          failedSliceAt.set(slice.url, Date.now());
        } finally {
          pendingSliceFetches.delete(slice.url);
        }
      }),
  );
}

/**
 * Font namespace support (docs/fonts.md): fetch the slices of `family`
 * whose unicode-range overlaps `ranges` — or every slice when `ranges` is
 * null (Font.info, unselected Font.characters / Font.glyphs). Returns the
 * non-primary fetched slices as binary entries, how many slices that took
 * (`newlyFetched`, for the warning-banner note), and how many failed.
 * A family served as one block has no index: nothing to fetch.
 */
export async function fetchFontSubsetsForRanges(
  family: string,
  weight: number,
  ranges: Array<[number, number]> | null,
): Promise<{ entries: FontBinaryEntry[]; sliceCount: number; newlyFetched: number; newBytes: number; failed: number }> {
  const slices = lookupSubsetSlices(family, weight);
  if (!slices) return { entries: [], sliceCount: 0, newlyFetched: 0, newBytes: 0, failed: 0 };
  const needed = slices.filter(
    (s) =>
      ranges === null ||
      !s.unicodeRanges ||
      s.unicodeRanges.some(([lo, hi]) => ranges.some(([a, b]) => lo <= b && a <= hi)),
  );
  const before = new Set(needed.filter((s) => s.fetched));
  await fetchSlices(needed);
  const newly = needed.filter((s) => s.fetched && !before.has(s));
  return {
    entries: needed.filter((s) => s.fetched && !s.primary).map((s) => sliceToEntry(family, weight, s)),
    sliceCount: needed.length,
    newlyFetched: newly.length,
    newBytes: newly.reduce((n, s) => n + (s.buffer?.byteLength ?? 0), 0),
    failed: needed.filter((s) => !s.fetched).length,
  };
}

/**
 * Fetch the unicode-range subset slices of `family` that cover `chars`.
 *
 * Used after a compile reports characters no loaded buffer could render:
 * Google Fonts splits CJK families into ~100 slices and the initial load
 * fetches only the latin one. Returns entries for every fetched covering
 * slice beyond the primary (already-fetched slices included, so the caller
 * can rebuild the full binary set) plus the characters nothing covers.
 *
 * Never throws — a slice fetch failure just leaves its characters in
 * `uncoveredChars`, downgrading the fix to a warning.
 */
export async function fetchFontSubsetsForChars(
  family: string,
  weight: number,
  chars: string[],
): Promise<{ entries: FontBinaryEntry[]; uncoveredChars: string[] }> {
  const slices = lookupSubsetSlices(family, weight);
  if (!slices) {
    // No subset index: single-block response (full font) — the cmap already
    // decided, nothing more to fetch.
    return { entries: [], uncoveredChars: [...chars] };
  }

  const covering = (char: string): FontSubsetSlice[] => {
    const cp = char.codePointAt(0) ?? 0;
    return slices.filter((s) => s.unicodeRanges?.some(([lo, hi]) => cp >= lo && cp <= hi));
  };

  const needed = new Set<FontSubsetSlice>();
  for (const char of chars) {
    for (const slice of covering(char)) needed.add(slice);
  }

  await fetchSlices(Array.from(needed));

  const uncoveredChars = chars.filter((char) => !covering(char).some((s) => s.fetched));
  const entries = Array.from(needed)
    .filter((s) => s.fetched && !s.primary)
    .map((s) => sliceToEntry(family, weight, s));
  return { entries, uncoveredChars };
}

/**
 * Already-fetched non-primary subset slices for a family+weight, as binary
 * entries. Lets a recompile include previously fetched slices up front so
 * steady-state compiles of a CJK program skip the missing-glyph round trip.
 */
export function getFetchedSubsetEntries(family: string, weight: number): FontBinaryEntry[] {
  const slices = lookupSubsetSlices(family, weight);
  if (!slices) return [];
  return slices.filter((s) => s.fetched && !s.primary).map((s) => sliceToEntry(family, weight, s));
}

/** True when Google serves `family` at `weight` as several unicode-range slices. */
export function hasSubsetSlices(family: string, weight: number): boolean {
  return (lookupSubsetSlices(family, weight)?.length ?? 0) > 1;
}

/** One @font-face block from a Google Fonts css2 response. */
export interface GoogleFontsCssBlock {
  url: string;
  /** Label from the comment Google places before the block (e.g. "latin"); CJK slices are unlabeled, so null. */
  label: string | null;
  weight: number | null;
  style: 'normal' | 'italic';
  unicodeRanges: Array<[number, number]> | null;
}

/**
 * Parse a CSS `unicode-range` descriptor value into inclusive codepoint
 * ranges. Handles single points (`U+0131`), ranges (`U+D723-D728`), and
 * wildcards (`U+4??` → U+400-4FF). Malformed segments are skipped.
 */
export function parseUnicodeRange(value: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  for (const segment of value.split(',')) {
    const m = segment.trim().match(/^U\+([0-9A-F?]{1,6})(?:-([0-9A-F]{1,6}))?$/i);
    if (!m) continue;
    if (m[1].includes('?')) {
      if (m[2]) continue; // wildcards can't combine with an explicit end
      const lo = parseInt(m[1].replace(/\?/g, '0'), 16);
      const hi = parseInt(m[1].replace(/\?/g, 'F'), 16);
      if (!Number.isNaN(lo) && !Number.isNaN(hi)) ranges.push([lo, hi]);
      continue;
    }
    const lo = parseInt(m[1], 16);
    const hi = m[2] ? parseInt(m[2], 16) : lo;
    if (!Number.isNaN(lo) && !Number.isNaN(hi) && hi >= lo) ranges.push([lo, hi]);
  }
  return ranges;
}

/**
 * Parse every @font-face block of a Google Fonts css2 response. Blocks
 * without a url() (e.g. local()-only) are skipped. For CJK families the
 * response has ~100 unlabeled blocks, each covering a unicode-range slice
 * of the glyph repertoire.
 */
export function parseGoogleFontsCss(css: string): GoogleFontsCssBlock[] {
  const blocks: GoogleFontsCssBlock[] = [];
  const blockRe = /(?:\/\*\s*([^*/]*?)\s*\*\/\s*)?@font-face\s*\{([^}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = blockRe.exec(css)) !== null) {
    const body = m[2];
    const url = body.match(/url\(([^)]+)\)/)?.[1];
    if (!url) continue;
    const weightMatch = body.match(/font-weight:\s*(\d+)/);
    const styleMatch = body.match(/font-style:\s*(normal|italic)/);
    const rangeMatch = body.match(/unicode-range:\s*([^;]+)/);
    blocks.push({
      url,
      label: m[1] || null,
      weight: weightMatch ? parseInt(weightMatch[1], 10) : null,
      style: styleMatch ? (styleMatch[1] as 'normal' | 'italic') : 'normal',
      unicodeRanges: rangeMatch ? parseUnicodeRange(rangeMatch[1]) : null,
    });
  }
  return blocks;
}

/**
 * Pick a usable font URL from a Google Fonts CSS response.
 *
 * Google Fonts splits a single weight into multiple `@font-face` blocks, one
 * per Unicode subset (latin, latin-ext, cyrillic, vietnamese, …). We prefer
 * the latin block since that's where ASCII glyphs live; if no labeled block
 * matches, we fall back to the first `url(...)` in the document. Non-latin
 * slices are indexed separately and fetched on demand — see
 * fetchFontSubsetsForChars.
 */
export function extractFontUrlFromGoogleFontsCss(css: string): string | null {
  const blocks = parseGoogleFontsCss(css);
  const latin = blocks.find((b) => b.label === 'latin');
  if (latin) return latin.url;
  if (blocks.length > 0) return blocks[0].url;
  // Defensive parity with the pre-parser fallback: a url() outside any
  // parseable @font-face block.
  const anyMatch = css.match(/src:[^;]*url\(([^)]+)\)/);
  return anyMatch ? anyMatch[1] : null;
}

function isWoff2(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 4) return false;
  const view = new Uint8Array(buffer, 0, 4);
  // WOFF2 magic: 'wOF2' = 0x77 0x4F 0x46 0x32
  return view[0] === 0x77 && view[1] === 0x4F && view[2] === 0x46 && view[3] === 0x32;
}

let _decompressWoff2: ((bytes: Uint8Array | ArrayBuffer) => Promise<Uint8Array>) | null = null;

async function woff2Decoder(): Promise<(bytes: Uint8Array | ArrayBuffer) => Promise<Uint8Array>> {
  if (!_decompressWoff2) {
    // Lazy-load the WOFF2 decoder (~290KB, Emscripten WebAssembly inlined).
    // Path is relative to the transpiled output at public/pathogen/services/.
    // Variable specifier + @vite-ignore keeps vitest's jsdom transform from
    // resolving the vendor bundle, which only exists in the build output.
    const vendorPath = '../vendor/woff2-decompress.js';
    const mod = await import(/* @vite-ignore */ vendorPath);
    _decompressWoff2 = (mod as { default: (bytes: Uint8Array | ArrayBuffer) => Promise<Uint8Array> }).default;
  }
  return _decompressWoff2;
}

async function decompressWoff2(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  const ttf = await (await woff2Decoder())(new Uint8Array(buffer));
  return ttf.buffer.slice(ttf.byteOffset, ttf.byteOffset + ttf.byteLength);
}

/**
 * The font inside a WOFF2 file: the decoder the engine's checkFontFile takes,
 * so a font file added to a workspace is checked as the CLI checks it (font
 * files, note 108).
 */
export async function decodeWoff2(bytes: Uint8Array): Promise<Uint8Array> {
  return (await woff2Decoder())(bytes);
}

/**
 * Resolve font binaries for a set of font families.
 *
 * Fetches all in parallel and partitions outcomes into `binaries`
 * (successful loads) and `failures` (per-family error reasons). The
 * caller surfaces failures to the user — silently dropping them caused
 * `PathBlock.fromGlyph()` to throw a misleading "requires font data"
 * error when the actual root cause was a fetch / WOFF2 decode error.
 */
export async function resolveFontBinaries(
  families: { family: string; weight?: number }[],
): Promise<FontResolutionResult> {
  const binaries: FontBinaryEntry[] = [];
  const failures: FontResolutionFailure[] = [];
  const substitutions: FontWeightSubstitution[] = [];

  await Promise.all(
    families.map(async ({ family, weight = 400 }) => {
      const outcome = await fetchFontBinary(family, weight);
      if (outcome.ok) {
        // Register under the REQUESTED weight, not the fetched one: the
        // source's font-weight reaches the SVG <text> verbatim, and the
        // injected @font-face (fontBinariesToCss) must match it or the
        // browser synthesizes a faux-bold that diverges from outlined text.
        binaries.push({ family, weight, style: 'normal', buffer: outcome.buffer });
        if (outcome.weightUsed !== weight) {
          substitutions.push({
            family,
            requested: weight,
            used: outcome.weightUsed,
            // Empty array = family not in the curated catalog (we don't know
            // its full variant list) — formatFontSubstitutions phrases these
            // as a default-weight fallback rather than a false variant claim.
            available: getKnownVariants(family) ?? [],
          });
        }
      } else {
        failures.push({ family, weight, reason: outcome.reason, ...(outcome.code ? { code: outcome.code } : {}) });
      }
    }),
  );

  return { binaries, failures, substitutions };
}

/**
 * Human-readable one-liner per substitution, shown in the workspace's
 * non-fatal warning banner.
 */
export function formatFontSubstitutions(subs: FontWeightSubstitution[]): string[] {
  return subs.map((s) => {
    if (s.available.length === 0) {
      return `${s.family} does not provide weight ${s.requested} on Google Fonts; using its default weight ${s.used}`;
    }
    return s.available.length === 1
      ? `${s.family} is only available at weight ${s.used} (requested ${s.requested}); using ${s.used}`
      : `${s.family} is not available at weight ${s.requested}; using ${s.used} — available weights: ${[...s.available].sort((a, b) => a - b).join(', ')}`;
  });
}

/**
 * Extract top-level `const`/`let name = "string literal";` bindings from source.
 *
 * Regex fallback used to statically resolve identifier-valued `@font`
 * directives and style-block `font-family:` values before compilation when
 * the real parser is unavailable or the source doesn't parse (mid-typing).
 * Line-anchored with leading whitespace allowed — a heuristic, so an
 * indented block-scoped `let` also matches; the authoritative path is
 * `resolveFontDirectivesViaAst` below, which uses the same AST-based
 * `resolveFontDirectives` as the CLI.
 */
export function extractTopLevelStringLets(source: string): Map<string, string> {
  const map = new Map<string, string>();
  const letRe = /^[ \t]*(?:let|const)\s+([A-Za-z_]\w*)\s*=\s*(["'])((?:\\.|(?!\2).)*)\2\s*;/gm;
  let match;
  while ((match = letRe.exec(source)) !== null) {
    map.set(match[1], match[3]);
  }
  return map;
}

/** Structural copy of `FontDirectivePlan` (src/host/load-fonts.ts), reached through the library global. */
export interface FontDirectivePlanLike {
  directives: { source: string; kind: 'file' | 'family'; weight?: number; line?: number; column?: number }[];
  errors: { severity: 'error' | 'warning'; message: string; line?: number; column?: number }[];
}

interface PathogenLangGlobal {
  parse?: (source: string) => unknown;
  resolveFontDirectives?: (program: unknown) => {
    resolved: { family: string; weight?: number }[];
    errors: { message: string; identifier?: string }[];
  };
  planFontDirectives?: (source: string) => FontDirectivePlanLike | null;
}

/**
 * The shared first step of font loading — the CLI and VS Code run the same
 * function — so the playground sorts each `@font` into a file, a family or a
 * mistake exactly as they do, with the same messages. Null when the library
 * global isn't loaded (or predates it) or the source doesn't parse mid-typing;
 * callers then use the AST / regex scans below.
 */
/**
 * Plans kept by source text: a compile plans each file once for its family
 * names and once for its font files (note 109), and the program list compiles
 * every program on each change. Most recently used last.
 */
const plansKept = new Map<string, FontDirectivePlanLike | null>();
const PLANS_KEPT = 48;

export function planFontDirectivesViaLibrary(source: string): FontDirectivePlanLike | null {
  if (plansKept.has(source)) {
    const plan = plansKept.get(source)!;
    plansKept.delete(source);
    plansKept.set(source, plan);
    return plan;
  }
  let plan: FontDirectivePlanLike | null;
  try {
    const lib =
      typeof window !== 'undefined' ? ((window as { PathogenLang?: PathogenLangGlobal }).PathogenLang ?? null) : null;
    if (!lib?.planFontDirectives) return null;
    plan = lib.planFontDirectives(source);
  } catch {
    return null;
  }
  if (plansKept.size >= PLANS_KEPT) plansKept.delete(plansKept.keys().next().value!);
  plansKept.set(source, plan);
  return plan;
}

const WEIGHT_NAMES: Record<string, number> = {
  thin: 100,
  extralight: 200,
  light: 300,
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
  extrabold: 800,
  black: 900,
};

/**
 * The warning for a file path in `@font` in a program with no saved workspace
 * (a `?state=` link, a scratch page): there's no workspace to hold the file,
 * so it's skipped (note 110's wording). A file named the Google Fonts way
 * (`PlayfairDisplay-Bold.ttf`) whose family is in the curated list gets the
 * exact directive to use instead.
 */
export function fileFontNotice(path: string): string {
  const stem = path.replace(/^.*\//, '').replace(/\.(ttf|otf|woff2?)$/i, '');
  const suffix = /[-_ ](Thin|ExtraLight|Light|Regular|Medium|SemiBold|Bold|ExtraBold|Black)(Italic)?$/i.exec(stem);
  const family = (suffix ? stem.slice(0, suffix.index) : stem)
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
  const weight = suffix ? WEIGHT_NAMES[suffix[1].toLowerCase()] : 400;
  const lead = `@font "${path}": a program outside a workspace can't load font files, so this font was skipped.`;
  if (family && isKnownGoogleFont(family)) {
    const directive = weight === 400 ? `@font "${family}";` : `@font "${family}" ${weight};`;
    return `${lead} Use the Google Fonts family instead: ${directive}`;
  }
  return `${lead} Use a family from Google Fonts instead, such as @font "Inter";`;
}

/**
 * Resolve @font directives with the real parser — the same
 * `resolveFontDirectives` the CLI uses — for exact surface parity on valid
 * programs (leading whitespace, multiple statements per line, optional
 * trailing `;`, and identical top-level/string-literal rules). Returns null
 * when the library global isn't loaded or the source doesn't parse
 * (mid-typing); callers then fall back to the regex scan.
 */
function resolveFontDirectivesViaAst(
  source: string,
): { resolved: { family: string; weight?: number }[]; unresolvedIdentifiers: string[] } | null {
  try {
    const lib =
      typeof window !== 'undefined'
        ? ((window as { PathogenLang?: PathogenLangGlobal }).PathogenLang ?? null)
        : null;
    if (!lib?.parse || !lib.resolveFontDirectives) return null;
    const { resolved, errors } = lib.resolveFontDirectives(lib.parse(source));
    return {
      resolved,
      unresolvedIdentifiers: errors
        .map((e) => e.identifier)
        .filter((n): n is string => typeof n === 'string'),
    };
  } catch {
    return null;
  }
}

/**
 * Extract font families referenced in source code.
 * Scans @font directives and style blocks (`${ font-family: ...; font-weight: ...; }`).
 * Both accept an identifier that resolves through a top-level
 * `let name = "string";` binding (see `extractTopLevelStringLets`).
 *
 * Filtering policy differs by reference source:
 *
 * - **Style-block `font-family:` values** are gated by `isKnownGoogleFont`.
 *   The playground recompiles after every keystroke, so a user typing a font
 *   name in the picker — `Joseph`, `Josephi`, `Josephin`, … — would otherwise
 *   send a fetch per partial value to Google's CDN. The picker is the
 *   authoritative source for style-block fonts.
 * - **`@font` directives** are NOT gated: any non-file-path family flows to
 *   the fetch, which acts as the probe — css2 serves any published Google
 *   Font, curated or not. Partial names typed inside `@font "…"` (quote
 *   auto-closing keeps them well-formed) each probe the CDN, costing up to
 *   TWO requests per partial (weighted attempt + bare default-weight retry).
 *   The fetch-layer caches don't help mid-typing — every keystroke is a new
 *   family string, hence a new cache key — so the only rate limit while the
 *   name is changing is the compile debounce; the caches (positive,
 *   in-flight dedup, negative TTL) kick in once the name stops changing.
 */
export function extractFontReferences(
  source: string,
  plan: FontDirectivePlanLike | null = null,
): { family: string; weight?: number }[] {
  const refs: Map<string, { family: string; weight?: number }> = new Map();
  const stringLets = extractTopLevelStringLets(source);

  const addRef = (family: string, weight: number | undefined) => {
    const key = `${family}:${weight ?? 400}`;
    if (!refs.has(key)) {
      refs.set(key, { family, weight });
    }
  };

  // Directive scan — the shared plan when the caller has one (exact CLI
  // parity: files and source mistakes are never fetched), else AST-based when
  // the library is available, else the regex fallback.
  const astResolved = plan ? null : resolveFontDirectivesViaAst(source);
  if (plan) {
    for (const d of plan.directives) {
      if (d.kind === 'family') addRef(d.source, d.weight);
    }
  } else if (astResolved) {
    for (const r of astResolved.resolved) {
      if (isFontFilePath(r.family)) continue;
      addRef(r.family, r.weight);
    }
  } else {
    // Scan for @font "family" [weight]. Skip file-path forms (e.g.
    // `@font "../fonts/Foo.ttf"`) — those are loaded by the host, not Google Fonts.
    const fontDirectiveRe = /@font\s+["']([^"']+)["']\s*(\d+)?/g;
    let match;
    while ((match = fontDirectiveRe.exec(source)) !== null) {
      const family = match[1];
      if (isFontFilePath(family)) continue;
      addRef(family, match[2] ? parseInt(match[2], 10) : undefined);
    }

    // Scan for @font identifier [weight] — resolve through top-level lets.
    // The trailing `;` is optional in the grammar, so it is optional here.
    const fontDirectiveIdentRe = /@font\s+([A-Za-z_]\w*)(?:\s+(\d+))?\s*;?/g;
    while ((match = fontDirectiveIdentRe.exec(source)) !== null) {
      const bound = stringLets.get(match[1]);
      if (bound === undefined) continue;
      if (isFontFilePath(bound)) continue;
      addRef(bound, match[2] ? parseInt(match[2], 10) : undefined);
    }
  }
  let match;

  // Scan style blocks (`${ ... }`) for font-family paired with font-weight in
  // the same block. Style blocks may not be perfectly delimited by `}` if
  // nested expressions appear, but in practice Pathogen style blocks contain
  // only flat property declarations, so a simple non-greedy match is safe.
  const styleBlockRe = /#\{([^}]*)\}/g;
  while ((match = styleBlockRe.exec(source)) !== null) {
    const block = match[1];
    const familyMatch = block.match(/font-family:\s*([^;\n]+)/);
    if (!familyMatch) continue;
    const rawFirst = familyMatch[1].trim().split(',')[0].trim();
    const wasQuoted = /^['"]/.test(rawFirst);
    let first = rawFirst.replace(/^['"]|['"]$/g, '');
    if (!first) continue;
    // A bare identifier (not a quoted literal) may be a variable reference —
    // substitute its top-level string binding before the known-family gate.
    if (!wasQuoted && !isKnownGoogleFont(first)) {
      const bound = stringLets.get(first);
      if (bound !== undefined) first = bound;
    }
    if (GENERIC_FONT_FAMILIES.has(first)) continue;
    if (LEGACY_FILENAME_FAMILY.test(first)) continue;
    if (!isKnownGoogleFont(first)) continue;

    const weightMatch = block.match(/font-weight:\s*(\d+)/);
    const weight = weightMatch ? parseInt(weightMatch[1], 10) : undefined;
    addRef(first, weight);
  }

  return Array.from(refs.values());
}

function isFontFilePath(value: string): boolean {
  return (
    value.includes('/') ||
    value.includes('\\') ||
    value.endsWith('.ttf') ||
    value.endsWith('.otf') ||
    value.endsWith('.woff') ||
    value.endsWith('.woff2')
  );
}

/**
 * Extract families from `@font` directives that look well-formed (proper
 * quotes, not a file path) but are NOT in the curated Google Fonts list.
 *
 * Pure extractor: the resolver (compiler-worker `resolveFontsForSource`)
 * interprets the output. Unresolvable identifiers become compile failures;
 * resolved-but-uncurated families now also flow through the fetch path
 * (see `extractFontReferences`), and the resolver uses this list to tag
 * them — fetch success becomes a non-fatal "not in the curated list"
 * notice, fetch failure a "could not load from Google Fonts" error.
 *
 * Style-block `font-family:` values are deliberately excluded — they're the
 * picker's live-typing target, and reporting each transient partial would
 * fire an error on every keystroke. The picker is the authoritative source
 * for style-block fonts; `@font` is the user's explicit assertion that
 * deserves explicit feedback.
 */
export function extractUnknownFontDirectiveFamilies(
  source: string,
  plan: FontDirectivePlanLike | null = null,
): { family: string; weight?: number; kind?: 'unresolved-identifier' }[] {
  const seen: Map<string, { family: string; weight?: number; kind?: 'unresolved-identifier' }> = new Map();

  // With the shared plan, an unresolvable identifier is one of the plan's
  // positioned errors (reported by the caller), so only uncurated families
  // are listed here.
  if (plan) {
    for (const d of plan.directives) {
      if (d.kind !== 'family' || isKnownGoogleFont(d.source)) continue;
      const key = `${d.source}:${d.weight ?? 0}`;
      if (!seen.has(key)) {
        seen.set(key, d.weight !== undefined ? { family: d.source, weight: d.weight } : { family: d.source });
      }
    }
    return Array.from(seen.values());
  }

  // AST-based path (exact CLI parity): resolved-but-unknown families report
  // the resolved name; an unresolvable identifier is an explicit-directive
  // error (flagged, unlike style-block values).
  const astResolved = resolveFontDirectivesViaAst(source);
  if (astResolved) {
    for (const r of astResolved.resolved) {
      if (isFontFilePath(r.family)) continue;
      if (isKnownGoogleFont(r.family)) continue;
      const key = `${r.family}:${r.weight ?? 0}`;
      if (!seen.has(key)) {
        seen.set(key, r.weight !== undefined ? { family: r.family, weight: r.weight } : { family: r.family });
      }
    }
    for (const name of astResolved.unresolvedIdentifiers) {
      const key = `${name}:ident`;
      if (!seen.has(key)) {
        seen.set(key, { family: name, kind: 'unresolved-identifier' });
      }
    }
    return Array.from(seen.values());
  }

  const stringLets = extractTopLevelStringLets(source);
  const fontDirectiveRe = /@font\s+["']([^"']+)["']\s*(\d+)?/g;
  let match;
  while ((match = fontDirectiveRe.exec(source)) !== null) {
    const family = match[1];
    if (isFontFilePath(family)) continue;
    if (isKnownGoogleFont(family)) continue;
    const weight = match[2] ? parseInt(match[2], 10) : undefined;
    const key = `${family}:${weight ?? 0}`;
    if (!seen.has(key)) {
      seen.set(key, weight !== undefined ? { family, weight } : { family });
    }
  }
  // Identifier directives, regex fallback (trailing `;` optional, as in the
  // grammar).
  const fontDirectiveIdentRe = /@font\s+([A-Za-z_]\w*)(?:\s+(\d+))?\s*;?/g;
  while ((match = fontDirectiveIdentRe.exec(source)) !== null) {
    const name = match[1];
    const weight = match[2] ? parseInt(match[2], 10) : undefined;
    const bound = stringLets.get(name);
    if (bound === undefined) {
      const key = `${name}:ident:${weight ?? 0}`;
      if (!seen.has(key)) {
        seen.set(
          key,
          weight !== undefined
            ? { family: name, weight, kind: 'unresolved-identifier' }
            : { family: name, kind: 'unresolved-identifier' },
        );
      }
      continue;
    }
    if (isFontFilePath(bound)) continue;
    if (isKnownGoogleFont(bound)) continue;
    const key = `${bound}:${weight ?? 0}`;
    if (!seen.has(key)) {
      seen.set(key, weight !== undefined ? { family: bound, weight } : { family: bound });
    }
  }
  return Array.from(seen.values());
}

/**
 * Extract font references from a *compiled* result's resolved styles.
 *
 * The raw-source scan above only sees literal (or top-level-let-resolved)
 * `font-family:` values. Anything the evaluator computes — template
 * interpolation, function returns, merged style blocks — only exists in the
 * compile result. This walks every layer (recursing into group children)
 * and every text element's styles (merged over its layer's styles) and
 * returns the known-Google-font references so the caller can fetch any
 * binaries the pre-compile scan missed. Unknown families are silently
 * skipped, matching the style-block keystroke policy above.
 */
export function extractFontReferencesFromCompileResult(result: {
  layers?: CompileResultLayerLike[];
}): { family: string; weight?: number }[] {
  const refs: Map<string, { family: string; weight?: number }> = new Map();

  const addFromStyles = (styles: Record<string, string> | undefined) => {
    if (!styles) return;
    const familyValue = styles['font-family'];
    if (!familyValue) return;
    const first = String(familyValue).split(',')[0].trim().replace(/^['"]|['"]$/g, '');
    if (!first) return;
    if (GENERIC_FONT_FAMILIES.has(first)) return;
    if (LEGACY_FILENAME_FAMILY.test(first)) return;
    if (!isKnownGoogleFont(first)) return;
    const weightRaw = styles['font-weight'];
    const weight = weightRaw !== undefined && /^\d+$/.test(String(weightRaw).trim())
      ? parseInt(String(weightRaw).trim(), 10)
      : undefined;
    const key = `${first}:${weight ?? 400}`;
    if (!refs.has(key)) {
      refs.set(key, weight !== undefined ? { family: first, weight } : { family: first });
    }
  };

  const walkLayer = (layer: CompileResultLayerLike) => {
    addFromStyles(layer.styles);
    for (const te of layer.textElements ?? []) {
      addFromStyles({ ...layer.styles, ...te.styles });
    }
    for (const child of layer.children ?? []) {
      walkLayer(child);
    }
  };

  for (const layer of result.layers ?? []) {
    walkLayer(layer);
  }
  return Array.from(refs.values());
}

interface CompileResultLayerLike {
  styles?: Record<string, string>;
  textElements?: { styles?: Record<string, string> }[];
  children?: CompileResultLayerLike[];
}

/**
 * Check if a font binary is already cached.
 */
export function isFontCached(family: string, weight: number = 400): boolean {
  return fontBinaryCache.has(`${family}:${weight}`);
}

/**
 * Serialize font binaries as CSS @font-face declarations with inline
 * data URIs. The compiled SVG renders inside a sandboxed iframe whose
 * CSP forbids external font requests (`font-src data:` only); injecting
 * these rules into the iframe's <head> is the only way for the browser
 * to resolve `font-family` on rendered <text> elements.
 *
 * See playground/components/svg-preview-pane.ts for the injection point.
 */
export function fontBinariesToCss(entries: readonly FontBinaryEntry[]): string {
  return entries.map(fontBinaryToCss).join('\n');
}

/**
 * One entry's `@font-face` rule. The base64 of each buffer is kept while the
 * buffer lives, so a PNG export, a thumbnail, its hero and a snapshot card
 * of the same drawing encode a font once (playground/utils/text-fonts.ts).
 */
export function fontBinaryToCss(e: FontBinaryEntry): string {
  // Subset slices declare their coverage so the browser composes them
  // into one logical face instead of letting the last-declared win.
  const rangeDecl = e.unicodeRanges?.length ? `\n  unicode-range: ${unicodeRangeValue(e.unicodeRanges)};` : '';
  // Each font's own format (a workspace's OpenType file says so; note 109).
  const { mime, format } = FONT_FORMATS[e.kind ?? 'ttf'];
  return `@font-face {
  font-family: "${escapeFontFamily(e.family)}";
  font-weight: ${e.weight};
  font-style: ${e.style};
  font-display: swap;${rangeDecl}
  src: url("data:${mime};base64,${cachedBase64(e.buffer)}") format("${format}");
}`;
}

/** The `@font-face` words for each kind of font data (as src/host/font-face-css.ts writes them). */
const FONT_FORMATS: Record<NonNullable<FontBinaryEntry['kind']>, { mime: string; format: string }> = {
  ttf: { mime: 'font/ttf', format: 'truetype' },
  otf: { mime: 'font/otf', format: 'opentype' },
  woff: { mime: 'font/woff', format: 'woff' },
  woff2: { mime: 'font/woff2', format: 'woff2' },
};

/** Ids given to fonts that have none of their own (Google's), kept with their bytes. */
const bufferIds = new WeakMap<ArrayBuffer, string>();
let nextBufferId = 0;

/**
 * A font's face across compiles (note 109, decision 5): a workspace font's
 * loader id (its bytes, family and weight); any other's, given once to its
 * bytes. The preview adds one `@font-face` per face.
 */
export function faceIdOf(entry: FontBinaryEntry): string {
  if (entry.id !== undefined) return entry.id;
  let id = bufferIds.get(entry.buffer);
  if (id === undefined) {
    id = `g${(nextBufferId += 1)}`;
    bufferIds.set(entry.buffer, id);
  }
  return id;
}

/** The id the worker keeps a font by: its face, and `partial`, a flag the worker keeps with it. */
export function fontIdOf(entry: FontBinaryEntry): string {
  return entry.partial ? `${faceIdOf(entry)}p` : faceIdOf(entry);
}

/** A slice's coverage as a CSS `unicode-range` value, such as `U+0-FF, U+131`. */
export function unicodeRangeValue(ranges: readonly (readonly [number, number])[]): string {
  return ranges
    .map(([lo, hi]) =>
      lo === hi
        ? `U+${lo.toString(16).toUpperCase()}`
        : `U+${lo.toString(16).toUpperCase()}-${hi.toString(16).toUpperCase()}`,
    )
    .join(', ');
}

const base64Cache = new WeakMap<ArrayBuffer, string>();

/**
 * Work out a font's base64 ahead, through FileReader rather than a loop on
 * the page, so the first raster copy (a thumbnail, a PNG, a card) finds it
 * ready: a 20 MB font's took 270 ms on the page (note 109, 4f). The preview
 * calls it for each face it adds.
 */
export function warmBase64(buffer: ArrayBuffer): void {
  // An empty (or detached) buffer would be kept as an empty font.
  if (buffer.byteLength === 0 || base64Cache.has(buffer)) return;
  if (typeof FileReader === 'undefined' || typeof Blob === 'undefined') return;
  const reader = new FileReader();
  reader.onload = () => {
    const url = typeof reader.result === 'string' ? reader.result : '';
    const comma = url.indexOf(',');
    if (comma > 0 && !base64Cache.has(buffer)) base64Cache.set(buffer, url.slice(comma + 1));
  };
  reader.readAsDataURL(new Blob([buffer]));
}

function cachedBase64(buffer: ArrayBuffer): string {
  let b64 = base64Cache.get(buffer);
  if (b64 === undefined) {
    b64 = arrayBufferToBase64(buffer);
    base64Cache.set(buffer, b64);
  }
  return b64;
}

/**
 * Escape a font family name for embedding inside a double-quoted CSS string.
 * Real Google Fonts names use only letters, digits, spaces, and dashes, but
 * a defensive escape protects against accidental quote injection via
 * `@font "..." ...` directives or style-block values. Control characters
 * (\n, \r, \0) would terminate the CSS string literal so they are stripped.
 */
function escapeFontFamily(family: string): string {
  return family
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/[\r\n\0]/g, '');
}

/**
 * Convert an ArrayBuffer to a base64 string in chunks. A naive
 * `String.fromCharCode(...new Uint8Array(buffer))` blows the call stack
 * on font files larger than ~64KB. Process in 32KB chunks instead.
 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

/**
 * Get the number of cached font binaries.
 */
export function getCacheSize(): number {
  return fontBinaryCache.size;
}
