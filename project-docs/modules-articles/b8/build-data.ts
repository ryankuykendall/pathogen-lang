/**
 * B8: build the route files the post's samples import, and the facts the post states.
 * This script is the record of where the data came from and what was done to it.
 *
 *   npx tsx project-docs/modules-articles/b8/build-data.ts            build from the saved sources
 *   npx tsx project-docs/modules-articles/b8/build-data.ts --fetch    ask OpenStreetMap again first
 *   npx tsx project-docs/modules-articles/b8/build-data.ts --check    build nothing; exit 1 if a file differs
 *
 * THE ROUTE: the Enchantments through-hike, Okanogan-Wenatchee National Forest,
 * Washington, from the Stuart Lake trailhead to the Snow Lakes trailhead.
 *
 * SOURCE 1, the whole route: OpenStreetMap, through the Overpass API.
 *   (c) OpenStreetMap contributors. The data is available under the Open Database
 *   License (ODbL) 1.0: https://opendatacommons.org/licenses/odbl/1-0/
 *   Terms and credit: https://www.openstreetmap.org/copyright
 *   What is done to it here: the ways from one trailhead to the other are joined by
 *   the shortest walk over paths, and the line is cut to fewer points. The result is
 *   an adapted copy, so it stays under the ODbL, and each copy says so.
 *   Saved as sent, the ways the route uses only: source/osm-route-ways.json
 *
 * SOURCE 2, the part a public-domain file holds: "National Forest System Trails",
 *   USDA Forest Service, CC0 1.0 (fetch-trails.ts has the record and the saved answer).
 *   Three trails put end to end in walking order. They leave out 3.7 miles over
 *   Aasgard Pass, which is why the post's check has something to find.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatJsonValue } from '../../../scripts/lib/format-json.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const SAMPLES = join(ROOT, 'website', 'blog', 'samples', 'post71');
const RAW = join(ROOT, 'tmp', 'b8', 'osm-paths.json');
const WAYS = join(HERE, 'source', 'osm-route-ways.json');
const USFS = join(HERE, 'source', 'usfs-trails-enchantments.geojson');
const FACTS = join(HERE, 'facts.json');

/** Which samples carry which file. */
const OSM_COPIES = ['01-line', '02-length', '03-heights', '04-poster', '05-prints'];
const USFS_COPIES = ['05-prints'];

const QUERY = `[out:json][timeout:60];
way["highway"~"^(path|footway|track|service|unclassified|residential)$"](47.470,-120.845,47.552,-120.700);
out body geom;`;

/** The Forest Service line's first point, and a place beside the Snow Lakes car park. */
const START: Place = [-120.82066, 47.52791];
const FINISH: Place = [-120.7098, 47.5443];

/** How far, in metres, a dropped point may lie from the line that replaces it. */
const TOLERANCE_M = 5;

type Place = [number, number];

const EARTH_RADIUS_M = 6371008.8;
const METRES_PER_MILE = 1609.344;
const RAD = Math.PI / 180;

function metresBetween(a: Place, b: Place): number {
  const dLat = (b[1] - a[1]) * RAD;
  const dLon = (b[0] - a[0]) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

function metresOf(line: Place[]): number {
  let total = 0;
  for (let i = 1; i < line.length; i++) total += metresBetween(line[i - 1], line[i]);
  return total;
}

const miles = (metres: number): number => metres / METRES_PER_MILE;

/** Douglas-Peucker, on a flat map of the line's own neighbourhood, in metres. */
function simplify(line: Place[], tolerance: number): Place[] {
  const lat0 = line.reduce((sum, p) => sum + p[1], 0) / line.length;
  const flat = line.map(
    (p) => [p[0] * RAD * Math.cos(lat0 * RAD) * EARTH_RADIUS_M, p[1] * RAD * EARTH_RADIUS_M] as Place,
  );
  const keep = new Array<boolean>(line.length).fill(false);
  keep[0] = true;
  keep[line.length - 1] = true;
  const stack: [number, number][] = [[0, line.length - 1]];
  while (stack.length > 0) {
    const [first, last] = stack.pop()!;
    const [ax, ay] = flat[first];
    const [bx, by] = flat[last];
    const dx = bx - ax;
    const dy = by - ay;
    const span = Math.hypot(dx, dy);
    let worst = -1;
    let worstAt = -1;
    for (let i = first + 1; i < last; i++) {
      const [px, py] = flat[i];
      let d: number;
      if (span === 0) {
        d = Math.hypot(px - ax, py - ay);
      } else {
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (span * span)));
        d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      }
      if (d > worst) {
        worst = d;
        worstAt = i;
      }
    }
    if (worst > tolerance) {
      keep[worstAt] = true;
      stack.push([first, worstAt], [worstAt, last]);
    }
  }
  return line.filter((_, i) => keep[i]);
}

