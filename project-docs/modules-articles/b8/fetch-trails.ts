/**
 * B8: take the three trails of the Enchantments route from the US Forest Service's
 * trails layer, as published, and say what is in them.
 *
 *   npx tsx project-docs/modules-articles/b8/fetch-trails.ts          fetch, save, report
 *   npx tsx project-docs/modules-articles/b8/fetch-trails.ts --saved  report on the saved file
 *
 * Source: "National Forest System Trails (Feature Layer)", USDA Forest Service,
 *   https://catalog.data.gov/dataset/national-forest-system-trails-feature-layer
 *   licence, as that record states it: CC0 1.0; "As a work of the United States
 *   Government, these data are within the public domain of the United States."
 * Service: the ArcGIS REST address the record lists (LAYER below).
 *
 * The answer is saved untouched in source/usfs-trails-enchantments.geojson, so that
 * every later step starts from what the service sent on the day it was asked.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SAVED = join(HERE, 'source', 'usfs-trails-enchantments.geojson');

const LAYER =
  'https://apps.fs.usda.gov/arcx/rest/services/EDW/EDW_TrailNFSPublish_01/MapServer/0';

/** Wenatchee River Ranger District's three trails, by the layer's own numbers. */
const WHERE = "admin_org = '061707' AND trail_no IN ('1553', '1599', '1599.1')";

type Place = [number, number];

const EARTH_RADIUS_M = 6371008.8;
const METRES_PER_MILE = 1609.344;

function metresBetween(a: Place, b: Place): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLon = (b[0] - a[0]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

function lengthOf(line: Place[]): number {
  let total = 0;
  for (let i = 1; i < line.length; i++) total += metresBetween(line[i - 1], line[i]);
  return total;
}

function nearest(line: Place[], to: Place): { index: number; metres: number } {
  let best = { index: -1, metres: Infinity };
  line.forEach((place, index) => {
    const metres = metresBetween(place, to);
    if (metres < best.metres) best = { index, metres };
  });
  return best;
}

async function fetchText(): Promise<string> {
  const params = new URLSearchParams({
    where: WHERE,
    outFields: 'trail_name,trail_no,trail_cn,bmp,emp,segment_length,gis_miles,admin_org',
    outSR: '4326',
    returnGeometry: 'true',
    f: 'geojson',
  });
  const response = await fetch(`${LAYER}/query?${params}`, {
    headers: { 'User-Agent': 'trail-data-reader' },
  });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  return response.text();
}

function show(place: Place): string {
  return `${place[1].toFixed(5)} N, ${(-place[0]).toFixed(5)} W`;
}

function report(text: string): void {
  const data = JSON.parse(text);
  console.log(`bytes: ${text.length}; features: ${data.features.length}`);
  const lines: { name: string; line: Place[] }[] = [];
  for (const feature of data.features) {
    const p = feature.properties;
    const g = feature.geometry;
    const parts: number[][][] = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
    const dims = new Set(parts.flat().map((c) => c.length));
    console.log(
      `\n${p.trail_name} #${p.trail_no}: ${g.type}, ${parts.length} part(s), ` +
        `${parts.flat().length} points, ${[...dims].join('/')} numbers a point`,
    );
    console.log(
      `  the layer says: mile ${p.bmp} to ${p.emp}, segment_length ${p.segment_length}, gis_miles ${p.gis_miles}`,
    );
    parts.forEach((part, index) => {
      const line = part.map((c) => [c[0], c[1]] as Place);
      const miles = lengthOf(line) / METRES_PER_MILE;
      console.log(
        `  part ${index}: ${line.length} points, ${miles.toFixed(3)} miles by the points; ` +
          `from ${show(line[0])} to ${show(line[line.length - 1])}`,
      );
      lines.push({ name: `${p.trail_name}${parts.length > 1 ? ` part ${index}` : ''}`, line });
    });
  }
  console.log('\nHow the pieces meet (metres from each end to the nearest point of each other piece):');
  for (const a of lines) {
    for (const b of lines) {
      if (a === b) continue;
      for (const [label, end] of [
        ['start', a.line[0]],
        ['end', a.line[a.line.length - 1]],
      ] as const) {
        const hit = nearest(b.line, end);
        const along = lengthOf(b.line.slice(0, hit.index + 1)) / METRES_PER_MILE;
        console.log(
          `  ${a.name} ${label} -> ${b.name}: ${hit.metres.toFixed(1)} m, at point ${hit.index} of ${b.line.length} (${along.toFixed(3)} miles along)`,
        );
      }
    }
  }
}

const useSaved = process.argv.includes('--saved');
let text: string;
if (useSaved) {
  text = readFileSync(SAVED, 'utf8');
} else {
  text = await fetchText();
  mkdirSync(dirname(SAVED), { recursive: true });
  writeFileSync(SAVED, text);
  console.log(`saved ${SAVED}`);
}
report(text);
