/**
 * B8: look at the US Forest Service's trails layer before anything is taken from it.
 *
 *   npx tsx project-docs/modules-articles/b8/probe-trails.ts meta
 *   npx tsx project-docs/modules-articles/b8/probe-trails.ts query "TRAIL_NAME LIKE '%SNOW LAKE%'"
 *
 * Reads only. Prints what the service answers; saves nothing.
 */

export const LAYER =
  'https://apps.fs.usda.gov/arcx/rest/services/EDW/EDW_TrailNFSPublish_01/MapServer/0';

async function getJson(url: string): Promise<any> {
  const response = await fetch(url, { headers: { 'User-Agent': 'trail-data-reader' } });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url}`);
  return response.json();
}

async function meta(): Promise<void> {
  const layer = await getJson(`${LAYER}?f=pjson`);
  console.log('name:', layer.name);
  console.log('type:', layer.type, '| geometry:', layer.geometryType);
  console.log('description:', String(layer.description ?? '').slice(0, 900));
  console.log('copyrightText:', layer.copyrightText);
  console.log('maxRecordCount:', layer.maxRecordCount);
  console.log('supportedQueryFormats:', layer.supportedQueryFormats);
  console.log('hasZ:', layer.hasZ, '| hasM:', layer.hasM);
  console.log('spatial reference:', JSON.stringify(layer.extent?.spatialReference));
  console.log('fields:');
  for (const field of layer.fields ?? []) {
    console.log(`  ${field.name} (${field.type}) ${field.alias ?? ''}`);
  }
}

async function query(where: string): Promise<void> {
  const params = new URLSearchParams({
    where,
    outFields:
      'objectid,trail_name,trail_no,trail_cn,bmp,emp,segment_length,gis_miles,admin_org,managing_org,attributesubset,special_mgmt_area,trail_class',
    orderByFields: 'trail_no,bmp',
    returnGeometry: 'false',
    f: 'json',
  });
  const answer = await getJson(`${LAYER}/query?${params}`);
  if (answer.error) {
    console.log('error:', JSON.stringify(answer.error));
    return;
  }
  const features: any[] = answer.features ?? [];
  console.log(`${features.length} features for: ${where}`);
  for (const feature of features) {
    const row = feature.attributes;
    const kept: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(row)) {
      if (value !== null && value !== '' && value !== 'N/A') kept[key] = value;
    }
    console.log(JSON.stringify(kept));
  }
}

const [mode, where] = process.argv.slice(2);
if (mode === 'meta') await meta();
else if (mode === 'query' && where) await query(where);
else console.log('usage: probe-trails.ts meta | query "<where>"');