const rounded = (line: Place[]): Place[] =>
  line.map((p) => [Number(p[0].toFixed(5)), Number(p[1].toFixed(5))] as Place);

// ---------------------------------------------------------------- OpenStreetMap

interface Way {
  type: 'way';
  id: number;
  nodes: number[];
  geometry: { lat: number; lon: number }[];
  tags?: Record<string, string>;
}

/**
 * A path, a footway, or the track that is the Snow Lakes Trail's last stretch. A way
 * marked informal is left out: four unnamed ones cut 13 m off the Snow Lakes Trail, and
 * the shortest walk would take them. The print is of the trail.
 */
const walkable = (way: Way): boolean =>
  way.tags?.informal !== 'yes' &&
  (/^(path|footway)$/.test(way.tags?.highway ?? '') ||
    (way.tags?.highway === 'track' && way.tags?.name === 'Snow Lakes Trail'));

function joinRoute(ways: Way[]): { line: Place[]; used: Way[] } {
  const where = new Map<number, Place>();
  const edges = new Map<number, { to: number; metres: number; way: number }[]>();
  const walk = ways.filter(walkable);
  for (const way of walk) {
    for (let i = 0; i < way.nodes.length; i++) {
      where.set(way.nodes[i], [way.geometry[i].lon, way.geometry[i].lat]);
      if (i === 0) continue;
      const a = way.nodes[i - 1];
      const b = way.nodes[i];
      const metres = metresBetween(where.get(a)!, where.get(b)!);
      if (!edges.has(a)) edges.set(a, []);
      if (!edges.has(b)) edges.set(b, []);
      edges.get(a)!.push({ to: b, metres, way: way.id });
      edges.get(b)!.push({ to: a, metres, way: way.id });
    }
  }
  const nearest = (to: Place): number => {
    let best = -1;
    let least = Infinity;
    for (const [id, place] of where) {
      const metres = metresBetween(place, to);
      if (metres < least) {
        least = metres;
        best = id;
      }
    }
    return best;
  };
  const from = nearest(START);
  const to = nearest(FINISH);
  const dist = new Map<number, number>([[from, 0]]);
  const prev = new Map<number, { node: number; way: number }>();
  const open = new Set<number>([from]);
  const done = new Set<number>();
  while (open.size > 0) {
    let current = -1;
    let least = Infinity;
    for (const id of open) {
      const d = dist.get(id)!;
      if (d < least) {
        least = d;
        current = id;
      }
    }
    open.delete(current);
    done.add(current);
    if (current === to) break;
    for (const edge of edges.get(current) ?? []) {
      if (done.has(edge.to)) continue;
      const d = least + edge.metres;
      if (d < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, d);
        prev.set(edge.to, { node: current, way: edge.way });
        open.add(edge.to);
      }
    }
  }
  if (!dist.has(to)) throw new Error('OpenStreetMap: the paths do not join from one trailhead to the other.');
  const nodes: number[] = [to];
  const usedIds: number[] = [];
  let at = to;
  while (prev.has(at)) {
    const step = prev.get(at)!;
    if (usedIds[usedIds.length - 1] !== step.way) usedIds.push(step.way);
    at = step.node;
    nodes.push(at);
  }
  nodes.reverse();
  usedIds.reverse();
  const byId = new Map(ways.map((way) => [way.id, way]));
  return { line: nodes.map((id) => where.get(id)!), used: usedIds.map((id) => byId.get(id)!) };
}

// ---------------------------------------------------------------- Forest Service

