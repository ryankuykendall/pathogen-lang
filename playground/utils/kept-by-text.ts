// A value kept for each of the last few long texts (a 5 MB data or SVG file's
// size, its hash): what's worked out from the whole text, and asked for again
// at every save while the text hasn't changed. The key is the text itself, so
// the same text always has the same value; a different text never borrows one.
//
// The one asked for longest ago goes first. Typing in a long file adds a new
// text at each save; those are what go, not the file beside it that isn't
// changing and is asked for every time.

/** A text at least this long (in UTF-16 units) is worth keeping a value for. */
export const LONG_TEXT = 65_536;

export class KeptByText<V> {
  private readonly _kept = new Map<string, V>();

  private readonly _limit: number;

  /** `limit`: how many texts' values are kept. Each kept text stays in memory, so a few. */
  constructor(limit: number) {
    this._limit = limit;
  }

  /** The value kept for this text, which now counts as just asked for; undefined if none is. */
  get(text: string): V | undefined {
    if (!this._kept.has(text)) return undefined;
    const value = this._kept.get(text) as V;
    this._kept.delete(text);
    this._kept.set(text, value);
    return value;
  }

  /** Keep a value for this text, letting go of the one asked for longest ago if there's no room. */
  set(text: string, value: V): void {
    this._kept.delete(text);
    if (this._kept.size >= this._limit) this._kept.delete(this._kept.keys().next().value!);
    this._kept.set(text, value);
  }

  /** Let this text's value go, if it's still `value` (one that turned out wrong, after others were kept). */
  drop(text: string, value: V): void {
    if (this._kept.get(text) === value) this._kept.delete(text);
  }

  get size(): number {
    return this._kept.size;
  }
}
