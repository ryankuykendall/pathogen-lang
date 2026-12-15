// Builds the three data files of post A4's samples (website/blog/samples/post61/),
// and says where each came from.
//
//   1. data/iceland.geojson   Iceland's main island, taken out of Natural Earth's
//      1:50m countries as world-atlas publishes them (TopoJSON), and written as the
//      GeoJSON a mapping tool would save: a FeatureCollection whose first feature is
//      the coast. Six towns are added as points; their positions are typed in below.
//   2. data/countries.topojson   world-atlas's countries-110m.json, byte for byte.
//   3. data/bird-base.fold    The crease pattern of the bird base, the base every
//      paper crane is folded from, worked out below on a unit square. FOLD 1.1.
//
// world-atlas 2.0.2 (https://github.com/topojson/world-atlas, ISC licence, © Michael
// Bostock; its licence travels with the samples as data/LICENSE-world-atlas.txt) is
// made from Natural Earth (https://www.naturalearthdata.com), which is in the public
// domain. Unpack the npm package somewhere and pass its folder:
//
//   npx tsx project-docs/modules-articles/a4/build-data.ts tmp/modules-articles/a4/world-atlas/package

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { formatJsonValue } from '../../../scripts/lib/format-json';

const ROOT = process.cwd();
const ATLAS = process.argv[2];
if (!ATLAS) throw new Error('pass the folder of the unpacked world-atlas package');
const POST = join(ROOT, 'website', 'blog', 'samples', 'post61');

// --- TopoJSON, read as the format says -------------------------------------------

interface Topology {
  transform: { scale: [number, number]; translate: [number, number] };
  arcs: number[][][];
  objects: Record<string, { geometries: Geometry[] }>;
}
interface Geometry {
  type: 'Polygon' | 'MultiPolygon';
  arcs: number[][] | number[][][];
  properties: { name: string };
}

/** An arc's points, as longitude and latitude: each point is a step from the last, in the file's whole numbers. */
function arcPoints(topology: Topology, index: number): [number, number][] {
  const { scale, translate } = topology.transform;
  const arc = topology.arcs[index < 0 ? -index - 1 : index];
  let x = 0;
  let y = 0;
  const points = arc.map(([dx, dy]): [number, number] => {
    x += dx;
    y += dy;
    return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
  });
  // A negative index is the arc walked backwards.
  return index < 0 ? points.reverse() : points;
}

/** A ring: its arcs end to end. Each arc starts where the last one ended, so that point is taken once. */
function ring(topology: Topology, arcs: number[]): [number, number][] {
  const out: [number, number][] = [];
  for (const index of arcs) {
    const points = arcPoints(topology, index);
    out.push(...(out.length > 0 ? points.slice(1) : points));
  }
  return out;
}

// --- 1. Iceland, as GeoJSON --------------------------------------------------------

const fifty = JSON.parse(readFileSync(join(ATLAS, 'countries-50m.json'), 'utf8')) as Topology;
const iceland = fifty.objects.countries.geometries.find((g) => g.properties.name === 'Iceland');
if (!iceland) throw new Error('no Iceland in countries-50m.json');
const polygons = (iceland.type === 'Polygon' ? [iceland.arcs] : iceland.arcs) as number[][][];
// The main island: the polygon whose outer ring has the most points.
const outer = polygons.map((polygon) => ring(fifty, polygon[0])).sort((a, b) => b.length - a.length)[0];
const rounded = outer.map(([lon, lat]) => [Number(lon.toFixed(3)), Number(lat.toFixed(3))]);

// Each town's position is the one its English Wikipedia article prints (read
// 2026-12-14; the printed value is in the comment), to two places.
const TOWNS: [string, number, number][] = [
  ['Reykjavík', -21.94, 64.15], // 64°08′45″N 21°56′33″W
  ['Akureyri', -18.1, 65.68], // 65°41′N 18°06′W
  ['Ísafjörður', -23.13, 66.08], // 66°04′33″N 23°07′36″W
  ['Egilsstaðir', -14.38, 65.28], // 65°17′N 14°23′W
  ['Höfn', -15.21, 64.25], // 64°15′14″N 15°12′43″W
  ['Vík', -19.01, 63.42], // 63°25′10″N 19°00′35″W (Vík í Mýrdal)
];