function forestServicePieces(): { name: string; line: Place[] }[] {
  const data = JSON.parse(readFileSync(USFS, 'utf8'));
  const lineOf = (no: string): Place[] => {
    const feature = data.features.find((f: any) => f.properties.trail_no === no);
    if (!feature || feature.geometry.type !== 'LineString') throw new Error(`Forest Service: no line for trail ${no}`);
    return feature.geometry.coordinates.map((c: number[]) => [c[0], c[1]] as Place);
  };
  const stuart = lineOf('1599');
  const colchuck = lineOf('1599.1');
  const snow = lineOf('1553');
  // The Colchuck Lake Trail leaves the Stuart Lake Trail at one of its points.
  let fork = -1;
  let least = Infinity;
  stuart.forEach((place, index) => {
    const metres = metresBetween(place, colchuck[0]);
    if (metres < least) {
      least = metres;
      fork = index;
    }
  });
  if (least > 1) throw new Error(`Forest Service: the Colchuck Lake Trail starts ${least.toFixed(1)} m off the Stuart Lake Trail`);
  return [
    { name: 'Stuart Lake Trail #1599, trailhead to the fork', line: stuart.slice(0, fork + 1) },
    { name: 'Colchuck Lake Trail #1599.1', line: colchuck },
    // Published from the trailhead end; walked the other way.
    { name: 'Snow Lakes Trail #1553, from its mile 1, turned round', line: [...snow].reverse() },
  ];
}

// ---------------------------------------------------------------- files

function featureCollection(properties: Record<string, unknown>, line: number[][], points: { name: string; kind: string; at: Place }[] = []): string {
  return (
    formatJsonValue({
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties, geometry: { type: 'LineString', coordinates: line } },
        ...points.map((point) => ({ type: 'Feature', properties: { name: point.name, kind: point.kind }, geometry: { type: 'Point', coordinates: point.at } })),
      ],
    }) + '\n'
  );
}

const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
let ways: Way[];
let taken: string;

if (args.includes('--fetch')) {
  const response = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'User-Agent': 'trail-data-reader', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(QUERY),
  });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
  const text = await response.text();
  mkdirSync(dirname(RAW), { recursive: true });
  writeFileSync(RAW, text);
}
if ((args.includes('--fetch') || args.includes('--raw')) && existsSync(RAW)) {
  const raw = JSON.parse(readFileSync(RAW, 'utf8'));
  ways = raw.elements.filter((e: any) => e.type === 'way');
  taken = raw.osm3s.timestamp_osm_base;
  const { used } = joinRoute(ways);
  mkdirSync(dirname(WAYS), { recursive: true });
  writeFileSync(
    WAYS,
    JSON.stringify(
      {
        note:
          'OpenStreetMap ways, as the Overpass API sent them: the ones the Enchantments through-hike uses, in walking order. ' +
          '(c) OpenStreetMap contributors. Available under the Open Database License (ODbL) 1.0, ' +
          'https://opendatacommons.org/licenses/odbl/1-0/ . See https://www.openstreetmap.org/copyright',
        query: QUERY,
        timestamp_osm_base: taken,
        elements: used,
      },
      null,
      1,
    ) + '\n',
  );
  console.log(`saved ${used.length} ways to ${WAYS}`);
}
const saved = JSON.parse(readFileSync(WAYS, 'utf8'));
ways = saved.elements;
taken = saved.timestamp_osm_base;

const { line: whole, used } = joinRoute(ways);
const wholeMetres = metresOf(whole);

console.log(`OpenStreetMap, taken ${taken}: ${used.length} ways, ${whole.length} points, ${miles(wholeMetres).toFixed(3)} miles`);
console.log('what cutting points costs:');
for (const tolerance of [1, 2, 3, 4, 5, 8, 10, 15]) {
  const cut = rounded(simplify(whole, tolerance));
  const m = metresOf(cut);
  console.log(
    `  ${String(tolerance).padStart(2)} m: ${String(cut.length).padStart(4)} points, ${miles(m).toFixed(3)} miles (${(((wholeMetres - m) / wholeMetres) * 100).toFixed(2)}% short)`,
  );
}

// The joined line, every place of it, for fetch-heights.ts to ask heights for.
if (!checkOnly) {
  writeFileSync(join(HERE, 'source', 'osm-route-line.json'), JSON.stringify({ note: 'The Enchantments through-hike as build-data.ts joins it from osm-route-ways.json, every place, [longitude, latitude]. (c) OpenStreetMap contributors, ODbL 1.0.', places: rounded(whole) }) + '\n');
}

const route = rounded(simplify(whole, TOLERANCE_M));
const routeMetres = metresOf(route);

