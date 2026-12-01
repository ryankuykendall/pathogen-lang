// Font files, build step 4f (note 109, "The gates"): the large test fonts.
// Raleway Bold with a table of its own that no tool reads (`zPAD`, about
// 19 MB of seeded noise, so it doesn't compress), under the 20 MiB a font
// file may be: it parses as Raleway Bold. And its WOFF2 form, through the
// project's own encoder (woff2-encoder). Written to tmp/fonts/step4f/fonts/,
// never committed.
//
//   npx tsx project-docs/modules/verify/fonts/step4f/make-test-fonts.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { compress } from 'woff2-encoder';

const ROOT = process.cwd();
const OUT = join(ROOT, 'tmp', 'fonts', 'step4f', 'fonts');
const TARGET = Math.floor(19.5 * 1024 * 1024);

const source = new Uint8Array(readFileSync(join(ROOT, 'fonts', 'Raleway', 'Raleway-Bold.ttf')));
const view = new DataView(source.buffer, source.byteOffset, source.byteLength);
const numTables = view.getUint16(4);
const tables = Array.from({ length: numTables }, (_, i) => {
  const at = 12 + i * 16;
  const offset = view.getUint32(at + 8);
  const length = view.getUint32(at + 12);
  return { tag: view.getUint32(at), bytes: source.slice(offset, offset + length) };
});

// The pad: seeded noise (xorshift32), so every run makes the same font.
const padTag = 0x7a504144; // 'zPAD': lower-case first, sorts after every table Raleway has
const existing = tables.reduce((n, t) => n + ((t.bytes.length + 3) & ~3), 0);
const padLength = TARGET - (12 + (numTables + 1) * 16) - existing;
const pad = new Uint8Array(padLength);
let seed = 0x9e3779b9;
for (let i = 0; i < padLength; i++) {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  pad[i] = seed & 0xff;
}
tables.push({ tag: padTag, bytes: pad });
tables.sort((a, b) => a.tag - b.tag);

const checksum = (bytes: Uint8Array): number => {
  let sum = 0;
  const padded = new Uint8Array((bytes.length + 3) & ~3);
  padded.set(bytes);
  const words = new DataView(padded.buffer);
  for (let i = 0; i < padded.length; i += 4) sum = (sum + words.getUint32(i)) >>> 0;
  return sum;
};

const HEAD = 0x68656164; // 'head'
const head = tables.find((t) => t.tag === HEAD)!;
new DataView(head.bytes.buffer, head.bytes.byteOffset, head.bytes.byteLength).setUint32(8, 0); // checkSumAdjustment

const count = tables.length;
const entrySelector = Math.floor(Math.log2(count));
const searchRange = 2 ** entrySelector * 16;
let size = 12 + count * 16;
for (const t of tables) size += (t.bytes.length + 3) & ~3;
const out = new Uint8Array(size);
const dv = new DataView(out.buffer);
dv.setUint32(0, view.getUint32(0));
dv.setUint16(4, count);
dv.setUint16(6, searchRange);
dv.setUint16(8, entrySelector);
dv.setUint16(10, count * 16 - searchRange);
let offset = 12 + count * 16;
tables.forEach((t, i) => {
  const at = 12 + i * 16;
  dv.setUint32(at, t.tag);
  dv.setUint32(at + 4, checksum(t.bytes));
  dv.setUint32(at + 8, offset);
  dv.setUint32(at + 12, t.bytes.length);
  out.set(t.bytes, offset);
  offset += (t.bytes.length + 3) & ~3;
});
const headAt =
  12 + count * 16 + tables.slice(0, tables.indexOf(head)).reduce((n, t) => n + ((t.bytes.length + 3) & ~3), 0);
dv.setUint32(headAt + 8, (0xb1b0afba - checksum(out)) >>> 0);

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'Raleway-Big.ttf'), out);
const woff2 = await compress(out);
writeFileSync(join(OUT, 'Raleway-Big.woff2'), woff2);
console.log(`Raleway-Big.ttf ${out.length} bytes; Raleway-Big.woff2 ${woff2.length} bytes`);