const coast = {
  type: 'Feature',
  properties: { name: 'Iceland', kind: 'coast' },
  geometry: { type: 'Polygon', coordinates: [rounded] },
};
const towns = TOWNS.map(([name, lon, lat]) => ({
  type: 'Feature',
  properties: { name, kind: 'town' },
  geometry: { type: 'Point', coordinates: [lon, lat] },
}));

/** GeoJSON as the blog writes JSON (scripts/lib/format-json.ts): indented, a place to a line. */
const featureCollection = (features: unknown[]): string => formatJsonValue({ type: 'FeatureCollection', features }) + '\n';

for (const [folder, features] of [
  ['01-coast', [coast]],
  ['02-places', [coast, ...towns]],
] as const) {
  mkdirSync(join(POST, folder, 'data'), { recursive: true });
  writeFileSync(join(POST, folder, 'data', 'iceland.geojson'), featureCollection([...features]));
}
const lons = rounded.map((p) => p[0]);
const lats = rounded.map((p) => p[1]);
console.log(
  `iceland.geojson: ${rounded.length} points, longitude ${Math.min(...lons)} to ${Math.max(...lons)}, latitude ${Math.min(...lats)} to ${Math.max(...lats)}`,
);

// --- 2. The world, as it is published ---------------------------------------------

mkdirSync(join(POST, '03-world', 'data'), { recursive: true });
copyFileSync(join(ATLAS, 'countries-110m.json'), join(POST, '03-world', 'data', 'countries.topojson'));
copyFileSync(join(ATLAS, 'LICENSE'), join(POST, '03-world', 'data', 'LICENSE-world-atlas.txt'));
const world = JSON.parse(readFileSync(join(ATLAS, 'countries-110m.json'), 'utf8')) as Topology;
const points = world.arcs.reduce((sum, arc) => sum + arc.length, 0);
console.log(
  `countries.topojson: ${world.objects.countries.geometries.length} countries, ${world.arcs.length} arcs, ${points} points, ${readFileSync(join(ATLAS, 'countries-110m.json')).byteLength} bytes`,
);

// --- 3. The bird base, as FOLD -----------------------------------------------------
//
// A unit square, seen from the coloured side, corners A (0,0), B (1,0), C (1,1), D (0,1),
// its middle O. The base is the preliminary base with a petal fold on the front flap
// (corner A) and on the back flap (corner C); B and D become the two lower points.
//
//   P  where the creases at 22.5 degrees from two neighbouring corners meet, on the line
//      from the middle of an edge to O: tan(22.5 deg) / 2 = 0.2071 in from the edge.
//   Q  where the petal fold's hinge crosses the diagonal from A (and from C).
//
// Folded: the four lines O to P (mountain), the diagonal B to D (valley), the eight
// lines from the corners to the P points (mountain), and the two hinges (valley).
// Creased while folding, and flat in the finished base: the diagonal A to C, and the
// four short lines from the middle of each edge to its P point.
// At each P and at O the folded creases meet Maekawa's rule (mountains and valleys
// differ by two) and Kawasaki's (alternate angles sum to 180 degrees); both are
// checked below, so a slip in this table stops the script.