const pieces = forestServicePieces();
const piecesCut = pieces.map((piece) => ({ name: piece.name, line: rounded(simplify(piece.line, TOLERANCE_M)) }));
// End to end: where one piece ends on the very place the next begins (the fork), the
// place is kept once.
const short: Place[] = [];
for (const piece of piecesCut) {
  for (const place of piece.line) {
    const last = short[short.length - 1];
    if (last && last[0] === place[0] && last[1] === place[1]) continue;
    short.push(place);
  }
}
const shortMetres = metresOf(short);
const pieceMetres = pieces.map((piece) => metresOf(piece.line));
const gapMetres = metresBetween(pieces[1].line[pieces[1].line.length - 1], pieces[2].line[0]);
let longestStep = 0;
for (let i = 1; i < route.length; i++) longestStep = Math.max(longestStep, metresBetween(route[i - 1], route[i]));
let longestShortStep = 0;
let secondShortStep = 0;
for (let i = 1; i < short.length; i++) {
  const step = metresBetween(short[i - 1], short[i]);
  if (step > longestShortStep) {
    secondShortStep = longestShortStep;
    longestShortStep = step;
  } else if (step > secondShortStep) secondShortStep = step;
}

// How far OpenStreetMap's line goes where the Forest Service's has nothing: from the
// place nearest the Colchuck Lake Trail's end to the place nearest the Snow Lakes
// Trail's far end; and from the place nearest that trail's published start (its mile 1)
// to the trailhead.
const alongWhole = (to: Place): number => {
  let best = Infinity;
  let at = 0;
  let run = 0;
  for (let i = 0; i < whole.length; i++) {
    if (i > 0) run += metresBetween(whole[i - 1], whole[i]);
    const metres = metresBetween(whole[i], to);
    if (metres < best) {
      best = metres;
      at = run;
    }
  }
  return at;
};
const overThePassMetres = alongWhole(pieces[2].line[0]) - alongWhole(pieces[1].line[pieces[1].line.length - 1]);
const shortOfTheTrailheadMetres = wholeMetres - alongWhole(pieces[2].line[pieces[2].line.length - 1]);

// ---------------------------------------------------------------- heights and names
//
// SOURCE 3, how high the ground is at each place: the US Geological Survey's 3D
//   Elevation Program (fetch-heights.ts has the record; source/usgs-heights.json holds
//   each answer). Public domain; credit: U.S. Geological Survey. A height is written
//   as a place's third number, in whole metres, which GeoJSON allows.
// SOURCE 4, the names of places beside the walk: OpenStreetMap again
//   (fetch-landmarks.ts; source/osm-landmarks.json). A short list is chosen here, by
//   name, as a seller would choose what a print names. Each goes into the walk's file
//   as a feature of its own, a Point, at the middle OpenStreetMap gives it.
const HEIGHTS = join(HERE, 'source', 'usgs-heights.json');
const LANDMARKS = join(HERE, 'source', 'osm-landmarks.json');
const NAMED = ['Colchuck Lake', 'Aasgard Pass', 'Lake Viviane', 'Snow Lakes', 'Nada Lake'];
const FEET_PER_METRE = 1 / 0.3048;

const heightsSaved: Record<string, { metres: number }> = existsSync(HEIGHTS) ? JSON.parse(readFileSync(HEIGHTS, 'utf8')).heights : {};
const heightOf = (place: Place): number | undefined => heightsSaved[`${place[0]},${place[1]}`]?.metres;
const missingHeights = route.filter((place) => heightOf(place) === undefined).length;
if (missingHeights > 0) console.log(`heights: ${missingHeights} of ${route.length} places have none yet (run fetch-heights.ts --kept); the file is written without heights`);
const withHeights = missingHeights === 0;
const routeOut: number[][] = withHeights ? route.map((place) => [place[0], place[1], Math.round(heightOf(place)!)]) : route;

interface Landmark {
  name: string;
  kind: string;
  at: Place;
  osmHeight: string | null;
  metresFromTheWalk: number;
  nearestPlace: number;
}
const landmarks: Landmark[] = [];
if (existsSync(LANDMARKS)) {
  const elements: any[] = JSON.parse(readFileSync(LANDMARKS, 'utf8')).elements;
  for (const name of NAMED) {
    const element = elements.find((one) => one.tags?.name === name);
    if (!element) throw new Error(`OpenStreetMap's answer has no place named ${name}`);
    const at: Place = element.type === 'node' ? [element.lon, element.lat] : [element.center.lon, element.center.lat];
    let nearest = Infinity;
    let nearestPlace = -1;
    route.forEach((place, index) => {
      const metres = metresBetween(place, at);
      if (metres < nearest) {
        nearest = metres;
        nearestPlace = index;
      }
    });
    landmarks.push({
      name,
      kind: element.tags.mountain_pass === 'yes' ? 'pass' : element.tags.natural,
      at: [Number(at[0].toFixed(5)), Number(at[1].toFixed(5))],
      osmHeight: element.tags.ele ?? null,
      metresFromTheWalk: Number(nearest.toFixed(0)),
      nearestPlace,
    });
  }
}

