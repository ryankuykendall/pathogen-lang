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