const t = Math.tan(Math.PI / 8) / 2;
const V: Record<string, [number, number]> = {
  A: [0, 0],
  B: [1, 0],
  C: [1, 1],
  D: [0, 1],
  O: [0.5, 0.5],
  Mb: [0.5, 0],
  Mr: [1, 0.5],
  Mt: [0.5, 1],
  Ml: [0, 0.5],
  Pb: [0.5, t],
  Pr: [1 - t, 0.5],
  Pt: [0.5, 1 - t],
  Pl: [t, 0.5],
  Qa: [(0.5 + t) / 2, (0.5 + t) / 2],
  Qc: [1 - (0.5 + t) / 2, 1 - (0.5 + t) / 2],
};
type Fold = 'B' | 'M' | 'V' | 'F';
const E: [string, string, Fold][] = [
  // The paper's edge, in eight halves.
  ['A', 'Mb', 'B'], ['Mb', 'B', 'B'], ['B', 'Mr', 'B'], ['Mr', 'C', 'B'],
  ['C', 'Mt', 'B'], ['Mt', 'D', 'B'], ['D', 'Ml', 'B'], ['Ml', 'A', 'B'],
  // From the middle out to each P.
  ['O', 'Pb', 'M'], ['O', 'Pr', 'M'], ['O', 'Pt', 'M'], ['O', 'Pl', 'M'],
  // The diagonal between the two lower points.
  ['B', 'O', 'V'], ['O', 'D', 'V'],
  // From each corner to its two P points.
  ['A', 'Pb', 'M'], ['A', 'Pl', 'M'], ['B', 'Pb', 'M'], ['B', 'Pr', 'M'],
  ['C', 'Pr', 'M'], ['C', 'Pt', 'M'], ['D', 'Pt', 'M'], ['D', 'Pl', 'M'],
  // The two hinges, each through its Q.
  ['Pb', 'Qa', 'V'], ['Qa', 'Pl', 'V'], ['Pr', 'Qc', 'V'], ['Qc', 'Pt', 'V'],
  // Creased on the way, flat at the end.
  ['A', 'Qa', 'F'], ['Qa', 'O', 'F'], ['O', 'Qc', 'F'], ['Qc', 'C', 'F'],
  ['Mb', 'Pb', 'F'], ['Mr', 'Pr', 'F'], ['Mt', 'Pt', 'F'], ['Ml', 'Pl', 'F'],
];

// Maekawa and Kawasaki at every vertex inside the paper, over the creases that are folded.
for (const name of Object.keys(V)) {
  const [x, y] = V[name];
  if (x === 0 || x === 1 || y === 0 || y === 1) continue;
  const folded = E.filter(([a, b, f]) => (a === name || b === name) && (f === 'M' || f === 'V'));
  if (folded.length === 0) continue;
  const mountains = folded.filter(([, , f]) => f === 'M').length;
  const valleys = folded.length - mountains;
  const angles = folded
    .map(([a, b]) => {
      const [ox, oy] = V[a === name ? b : a];
      return Math.atan2(oy - y, ox - x);
    })
    .sort((p, q) => p - q);
  const sectors = angles.map((angle, i) => (i + 1 < angles.length ? angles[i + 1] - angle : angles[0] + 2 * Math.PI - angle));
  const alternate = sectors.filter((_, i) => i % 2 === 0).reduce((sum, s) => sum + s, 0);
  // A vertex a straight crease passes through, and nothing else, is fine as it is.
  const straight = folded.length === 2 && Math.abs(sectors[0] - Math.PI) < 1e-9 && mountains !== 1;
  if (!straight && (Math.abs(mountains - valleys) !== 2 || Math.abs(alternate - Math.PI) > 1e-9)) {
    throw new Error(`${name}: ${mountains} mountains, ${valleys} valleys, alternate angles ${((alternate * 180) / Math.PI).toFixed(2)} degrees`);
  }
}

const names = Object.keys(V);
const SIDE = 400; // A sheet 400 units square: millimetres, say.
const fold = {
  file_spec: 1.1,
  file_creator: 'pathogen.studio blog',
  file_title: 'Bird base',
  file_classes: ['singleModel'],
  frame_classes: ['creasePattern'],
  frame_unit: 'mm',
  vertices_coords: names.map((n) => V[n].map((c) => Number((c * SIDE).toFixed(3)))),
  edges_vertices: E.map(([a, b]) => [names.indexOf(a), names.indexOf(b)]),
  edges_assignment: E.map(([, , f]) => f),
};
/** FOLD as the blog writes JSON: a point or an edge to a line. */
const foldText = formatJsonValue(fold) + '\n';
mkdirSync(join(POST, '04-crease-pattern', 'data'), { recursive: true });
writeFileSync(join(POST, '04-crease-pattern', 'data', 'bird-base.fold'), foldText);
const count = (f: Fold): number => E.filter((e) => e[2] === f).length;
console.log(
  `bird-base.fold: ${names.length} vertices, ${E.length} edges (${count('B')} edge, ${count('M')} mountain, ${count('V')} valley, ${count('F')} flat)`,
);