/**
 * The walk's high and low points, as the kit finds them (this is the kit's `turns`,
 * written a second time): a place is a turn when the walk goes on from it, the other
 * way, by `least` metres or more. The two ends are always turns.
 */
function turnsOf(heights: number[], least: number): number[] {
  const found = [0];
  let rising = 0;
  let high = 0;
  let low = 0;
  for (let index = 1; index < heights.length; index++) {
    const height = heights[index];
    if (height > heights[high]) high = index;
    if (height < heights[low]) low = index;
    if (rising >= 0 && heights[high] - height >= least) {
      if (high !== 0) found.push(high);
      rising = -1;
      low = index;
      high = index;
    } else if (rising <= 0 && height - heights[low] >= least) {
      if (low !== 0) found.push(low);
      rising = 1;
      high = index;
      low = index;
    }
  }
  if (found[found.length - 1] !== heights.length - 1) found.push(heights.length - 1);
  return found;
}

const names = [...new Set(used.map((way) => way.tags?.name).filter(Boolean))];
// A way the walk leaves and comes back to is in `used` twice: count each once.
const distinctWays = new Set(used.map((way) => way.id)).size;
const unnamedWays = new Set(used.filter((way) => !way.tags?.name).map((way) => way.id)).size;
const osmText = featureCollection(
  {
    name: 'The Enchantments',
    from: 'Stuart Lake trailhead',
    to: 'Snow Lakes trailhead',
    credit: 'Map data from OpenStreetMap',
    terms: 'openstreetmap.org/copyright',
    licence: 'Open Database License (ODbL) 1.0: opendatacommons.org/licenses/odbl/1-0',
    changes: `${distinctWays} ways joined into one line and cut from ${whole.length} points to ${route.length}. Taken ${taken.slice(0, 10)}.`,
    ...(withHeights ? { heights: 'Heights: U.S. Geological Survey', heightsAre: 'metres, each place\'s third number, from the 3D Elevation Program of the U.S. Geological Survey (public domain)' } : {}),
  },
  routeOut,
  withHeights ? landmarks : [],
);
const usfsText = featureCollection(
  {
    name: 'The Enchantments',
    from: 'Stuart Lake trailhead',
    to: 'Snow Lakes Trail, mile 1',
    credit: 'Trail data: USDA Forest Service',
    terms: 'catalog.data.gov/dataset/national-forest-system-trails-feature-layer',
    licence: 'Public domain (CC0 1.0)',
    changes: `Three trails put end to end in walking order (${pieces.map((p) => p.name).join('; ')}) and cut to ${short.length} points.`,
  },
  short,
);

// What the heights say, for the post and for choosing how small a rise the kit counts.
const routeHeights = withHeights ? routeOut.map((place) => place[2]) : [];
const along: number[] = [0];
for (let i = 1; i < route.length; i++) along.push(along[i - 1] + metresBetween(route[i - 1], route[i]));
const feet = (metres: number): number => Math.round(metres * FEET_PER_METRE);
const describeTurns = (least: number) =>
  turnsOf(routeHeights, least).map((index) => {
    let name: string | null = null;
    let nearest = Infinity;
    for (const landmark of landmarks) {
      const metres = metresBetween(route[index], landmark.at);
      if (metres < nearest) {
        nearest = metres;
        name = landmark.name;
      }
    }
    return { place: index, miles: Number(miles(along[index]).toFixed(2)), metres: routeHeights[index], feet: feet(routeHeights[index]), nearestNamed: name, metresToIt: Number(nearest.toFixed(0)) };
  });
