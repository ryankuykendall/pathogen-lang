// An in-memory R2 bucket for API tests, shaped like the real binding: get,
// put, head, list by prefix in pages, and delete of up to 1,000 keys per call.
// Every call is counted, so a test can check a request stays inside the
// Worker's budget of 1,000 KV and R2 calls. Like the real one, it keeps what
// each object was stored with (its Content-Type) and gives it back.

import type { R2Bucket, R2HttpMetadata, R2Object } from '../../website/api/types';

export class MemoryR2 implements R2Bucket {
  private readonly store = new Map<string, Uint8Array>();

  private readonly metadata = new Map<string, R2HttpMetadata>();

  /** Every call, by method. */
  readonly calls = { get: 0, put: 0, head: 0, list: 0, delete: 0 };

  async get(key: string): Promise<R2Object | null> {
    this.calls.get++;
    const value = this.store.get(key);
    if (value === undefined) return null;
    const httpMetadata = this.metadata.get(key);
    return { body: new Response(value).body!, ...(httpMetadata ? { httpMetadata: { ...httpMetadata } } : {}) };
  }

  async put(
    key: string,
    value: Parameters<R2Bucket['put']>[1],
    options?: Parameters<R2Bucket['put']>[2],
  ): Promise<void> {
    this.calls.put++;
    if (typeof value === 'string') this.store.set(key, new TextEncoder().encode(value));
    else if (value instanceof ArrayBuffer) this.store.set(key, new Uint8Array(value.slice(0)));
    else this.store.set(key, new Uint8Array(await new Response(value).arrayBuffer()));
    if (options?.httpMetadata) this.metadata.set(key, { ...options.httpMetadata });
    else this.metadata.delete(key);
  }

  async head(key: string): Promise<{ size: number; httpMetadata?: R2HttpMetadata } | null> {
    this.calls.head++;
    const value = this.store.get(key);
    if (value === undefined) return null;
    const httpMetadata = this.metadata.get(key);
    return { size: value.length, ...(httpMetadata ? { httpMetadata: { ...httpMetadata } } : {}) };
  }

  async delete(keys: string | string[]): Promise<void> {
    this.calls.delete++;
    const list = Array.isArray(keys) ? keys : [keys];
    if (list.length > 1000) throw new Error('R2: at most 1000 keys per delete');
    for (const key of list) {
      this.store.delete(key);
      this.metadata.delete(key);
    }
  }

  async list(
    options: { prefix?: string; cursor?: string; limit?: number } = {},
  ): Promise<{ objects: { key: string; size: number }[]; truncated: boolean; cursor?: string }> {
    this.calls.list++;
    const all = this.keys(options.prefix ?? '');
    const start = Number(options.cursor ?? 0);
    const page = all.slice(start, start + Math.min(options.limit ?? 1000, 1000));
    const next = start + page.length;
    return {
      objects: page.map((key) => ({ key, size: this.store.get(key)!.length })),
      truncated: next < all.length,
      cursor: next < all.length ? String(next) : undefined,
    };
  }

  /** Test helpers, not counted. */
  keys(prefix = ''): string[] {
    return [...this.store.keys()].filter((k) => k.startsWith(prefix)).sort();
  }

  text(key: string): string | undefined {
    const value = this.store.get(key);
    return value === undefined ? undefined : new TextDecoder().decode(value);
  }

  bytes(key: string): Uint8Array | undefined {
    return this.store.get(key);
  }

  contentType(key: string): string | undefined {
    return this.metadata.get(key)?.contentType;
  }

  totalCalls(): number {
    return Object.values(this.calls).reduce((a, b) => a + b, 0);
  }

  resetCalls(): void {
    for (const k of Object.keys(this.calls) as (keyof MemoryR2['calls'])[]) this.calls[k] = 0;
  }
}
