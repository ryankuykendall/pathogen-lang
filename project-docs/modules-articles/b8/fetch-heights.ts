/**
 * B8: ask the US Geological Survey how high the ground is at every place of the walk.
 *
 *   npx tsx project-docs/modules-articles/b8/fetch-heights.ts
 *
 * Source: the 3D Elevation Program's bare-earth elevation service of The National Map,
 *   https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer
 *   (its `getSamples`, for many places in one request; heights in metres, the place
 *   between the grid's cells worked out from the four round it). The service describes
 *   itself as "The USGS 3D Elevation Program (3DEP) Bare Earth DEM Dynamic service".
 *   "USGS-authored or produced data and information are considered to be in the U.S.
 *   Public Domain." (usgs.gov/information-policies-and-instructions/copyrights-and-credits)
 *   Credit: U.S. Geological Survey.
 *
 * The first try asked the Elevation Point Query Service (epqs.nationalmap.gov) one place
 * at a time; it answered about four a minute. The two services agree: for five places
 * asked of both, the answers were within 6 cm (1036.017 and 1036.032 m at the start).
 *
 * Every answer is saved as sent in source/usgs-heights.json, keyed by the place.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const LINE = join(HERE, 'source', 'osm-route-line.json');
const SAVED = join(HERE, 'source', 'usgs-heights.json');
const SERVICE = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer';
const AT_A_TIME = 200;

type Place = [number, number];
interface Answer {
  metres: number;
  rasterId: number;
  resolution: number;
}

const places: Place[] = JSON.parse(readFileSync(LINE, 'utf8')).places;
const keyOf = (place: Place): string => `${place[0]},${place[1]}`;
const heights: Record<string, Answer> = {};

const info = await (await fetch(`${SERVICE}?f=pjson`, { headers: { 'User-Agent': 'trail-data-reader' } })).json();

for (let from = 0; from < places.length; from += AT_A_TIME) {
  const some = places.slice(from, from + AT_A_TIME);
  const body = new URLSearchParams({
    geometry: JSON.stringify({ points: some, spatialReference: { wkid: 4326 } }),
    geometryType: 'esriGeometryMultipoint',
    returnFirstValueOnly: 'true',
    interpolation: 'RSP_BilinearInterpolation',
    f: 'json',
  });
  const response = await fetch(`${SERVICE}/getSamples`, {
    method: 'POST',
    headers: { 'User-Agent': 'trail-data-reader', 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  const answer = await response.json();
  if (!Array.isArray(answer.samples)) throw new Error(`no samples in ${JSON.stringify(answer).slice(0, 300)}`);
  for (const sample of answer.samples) {
    const place = some[sample.locationId];
    const metres = Number(sample.value);
    if (!place || !Number.isFinite(metres)) throw new Error(`no height in ${JSON.stringify(sample)}`);
    heights[keyOf(place)] = { metres, rasterId: sample.rasterId, resolution: sample.resolution };
  }
  console.log(`${Math.min(from + AT_A_TIME, places.length)} of ${places.length} asked for`);
}

const missing = places.filter((place) => !(keyOf(place) in heights));
if (missing.length > 0) throw new Error(`${missing.length} places got no height, the first ${keyOf(missing[0])}`);
writeFileSync(
  SAVED,
  JSON.stringify(
    {
      note:
        'Heights of the ground, in metres, at the places of osm-route-line.json, as the USGS 3DEPElevation image service answered getSamples (bilinear interpolation, wkid 4326). Public domain; credit: U.S. Geological Survey. Keyed by "longitude,latitude".',
      service: SERVICE,
      serviceSays: { name: info.name, copyrightText: info.copyrightText, description: String(info.description ?? '').slice(0, 300) },
      heights,
    },
    null,
    1,
  ) + '\n',
);
const all = places.map((place) => heights[keyOf(place)].metres);
console.log(
  `saved ${Object.keys(heights).length} heights. Lowest ${Math.min(...all).toFixed(1)} m, highest ${Math.max(...all).toFixed(1)} m; start ${all[0].toFixed(1)} m, finish ${all[all.length - 1].toFixed(1)} m`,
);