let climbed = 0;
let descended = 0;
for (let i = 1; i < routeHeights.length; i++) {
  const step = routeHeights[i] - routeHeights[i - 1];
  if (step > 0) climbed += step;
  else descended -= step;
}
// The walk's length with its climb counted: each step as the long side of the triangle
// its distance on the map makes with its rise.
let onTheGround = 0;
for (let i = 1; i < routeHeights.length; i++) onTheGround += Math.hypot(metresBetween(route[i - 1], route[i]), routeHeights[i] - routeHeights[i - 1]);
const heightFacts = withHeights
  ? {
      milesWithTheClimbCounted: Number(miles(onTheGround).toFixed(3)),
      percentLongerThanOnTheMap: Number((((onTheGround - routeMetres) / routeMetres) * 100).toFixed(2)),
      lowestMetres: Math.min(...routeHeights),
      highestMetres: Math.max(...routeHeights),
      lowestFeet: feet(Math.min(...routeHeights)),
      highestFeet: feet(Math.max(...routeHeights)),
      startMetres: routeHeights[0],
      startFeet: feet(routeHeights[0]),
      finishMetres: routeHeights[routeHeights.length - 1],
      finishFeet: feet(routeHeights[routeHeights.length - 1]),
      startToHighestFeet: feet(Math.max(...routeHeights) - routeHeights[0]),
      everyRiseAddedUpFeet: feet(climbed),
      everyFallAddedUpFeet: feet(descended),
      landmarks: landmarks.map((landmark) => ({ ...landmark, walkMetresThere: routeHeights[landmark.nearestPlace], walkFeetThere: feet(routeHeights[landmark.nearestPlace]) })),
      turnsBy: { 30: describeTurns(30), 60: describeTurns(60), 100: describeTurns(100), 150: describeTurns(150) },
    }
  : null;

const lats = route.map((p) => p[1]);
const lons = route.map((p) => p[0]);
const facts = {
  taken,
  toleranceMetres: TOLERANCE_M,
  osm: {
    ways: distinctWays,
    waysWithNoName: unnamedWays,
    wayNames: names,
    pointsAsSent: whole.length,
    milesAsSent: Number(miles(wholeMetres).toFixed(3)),
    points: route.length,
    miles: Number(miles(routeMetres).toFixed(3)),
    kilometres: Number((routeMetres / 1000).toFixed(3)),
    start: route[0],
    finish: route[route.length - 1],
    west: Math.min(...lons),
    east: Math.max(...lons),
    south: Math.min(...lats),
    north: Math.max(...lats),
    longestStepMetres: Number(longestStep.toFixed(1)),
    bytes: osmText.length,
  },
  heights: heightFacts,
  forestService: {
    pieces: pieces.map((piece, i) => ({ name: piece.name, points: piece.line.length, miles: Number(miles(pieceMetres[i]).toFixed(3)) })),
    milesOfTrail: Number(miles(pieceMetres.reduce((a, b) => a + b, 0)).toFixed(3)),
    points: short.length,
    milesWithTheJump: Number(miles(shortMetres).toFixed(3)),
    jumpMetres: Number(gapMetres.toFixed(1)),
    jumpMiles: Number(miles(gapMetres).toFixed(3)),
    milesOpenStreetMapHasAcrossTheJump: Number(miles(overThePassMetres).toFixed(3)),
    milesShortOfTheSnowLakesTrailhead: Number(miles(shortOfTheTrailheadMetres).toFixed(3)),
    longestStepMetres: Number(longestShortStep.toFixed(1)),
    nextLongestStepMetres: Number(secondShortStep.toFixed(1)),
    start: short[0],
    finish: short[short.length - 1],
    bytes: usfsText.length,
  },
};
const factsText = JSON.stringify(facts, null, 2) + '\n';

const outputs: [string, string][] = [
  ...OSM_COPIES.map((folder) => [join(SAMPLES, folder, 'data', 'enchantments.geojson'), osmText] as [string, string]),
  ...USFS_COPIES.map((folder) => [join(SAMPLES, folder, 'data', 'forest-service.geojson'), usfsText] as [string, string]),
  [FACTS, factsText],
];

let differs = 0;
for (const [path, text] of outputs) {
  const now = existsSync(path) ? readFileSync(path, 'utf8') : undefined;
  if (now === text) continue;
  differs++;
  if (checkOnly) {
    console.log(`DIFFERS: ${path}`);
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
    console.log(`wrote ${path}`);
  }
}
console.log(
  `route: ${route.length} points, ${miles(routeMetres).toFixed(3)} miles, ${osmText.length} bytes; ` +
    `Forest Service: ${short.length} points, ${miles(pieceMetres.reduce((a, b) => a + b, 0)).toFixed(3)} miles of trail, a jump of ${gapMetres.toFixed(0)} m, ${usfsText.length} bytes`,
);
if (checkOnly && differs > 0) process.exit(1);
if (checkOnly) console.log('every file is what this script builds.');
