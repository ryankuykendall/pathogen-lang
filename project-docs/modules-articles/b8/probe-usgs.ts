/**
 * B8: does the US Geological Survey's trails layer hold the parts of the Enchantments
 * route that the Forest Service's layer leaves out (the first mile of the Snow Lakes
 * Trail, and the way from Colchuck Lake over Aasgard Pass)?
 *
 *   npx tsx project-docs/modules-articles/b8/probe-usgs.ts layers
 *   npx tsx project-docs/modules-articles/b8/probe-usgs.ts trails <layer id>
 *
 * Reads only. `trails` saves the answer in source/usgs-trails-enchantments.geojson.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SERVICE = 'https://carto.nationalmap.gov/arcgis/rest/services/transportation/MapServer';

/** West, south, east, north: from the Stuart Lake trailhead to the Snow Lakes one. */
const BOX = '-120.845,47.470,-120.700,47.550';

type Place = [number, number];

function metresBetween(a: Place, b: Place): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLon = (b[0] - a[0]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
}

async function get(url: string): Promise<Response> {
  const response = await fetch(url, { headers: { 'User-Agent': 'trail-data-reader' } });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url}`);
  return response;
}

async function layers(): Promise<void> {
  const service = await (await get(`${SERVICE}?f=pjson`)).json();
  console.log('service description:', String(service.serviceDescription ?? '').slice(0, 400));
  console.log('copyrightText:', service.copyrightText);
  for (const layer of service.layers ?? []) console.log(`  ${layer.id}: ${layer.name}`);
}

async function trails(id: string): Promise<void> {
  const meta = await (await get(`${SERVICE}/${id}?f=pjson`)).json();
  console.log('layer:', meta.name, '|', meta.geometryType);
  console.log('copyrightText:', meta.copyrightText);
  console.log('fields:', (meta.fields ?? []).map((f: any) => f.name).join(', '));
  const params = new URLSearchParams({
    geometry: BOX,
    geometryType: 'esriGeometryEnvelope',
    inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
    outFields: '*',
    outSR: '4326',
    returnGeometry: 'true',
    f: 'geojson',
  });
  const text = await (await get(`${SERVICE}/${id}/query?${params}`)).text();
  const saved = join(HERE, 'source', 'usgs-trails-enchantments.geojson');
  mkdirSync(dirname(saved), { recursive: true });
  writeFileSync(saved, text);
  const data = JSON.parse(text);
  if (data.error) {
    console.log('error:', JSON.stringify(data.error));
    return;
  }
  console.log(`bytes: ${text.length}; features: ${data.features.length}; saved ${saved}`);
  for (const feature of data.features) {
    const p = feature.properties;
    const g = feature.geometry;
    const parts: number[][][] = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
    const kept: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(p)) {
      if (value !== null && value !== '' && value !== ' ' && !/^(shape|globalid|permanent)/i.test(key)) {
        kept[key] = value;
      }
    }
    let metres = 0;
    let points = 0;
    for (const part of parts) {
      points += part.length;
      for (let i = 1; i < part.length; i++) {
        metres += metresBetween(part[i - 1] as Place, part[i] as Place);
      }
    }
    const first = parts[0][0];
    const lastPart = parts[parts.length - 1];
    const last = lastPart[lastPart.length - 1];
    console.log(
      `\n${(metres / 1609.344).toFixed(3)} miles, ${points} points, ${parts.length} part(s), ` +
        `from ${first[1].toFixed(5)} N ${(-first[0]).toFixed(5)} W to ${last[1].toFixed(5)} N ${(-last[0]).toFixed(5)} W`,
    );
    console.log('  ' + JSON.stringify(kept));
  }
}

const [mode, id] = process.argv.slice(2);
if (mode === 'layers') await layers();
else if (mode === 'trails' && id) await trails(id);
else console.log('usage: probe-usgs.ts layers | trails <layer id>');
