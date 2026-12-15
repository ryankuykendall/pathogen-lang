// The star table of "The Table Says Where", from its source.
//
//   npx tsx project-docs/modules-articles/a3/star-data.ts            check: exit 1 if a file or the post differs
//   npx tsx project-docs/modules-articles/a3/star-data.ts --write    rewrite the rows that differ
//
// The source is the Bright Star Catalogue, 5th Revised Edition (Hoffleit and Warren,
// 1991), VizieR catalogue V/50. The rows below are that catalogue's, as printed, read
// on 2026-12-13 from VizieR's mirror at the Center for Astrophysics:
//
//   https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=V/50/catalog
//     &-out=HR,Name,HD,RAJ2000,DEJ2000,Vmag,SpType&-out.max=50
//     &HD=39801,34085,35468,36486,37128,37742,38771,36861,37043,48915,61421,29139
//
// The catalogue has no proper names: `name` is the star's common name, matched to the
// catalogue's row by its HD number and its Bayer name (the comment on each row).
//
// What the table holds is worked out from the printed values here, in whole numbers
// so that a half rounds the same way everywhere:
//   ra    right ascension, hours to 3 places   (h + m/60 + s/3600)
//   dec   declination, degrees to 2 places     (d + m/60 + s/3600, the sign kept)
//   mag   the V magnitude, as printed
//   class the first letter of the spectral type
//
// For a double star the catalogue gives the brighter star's magnitude, not the pair's
// together: Alnitak is 2.05 here and Meissa 3.54, where a table of combined
// magnitudes has 1.77 and 3.33.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { formatJsonValue } from '../../../scripts/lib/format-json';

interface CatalogueRow {
  name: string;
  hd: number;
  /** J2000 right ascension as printed: hours, minutes, seconds. */
  ra: [number, number, number];
  /** J2000 declination as printed: sign, degrees, minutes, seconds. */
  dec: ['+' | '-', number, number, number];
  vmag: string;
  spType: string;
}

// In the order the samples' tables have them.
const CATALOGUE: CatalogueRow[] = [
  { name: 'Betelgeuse', hd: 39801, ra: [5, 55, 10.3], dec: ['+', 7, 24, 25], vmag: '0.50', spType: 'M1-2Ia-Iab' }, // HR 2061, 58 Alp Ori
  { name: 'Rigel', hd: 34085, ra: [5, 14, 32.3], dec: ['-', 8, 12, 6], vmag: '0.12', spType: 'B8Ia:' }, // HR 1713, 19 Bet Ori
  { name: 'Bellatrix', hd: 35468, ra: [5, 25, 7.9], dec: ['+', 6, 20, 59], vmag: '1.64', spType: 'B2III' }, // HR 1790, 24 Gam Ori
  { name: 'Mintaka', hd: 36486, ra: [5, 32, 0.4], dec: ['-', 0, 17, 57], vmag: '2.23', spType: 'O9.5II' }, // HR 1852, 34 Del Ori
  { name: 'Alnilam', hd: 37128, ra: [5, 36, 12.8], dec: ['-', 1, 12, 7], vmag: '1.70', spType: 'B0Ia' }, // HR 1903, 46 Eps Ori
  { name: 'Alnitak', hd: 37742, ra: [5, 40, 45.5], dec: ['-', 1, 56, 34], vmag: '2.05', spType: 'O9.7Ib' }, // HR 1948, 50 Zet Ori
  { name: 'Saiph', hd: 38771, ra: [5, 47, 45.4], dec: ['-', 9, 40, 11], vmag: '2.06', spType: 'B0.5Ia' }, // HR 2004, 53 Kap Ori
  { name: 'Meissa', hd: 36861, ra: [5, 35, 8.3], dec: ['+', 9, 56, 3], vmag: '3.54', spType: 'O8III((f))' }, // HR 1879, 39 Lam Ori
  { name: 'Hatysa', hd: 37043, ra: [5, 35, 26.0], dec: ['-', 5, 54, 36], vmag: '2.77', spType: 'O9III' }, // HR 1899, 44 Iot Ori
  { name: 'Sirius', hd: 48915, ra: [6, 45, 8.9], dec: ['-', 16, 42, 58], vmag: '-1.46', spType: 'A1Vm' }, // HR 2491, 9 Alp CMa
  { name: 'Procyon', hd: 61421, ra: [7, 39, 18.1], dec: ['+', 5, 13, 30], vmag: '0.38', spType: 'F5IV-V' }, // HR 2943, 10 Alp CMi
  { name: 'Aldebaran', hd: 29139, ra: [4, 35, 55.2], dec: ['+', 16, 30, 33], vmag: '0.85', spType: 'K5+III' }, // HR 1457, 87 Alp Tau
];

// The row the post gives a reader to add. No sample's table has it. Read from the
// same catalogue on 2026-12-14 (the same address, with HD=47105).
const TO_ADD: CatalogueRow = { name: 'Alhena', hd: 47105, ra: [6, 37, 42.7], dec: ['+', 16, 23, 57], vmag: '1.93', spType: 'A0IV' }; // HR 2421, 24 Gam Gem

