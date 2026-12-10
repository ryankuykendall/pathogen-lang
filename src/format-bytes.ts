/**
 * A byte count as people read it: `842 B`, `9.6 KB`, `128 KB`, `1.2 MB`.
 * 1000-based, so the number matches what Finder and Explorer report. One
 * decimal below 10 units, whole numbers above, a trailing `.0` dropped; ''
 * for a negative or non-finite count.
 *
 * The editors' completion detail uses it (`font file · 139 KB`, in VS Code
 * and the playground alike). The playground's own copy
 * (playground/utils/format-bytes.ts, which can't import this file) is held to
 * the same answers by tests/format-bytes-parity.test.ts.
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1000) return `${Math.round(bytes)} B`;
  // 999,500 and up would round to "1000 KB": megabytes instead.
  const useMb = bytes >= 999_500;
  const value = useMb ? bytes / 1_000_000 : bytes / 1000;
  const unit = useMb ? 'MB' : 'KB';
  const text = value < 9.95 ? value.toFixed(1).replace(/\.0$/, '') : String(Math.round(value));
  return `${text} ${unit}`;
}

/**
 * A text's length in UTF-8 bytes, as a file on disk or the server counts it,
 * without encoding it. The playground's own copy (playground/utils/format-bytes.ts,
 * which keeps a long text's count) is held to the same answers by
 * tests/format-bytes-parity.test.ts.
 */
export function utf8Length(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i++) {
    const unit = text.charCodeAt(i);
    if (unit < 0x80) bytes += 1;
    else if (unit < 0x800) bytes += 2;
    else if (unit >= 0xd800 && unit <= 0xdbff && (text.charCodeAt(i + 1) & 0xfc00) === 0xdc00) {
      // A surrogate pair: one character of four bytes.
      bytes += 4;
      i++;
    } else bytes += 3;
  }
  return bytes;
}
