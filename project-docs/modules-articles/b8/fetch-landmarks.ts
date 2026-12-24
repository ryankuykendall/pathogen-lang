/**
 * B8: the named places beside the walk, from OpenStreetMap, for the print's profile to
 * name its high and low points.
 *
 *   npx tsx project-docs/modules-articles/b8/fetch-landmarks.ts
 *
 * (c) OpenStreetMap contributors, ODbL 1.0 (see build-data.ts). Every named pass,
 * saddle, peak and water in the walk's box is asked for, with the middle of each. The
 * answer is saved as sent in source/osm-landmarks.json; build-data.ts chooses from it.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SAVED = join(HERE, 'source', 'osm-landmarks.json');

const BOX = '47.470,-120.845,47.552,-120.700';
const QUERY = `[out:json][timeout:60];
(
  node["natural"~"^(peak|saddle)$"]["name"](${BOX});
  node["mountain_pass"="yes"]["name"](${BOX});
  nwr["natural"="water"]["name"](${BOX});
);
out tags center;`;

const response = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: { 'User-Agent': 'trail-data-reader', 'Content-Type': 'application/x-www-form-urlencoded' },
  body: 'data=' + encodeURIComponent(QUERY),
});
if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
const text = await response.text();
const data = JSON.parse(text);
mkdirSync(dirname(SAVED), { recursive: true });
writeFileSync(SAVED, JSON.stringify({ query: QUERY, timestamp_osm_base: data.osm3s.timestamp_osm_base, elements: data.elements }, null, 1) + '\n');
console.log(`saved ${data.elements.length} named places, taken ${data.osm3s.timestamp_osm_base}`);
for (const element of data.elements) {
  const tags = element.tags ?? {};
  if (tags.natural === 'water') console.log(`  water (${element.type}): ${tags.name}${tags.ele ? `, ${tags.ele} m` : ''}`);
}