interface Row {
  name: string;
  ra: string;
  dec: string;
  mag: string;
  class: string;
  hd: string;
}

function rowOf(star: CatalogueRow): Row {
  // Tenths of a second of time, a whole number; 36,000 of them to the hour.
  const tenths = (star.ra[0] * 3600 + star.ra[1] * 60) * 10 + Math.round(star.ra[2] * 10);
  const thousandths = Math.floor((tenths * 1000 + 18000) / 36000);
  // Seconds of arc, a whole number; 3,600 to the degree.
  const arcsec = star.dec[1] * 3600 + star.dec[2] * 60 + star.dec[3];
  const hundredths = Math.floor((arcsec * 100 + 1800) / 3600);
  return {
    name: star.name,
    ra: (thousandths / 1000).toFixed(3),
    dec: (star.dec[0] === '-' && hundredths > 0 ? '-' : '') + (hundredths / 100).toFixed(2),
    mag: star.vmag,
    class: star.spType[0],
    hd: String(star.hd),
  };
}

const ROWS = new Map(CATALOGUE.map((star) => [star.name, rowOf(star)]));
const WRITE = process.argv.includes('--write');
// Run from the repository's root, as every script here is.
const ROOT = process.cwd();
const BLOG = join(ROOT, 'website', 'blog');
let differs = 0;

function settle(path: string, was: string, now: string): void {
  if (was === now) {
    console.log(`  same       ${path}`);
    return;
  }
  differs++;
  if (WRITE) writeFileSync(join(ROOT, path), now, 'utf8');
  console.log(`  ${WRITE ? 'rewritten ' : 'DIFFERS   '} ${path}`);
}

/** A CSV line whose first cell is a star's name, with the catalogue's values in its other cells. */
function csvLine(line: string): string {
  const cells = line.split(',');
  const row = ROWS.get(cells[0]);
  if (!row || cells.length < 4) return line;
  return [row.name, row.ra, row.dec, row.mag, row.class, row.hd].slice(0, cells.length).join(',');
}

console.log('The table, from the catalogue:');
console.log('name,ra,dec,mag,class,hd');
for (const row of ROWS.values()) console.log([row.name, row.ra, row.dec, row.mag, row.class, row.hd].join(','));
console.log('');

// The CSV files: every row that names a star of the catalogue.
for (const sample of ['02-csv', '03-figure', '04-chart']) {
  const path = `website/blog/samples/post60/${sample}/data/stars.csv`;
  const was = readFileSync(join(ROOT, path), 'utf8');
  const names = was.split('\n').slice(1).filter(Boolean).map((line) => line.split(',')[0]);
  const strangers = names.filter((name) => !ROWS.has(name));
  if (strangers.length > 0) throw new Error(`${path}: no catalogue row here for ${strangers.join(', ')}`);
  settle(path, was, was.split('\n').map(csvLine).join('\n'));
}

// The JSON file: the same stars it has now, four keys each.
{
  const path = 'website/blog/samples/post60/01-json/data/stars.json';
  const was = readFileSync(join(ROOT, path), 'utf8');
  const stars = (JSON.parse(was) as { name: string }[]).map(({ name }) => {
    const row = ROWS.get(name);
    if (!row) throw new Error(`${path}: no catalogue row here for ${name}`);
    return { name, ra: Number(row.ra), dec: Number(row.dec), mag: Number(row.mag) };
  });
  settle(path, was, formatJsonValue(stars) + '\n');
}

// The post: the stars typed into a program, and each CSV row it shows.
{
  const path = 'website/blog/the-table-says-where.md';
  const was = readFileSync(join(BLOG, 'the-table-says-where.md'), 'utf8');
  const now = was
    .split('\n')
    .map((line) => {
      const typed = /^(\s*)\{ name: "([^"]+)", ra: [-\d.]+, dec: [-\d.]+, mag: [-\d.]+ \},$/.exec(line);
      if (typed && ROWS.has(typed[2])) {
        const row = ROWS.get(typed[2])!;
        return `${typed[1]}{ name: "${row.name}", ra: ${Number(row.ra)}, dec: ${Number(row.dec)}, mag: ${Number(row.mag)} },`;
      }
      return /^[A-Z][a-z]+,[-\d.]+,[-\d.]+,[-\d.]+/.test(line) ? csvLine(line) : line;
    })
    .join('\n');
  settle(path, was, now);

  // The row to add is in a sentence, so it is checked and not rewritten.
  const extra = rowOf(TO_ADD);
  const line = [extra.name, extra.ra, extra.dec, extra.mag, extra.class, extra.hd].join(',');
  if (!now.includes(`\`${line}\``)) throw new Error(`${path}: the row to add should read ${line}`);
  console.log(`  same       the row the post gives to add: ${line}`);
}

if (differs > 0 && !WRITE) {
  console.log(`\n${differs} differ from the catalogue. Run again with --write.`);
  process.exit(1);
}
console.log(WRITE && differs > 0 ? `\n${differs} rewritten.` : '\nall match the catalogue');
