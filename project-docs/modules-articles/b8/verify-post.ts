// "A Route on the Wall" as a reader meets it, on the dev stack, nothing put into the page:
// what the post quotes and counts against the samples (the table to the letter down to its
// first order, the walk's file with its two cuts, every listing a piece of a sample file,
// the one changed line, the compiler's messages), each number against b8/facts.json,
// b8/shoot-route-results.json, the samples or arithmetic done here, what the drawings on
// disk hold, what the post says other pages say against b8/sources.md, the static page in
// light and dark and on a phone with nothing failing to load, its title, subtitle,
// description and series list (and the other seven parts' lists, and the blog's index),
// each of its five embeds' drawing and files, the second program's drawing when
// proof.pathogen is opened in the fifth, the four screenshots in the right theme, every
// link, and Open in Playground on the fifth embed through to a workspace named
// Enchantments: its file tree, its program chip, the Forest Service's file imported in
// main.pathogen (the error panel) and in proof.pathogen (its four lines of words), the
// workspace's Background set through the inspector with the keys the post names (and the
// one it warns against), and the Export dialog's PDF at the paper's size, downloaded and
// measured: its page with and without bleed, its bleed's colour, that it draws no text.
// The workspace is made signed out, as a reader without an account makes it, and is
// deleted at the end.
//
// A check that fails is a finding. None is written to pass.
//
// Modelled on b7/verify-post.ts. Where it differs in a habit: a screenshot is told light
// from dark by the share of its pixels that are dark and light, not by their mean (the
// export's dark version holds the print's cream paper); a step of the page's checks that
// throws is a failing check and the other theme still runs; and what is printed is kept
// in tmp/b8/verify/run.log, with a picture of each embed's preview beside it.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/b8/verify-post.ts
//
// No outside page is fetched: the post's outside links are compared with sources.md by
// their addresses alone.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import puppeteer from 'puppeteer';

import type { ElementHandle, Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'b8');
const BLOG = join(ROOT, 'website', 'blog');
const SAMPLES = join(BLOG, 'samples', 'post71');
const SCRATCH = join(ROOT, 'tmp', 'b8', 'verify');
const MESSAGES = join(ROOT, 'tmp', 'b8', 'messages');
const SLUG = 'a-route-on-the-wall';
// The four screenshots, in the post's order.
const SHOTS = ['files', 'proof', 'background', 'export'];
const FOLDER = '05-prints';
const MAIN = 'main.pathogen';
const PROOF = 'proof.pathogen';
const KIT = 'parts/poster.pathogen';
const TABLE = 'data/orders.yaml';
const WALK = 'data/enchantments.geojson';
const SHORT = 'data/forest-service.geojson';
const FONT = 'fonts/BebasNeue-Regular.ttf';
const PROJECT = 'pathogen.json';
// The finished sample's text files, and the order a file tree lists everything in:
// folders with their files, then the programs, then the project file.
const FILES = [WALK, SHORT, TABLE, KIT, MAIN, PROOF];
const TREE = ['data', WALK, SHORT, TABLE, 'fonts', FONT, 'parts', KIT, MAIN, PROOF, PROJECT];
// The post's five embeds, in its order: each is a folder with a main.pathogen.
const EMBEDS = ['01-line', '02-length', '03-heights', '04-poster', FOLDER].map((folder) => ({ name: `${folder}/main`, folder, program: `${folder}/${MAIN}`, drawing: `${folder}/main.svg` }));
const PRINT_EMBED = EMBEDS.length - 1;
const NAME = 'Enchantments';
const DESKTOP = { width: 1320, height: 1000, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2 };

mkdirSync(SCRATCH, { recursive: true });

let failures = 0;
const results: { label: string; ok: boolean; detail?: unknown }[] = [];
const notes: { label: string; ok: boolean; detail?: unknown }[] = [];
// Everything printed is kept in tmp/b8/verify/run.log too, also when the script stops early.
const printed: string[] = [];
const print = (line: string): void => {
  console.log(line);
  printed.push(line);
};
process.on('exit', () => writeFileSync(join(SCRATCH, 'run.log'), `${printed.join('\n')}\n`));
const check = (label: string, ok: boolean, detail?: unknown): void => {
  print(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1800)}`}`);
  results.push(ok ? { label, ok } : { label, ok, detail });
  if (!ok) failures++;
};
// Something to read, which is neither right nor wrong: it isn't counted among the checks.
const note = (label: string, detail: unknown): void => {
  print(`NOTE: ${label} ${JSON.stringify(detail)?.slice(0, 3000)}`);
  notes.push({ label: `NOTE: ${label}`, ok: true, detail });
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const read = (path: string): string => readFileSync(join(SAMPLES, path), 'utf8');
const sha = (path: string): string => createHash('sha256').update(readFileSync(path)).digest('hex');
const plain = (words: string): string => words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A regular expression for words as they are written. */
const says = (words: string): RegExp => new RegExp(plain(words));

// What the post quotes and counts, against the samples.
const post = readFileSync(join(BLOG, `${SLUG}.md`), 'utf8');
// The post without its front matter and its header comment: what a reader is told.
const body = post.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/<!--[\s\S]*?-->/g, '');
const told = body.replace(/\s+/g, ' ');
// Every fence of a text, in order, with its tag; the indent of a fence inside a list item
// is taken off its lines.
const allFences = (text: string): { tag: string; listing: string }[] => {
  const out: { tag: string; listing: string }[] = [];
  const lines = text.split('\n');
  for (let at = 0; at < lines.length; at++) {
    const open = /^( *)```(\w+)$/.exec(lines[at]);
    if (!open) continue;
    const indent = open[1];
    const listing: string[] = [];
    for (at++; at < lines.length && lines[at] !== `${indent}\`\`\``; at++) listing.push(lines[at].slice(indent.length));
    out.push({ tag: open[2], listing: `${listing.join('\n')}\n` });
  }
  return out;
};
const fencesIn = (text: string, tag: string): string[] =>
  allFences(text)
    .filter((fence) => fence.tag === tag)
    .map((fence) => fence.listing);
const fences = (tag: string): string[] => fencesIn(post, tag);
/** A section of the post, from its heading to the next heading of its level or higher. */
const sectionOf = (heading: string): string => {
  const level = /^#+/.exec(heading)?.[0].length ?? 2;
  const lines = body.split('\n');
  const from = lines.indexOf(heading);
  if (from < 0) return '';
  const next = new RegExp(`^#{1,${level}} `);
  const out: string[] = [];
  // A line of a listing that starts with # (a YAML comment) is no heading.
  let fenced = false;
  for (let at = from + 1; at < lines.length; at++) {
    if (/^ *```/.test(lines[at])) fenced = !fenced;
    else if (!fenced && next.test(lines[at])) break;
    out.push(lines[at]);
  }
  return out.join('\n');
};
/** A text without its listings. */
const unfenced = (words: string): string => words.replace(/^ *```[\s\S]*?^ *```$/gm, '');

// Every text file of the samples a workspace can hold, by its path under samples/post71,
// and every font file.
const sampleFiles: Record<string, string> = {};
const sampleFonts: string[] = [];
const walk = (folder: string): void => {
  for (const name of readdirSync(join(SAMPLES, folder)).sort()) {
    const path = folder === '' ? name : `${folder}/${name}`;
    if (name.startsWith('.') || name === 'previews') continue;
    if (statSync(join(SAMPLES, path)).isDirectory()) walk(path);
    else if (/\.(pathogen|yaml|json|geojson)$/.test(name)) sampleFiles[path] = read(path);
    else if (/\.(ttf|otf|woff2?)$/.test(name)) sampleFonts.push(path);
  }
};
walk('');
const under = (paths: string[], folder: string): string[] => paths.filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1));
/** A sample's text files, and its font files, by their paths inside it. */
const holds = (folder: string): string[] => under(Object.keys(sampleFiles), folder);
const fontsOf = (folder: string): string[] => under(sampleFonts, folder);

const table = read(`${FOLDER}/${TABLE}`);
const project = read(`${FOLDER}/${PROJECT}`);
const kit = read(`${FOLDER}/${KIT}`);
const mainProgram = read(`${FOLDER}/${MAIN}`);
const proofProgram = read(`${FOLDER}/${PROOF}`);
const walkText = read(`${FOLDER}/${WALK}`);
const shortText = read(`${FOLDER}/${SHORT}`);
const mainDrawing = read(`${FOLDER}/main.svg`);
const proofDrawing = read(`${FOLDER}/proof.svg`);
const line1 = read('01-line/main.pathogen');
const length2 = read('02-length/main.pathogen');
const heights3 = read('03-heights/main.pathogen');
const poster4 = read('04-poster/main.pathogen');
const lineDrawing = read('01-line/main.svg');
const lengthDrawing = read('02-length/main.svg');
const heightsDrawing = read('03-heights/main.svg');
const posterDrawing = read('04-poster/main.svg');
const PROGRAMS = (JSON.parse(project) as { entryPoints: string[] }).entryPoints;

// The table, read here without a YAML reader: its two lists, each row's keys and values.
const rowsIn = (part: string): Record<string, string>[] =>
  part
    .split(/^ {2}- /m)
    .slice(1)
    .map((block) =>
      Object.fromEntries(
        block
          .split('\n')
          .map((line) => /^\s*(\w+): (.*)$/.exec(line))
          .filter((found): found is RegExpExecArray => found !== null)
          .map((found) => [found[1], found[2].replace(/^"(.*)"$/, '$1')]),
      ),
    );
const papers = rowsIn(table.slice(0, table.indexOf('\norders:\n')));
const orders = rowsIn(table.slice(table.indexOf('\norders:\n')));
const FIRST = orders[0] ?? {};
const paperOf = (order: Record<string, string>): Record<string, string> => papers.find((paper) => paper.name === order.paper) ?? {};

// 1. The listings.
const yaml = fences('yaml');
const firstOrderEnds = table.indexOf('\n\n  - name: ', table.indexOf('\norders:\n'));
check(
  `the table the post shows is ${TABLE} from its first line through its first order, to the letter, and the file holds three orders ("the file with one of its three orders")`,
  yaml.length === 1 && firstOrderEnds > 0 && yaml[0] === table.slice(0, firstOrderEnds + 1) && orders.length === 3 && /This is the file with one of its three orders/.test(told),
  { fences: yaml.length, orders: orders.map((order) => order.name), firstDifference: yaml[0]?.split('\n').find((line, at) => line !== table.split('\n')[at]) ?? '(none in the lines the post has)' },
);

interface Feature {
  type: string;
  properties: Record<string, string>;
  geometry: { type: string; coordinates: unknown };
}
const geo = JSON.parse(walkText) as { type: string; features: Feature[] };
const short = JSON.parse(shortText) as { type: string; features: Feature[] };
const places = geo.features[0].geometry.coordinates as number[][];
const shortPlaces = short.features[0].geometry.coordinates as number[][];
const namedPoints = geo.features.slice(1);
const json = fences('json');
const listedWalk = ((): { features?: Feature[] } | null => {
  try {
    return JSON.parse(json[0] ?? '') as { features?: Feature[] };
  } catch {
    return null;
  }
})();
const keptPoint = namedPoints.find((feature) => feature.properties.name === listedWalk?.features?.[1]?.properties?.name);
const cutWalk = { ...geo, features: [{ ...geo.features[0], geometry: { ...geo.features[0].geometry, coordinates: places.slice(0, 3) } }, ...(keptPoint ? [keptPoint] : [])] };
check(
  `the walk’s file as the post shows it is ${WALK} with its ${places.length} places cut to its first three and its ${namedPoints.length} named places cut to one: every other key and value the same, in the same order`,
  json.length === 1 &&
    listedWalk !== null &&
    keptPoint !== undefined &&
    same(listedWalk, cutWalk) &&
    places.length === 638 &&
    namedPoints.length === 5 &&
    namedPoints.every((feature) => feature.geometry.type === 'Point' && typeof feature.properties.name === 'string') &&
    geo.features[0].geometry.type === 'LineString' &&
    /With its 638 places cut to three, and its five named places cut to one, the file looks like this:/.test(told),
  { fences: json.length, parses: listedWalk !== null, theNamedPlaceKept: keptPoint?.properties.name ?? '(none of the file’s)', places: places.length, namedPlaces: namedPoints.map((feature) => feature.properties.name) },
);

// A listing is an excerpt when its lines are a run of whole lines of a file, indent and all.
const excerptOf = (listing: string, file: string): boolean => `\n${file}`.includes(`\n${listing}`);
/** Where a listing that is no excerpt comes nearest to one: the first line that differs. */
function nearest(listing: string, among: Record<string, string>): Record<string, unknown> {
  const want = listing.replace(/\n$/, '').split('\n');
  let best: Record<string, unknown> | null = null;
  let most = -1;
  for (const [name, file] of Object.entries(among)) {
    const have = file.split('\n');
    for (let start = 0; start < have.length; start++) {
      if (have[start].trim() !== want[0].trim()) continue;
      let n = 0;
      while (n < want.length && have[start + n] === want[n]) n++;
      if (n > most) {
        most = n;
        best = { nearest: name, line: start + n + 1, postHas: want[n] ?? '(the listing ends)', fileHas: have[start + n] ?? '(the file ends)' };
      }
    }
  }
  return best ?? { nearest: '(no file has the listing’s first line)', postHas: want[0] };
}

// A kit listing is headed with the file's name and `module;`, which are not at that place
// in the file: the rest is the excerpt.
const KIT_HEAD = `// ${KIT}\nmodule;\n\n`;
const pathogen = fences('pathogen');
const kitListings = pathogen.filter((listing) => listing.startsWith(KIT_HEAD)).map((listing) => listing.slice(KIT_HEAD.length));
// The one kit listing that is cut: `look`, with two of its styles.
const lookListing = kitListings.find((listing) => listing.startsWith('export fn look(')) ?? '';
const wholeKitListings = kitListings.filter((listing) => listing !== lookListing);
const kitStrays = wholeKitListings.filter((listing) => !excerptOf(listing, kit));
check(
  `each piece of the kit the post prints whole under "// ${KIT}" and "module;" is in ${KIT} to the letter (${wholeKitListings.length} listings: routeLine, lettering, and allowed with apart and mustAgree)`,
  wholeKitListings.length === 3 && kitStrays.length === 0 && ['export fn routeLine(', 'export fn lettering(', '// How far apart two lengths may be before a print is'].every((first) => wholeKitListings.some((listing) => listing.startsWith(first))),
  kitStrays.map((listing) => ({ listing: listing.split('\n')[0], ...nearest(listing, { [`${FOLDER}/${KIT}`]: kit }) })),
);
const lookInKit = /^export fn look\(order, page\) \{\n[\s\S]*?\n\}\n/m.exec(kit)?.[0] ?? '';
const lookStyles = [...lookInKit.matchAll(/^ {4}(\w+): #\{\n[\s\S]*?\n {4}\},\n/gm)];
const lookCut = lookStyles.length >= 2 ? lookInKit.slice(0, lookStyles[0].index) + lookStyles[0][0] + lookStyles[1][0] + lookInKit.slice((lookStyles[lookStyles.length - 1].index ?? 0) + lookStyles[lookStyles.length - 1][0].length) : '';
check(
  `the listing of \`look\` is the kit’s \`look\` with its first two styles and the other five left out, every line of it the kit’s; the kit’s \`look\` returns seven styles ("The listing shows two of the seven styles")`,
  lookListing !== '' && lookListing === lookCut && lookStyles.length === 7 && same(lookStyles.slice(0, 2).map((style) => style[1]), ['sheet', 'route']) && /The listing shows two of the seven styles; the kit's `look` has the rest\./.test(told),
  { stylesInTheKit: lookStyles.map((style) => style[1]), firstDifference: lookListing.split('\n').find((line, at) => line !== lookCut.split('\n')[at]) ?? '(none)' },
);
// The one listing that is no excerpt: the changed import.
const TRACK_LINE = 'import track from "./data/enchantments.geojson";';
const SHORT_LINE = 'import track from "./data/forest-service.geojson";';
const programListings = pathogen.filter((listing) => !listing.startsWith(KIT_HEAD) && listing !== `${SHORT_LINE}\n`);
const programStrays = programListings.filter((listing) => !Object.values(sampleFiles).some((file) => excerptOf(listing, file)));
check(
  `every other listing of code in the post, but the one changed line, is a run of whole lines of a file under samples/post71, to the letter (${programListings.length} listings)`,
  programListings.length > 0 && programStrays.length === 0 && pathogen.length === kitListings.length + programListings.length + 1,
  programStrays.map((listing) => ({ listing: listing.split('\n')[0], lines: listing.split('\n').length - 1, ...nearest(listing, sampleFiles) })),
);
const foundIn = (listing: string): string[] => Object.keys(sampleFiles).filter((path) => excerptOf(listing, sampleFiles[path]));
note(
  'where each listing of code is found',
  pathogen.map((listing) => {
    const excerpt = listing.startsWith(KIT_HEAD) ? listing.slice(KIT_HEAD.length) : listing;
    return `${excerpt.split('\n')[0].trim()} (${excerpt.split('\n').length - 1} lines): ${foundIn(excerpt).join(', ') || 'NOWHERE as a run of lines'}`;
  }),
);
// Each listing is in the sample the post's words round it place it in.
const PLACED: [string, string[]][] = [
  ['let west = places[0][0];', ['01-line/main.pathogen']],
  ['let narrow = cos(rad((south + north) / 2));', ['01-line/main.pathogen']],
  ['fn metresBetween(here, there) {', ['02-length/main.pathogen']],
  ['let metres = 0;', ['02-length/main.pathogen']],
  ['fn coordinates(lonLat) {', ['02-length/main.pathogen']],
  ['let along = [0];', ['03-heights/main.pathogen']],
  ['let lowest = 0;', ['03-heights/main.pathogen']],
  ['fn spot(index) {', ['03-heights/main.pathogen']],
  ['let look = kit.look(order, page);', ['04-poster/main.pathogen']],
  ['let points = kit.fit(places, kit.layout(page).frame);', ['04-poster/main.pathogen']],
  ['leaders.apply {', ['04-poster/main.pathogen']],
  ['import * as kit from "./parts/poster.pathogen";', [`${FOLDER}/${MAIN}`]],
  ['// The order, and the paper it names.', [`${FOLDER}/${MAIN}`]],
  ['let far = 500;', [`${FOLDER}/${PROOF}`]],
];
const listingThatStarts = (first: string): string | undefined => programListings.find((one) => one.startsWith(`${first}\n`));
const placed = PLACED.map(([first, files]) => {
  const listing = listingThatStarts(first);
  return { first, wanted: files, foundIn: listing ? foundIn(listing) : ['(the post has no listing that starts so)'] };
});
check(
  'each of those listings is in the sample the post places it in: the box and the scale in the first, metresBetween, the sum and coordinates in the second, along, the lowest and highest and spot in the third, three pieces of the fourth’s program, two of main.pathogen and one of proof.pathogen',
  placed.length === programListings.length && placed.every((one) => one.wanted.every((file) => one.foundIn.includes(file))),
  placed.filter((one) => !one.wanted.every((file) => one.foundIn.includes(file))),
);
// "`metresBetween`, `coordinates` and `feet`, as they are above": each, with `export`
// before it, is in the kit to the letter; and `fit` holds the box and the scale.
const feetIn3 = /^fn feet\(metres\) \{\n[\s\S]*?\n\}\n/m.exec(heights3)?.[0] ?? '(03-heights has no feet)\n';
const asAbove = [
  { name: 'metresBetween', inTheKit: excerptOf(`export ${listingThatStarts('fn metresBetween(here, there) {') ?? '(no such listing)\n'}`, kit) },
  { name: 'coordinates', inTheKit: excerptOf(`export ${listingThatStarts('fn coordinates(lonLat) {') ?? '(no such listing)\n'}`, kit) },
  { name: 'feet (the third sample’s, which the post describes)', inTheKit: excerptOf(`export ${feetIn3}`, kit) },
];
const indented = (listing: string): string => listing.replace(/^(?=.)/gm, '  ');
const fitInKit = /^export fn fit\(places, frame\) \{\n[\s\S]*?\n\}\n/m.exec(kit)?.[0] ?? '';
check(
  'the kit holds metresBetween, coordinates and feet "as they are above" (each with export before it, to the letter), and its `fit` is "the box and the scale above as one function": both listings are in it, line for line',
  asAbove.every((one) => one.inTheKit) &&
    excerptOf(indented(listingThatStarts('let west = places[0][0];') ?? '(none)\n'), fitInKit) &&
    excerptOf(indented(listingThatStarts('let narrow = cos(rad((south + north) / 2));') ?? '(none)\n'), fitInKit) &&
    /\*\*`metresBetween`, `coordinates` and `feet`,\*\* as they are above\./.test(told) &&
    /\*\*`fit`,\*\* which is the box and the scale above as one function/.test(told),
  { asAbove, fitHasTheBox: excerptOf(indented(listingThatStarts('let west = places[0][0];') ?? '(none)\n'), fitInKit), fitHasTheScale: excerptOf(indented(listingThatStarts('let narrow = cos(rad((south + north) / 2));') ?? '(none)\n'), fitInKit) },
);
const kitExports = [...kit.matchAll(/^export (?:fn|const) (\w+)/gm)].map((found) => found[1]);
const kitNamesInPost = [...new Set([...post.matchAll(/\bkit\.(\w+)/g)].map((found) => found[1]))];
// The functions the post names by themselves, in backticks; the rest it writes as `kit.name`.
const NAMED_IN_THE_KIT = ['metresBetween', 'coordinates', 'feet', 'steps', 'miles', 'milesAlong', 'placesOf', 'fit', 'routeLine', 'layout', 'look', 'lettering', 'titleBlock', 'endRings', 'highsAndLows', 'labelled', 'upright', 'orderNamed'];
const titleBlockInKit = /^export fn titleBlock\([^)]*\) \{\n[\s\S]*?\n\}\n/m.exec(kit)?.[0] ?? '';
check(
  'the kit is what "The kit" says: it exports every function the post names and every `kit.` name the post writes; titleBlock calls lettering four times; unit is a hundredth of the page’s width; upright turns each letter with .rotate(-90deg); credit returns a block of text and reads the file’s own properties; placesOf takes a MultiLineString too',
  NAMED_IN_THE_KIT.every((name) => kitExports.includes(name) && told.includes(`\`${name}\``)) &&
    kitNamesInPost.length > 8 &&
    kitNamesInPost.every((name) => kitExports.includes(name)) &&
    (titleBlockInKit.match(/\blettering\(/g) ?? []).length === 4 &&
    /`titleBlock` calls `lettering` four times/.test(told) &&
    kit.includes('  let unit = page.width / 100;') &&
    /`unit` is a hundredth of the page's width/.test(told) &&
    kit.includes('.rotate(-90deg)') &&
    /each letter gets `\.rotate\(-90deg\)` before it is drawn/.test(told) &&
    /export fn credit\(walk, page\) \{[\s\S]*?let source = walk\.properties;[\s\S]*?return &\{/.test(kit) &&
    /`kit\.credit` doesn't draw: it returns the line as a block of text/.test(told) &&
    kit.includes("if (kind == 'MultiLineString') {") &&
    /A walk recorded in several pieces is a `MultiLineString`/.test(told),
  { kitExports, notExported: [...NAMED_IN_THE_KIT, ...kitNamesInPost].filter((name) => !kitExports.includes(name)), notInThePost: NAMED_IN_THE_KIT.filter((name) => !told.includes(`\`${name}\``)), letteringCalls: (titleBlockInKit.match(/\blettering\(/g) ?? []).length },
);
const sharedLines = ['import * as kit from "./parts/poster.pathogen";', 'import table from "./data/orders.yaml";', TRACK_LINE];
check(
  `the finished sample is the files the post names (${[...FILES, FONT, PROJECT].join(', ')}), its project file lists two programs, ${MAIN} first, then ${PROOF}; proof.pathogen imports the same kit and table, calls kit.miles and kit.apart and never kit.mustAgree`,
  same(holds(FOLDER).sort(), [...FILES, PROJECT].sort()) &&
    same(fontsOf(FOLDER), [FONT]) &&
    same(PROGRAMS, [MAIN, PROOF]) &&
    sharedLines.every((line) => mainProgram.includes(`${line}\n`) && proofProgram.includes(`${line}\n`)) &&
    mainProgram.includes('kit.mustAgree(places, order);') &&
    proofProgram.includes('kit.miles(') &&
    proofProgram.includes('kit.apart(') &&
    !proofProgram.includes('mustAgree') &&
    says('`parts/poster.pathogen` is the kit').test(told) &&
    says('`data/orders.yaml` is the table').test(told) &&
    says('`data/enchantments.geojson` is the walk').test(told) &&
    says('`data/forest-service.geojson` is three trails from another source').test(told) &&
    says('`fonts/BebasNeue-Regular.ttf` is the font').test(told) &&
    says("`main.pathogen` draws an order's print").test(told) &&
    says('`proof.pathogen` is a check you can look at').test(told) &&
    says("`pathogen.json` lists the workspace's programs").test(told) &&
    /It calls `kit\.miles` and `kit\.apart` and never `kit\.mustAgree`, so nothing stops it/.test(told) &&
    /It imports the same kit and the same table as `main\.pathogen`/.test(told),
  { holds: holds(FOLDER), fonts: fontsOf(FOLDER), PROGRAMS },
);

// The compiler's messages. quoted-messages.ts prints each case as "== n. what ==", the
// change it made, and what the command line said; it leaves each case's drawing, when it
// compiled, as tmp/b8/messages/<n>/out.svg.
const messagesRun = spawnSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b8', 'quoted-messages.ts')], { encoding: 'utf8' });
const messages = messagesRun.stdout ?? '';
const summary = /\n(all \d+ cases went as expected[^\n]*|\d+ of \d+ cases did not go as expected)\s*$/.exec(messages)?.[1] ?? '(no last line)';
const cases = [...messages.replace(/\n(all \d+ cases|\d+ of \d+ cases)[^\n]*\s*$/, '\n').matchAll(/== (\d+)\. ([^\n]*) ==\nchange: ([^\n]*)\n([\s\S]*?)(?=\n== \d+\. |\s*$)/g)].map((found) => ({
  n: Number(found[1]),
  what: found[2],
  change: found[3],
  said: found[4].trim(),
}));
const COMPILED = '(compiled with no error)';
const caseOf = (which: RegExp): { n: number; what: string; change: string; said: string } => cases.find((one) => which.test(one.what)) ?? { n: 0, what: `(quoted-messages.ts has no case like ${String(which)})`, change: '', said: '' };
/** The drawing a case of quoted-messages.ts left, or nothing. */
const drawingOf = (one: { n: number }): string => (one.n > 0 && existsSync(join(MESSAGES, String(one.n), 'out.svg')) ? readFileSync(join(MESSAGES, String(one.n), 'out.svg'), 'utf8') : '');
check(
  `b8/quoted-messages.ts runs, and every one of its cases (${cases.length} of them) stops or compiles as its label says`,
  messagesRun.status === 0 && summary.startsWith(`all ${cases.length} cases went as expected`) && cases.length >= 23,
  { status: messagesRun.status, summary, cases: cases.length, stderr: (messagesRun.stderr ?? '').slice(-600) },
);
const compiles = cases.filter((one) => /compiles/.test(one.what));
check('every case of quoted-messages.ts that should compile does, with no warning', compiles.length > 0 && compiles.every((one) => one.said === COMPILED), compiles.filter((one) => one.said !== COMPILED));

// facts.json (b8/build-data.ts writes it): the numbers the post states. It is read now,
// not copied.
const facts = JSON.parse(readFileSync(join(HERE, 'facts.json'), 'utf8')) as Record<string, unknown>;
/** An entry of facts.json, by its keys. The script stops if facts.json no longer has it. */
const raw = (...keys: string[]): unknown => {
  let at: unknown = facts;
  for (const key of keys) at = (at as Record<string, unknown> | undefined)?.[key];
  if (at === undefined) throw new Error(`facts.json no longer has ${keys.join(' > ')}`);
  return at;
};
const num = (...keys: string[]): number => {
  const at = raw(...keys);
  if (typeof at !== 'number') throw new Error(`facts.json: ${keys.join(' > ')} is not a number`);
  return at;
};
interface Landmark {
  name: string;
  kind: string;
  nearestPlace: number;
  walkMetresThere: number;
  walkFeetThere: number;
  metresFromTheWalk: number;
}
interface Turn {
  place: number;
  miles: number;
  metres: number;
  feet: number;
  nearestNamed: string;
  metresToIt: number;
}
const landmarks = raw('heights', 'landmarks') as Landmark[];
const turns = raw('heights', 'turnsBy', '60') as Turn[];
const pieces = raw('forestService', 'pieces') as { name: string; points: number; miles: number }[];

// shoot-route-results.json (b8/shoot-route.ts writes it): what the screenshots' run measured.
interface Shot {
  pdf: { namedByTheBrowser: string; background: string; bleedAndCropMarks: boolean; bytes: number; page: { points: number[]; millimetres: number[] }; bleedFill: string; paperFill: string };
  pdfWithoutBleed: { bleedAndCropMarks: boolean; page: { points: number[]; millimetres: number[] } };
  pdfWithBackgroundAsItComes: { background: string; bleedFill: string; paperFill: string; page: { millimetres: number[] } };
  posterText: string[];
  proofWords: string[];
  profileLabels: { labels: { x: number; outlines: number; box: number[] }[]; least: Record<string, number> };
  pictures: Record<string, number[]>;
}
const shot = JSON.parse(readFileSync(join(HERE, 'shoot-route-results.json'), 'utf8')) as Shot;

// check-route-results.json (b8/check-route.ts writes it): the lengths worked out a second
// way. That script may be mid-change: its results are read for what they say now, and a
// failing or missing entry there is a note here, not a failure.
interface Worked {
  name: string;
  ok: boolean;
  detail?: unknown;
}
const worked = ((): Worked[] | null => {
  try {
    return (JSON.parse(readFileSync(join(HERE, 'check-route-results.json'), 'utf8')) as { checks: Worked[] }).checks;
  } catch {
    return null;
  }
})();
const workedSays = (which: RegExp): boolean | null => {
  const entry = worked?.find((one) => which.test(one.name));
  return entry ? entry.ok : null;
};
note('check-route-results.json as it is now (another script’s, which may be mid-change): how many of its checks pass, and each that fails', {
  read: worked !== null,
  checks: worked?.length ?? 0,
  passing: worked?.filter((one) => one.ok).length ?? 0,
  failing: worked?.filter((one) => !one.ok).map((one) => one.name) ?? [],
});

// The walk's sums, worked out here from the files with the kit's own constants: a port of
// the kit's metresBetween, miles, feet, highsAndLows and labelled.
const METRES_PER_DEGREE = Number(/^const metresPerDegree = (\d+);$/m.exec(kit)?.[1]);
const METRES_PER_MILE = Number(/^const metresPerMile = ([\d.]+);$/m.exec(kit)?.[1]);
const ALLOWED = Number(/^export const allowed = ([\d.]+);$/m.exec(kit)?.[1]);
const LEAST = Number(/for \(index in highsAndLows\(places, (\d+)\)\) \{/.exec(kit)?.[1]);
// How near a named place gives a high or low point its name, and how far off the walk a
// named place may be: both read from the kit's `labelled`.
const WITHIN = Number(/if \(apart < (\d+) && nearest\.name == ''\) \{/.exec(kit)?.[1]);
const OFF_THE_WALK = Number(/if \(apart >= \d+ && offTheWalk <= (\d+)\) \{/.exec(kit)?.[1]);
const FAR = Number(/^let far = (\d+);$/m.exec(proofProgram)?.[1]);
const rad = (degrees: number): number => (degrees * Math.PI) / 180;
const metresBetween = (here: number[], there: number[]): number => {
  const north = (there[1] - here[1]) * METRES_PER_DEGREE;
  const east = (there[0] - here[0]) * METRES_PER_DEGREE * Math.cos(rad(here[1]));
  return Math.sqrt(north * north + east * east);
};
const stepsOf = (line: number[][]): number[] => line.slice(1).map((place, at) => metresBetween(line[at], place));
const milesOf = (line: number[][]): number => stepsOf(line).reduce((sum, step) => sum + step, 0) / METRES_PER_MILE;
const feetOf = (metres: number): string => {
  const whole = Math.round(metres / 0.3048);
  return whole < 1000 ? String(whole) : `${Math.floor(whole / 1000)},${String(whole % 1000).padStart(3, '0')}`;
};
const coordinatesOf = (lonLat: number[]): string => `${Math.abs(lonLat[1]).toFixed(4)}° ${lonLat[1] < 0 ? 'S' : 'N'}, ${Math.abs(lonLat[0]).toFixed(4)}° ${lonLat[0] < 0 ? 'W' : 'E'}`;
function highsAndLows(line: number[][], least: number): number[] {
  const found = [0];
  let rising = 0;
  let high = 0;
  let low = 0;
  line.forEach((lonLat, index) => {
    const height = lonLat[2];
    if (height > line[high][2]) high = index;
    if (height < line[low][2]) low = index;
    if (rising >= 0 && line[high][2] - height >= least) {
      if (rising !== 0) found.push(high);
      rising = -1;
      high = index;
      low = index;
    } else if (rising <= 0 && height - line[low][2] >= least) {
      if (rising !== 0) found.push(low);
      rising = 1;
      high = index;
      low = index;
    }
  });
  if (found[found.length - 1] !== line.length - 1) found.push(line.length - 1);
  return found;
}
const nearestTo = (line: number[][], somewhere: number[]): number => {
  let best = 0;
  line.forEach((lonLat, index) => {
    if (metresBetween(lonLat, somewhere) < metresBetween(line[best], somewhere)) best = index;
  });
  return best;
};
function labelled(line: number[][], named: { name: string; at: number[] }[]): { index: number; name: string }[] {
  const labels = highsAndLows(line, LEAST).map((index) => ({ index, name: index === 0 ? 'Start' : index === line.length - 1 ? 'Finish' : '' }));
  for (const place of named) {
    const index = nearestTo(line, place.at);
    const offTheWalk = metresBetween(line[index], place.at);
    let nearestLabel = labels[0];
    for (const label of labels) {
      if (metresBetween(line[label.index], line[index]) < metresBetween(line[nearestLabel.index], line[index])) nearestLabel = label;
    }
    const apart = metresBetween(line[nearestLabel.index], line[index]);
    if (apart < WITHIN && nearestLabel.name === '') nearestLabel.name = place.name;
    if (apart >= WITHIN && offTheWalk <= OFF_THE_WALK) labels.push({ index, name: place.name });
  }
  return labels.sort((one, other) => one.index - other.index);
}
// The walk's length with its climb counted: each step as the long side of the triangle its
// length on the map and its change of height make.
const milesOnTheGround = (line: number[][]): number => line.slice(1).reduce((sum, place, at) => sum + Math.hypot(metresBetween(line[at], place), place[2] - line[at][2]), 0) / METRES_PER_MILE;
const myMiles = milesOf(places);
const myShortMiles = milesOf(shortPlaces);
const mySteps = stepsOf(places);
const myShortSteps = stepsOf(shortPlaces);
const myTurns = highsAndLows(places, LEAST);
const myLabels = labelled(
  places,
  namedPoints.map((feature) => ({ name: feature.properties.name, at: feature.geometry.coordinates as number[] })),
);
// A label as the print letters it (Bebas Neue has capitals only), as the alt text reads it.
const labelWords = myLabels.map((label) => `${feetOf(places[label.index][2])} FT ${label.name.toUpperCase()}`);
const highestPlace = places.reduce((best, lonLat, index) => (lonLat[2] > places[best][2] ? index : best), 0);
const alongOf = (index: number): number => stepsOf(places.slice(0, index + 1)).reduce((sum, step) => sum + step, 0) / METRES_PER_MILE;

// The message the post prints as what the error panel says, in the panel's own three lines:
// the file, "Line n: the message", and "called from …". The command line says the same in
// two lines ("Error: file line n, col c: the message", then "  called from …"), which is
// what quoted-messages.ts prints.
const text = fences('text');
const panelListing = (text[0] ?? '').replace(/\n$/, '');
const shortCase = caseOf(/Forest Service's file in place of OpenStreetMap's \(main\.pathogen\)/);
const quotedParts = /^(\S+)\nLine (\d+): (.*)\ncalled from (\S+) line (\d+)$/.exec(panelListing);
const commandLineParts = /^Error: (\S+) line (\d+), col (\d+): (.*)\n {2}called from (\S+) line (\d+)$/.exec(shortCase.said);
const QUOTED = quotedParts ? { file: quotedParts[1], line: Number(quotedParts[2]), message: quotedParts[3], caller: quotedParts[4], callerLine: Number(quotedParts[5]) } : null;
const SAID = commandLineParts ? { file: commandLineParts[1], line: Number(commandLineParts[2]), column: Number(commandLineParts[3]), message: commandLineParts[4], caller: commandLineParts[5], callerLine: Number(commandLineParts[6]) } : null;
const lineOf = (file: string, has: string): number => file.split('\n').findIndex((line) => line.includes(has)) + 1;
const ASSERT_LINE = lineOf(kit, 'assert(apart(places, order) <= allowed,');
check(
  'the one message the post prints as a listing is, in its file, its words and its "called from" line, what the compiler says for main.pathogen with the Forest Service’s file imported (quoted-messages.ts, case 3)',
  text.length === 1 && QUOTED !== null && SAID !== null && same([QUOTED.file, QUOTED.message, QUOTED.caller, QUOTED.callerLine], [SAID.file, SAID.message, SAID.caller, SAID.callerLine]) && QUOTED.message.startsWith('assertion failed: '),
  { inThePost: panelListing.split('\n'), quotedMessagesSays: shortCase.said },
);
check(
  `and its line: the post’s "Line ${QUOTED?.line ?? '?'}" is the line the compiler gives, which is the line of the kit’s \`assert\` in \`mustAgree\` (line ${ASSERT_LINE} of ${KIT}, at the column the command line gives); "called from main.pathogen line ${QUOTED?.callerLine ?? '?'}" is main’s call of kit.mustAgree`,
  QUOTED !== null &&
    SAID !== null &&
    QUOTED.file === KIT &&
    QUOTED.line === SAID.line &&
    SAID.line === ASSERT_LINE &&
    QUOTED.line === ASSERT_LINE &&
    kit.split('\n')[SAID.line - 1].indexOf('assert(') + 1 === SAID.column &&
    QUOTED.caller === MAIN &&
    lineOf(mainProgram, 'kit.mustAgree(') === QUOTED.callerLine &&
    /^export fn mustAgree\(places, order\) \{$/.test(kit.split('\n')[ASSERT_LINE - 3] ?? ''),
  { thePostSaysLine: QUOTED?.line, theCompilerSaysLine: SAID?.line, theAssertIsOnLine: ASSERT_LINE, thatLineOfTheKit: kit.split('\n')[(QUOTED?.line ?? 1) - 1]?.slice(0, 80), theLineThePostNames: `line ${QUOTED?.line}: ${kit.split('\n')[(QUOTED?.line ?? 1) - 1]?.trim().slice(0, 60)}`, mustAgreeIsCalledOnLine: lineOf(mainProgram, 'kit.mustAgree(') },
);
const proofShortCase = caseOf(/the same change in proof\.pathogen: compiles/);
check(
  'the one-line listing is a changed line, not an excerpt: the line it replaces, the import of the walk, is in main.pathogen and in proof.pathogen exactly once each; quoted-messages.ts makes this very change in each (cases 3 and 4), and the post says where',
  pathogen.includes(`${SHORT_LINE}\n`) &&
    foundIn(`${SHORT_LINE}\n`).length === 0 &&
    mainProgram.split(TRACK_LINE).length === 2 &&
    proofProgram.split(TRACK_LINE).length === 2 &&
    shortCase.change.includes(`\`${TRACK_LINE}\` becomes \`${SHORT_LINE}\``) &&
    proofShortCase.change.includes(`\`${TRACK_LINE}\` becomes \`${SHORT_LINE}\``) &&
    /Open `main\.pathogen` and change the walk's file to the other one in the `data` folder:/.test(told) &&
    /Put `main\.pathogen` back as it was\. Open `proof\.pathogen`, choose \*\*proof\*\* on the chip beside the preview's zoom controls, so that the preview shows its drawing, and change its import to the Forest Service's file:/.test(told),
  { changedLine: SHORT_LINE, inMain: mainProgram.split(TRACK_LINE).length - 1, inProof: proofProgram.split(TRACK_LINE).length - 1, case3: shortCase.change, case4: proofShortCase.change },
);

// 2. The table's messages, which the post quotes in italics, and what else it says stops.
const noDate = caseOf(/the date left out of the first order/);
const quotedMiles = caseOf(/a distance in quotes: miles: "18"/);
const bareColour = caseOf(/a colour with no quotes: background: #f4f1ea/);
const noSuchOrder = caseOf(/an order the table doesn't have: first lite/);
const noSuchPaper = caseOf(/a paper the table doesn't have: paper: A2/);
const sideways = caseOf(/a paper on its side: A3 as 420 wide and 297 tall/);
const twoOfAName = caseOf(/two orders with one name/);
// A message as the compiler gives it: what follows "assertion failed: " on the command
// line's first line. The post's italics are held to that, whole and word for word.
const messageOf = (one: { said: string }): string => /^Error: \S+ line \d+, col \d+: assertion failed: (.*)$/.exec(one.said.split('\n')[0])?.[1] ?? '(the case did not stop on an assert)';
const italics = [...unfenced(sectionOf('## The table')).replace(/\s+/g, ' ').matchAll(/\*([^*]+)\*/g)].map((found) => found[1]);
check(
  'the three messages "The table" quotes in italics are the compiler’s, each whole and word for word: an order with no date, miles: "18", and a colour typed without its quotes (quoted-messages.ts)',
  same(italics, [messageOf(noDate), messageOf(quotedMiles), messageOf(bareColour)]) &&
    messageOf(noDate).startsWith(`the order ${FIRST.name} needs a date`) &&
    messageOf(quotedMiles).startsWith(`the order ${FIRST.name} needs miles`) &&
    messageOf(bareColour).startsWith(`the order ${FIRST.name} needs a colour for background`) &&
    says(`An order with no \`date\` stops the program with *${messageOf(noDate)}*.`).test(told) &&
    says(`\`miles: "18"\` stops it with *${messageOf(quotedMiles)}*.`).test(told) &&
    says(`With it, the message is *${messageOf(bareColour)}*.`).test(told) &&
    says('`background: #f4f1ea` is an empty value followed by a comment').test(told) &&
    bareColour.change.includes('`background: "#f4f1ea"` becomes `background: #f4f1ea`'),
  { inItalicsInThePost: italics, theCompilerSays: [messageOf(noDate), messageOf(quotedMiles), messageOf(bareColour)] },
);
check(
  'and what else that section says stops the program does stop it: a name the table doesn’t have gets a message that lists the names it does have (for an order and for a paper), two rows with one name are refused, and so is a paper wider than it is tall',
  messageOf(noSuchOrder) === `no order is named first lite: the table has [${orders.map((order) => order.name).join(', ')}]` &&
    messageOf(noSuchPaper) === `no paper is named A2: the table has [${papers.map((paper) => paper.name).join(', ')}]` &&
    /^2 rows are named first light/.test(messageOf(twoOfAName)) &&
    messageOf(sideways).startsWith('the paper A3 is 420 wide and 297 tall.') &&
    /A name the table doesn't have gets a message that lists the names it does have, two rows with one name are refused, and so is a paper wider than it is tall: the kit's layout is for an upright page\./.test(told),
  { noSuchOrder: noSuchOrder.said, noSuchPaper: noSuchPaper.said, twoOfAName: twoOfAName.said, sideways: sideways.said },
);

// A change the post invites or describes that quoted-messages.ts doesn't make: it is made
// here, in a copy of the sample under tmp/, and the command line run on it.
function compileChanged(label: string, program: string, change: (folder: string) => void): { status: number | null; said: string; drawing: string } {
  const folder = join(SCRATCH, 'changed', label);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  cpSync(join(SAMPLES, FOLDER), folder, { recursive: true, filter: (from) => !from.includes('previews') && !from.endsWith('.svg') });
  change(folder);
  const out = join(folder, 'out.svg');
  const result = spawnSync('npx', ['tsx', 'src/cli.ts', join(folder, program), '--print-logs', `--output-svg-file=${out}`], { encoding: 'utf8' });
  return { status: result.status, said: (result.stderr ?? '').trim().replaceAll(`${folder}/`, ''), drawing: existsSync(out) ? readFileSync(out, 'utf8') : '' };
}
const rewrite = (folder: string, file: string, change: (text: string) => string): void => writeFileSync(join(folder, file), change(readFileSync(join(folder, file), 'utf8')));
const rewalk = (folder: string, change: (data: { features: Feature[] }) => void): void =>
  rewrite(folder, WALK, (textNow) => {
    const data = JSON.parse(textNow) as { features: Feature[] };
    change(data);
    return JSON.stringify(data);
  });

// The drawings compile:samples wrote.
const textsOf = (svg: string): string[] => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((found) => found[1]);
const elementsOf = (svg: string): string[] => {
  const out: string[] = [];
  for (const found of svg.matchAll(/<(\w+) data-layer-name="([^"]*)"/g)) {
    const one = `${found[1]} ${found[2]}`;
    if (out[out.length - 1] !== one) out.push(one);
  }
  return out;
};
const attrOf = (svg: string, layer: string, attr: string): string => new RegExp(`data-layer-name="${layer}"[^>]*? ${attr}="([^"]*)"`).exec(svg)?.[1] ?? '';
/** How many pieces a path holds: each starts with a move. */
const piecesOf = (d: string): number => (d.match(/M /g) ?? []).length;
const linesOf = (d: string): number[][] => [...d.matchAll(/L (-?[\d.]+) (-?[\d.]+)/g)].map((found) => [Number(found[1]), Number(found[2])]);
const viewBoxOf = (svg: string): string => /<svg[^>]* viewBox="([^"]*)"/.exec(svg)?.[1] ?? '';
const rgb = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const hue = (hex: string): string => {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return `(not a colour: ${hex})`;
  const [r, g, b] = rgb(hex);
  const most = Math.max(r, g, b);
  if (most - Math.min(r, g, b) < 24) return most < 60 ? 'black' : most > 235 ? 'white' : 'grey';
  if (b > r && b > g) return 'blue';
  if (g > r && g > b) return 'green';
  if (r >= g && g >= b) return g / r > 0.8 ? 'yellow' : g / r > 0.25 ? 'orange' : 'red';
  return 'another colour';
};
const sources = readFileSync(join(HERE, 'sources.md'), 'utf8').replace(/\s+/g, ' ');

// 4. What the drawings hold.
// The viewBox a program defines in plain numbers; the two prints define theirs from a page
// (the fourth's written in the program, the fifth's a row of the table).
const definedIn = (program: string): string => /^define ViewBox\((\d+), (\d+), (\d+), (\d+)\);$/m.exec(program)?.slice(1, 5).join(' ') ?? '(the program defines no ViewBox in plain numbers)';
const page4 = /^let page = \{\n {2}width: (\d+),\n {2}height: (\d+),\n\};$/m.exec(poster4)?.slice(1, 3) ?? ['?', '?'];
const DRAWINGS: { name: string; svg: string; program: string; viewBox: string; layers: string[] }[] = [
  { name: '01-line', svg: lineDrawing, program: line1, viewBox: definedIn(line1), layers: ['path paper', 'path route'] },
  { name: '02-length', svg: lengthDrawing, program: length2, viewBox: definedIn(length2), layers: ['path paper', 'g drawing', 'path route', 'path marks', 'text words'] },
  { name: '03-heights', svg: heightsDrawing, program: heights3, viewBox: definedIn(heights3), layers: ['path paper', 'g drawing', 'path heights', 'path marks', 'text words'] },
  { name: '04-poster', svg: posterDrawing, program: poster4, viewBox: `0 0 ${page4.join(' ')}`, layers: ['path sheet', 'g drawing', 'path route', 'path marks', 'g climb', 'path heights', 'path leaders', 'g words', 'path ink', 'text small'] },
  { name: `${FOLDER} main`, svg: mainDrawing, program: mainProgram, viewBox: `0 0 ${paperOf(FIRST).width} ${paperOf(FIRST).height}`, layers: ['path sheet', 'g drawing', 'path route', 'path marks', 'g climb', 'path heights', 'path leaders', 'g words', 'path ink', 'text small'] },
  { name: `${FOLDER} proof`, svg: proofDrawing, program: proofProgram, viewBox: definedIn(proofProgram), layers: ['path page', 'g drawing', 'path trail', 'path dots', 'path gaps', 'text words'] },
];
const declaredIn = (program: string): string[] => [...program.matchAll(/\b(?:PathLayer|TextLayer|GroupLayer)\('(\w+)'\)/g)].map((found) => found[1]);
const drawingsSeen = DRAWINGS.map((one) => ({
  name: one.name,
  viewBox: viewBoxOf(one.svg),
  wanted: one.viewBox,
  layers: elementsOf(one.svg),
  declared: declaredIn(one.program),
  right: viewBoxOf(one.svg) === one.viewBox && same(elementsOf(one.svg), one.layers) && same([...new Set(elementsOf(one.svg).map((layer) => layer.split(' ')[1]))].sort(), [...declaredIn(one.program)].sort()),
}));
check(
  'each drawing on disk has the viewBox its program defines (the fourth A4, 210 by 297; the print the first order’s paper, A3, 297 by 420) and the layers its program declares, by name and in order',
  drawingsSeen.every((one) => one.right) && same(page4, ['210', '297']) && FIRST.paper === 'A3' && viewBoxOf(mainDrawing) === '0 0 297 420' && mainDrawing.includes('width="297" height="420"') && mainProgram.includes('define ViewBox(0, 0, page.width, page.height);') && poster4.includes('define ViewBox(0, 0, page.width, page.height);'),
  drawingsSeen.filter((one) => !one.right),
);
note('each drawing’s viewBox, as its program defines it', drawingsSeen.map((one) => `${one.name}: ${one.viewBox}`));
const ROUTES: [string, string, string][] = [
  ['01-line', lineDrawing, 'route'],
  ['02-length', lengthDrawing, 'route'],
  ['04-poster', posterDrawing, 'route'],
  [`${FOLDER} main`, mainDrawing, 'route'],
  [`${FOLDER} proof`, proofDrawing, 'trail'],
];
const routesSeen = ROUTES.map(([name, svg, layer]) => ({ name, moves: piecesOf(attrOf(svg, layer, 'd')), lines: linesOf(attrOf(svg, layer, 'd')).length }));
const profilesSeen = [
  ['03-heights', heightsDrawing],
  ['04-poster', posterDrawing],
  [`${FOLDER} main`, mainDrawing],
].map(([name, svg]) => ({ name, moves: piecesOf(attrOf(svg, 'heights', 'd')), lines: linesOf(attrOf(svg, 'heights', 'd')).length, closed: / Z$/i.test(attrOf(svg, 'heights', 'd').trim()) }));
check(
  `the walk’s line in each drawing that has one is one line through the file’s ${places.length} places (a move, then a line to each place), the proof holds a dot for each, and each profile is one closed shape through ${places.length} points and back along its foot`,
  routesSeen.every((one) => one.moves === 1 && one.lines === places.length) &&
    piecesOf(attrOf(proofDrawing, 'dots', 'd')) === places.length &&
    profilesSeen.every((one) => one.moves === 1 && one.lines === places.length + 1 && one.closed),
  { routesSeen, dots: piecesOf(attrOf(proofDrawing, 'dots', 'd')), profilesSeen },
);
const firstOf = (svg: string, layer: string): number[] => linesOf(attrOf(svg, layer, 'd'))[0] ?? [NaN, NaN];
const lastOf = (svg: string, layer: string): number[] => linesOf(attrOf(svg, layer, 'd')).slice(-1)[0] ?? [NaN, NaN];
/** The middle of a drawing's page, from its viewBox. */
const middleOf = (svg: string): number[] => {
  const [left, top, width, height] = viewBoxOf(svg).split(' ').map(Number);
  return [left + width / 2, top + height / 2];
};
check(
  'the first drawing is as its caption says: "The walk starts at the upper left and ends at the upper right" (its first place is in the upper left quarter of the page, its last in the upper right), in a dark green line on pale paper',
  firstOf(lineDrawing, 'route')[0] < middleOf(lineDrawing)[0] &&
    firstOf(lineDrawing, 'route')[1] < middleOf(lineDrawing)[1] &&
    lastOf(lineDrawing, 'route')[0] > middleOf(lineDrawing)[0] &&
    lastOf(lineDrawing, 'route')[1] < middleOf(lineDrawing)[1] &&
    hue(attrOf(lineDrawing, 'route', 'stroke')) === 'green' &&
    hue(attrOf(lineDrawing, 'paper', 'fill')) === 'white' &&
    /The walk starts at the upper left and ends at the upper right\./.test(told),
  { first: firstOf(lineDrawing, 'route'), last: lastOf(lineDrawing, 'route'), stroke: attrOf(lineDrawing, 'route', 'stroke') },
);
const LENGTH_WORDS = [`${places.length} places, ${myMiles.toFixed(1)} miles`, `from ${coordinatesOf(places[0])}`, `to ${coordinatesOf(places[places.length - 1])}`];
check(
  `the second drawing’s words are the length worked out here from the file with the kit’s formula and its two ends as coordinates (${LENGTH_WORDS.join(' / ')}), and it has a ring at each end, as its caption says`,
  same(textsOf(lengthDrawing), LENGTH_WORDS) && piecesOf(attrOf(lengthDrawing, 'marks', 'd')) === 2 && /The same walk with its length, worked out from its places, and a ring at each end\./.test(told),
  { inTheDrawing: textsOf(lengthDrawing), workedOutHere: LENGTH_WORDS, rings: piecesOf(attrOf(lengthDrawing, 'marks', 'd')) },
);
const lowestPlace = places.reduce((best, lonLat, index) => (lonLat[2] < places[best][2] ? index : best), 0);
const HEIGHT_WORDS = [
  `Start: ${feetOf(places[0][2])} ft`,
  `Highest: ${feetOf(places[highestPlace][2])} ft, ${alongOf(highestPlace).toFixed(1)} miles along`,
  `Lowest: ${feetOf(places[lowestPlace][2])} ft, ${alongOf(lowestPlace).toFixed(1)} miles along`,
  `Finish: ${feetOf(places[places.length - 1][2])} ft, ${myMiles.toFixed(1)} miles along`,
];
const profilePoints = linesOf(attrOf(heightsDrawing, 'heights', 'd')).slice(0, places.length);
const profileTop = profilePoints.reduce((best, point) => (point[1] < best[1] ? point : best), [NaN, Infinity]);
const ringAt = /^M (-?[\d.]+) (-?[\d.]+) a (-?[\d.]+) /.exec(attrOf(heightsDrawing, 'marks', 'd'));
const ringCentre = ringAt ? [Number(ringAt[1]) + Number(ringAt[3]), Number(ringAt[2])] : [NaN, NaN];
check(
  `the third drawing’s words are the heights worked out here from the file’s third numbers (${HEIGHT_WORDS.join(' / ')}), and "The ring is its highest place": its one ring is centred on the profile’s topmost point`,
  same(textsOf(heightsDrawing), HEIGHT_WORDS) && piecesOf(attrOf(heightsDrawing, 'marks', 'd')) === 1 && Math.abs(ringCentre[0] - profileTop[0]) < 0.01 && Math.abs(ringCentre[1] - profileTop[1]) < 0.01 && /The ring is its highest place\./.test(told),
  { inTheDrawing: textsOf(heightsDrawing), workedOutHere: HEIGHT_WORDS, ringCentre, profileTop },
);
const PROOF_WORDS = (line: number[][], stepsNow: number[]): string[] => [
  `${line.length} places add up to ${milesOf(line).toFixed(1)} miles.`,
  `The order prints ${FIRST.miles} miles: ${((Math.abs(milesOf(line) - Number(FIRST.miles)) / Number(FIRST.miles)) * 100).toFixed(1)}% apart, and ${ALLOWED * 100}% is allowed.`,
  `The longest step is ${Math.max(...stepsNow).toFixed(0)} m.`,
  `Steps longer than ${FAR} m: ${stepsNow.filter((step) => step > FAR).length}.`,
];
const proofShortDrawing = drawingOf(proofShortCase);
const alt2 = /^!\[(.*)\]\(images\/\S+?-proof\.png/m.exec(post)?.[1] ?? '';
check(
  'proof’s drawing on disk reads what is worked out here for OpenStreetMap’s file (no step over 500 m, no orange line), and with the Forest Service’s file (quoted-messages.ts, case 4) it reads the four lines the second screenshot’s alt text quotes, which are the ones the screenshots’ run read from the preview (shoot-route-results.json) and the ones worked out here: one orange line with a ring at each end, and a dot for each of the file’s places',
  same(textsOf(proofDrawing), PROOF_WORDS(places, mySteps)) &&
    attrOf(proofDrawing, 'gaps', 'd') === '' &&
    proofShortCase.said === COMPILED &&
    same(textsOf(proofShortDrawing), PROOF_WORDS(shortPlaces, myShortSteps)) &&
    same(textsOf(proofShortDrawing), shot.proofWords) &&
    alt2.includes(`"${shot.proofWords.join(' ')}"`) &&
    piecesOf(attrOf(proofShortDrawing, 'gaps', 'd')) === 3 &&
    hue(attrOf(proofShortDrawing, 'gaps', 'stroke')) === 'orange' &&
    piecesOf(attrOf(proofShortDrawing, 'dots', 'd')) === shortPlaces.length,
  { onDisk: textsOf(proofDrawing), workedOutHere: PROOF_WORDS(places, mySteps), withTheForestServicesFile: textsOf(proofShortDrawing), workedOutHereForIt: PROOF_WORDS(shortPlaces, myShortSteps), theScreenshotsRun: shot.proofWords, gapsPieces: piecesOf(attrOf(proofShortDrawing, 'gaps', 'd')) },
);

// The print's labels. Their words are outlines, so they can't be read from the drawing:
// what can be is where each stands (its dashed line), and how many letters it has.
const alt1 = /^!\[(.*)\]\(images\/\S+?-files\.png/m.exec(post)?.[1] ?? '';
const labelsInAlt = [...alt1.matchAll(/"(\d,\d{3} FT [A-Z ]+)"/g)].map((found) => found[1]);
const leadersOf = (svg: string): number[][] => [...attrOf(svg, 'leaders', 'd').matchAll(/M (-?[\d.]+) (-?[\d.]+) L (-?[\d.]+) (-?[\d.]+)/g)].map((found) => found.slice(1, 5).map(Number));
const mainLeaders = leadersOf(mainDrawing);
const FACT_LABELS = [
  `${feetOf(num('heights', 'startMetres'))} FT START`,
  ...[...landmarks.filter((place) => !turns.some((turn) => turn.nearestNamed === place.name && turn.metresToIt < WITHIN && turn.place !== 0 && turn.place !== places.length - 1)).map((place) => ({ at: place.nearestPlace, words: `${feetOf(place.walkMetresThere)} FT ${place.name.toUpperCase()}` })), ...turns.slice(1, -1).map((turn) => ({ at: turn.place, words: `${feetOf(turn.metres)} FT ${turn.nearestNamed.toUpperCase()}` }))].sort((a, b) => a.at - b.at).map((label) => label.words),
  `${feetOf(num('heights', 'finishMetres'))} FT FINISH`,
];
check(
  `the print carries seven labels, and the first screenshot’s alt text reads them as they are: ${labelWords.join('; ')} (worked out here with a port of the kit’s highsAndLows and labelled, and the same from facts.json’s turns and named places), in walking order`,
  myLabels.length === 7 &&
    same(labelsInAlt, labelWords) &&
    same(FACT_LABELS, labelWords) &&
    same(myTurns, turns.map((turn) => turn.place)) &&
    /with seven small labels standing upright over it, each on a thin dashed line/.test(told),
  { workedOutHere: labelWords, fromFactsJson: FACT_LABELS, inTheAltText: labelsInAlt, turns: myTurns },
);
check(
  'the print’s drawing has seven dashed lines up to its labels, one over each labelled place of the profile, and the screenshots’ run measured seven labels in the preview, each over its dashed line and each with as many letters as its words have (shoot-route-results.json); the fourth sample’s drawing has seven too ("with seven labels: its two ends, its high point, and four lakes it passes")',
  mainLeaders.length === 7 &&
    leadersOf(posterDrawing).length === 7 &&
    attrOf(mainDrawing, 'leaders', 'stroke-dasharray') !== '' &&
    shot.profileLabels.labels.length === 7 &&
    shot.profileLabels.labels.every((label, at) => Math.abs(label.x - (mainLeaders[at]?.[0] ?? NaN)) < 0.02 && label.outlines === labelWords[at].replace(/ /g, '').length) &&
    myLabels.every((label, at) => Math.abs((linesOf(attrOf(mainDrawing, 'heights', 'd'))[label.index]?.[0] ?? NaN) - (mainLeaders[at]?.[0] ?? NaN)) < 0.001) &&
    landmarks.filter((place) => place.kind === 'water').length === 4 &&
    /with seven labels: its two ends, its high point, and four lakes it passes, each with the walk's height there\./.test(told),
  { leaders: mainLeaders.map((leader) => leader[0]), measured: shot.profileLabels.labels.map((label) => `${label.x}: ${label.outlines} letters`), letters: labelWords.map((words) => words.replace(/ /g, '').length), lakes: landmarks.filter((place) => place.kind === 'water').map((place) => place.name) },
);
const walkProps = geo.features[0].properties;
const CREDIT = `${walkProps.credit} · ${walkProps.terms} · ${walkProps.heights}`;
const titleWords = [FIRST.title.toUpperCase(), FIRST.subtitle.toUpperCase(), `${FIRST.miles} MILES · ${FIRST.date.toUpperCase()}`];
const noCredit = caseOf(/a walk whose file names no credit/);
check(
  `the credit line on the print is the file’s own words, "${CREDIT}": the one line of text in the fourth and the fifth drawing, what the screenshots’ run read from the preview, and what the first screenshot’s alt text quotes; a file that names none gets no line (quoted-messages.ts)`,
  same(textsOf(mainDrawing), [CREDIT]) &&
    same(textsOf(posterDrawing), [CREDIT]) &&
    same(shot.posterText, [CREDIT]) &&
    alt1.includes(`"${CREDIT}"`) &&
    CREDIT === 'Map data from OpenStreetMap · openstreetmap.org/copyright · Heights: U.S. Geological Survey' &&
    attrOf(mainDrawing, 'small', 'font-family') === 'Georgia, serif' &&
    /so it is a text layer in a serif face/.test(told) &&
    noCredit.said === COMPILED &&
    textsOf(drawingOf(noCredit)).length === 0 &&
    drawingOf(noCredit) !== '' &&
    /a file from another source brings its own credit, and a file with none gets no line/.test(told) &&
    /the kit prints no credit for a file that names none/.test(told),
  { inTheFile: CREDIT, main: textsOf(mainDrawing), fourth: textsOf(posterDrawing), theScreenshotsRun: shot.posterText, withNoCredit: textsOf(drawingOf(noCredit)) },
);
check(
  `the first screenshot’s alt text gives the print’s lettering as the first order has it, in capitals: ${titleWords.map((words) => `"${words}"`).join(', ')}; the order’s colours are a pale sheet, a dark green ink and an orange accent, and the print has a ring at the walk’s start and a ring with a dot in it at its end (three circles)`,
  titleWords.every((words) => alt1.includes(`"${words}"`)) &&
    hue(FIRST.background) === 'white' &&
    hue(FIRST.ink) === 'green' &&
    hue(FIRST.accent) === 'orange' &&
    attrOf(mainDrawing, 'sheet', 'fill') === FIRST.background &&
    attrOf(mainDrawing, 'route', 'stroke') === FIRST.ink &&
    attrOf(mainDrawing, 'marks', 'stroke') === FIRST.accent &&
    attrOf(mainDrawing, 'heights', 'fill') === FIRST.accent &&
    attrOf(mainDrawing, 'ink', 'fill') === FIRST.ink &&
    piecesOf(attrOf(mainDrawing, 'marks', 'd')) === 3 &&
    /a dark green line that runs down from the upper left, across, and up to the upper right, with an orange ring where it starts and an orange ring with a dot in it where it ends/.test(told),
  { titleWords, missingFromTheAlt: titleWords.filter((words) => !alt1.includes(`"${words}"`)), colours: [FIRST.background, FIRST.ink, FIRST.accent], circles: piecesOf(attrOf(mainDrawing, 'marks', 'd')) },
);
const walkCopies = EMBEDS.map((embed) => ({ folder: embed.folder, sha: sha(join(SAMPLES, embed.folder, WALK)).slice(0, 16) }));
const firstComment = (program: string): string => program.slice(0, program.search(/^(?!\/\/)/m));
const PROGRAMS_THAT_DRAW: [string, string, boolean][] = [
  ['01-line/main.pathogen', line1, false],
  ['02-length/main.pathogen', length2, false],
  ['03-heights/main.pathogen', heights3, true],
  ['04-poster/main.pathogen', poster4, true],
  [`${FOLDER}/${MAIN}`, mainProgram, true],
  [`${FOLDER}/${PROOF}`, proofProgram, false],
];
const notices = PROGRAMS_THAT_DRAW.map(([name, program, usesHeights]) => ({
  name,
  openStreetMap: /Map data from OpenStreetMap, openstreetmap\.org\/copyright,\n\/\/ available under the Open Database License \(ODbL\)\./.test(firstComment(program)),
  survey: usesHeights ? /Heights: U\.S\. Geological Survey\./.test(firstComment(program)) : 'draws no heights',
}));
check(
  'the kit in the fourth sample is the fifth’s, byte for byte; the five copies of enchantments.geojson are one file; the font file is the same in both, with its licence (OFL.txt) beside it and named in each program that loads it',
  sha(join(SAMPLES, '04-poster', KIT)) === sha(join(SAMPLES, FOLDER, KIT)) &&
    new Set(walkCopies.map((copy) => copy.sha)).size === 1 &&
    walkCopies.length === 5 &&
    sha(join(SAMPLES, '04-poster', FONT)) === sha(join(SAMPLES, FOLDER, FONT)) &&
    ['04-poster', FOLDER].every((folder) => /SIL OPEN FONT LICENSE/i.test(readFileSync(join(SAMPLES, folder, 'fonts', 'OFL.txt'), 'utf8'))) &&
    [poster4, mainProgram].every((program) => /\/\/ The font is Bebas Neue, Copyright \(c\) 2010 by Dharma\n\/\/ Type, under the SIL Open Font License, Version 1\.1\.\n@font "\.\/fonts\/BebasNeue-Regular\.ttf";/.test(program)),
  { walkCopies, kitsSame: sha(join(SAMPLES, '04-poster', KIT)) === sha(join(SAMPLES, FOLDER, KIT)) },
);
const captions = [...body.matchAll(/<mini-workspace src="([^"]*)" caption="([^"]*)"/g)].map((found) => ({ src: found[1], caption: found[2] }));
check(
  'OpenStreetMap’s notice and the Survey’s are where the post’s header says: in the walk’s file (its credit, the address, the licence by name and address, and the heights’ credit), in the first comment of each program that draws from it (the Survey’s in the three that draw heights), in each embed’s caption, and in the captions of the two screenshots that show the print; the Forest Service’s file carries its own credit, which the proof screenshot’s caption gives',
  walkProps.credit === 'Map data from OpenStreetMap' &&
    walkProps.terms === 'openstreetmap.org/copyright' &&
    /Open Database License \(ODbL\) 1\.0: opendatacommons\.org\/licenses\/odbl\/1-0/.test(walkProps.licence) &&
    walkProps.heights === 'Heights: U.S. Geological Survey' &&
    /U\.S\. Geological Survey \(public domain\)/.test(walkProps.heightsAre) &&
    /cut from 2414 points to 638/.test(walkProps.changes) &&
    notices.every((one) => one.openStreetMap && one.survey !== false) &&
    captions.length === 5 &&
    captions.every((one) => /[Mm]ap data from OpenStreetMap, openstreetmap\.org\/copyright/.test(one.caption)) &&
    captions.slice(2).every((one) => /U\.S\. Geological Survey/.test(one.caption)) &&
    /-files\.png "[^"]*Map data from OpenStreetMap, openstreetmap\.org\/copyright\. Heights: U\.S\. Geological Survey\."\)/.test(post) &&
    /-export\.png "[^"]*Map data from OpenStreetMap, openstreetmap\.org\/copyright\. Heights: U\.S\. Geological Survey\."\)/.test(post) &&
    short.features[0].properties.credit === 'Trail data: USDA Forest Service' &&
    new RegExp(`-proof\\.png "[^"]*${plain(short.features[0].properties.credit)}\\."\\)`).test(post) &&
    /The kit letters the credit, and the file names its licence in its own `properties`/.test(told),
  { walkProps, notices, captions: captions.map((one) => one.caption.slice(-110)), forestService: short.features[0].properties.credit },
);

// The changes the post describes that are made here.
const noNames = compileChanged('no-named-places', MAIN, (folder) => rewalk(folder, (data) => data.features.splice(1)));
const oneFewer = compileChanged('one-named-place-out', MAIN, (folder) => rewalk(folder, (data) => data.features.splice(data.features.length - 1)));
const noHeights = compileChanged('no-heights', MAIN, (folder) =>
  rewalk(folder, (data) => {
    data.features[0].geometry.coordinates = (data.features[0].geometry.coordinates as number[][]).map((lonLat) => lonLat.slice(0, 2));
  }),
);
const inPieces = compileChanged('in-two-pieces', MAIN, (folder) =>
  rewalk(folder, (data) => {
    const line = data.features[0].geometry.coordinates as number[][];
    data.features[0].geometry = { type: 'MultiLineString', coordinates: [line.slice(0, 300), line.slice(300)] };
  }),
);
check(
  '"a file with none gets three labels and no names but Start and Finish", and "Take one out and its label goes": with the named places taken out of the walk’s file main.pathogen compiles and draws three dashed lines, and with one taken out, six (made here, in copies of the sample)',
  noNames.status === 0 &&
    noNames.said === '' &&
    leadersOf(noNames.drawing).length === 3 &&
    same(myTurns.length, 3) &&
    oneFewer.status === 0 &&
    leadersOf(oneFewer.drawing).length === 6 &&
    /Take one out and its label goes\./.test(told),
  { noNames: { status: noNames.status, said: noNames.said, leaders: leadersOf(noNames.drawing).length }, oneFewer: { status: oneFewer.status, said: oneFewer.said, leaders: leadersOf(oneFewer.drawing).length } },
);
check(
  '"If its places have no heights, the print has no profile, and the band under the map stays empty": with each place’s third number taken out main.pathogen compiles with no error, and its heights and leaders layers are empty while the walk’s line is as before (made here)',
  noHeights.status === 0 &&
    noHeights.said === '' &&
    attrOf(noHeights.drawing, 'heights', 'd') === '' &&
    attrOf(noHeights.drawing, 'leaders', 'd') === '' &&
    attrOf(noHeights.drawing, 'route', 'd') === attrOf(mainDrawing, 'route', 'd') &&
    attrOf(mainDrawing, 'route', 'd') !== '' &&
    /If its places have no heights, the print has no profile, and the band under the map stays empty\./.test(told),
  { status: noHeights.status, said: noHeights.said, heights: attrOf(noHeights.drawing, 'heights', 'd').length, leaders: attrOf(noHeights.drawing, 'leaders', 'd').length, routeSame: attrOf(noHeights.drawing, 'route', 'd') === attrOf(mainDrawing, 'route', 'd') },
);
check(
  '"`placesOf` puts the pieces end to end": with the walk’s line written as a MultiLineString of two pieces, main.pathogen compiles and draws the same line, the same profile and the same labels’ lines, to the letter (made here)',
  inPieces.status === 0 && inPieces.said === '' && ['route', 'heights', 'leaders', 'ink'].every((layer) => attrOf(inPieces.drawing, layer, 'd') === attrOf(mainDrawing, layer, 'd') && attrOf(mainDrawing, layer, 'd') !== ''),
  { status: inPieces.status, said: inPieces.said, same: ['route', 'heights', 'leaders', 'ink'].map((layer) => `${layer}: ${attrOf(inPieces.drawing, layer, 'd') === attrOf(mainDrawing, layer, 'd')}`) },
);
// "Without a check, the print would come out black": the kit's check of the colours taken
// out, and the first order's background typed without its quotes.
const COLOUR_CHECK = /^ {2}for \(colour in \['background', 'ink', 'accent'\]\) \{\n {4}assert\(isColour\(order\[colour\]\),[^\n]*\n {2}\}\n/m;
const unchecked = compileChanged('colour-unchecked', MAIN, (folder) => {
  rewrite(folder, KIT, (textNow) => textNow.replace(COLOUR_CHECK, ''));
  rewrite(folder, TABLE, (textNow) => textNow.replace('    background: "#f4f1ea"\n', '    background: #f4f1ea\n'));
});
const sheetTag = /<path data-layer-name="sheet"[^>]*>/.exec(unchecked.drawing)?.[0] ?? '(no sheet)';
const sheetFill = / fill="([^"]*)"/.exec(sheetTag)?.[1];
check(
  '"Without a check, the print would come out black": with the kit’s check of the colours taken out and `background: #f4f1ea` typed without quotes, main.pathogen compiles and its sheet has no colour of its own to fill with (no fill, or one that is no colour), which an SVG draws black (made here)',
  COLOUR_CHECK.test(kit) && unchecked.status === 0 && unchecked.drawing !== '' && (sheetFill === undefined || ['', 'null', 'undefined'].includes(sheetFill)) && /Without a check, the print would come out black\./.test(told),
  { theKitHasThatCheck: COLOUR_CHECK.test(kit), status: unchecked.status, said: unchecked.said.slice(0, 400), theSheet: sheetTag.replace(/ d="[^"]*"/, '') },
);

// "a title in another script comes out as empty boxes, with a warning in the console and no error".
const otherScript = compileChanged('another-script', MAIN, (folder) => rewrite(folder, TABLE, (textNow) => textNow.replace('  - name: first light\n    title: The Enchantments\n', '  - name: first light\n    title: Зачарованные озёра\n')));
check(
  '"a title in another script comes out as empty boxes, with a warning … and no error": with the first order’s title written in Cyrillic, main.pathogen compiles, the command line warns that the font has no glyph for those letters and that they are drawn as placeholder boxes, and the lettering is still drawn (made here)',
  otherScript.status === 0 &&
    /warning: Font 'BebasNeue-Regular' .* has no loaded glyph for: .* rendered as placeholder boxes/.test(otherScript.said) &&
    !/\berror\b/i.test(otherScript.said) &&
    attrOf(otherScript.drawing, 'ink', 'd') !== '' &&
    attrOf(otherScript.drawing, 'ink', 'd') !== attrOf(mainDrawing, 'ink', 'd') &&
    /a title in another script comes out as empty boxes, with a warning in the console and no error\./.test(told),
  { status: otherScript.status, said: otherScript.said.slice(0, 500) },
);

// The two other orders, as quoted-messages.ts compiles them.
const afterDark = drawingOf(caseOf(/the second order: after dark/));
const forTheDesk = drawingOf(caseOf(/the third order: for the desk/));
const order2 = orders.find((order) => order.name === 'after dark') ?? {};
const order3 = orders.find((order) => order.name === 'for the desk') ?? {};

// The other posts this one speaks of.
const frontMatter = (file: string, key: string): string => new RegExp(`^${key}: "?(.*?)"?$`, 'm').exec(file)?.[1] ?? '';
const postOf = (slug: string): string => (existsSync(join(BLOG, `${slug}.md`)) ? readFileSync(join(BLOG, `${slug}.md`), 'utf8') : '');
const TITLE = frontMatter(post, 'title');
const SERIES = frontMatter(post, 'series');
const PART = Number(frontMatter(post, 'seriesPart'));
const DATE = frontMatter(post, 'date');
const DESCRIPTION = frontMatter(post, 'description');
// The series: every post that names the series in its front matter, by its part.
const seriesPosts = readdirSync(BLOG)
  .filter((name) => name.endsWith('.md'))
  .map((name) => readFileSync(join(BLOG, name), 'utf8'))
  .filter((file) => frontMatter(file, 'series') === SERIES)
  .map((file) => ({ part: Number(frontMatter(file, 'seriesPart')), title: frontMatter(file, 'title'), slug: frontMatter(file, 'slug'), date: frontMatter(file, 'date') }))
  .sort((a, b) => a.part - b.part);
const lastThree = seriesPosts.filter((one) => one.part >= PART - 3 && one.part < PART).map((one) => ({ slug: one.slug, says: /is a millimetre,\*\* by agreement/.test(postOf(one.slug)) }));
const coastPost = postOf('files-other-tools-write');
const cardsPost = postOf('one-guest-list-every-place-card');
const cartonPost = postOf('a-carton-from-three-numbers');

// The PDF the screenshots' run kept beside this script, read here.
const pageOfPdf = (pdf: Buffer): { points: number[]; millimetres: number[] } | null => {
  const box = /\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(pdf.toString('latin1'));
  if (!box) return null;
  const points = [Number(box[3]) - Number(box[1]), Number(box[4]) - Number(box[2])];
  return { points, millimetres: points.map((n) => Math.round((n / 72) * 25.4 * 100) / 100) };
};
const KEPT_PDF = join(HERE, 'enchantments--main.pdf');
const keptPdf = existsSync(KEPT_PDF) ? readFileSync(KEPT_PDF) : Buffer.alloc(0);
const keptPage = pageOfPdf(keptPdf);

// 3. The numbers. Values come from facts.json, shoot-route-results.json, the samples or
// are worked out here; each row has the words of the post that state it. A row with a
// third entry is also checked against something else, named in its first words.
const summaryInPost = /It should say \*(Artwork [^*]+)\*/.exec(told)?.[1] ?? '';
const near = (a: number, b: number, by: number): boolean => Math.abs(a - b) <= by;
const frame1 = { width: Number(/^ {2}width: (\d+),$/m.exec(line1)?.[1]), height: Number(/^ {2}height: (\d+),$/m.exec(line1)?.[1]) };
const boxOf = (line: number[][]): { west: number; east: number; south: number; north: number } => ({
  west: Math.min(...line.map((p) => p[0])),
  east: Math.max(...line.map((p) => p[0])),
  south: Math.min(...line.map((p) => p[1])),
  north: Math.max(...line.map((p) => p[1])),
});
const box = boxOf(places);
const narrow = Math.cos(rad((box.south + box.north) / 2));
const widthOfALabel = Math.max(...shot.profileLabels.labels.map((label) => label.box[2] - label.box[0]));
const stripPerMile = (Number(paperOf(FIRST).width) * 0.82) / myMiles;
const A4 = papers.find((paper) => paper.name === 'A4') ?? {};
const BIG = papers.find((paper) => paper.name === '18 x 24 in') ?? {};
const aasgard = landmarks.find((place) => place.name === 'Aasgard Pass');
const notWorked: string[] = [];
const workedOr = (which: RegExp): boolean => {
  const says2 = workedSays(which);
  if (says2 === null) notWorked.push(String(which));
  return says2 !== false;
};

const STATED: [string, RegExp, boolean?][] = [
  [
    `facts.json: OpenStreetMap has the walk as ${num('osm', 'ways')} ways, named ${(raw('osm', 'wayNames') as string[]).join(', ')}; joined they are ${num('osm', 'pointsAsSent')} places, cut to ${num('osm', 'points')} with ${num('toleranceMetres')} metres allowed; the file has ${places.length} places and says so itself`,
    /in OpenStreetMap this walk is 30 separate pieces of path, named Stuart Lake Trail, Colchuck Lake Trail, Aasgard Pass Trail and Snow Lakes Trail\. A script joined them end to end, and dropped every place that lay within about 5 metres of the line drawn without it\. That left 638 of 2,414\./,
    num('osm', 'ways') === 30 &&
      same(raw('osm', 'wayNames'), ['Stuart Lake Trail', 'Colchuck Lake Trail', 'Aasgard Pass Trail', 'Snow Lakes Trail']) &&
      num('osm', 'pointsAsSent') === 2414 &&
      num('osm', 'points') === 638 &&
      places.length === 638 &&
      num('toleranceMetres') === 5 &&
      walkProps.changes.startsWith('30 ways joined into one line and cut from 2414 points to 638.'),
  ],
  [`facts.json: ${landmarks.length} named places are in the walk’s file, and the file has ${namedPoints.length} Points after its line`, /its five named places cut to one/, landmarks.length === 5 && namedPoints.length === 5 && same(landmarks.map((place) => place.name), namedPoints.map((feature) => feature.properties.name))],
  [
    `worked out here from the file’s box (facts.json’s: ${num('osm', 'south')} to ${num('osm', 'north')} north): the middle latitude is ${((box.south + box.north) / 2).toFixed(1)} degrees and its cosine ${narrow.toFixed(2)}`,
    /At 47\.5 degrees north, `narrow` is 0\.68\./,
    ((box.south + box.north) / 2).toFixed(1) === '47.5' && narrow.toFixed(2) === '0.68' && same([box.west, box.east, box.south, box.north], [num('osm', 'west'), num('osm', 'east'), num('osm', 'south'), num('osm', 'north')]),
  ],
  [
    `worked out here: in the first sample’s frame, ${frame1.width} by ${frame1.height}, the walk’s height fills it (the scale that fits its height, ${(frame1.height / (box.north - box.south)).toFixed(0)} units to a degree, is the smaller of the two; its width would take ${(frame1.width / ((box.east - box.west) * narrow)).toFixed(0)})`,
    /In this frame the walk's height is what fills it, so the program centres it from left to right\./,
    frame1.height / (box.north - box.south) < frame1.width / ((box.east - box.west) * narrow) && near(lastOf(lineDrawing, 'route')[1], 30, 0.001),
  ],
  [
    `sources.md (NASA): the Earth’s mean radius is 6,371 km; worked out here, 2π × 6,371,000 ÷ 360 = ${((2 * Math.PI * 6371000) / 360).toFixed(1)}, and the kit and the second sample keep ${METRES_PER_DEGREE}`,
    /\[mean radius, 6,371 km\]\([^)]*\), times two pi, over 360, which is 111,195 metres\. The program keeps that number as `metresPerDegree`\./,
    Math.round((2 * Math.PI * 6371000) / 360) === 111195 && METRES_PER_DEGREE === 111195 && length2.includes('let metresPerDegree = 111195;') && /"Volumetric mean radius \(km\)" 6371\.000/.test(sources),
  ],
  [
    `facts.json: the file’s places add up to ${num('osm', 'miles')} miles; worked out here with the kit’s formula, ${myMiles.toFixed(3)}; the second drawing says ${myMiles.toFixed(1)}`,
    /The answer is 17\.6 miles, and three numbers are worth setting side by side:/,
    num('osm', 'miles').toFixed(1) === '17.6' && near(myMiles, num('osm', 'miles'), 0.005) && textsOf(lengthDrawing)[0] === '638 places, 17.6 miles' && METRES_PER_MILE === 1609.344,
  ],
  [
    `the table of three lengths: sources.md has the Washington Trails Association’s "18.0 miles, one-way"; facts.json has OpenStreetMap’s line as ${num('osm', 'milesAsSent')} miles (${num('osm', 'pointsAsSent')} places) and the file as ${num('osm', 'miles')} (${num('osm', 'points')} places)`,
    /\| The hike, as the Washington Trails Association gives it \| 18\.0 \| \| OpenStreetMap's line, all 2,414 places \| 17\.94 \| \| The file in this post, 638 places \| 17\.57 \|/,
    /"18\.0 miles, one-way"/.test(sources) && num('osm', 'milesAsSent').toFixed(2) === '17.94' && num('osm', 'miles').toFixed(2) === '17.57' && near(myMiles, 17.57, 0.005),
  ],
  [
    `worked out here: the file is ${(((num('osm', 'milesAsSent') - num('osm', 'miles')) / num('osm', 'milesAsSent')) * 100).toFixed(2)} percent shorter than the line it was cut from`,
    /Cutting places cuts corners, and the file is 2 percent shorter than the line it was cut from\./,
    Math.round(((num('osm', 'milesAsSent') - num('osm', 'miles')) / num('osm', 'milesAsSent')) * 100) === 2,
  ],
  ['worked out here: the length to one decimal', /`toFixed\(miles, 1\)` is `'17\.6'`/, myMiles.toFixed(1) === '17.6'],
  [
    `the file’s first place, ${JSON.stringify(places[0].slice(0, 2))} (facts.json’s start), written as the sample’s \`coordinates\` writes it: ${coordinatesOf(places[0])}; the second drawing says so`,
    /`\[-120\.82077, 47\.52779\]` reads \*47\.5278° N, 120\.8208° W\*/,
    same(places[0].slice(0, 2), raw('osm', 'start')) && same(places[0].slice(0, 2), [-120.82077, 47.52779]) && coordinatesOf(places[0]) === '47.5278° N, 120.8208° W' && textsOf(lengthDrawing)[1] === 'from 47.5278° N, 120.8208° W',
  ],
  [`worked out here: four decimals of a degree of latitude is ${(0.0001 * METRES_PER_DEGREE).toFixed(1)} metres`, /Four decimals of a degree is about eleven metres/, Math.round(0.0001 * METRES_PER_DEGREE) === 11],
  [
    `facts.json: the walk starts at ${feetOf(num('heights', 'startMetres'))} feet, its highest place is at ${feetOf(num('heights', 'highestMetres'))} and it ends at ${feetOf(num('heights', 'finishMetres'))}; the same worked out here from the file’s third numbers, and in the third drawing’s words`,
    /This walk starts at 3,399 feet, tops out at 7,831 and ends at 1,371, and the file knows it/,
    same([num('heights', 'startFeet'), num('heights', 'highestFeet'), num('heights', 'finishFeet')], [3399, 7831, 1371]) &&
      same([feetOf(places[0][2]), feetOf(places[highestPlace][2]), feetOf(places[places.length - 1][2])], ['3,399', '7,831', '1,371']) &&
      same([places[0][2], places[highestPlace][2], places[places.length - 1][2]], [num('heights', 'startMetres'), num('heights', 'highestMetres'), num('heights', 'finishMetres')]),
  ],
  [
    'the third sample’s `feet` divides by 0.3048, rounds, and puts a comma after the thousands',
    /A foot is 0\.3048 of a metre, and the sample's `feet` divides by that, rounds, and puts a comma after the thousands, since `toFixed` doesn't\./,
    heights3.includes('  let whole = round(metres / 0.3048);') && heights3.includes('  return `${floor(whole / 1000)},${digits}`;'),
  ],
  [
    `sources.md (the Washington Trails Association): the hike’s highest point is 7,800 feet; the file’s highest place is ${feetOf(places[highestPlace][2])} (facts.json: ${num('heights', 'highestFeet')})`,
    /\[gives the hike's highest point as 7,800 feet\]\(https:\/\/www\.wta\.org\/go-hiking\/hikes\/enchantment-lakes\)\. The file's highest place is at 7,831\./,
    /highest point 7,800 feet/.test(sources) && feetOf(places[highestPlace][2]) === '7,831',
  ],
  [
    `the kit asks highsAndLows for turns of ${LEAST} metres; facts.json: the highest place is at ${num('heights', 'highestMetres')} metres, and ${num('heights', 'highestMetres')} less ${LEAST} is ${num('heights', 'highestMetres') - LEAST}; at ${LEAST} metres the walk’s turns are ${turns.length} places (${turns.map((turn) => turn.place).join(', ')}), which the port here finds too (${myTurns.join(', ')})`,
    /Once the walk is 60 metres below that place, the place was a high point, and the walk is on its way down\. Then it keeps the lowest place and waits for a rise of 60 metres, in the same way\. Here the top is at 2,387 metres, and when the walk is down to 2,327 the kit knows\. The two ends are always in the list, and a dip or a bump of less than 60 metres beside either end isn't\. For this walk the list is three places: the start, one high point and the finish\./,
    LEAST === 60 && num('heights', 'highestMetres') === 2387 && places[highestPlace][2] === 2387 && turns.length === 3 && same(myTurns, [0, highestPlace, places.length - 1]) && same(turns.map((turn) => turn.place), myTurns),
  ],
  [
    `the kit gives a high or low point the name of a named place whose nearest place of the walk is within ${WITHIN} metres of it, leaves out a named place whose label would stand that near another, and one more than ${OFF_THE_WALK} metres off the walk; facts.json: the high point is ${turns[1]?.metresToIt} metres from ${turns[1]?.nearestNamed}, and the named place farthest off the walk is ${Math.max(...landmarks.map((place) => place.metresFromTheWalk))} metres off it`,
    /A high or low point within 400 metres of that place takes the name, which is how the high point comes to be called Aasgard Pass\. A named place whose label would stand that near another label is left out, and so is one more than a kilometre from the walk\./,
    WITHIN === 400 &&
      OFF_THE_WALK === 1000 &&
      turns[1]?.nearestNamed === 'Aasgard Pass' &&
      turns[1].metresToIt < WITHIN &&
      myLabels.find((label) => label.index === highestPlace)?.name === 'Aasgard Pass' &&
      landmarks.every((place) => place.metresFromTheWalk <= OFF_THE_WALK) &&
      myLabels.every((label, at) => at === 0 || metresBetween(places[myLabels[at - 1].index], places[label.index]) >= WITHIN),
  ],
  [
    `${namedPoints.length} named places are in the file, and a walk with none has the ${myTurns.length} turns for labels`,
    /five are in this file, and a file with none gets three labels and no names but Start and Finish\./,
    namedPoints.length === 5 && myTurns.length === 3,
  ],
  [
    `facts.json: the high point is ${turns[1]?.metresToIt} metres from the pass, and the walk’s place nearest the pass (place ${aasgard?.nearestPlace}) is at ${aasgard?.walkMetresThere} metres, ${num('heights', 'highestMetres') - (aasgard?.walkMetresThere ?? NaN)} lower; the same worked out here from the file`,
    /The high point is about a hundred metres from the pass, and the walk's place nearest the pass itself is 11 metres lower\./,
    aasgard !== undefined &&
      near(turns[1]?.metresToIt ?? NaN, 100, 15) &&
      num('heights', 'highestMetres') - aasgard.walkMetresThere === 11 &&
      nearestTo(places, namedPoints.find((feature) => feature.properties.name === 'Aasgard Pass')?.geometry.coordinates as number[]) === aasgard.nearestPlace &&
      places[highestPlace][2] - places[aasgard.nearestPlace][2] === 11,
  ],
  [
    `facts.json: each lake’s label is the walk’s height where it passes nearest, which is above the water as OpenStreetMap has it (${landmarks.filter((place) => place.kind === 'water').map((place) => `${place.name}: the walk ${place.walkMetresThere} m, the lake ${(place as unknown as { osmHeight: string }).osmHeight} m`).join('; ')})`,
    /A lake's label gives the height of the path where it passes nearest, which is above the water\./,
    landmarks.filter((place) => place.kind === 'water').every((place) => place.walkMetresThere > Number((place as unknown as { osmHeight: string }).osmHeight)),
  ],
  [
    `facts.json: the highest place is ${turns[1]?.miles} miles along a walk of ${num('osm', 'miles')}, ${((turns[1]?.miles ?? NaN) / num('osm', 'miles')).toFixed(2)} of the way: "one peak a third of the way along"`,
    /a pale orange shape that rises to one peak a third of the way along and falls away to the right/,
    near((turns[1]?.miles ?? NaN) / num('osm', 'miles'), 1 / 3, 0.05),
  ],
  [
    `the table’s papers: A4 is ${A4.width} by ${A4.height}, and ${BIG.name} is ${BIG.width} by ${BIG.height}, which is ${((Number(BIG.width) * Number(BIG.height)) / (Number(A4.width) * Number(A4.height))).toFixed(2)} times A4’s area`,
    /The same layout is right on A4 and on a poster more than four times its area\./,
    (Number(BIG.width) * Number(BIG.height)) / (Number(A4.width) * Number(A4.height)) > 4 && same([A4.width, A4.height], ['210', '297']),
  ],
  [
    `sources.md (ISO 216): A3 is 297 × 420 mm; worked out here, 18 by 24 inches is ${(18 * 25.4).toFixed(1)} by ${(24 * 25.4).toFixed(1)} mm; the table’s rows say both`,
    /\[A3 is 297 by 420 mm\]\(https:\/\/en\.wikipedia\.org\/wiki\/ISO_216\), and 18 by 24 inches is 457\.2 by 609\.6\./,
    /A3 297 × 420 mm/.test(sources) && same([paperOf(FIRST).width, paperOf(FIRST).height], ['297', '420']) && same([BIG.width, BIG.height], [(18 * 25.4).toFixed(1), (24 * 25.4).toFixed(1)]),
  ],
  [
    `the first order prints ${FIRST.miles} miles; worked out here, the file’s ${myMiles.toFixed(2)} is ${(((Number(FIRST.miles) - myMiles) / Number(FIRST.miles)) * 100).toFixed(2)} percent less; the kit allows ${ALLOWED * 100} percent, and quoted-messages.ts finds the edge there (18.4 compiles, 18.5 stops)`,
    /The order says 18 miles\. The file's places add up to 17\.57, which is 2\.4 percent less, and the kit allows 5\./,
    FIRST.miles === '18' &&
      (((18 - myMiles) / 18) * 100).toFixed(1) === '2.4' &&
      ALLOWED === 0.05 &&
      caseOf(/just inside it: miles: 18\.4/).said === COMPILED &&
      /more than 5% apart/.test(caseOf(/just past the allowance: miles: 18\.5/).said) &&
      textsOf(proofDrawing)[1] === 'The order prints 18 miles: 2.4% apart, and 5% is allowed.',
  ],
  ['the print’s drawing is the paper: its viewBox and its size are 297 by 420, in plain numbers', /so the drawing is 297 wide and 420 tall/, viewBoxOf(mainDrawing) === '0 0 297 420' && /The drawing is an SVG, and its width of 297 is a plain number\./.test(told) && mainDrawing.includes('width="297"')],
  [
    `the second order, "after dark": ${order2.paper}, a ${hue(order2.background ?? '')} sheet and ${hue(order2.ink ?? '')} ink; quoted-messages.ts compiles it, to a drawing ${viewBoxOf(afterDark)}`,
    /To draw another order, change `'first light'` to `'after dark'`: the same walk in white on dark blue, on 18 by 24 inches\./,
    order2.paper === '18 x 24 in' && hue(order2.background ?? '') === 'blue' && hue(order2.ink ?? '') === 'white' && viewBoxOf(afterDark) === '0 0 457.2 609.6' && attrOf(afterDark, 'sheet', 'fill') === order2.background && attrOf(afterDark, 'route', 'd') !== '' && order2.title === FIRST.title,
  ],
  [
    `the third order, "for the desk": ${order3.paper}, ${hue(order3.ink ?? '')} on ${hue(order3.background ?? '')}; quoted-messages.ts compiles it, to a drawing ${viewBoxOf(forTheDesk)}; check-route-results.json says its title is the one the kit makes smaller to fit`,
    /`for the desk` is a third: A4, black on white, with a title long enough that the kit makes it smaller to fit\./,
    order3.paper === 'A4' && hue(order3.ink ?? '') === 'black' && hue(order3.background ?? '') === 'white' && viewBoxOf(forTheDesk) === '0 0 210 297' && workedOr(/only the third, "for the desk", has a title the kit makes smaller to fit/),
  ],
  [
    'check-route-results.json: a capital letter of the font is 0.7 of the font size its line is set at; the program loads the face at a size of 100',
    /`face` is the font at a size of 100, so a scale of `set\.size \/ 100` sets the line at a font size of `set\.size`\. In this font the capital letters come out shorter than that number\./,
    mainProgram.includes('  font-size: 100;') && kit.includes('  let scale = min(set.size / 100, set.room / width);') && workedOr(/a capital letter is 0\.\d+ of the font size its line is set at/),
  ],
  [
    `facts.json: the Forest Service’s file has ${num('forestService', 'points')} places, which add up to ${num('forestService', 'milesWithTheJump')} miles with the jump; worked out here, ${shortPlaces.length} places and ${myShortMiles.toFixed(3)} miles; the message says 497 and 15.3`,
    /the file's 497 places add up to 15\.3: more than 5% apart/,
    num('forestService', 'points') === 497 && shortPlaces.length === 497 && num('forestService', 'milesWithTheJump').toFixed(1) === '15.3' && near(myShortMiles, num('forestService', 'milesWithTheJump'), 0.005),
  ],
  [
    `proof.pathogen marks a step longer than ${FAR} metres, in orange (${attrOf(proofDrawing, 'gaps', 'stroke')}), and draws a dot for every place`,
    /a dot for every place, and an orange line for every step longer than 500 metres\./,
    FAR === 500 && hue(attrOf(proofDrawing, 'gaps', 'stroke')) === 'orange',
  ],
  [
    `facts.json: the longest step of OpenStreetMap’s file is ${num('osm', 'longestStepMetres')} metres; worked out here, ${Math.max(...mySteps).toFixed(1)}`,
    /With OpenStreetMap's file, the longest step is 206 metres and no line is orange\./,
    num('osm', 'longestStepMetres').toFixed(0) === '206' && Math.max(...mySteps).toFixed(0) === '206' && attrOf(proofDrawing, 'gaps', 'd') === '',
  ],
  [
    `facts.json: the Forest Service’s file has one step of ${num('forestService', 'jumpMetres')} metres, the next longest ${num('forestService', 'nextLongestStepMetres')}; worked out here, ${Math.max(...myShortSteps).toFixed(1)}, and ${myShortSteps.filter((step) => step > FAR).length} step over ${FAR}`,
    /Between the end of the Colchuck Lake Trail and the top of the Snow Lakes Trail the file has nothing: one step of 3,324 metres, straight across the lake and the ridge\./,
    num('forestService', 'jumpMetres').toFixed(0) === '3324' && Math.max(...myShortSteps).toFixed(0) === '3324' && myShortSteps.filter((step) => step > FAR).length === 1 && num('forestService', 'nextLongestStepMetres') < FAR,
  ],
  [
    `facts.json: OpenStreetMap has ${num('forestService', 'milesOpenStreetMapHasAcrossTheJump')} miles of path across the jump, and the Forest Service’s line stops ${num('forestService', 'milesShortOfTheSnowLakesTrailhead')} miles short of the Snow Lakes trailhead`,
    /OpenStreetMap has it as 3\.7 miles of path\. The Forest Service's line also stops about a mile short of the Snow Lakes trailhead\./,
    num('forestService', 'milesOpenStreetMapHasAcrossTheJump') === 3.7 && near(num('forestService', 'milesShortOfTheSnowLakesTrailhead'), 1, 0.1),
  ],
  [
    `facts.json: the jump is ${num('forestService', 'jumpMiles')} miles, and the three trails as sent come to ${num('forestService', 'milesOfTrail')} (${pieces.map((piece) => piece.miles).join(' + ')})`,
    /The file's 15\.3 miles counts that straight step, which is about 2\.1 miles long\. The three trails by themselves, before any place was cut, come to 13\.5\./,
    num('forestService', 'jumpMiles').toFixed(1) === '2.1' && num('forestService', 'milesOfTrail').toFixed(1) === '13.5' && near(pieces.reduce((sum, piece) => sum + piece.miles, 0), num('forestService', 'milesOfTrail'), 0.002) && near(num('forestService', 'jumpMetres') / METRES_PER_MILE, num('forestService', 'jumpMiles'), 0.001),
  ],
  [
    `facts.json: the Forest Service’s three pieces are ${pieces.map((piece) => piece.name).join('; ')}, and its file says so`,
    /It has the Stuart Lake Trail, the Colchuck Lake Trail and the Snow Lakes Trail, each a line of its own\./,
    pieces.length === 3 && /^Stuart Lake Trail/.test(pieces[0].name) && /^Colchuck Lake Trail/.test(pieces[1].name) && /^Snow Lakes Trail/.test(pieces[2].name) && /^Three trails put end to end in walking order/.test(short.features[0].properties.changes) && /`data\/forest-service\.geojson` is those three, put end to end in walking order, which is this post's doing and not the Forest Service's/.test(told),
  ],
  [
    `shoot-route-results.json: the PDF without bleed and crop marks has a page of ${shot.pdfWithoutBleed.page.millimetres.join(' by ')} mm, and with them ${shot.pdf.page.millimetres.join(' by ')} mm, which is ${((shot.pdf.page.millimetres[0] - 297) / 2).toFixed(2)} mm more on every side; the PDF kept beside this script (${keptPdf.length} bytes) measures ${keptPage?.millimetres.join(' by ') ?? 'nothing'} here`,
    /Both files were measured\. Unticked, the PDF's page is 297 by 420 mm exactly\. Ticked, it is 315\.7 by 438\.7 mm, the page the grey line's second sentence gives: the print, and about 9 mm on every side for the bleed and the marks\./,
    same(shot.pdfWithoutBleed.page.millimetres, [297, 420]) &&
      shot.pdfWithoutBleed.bleedAndCropMarks === false &&
      same(shot.pdf.page.millimetres, [315.7, 438.7]) &&
      shot.pdf.bleedAndCropMarks === true &&
      Math.round((shot.pdf.page.millimetres[0] - 297) / 2) === 9 &&
      near((shot.pdf.page.millimetres[1] - 420) / 2, (shot.pdf.page.millimetres[0] - 297) / 2, 0.01) &&
      keptPdf.length === shot.pdf.bytes &&
      same(keptPage?.millimetres, [315.7, 438.7]),
  ],
  [
    'the Export dialog’s numbers are the paper’s: A3 is 29.7 by 42 cm, and the grey line the post quotes says so (it is read from the dialog itself further down)',
    /29\.7 in the field marked \*\*w\*\*\. The height follows, 42, because the two are locked to the drawing's shape/,
    summaryInPost === 'Artwork 297 × 420 units prints at 29.7 × 42 cm — page 29.7 × 42 cm with margins. With the bleed and crop marks, the file’s page is 31.57 × 43.87 cm.' &&
      Number(paperOf(FIRST).width) / 10 === 29.7 &&
      Number(paperOf(FIRST).height) / 10 === 42,
  ],
  [
    `shoot-route-results.json: with the Background as a workspace comes (${shot.pdfWithBackgroundAsItComes.background}) the PDF’s bleed is filled "${shot.pdfWithBackgroundAsItComes.bleedFill}", a grey, and the paper "${shot.pdfWithBackgroundAsItComes.paperFill}"; with the Background set to the order’s ${shot.pdf.background} both are "${shot.pdf.bleedFill}"`,
    /the export fills it with the workspace's \*\*Background\*\* colour, not with the paper the program draws\. A new workspace's Background is a pale grey, and a program can't set it\./,
    / g$/.test(shot.pdfWithBackgroundAsItComes.bleedFill) &&
      shot.pdfWithBackgroundAsItComes.bleedFill !== shot.pdfWithBackgroundAsItComes.paperFill &&
      hue(shot.pdfWithBackgroundAsItComes.background) === 'white' &&
      shot.pdf.background === FIRST.background &&
      shot.pdf.bleedFill === shot.pdf.paperFill &&
      shot.pdf.paperFill === shot.pdfWithBackgroundAsItComes.paperFill,
  ],
  [
    `shoot-route-results.json: the browser named the file ${shot.pdf.namedByTheBrowser}, in a workspace named ${NAME}`,
    /The file is named for the workspace and the program: in a workspace named Enchantments, it is `enchantments--main\.pdf`\./,
    shot.pdf.namedByTheBrowser === `${NAME.toLowerCase()}--main.pdf`,
  ],
  [`worked out here: the 18 by 24 inch paper is ${BIG.width} mm wide, which is ${(Number(BIG.width) / 25.4).toFixed(2)} inches`, /For the order on 18 by 24 inches, set Units to inches and type 18\./, Number(BIG.width) / 25.4 === 18 || near(Number(BIG.width) / 25.4, 18, 1e-9)],
  [`the kit keeps ${METRES_PER_MILE} metres to a mile and divides by 0.3048 for feet`, /The kit divides metres by 1,609\.344 for miles and by 0\.3048 for feet\./, METRES_PER_MILE === 1609.344 && kit.includes('  let whole = round(metres / 0.3048);')],
  [
    `worked out here from shoot-route-results.json: a label is ${widthOfALabel.toFixed(2)} mm wide on A3, where a mile of the walk takes ${stripPerMile.toFixed(2)} mm of the profile’s strip, so two labels nearer than ${(widthOfALabel / stripPerMile).toFixed(2)} miles along the walk overlap; the kit keeps two labels ${WITHIN} metres apart on the ground`,
    /The kit keeps two labels 400 metres apart on the ground, which on a long walk can still be too near on the page: here, labels less than a third of a mile apart along the walk would overlap\./,
    near(widthOfALabel / stripPerMile, 1 / 3, 0.06) && kit.includes('      width: unit * 82,') && WITHIN === 400,
  ],
  [
    `facts.json: with its climb counted the walk is ${num('heights', 'milesWithTheClimbCounted')} miles, ${num('heights', 'percentLongerThanOnTheMap')} percent longer than on the map; worked out here from the file (each step with its change of height), ${milesOnTheGround(places).toFixed(3)} miles and ${(((milesOnTheGround(places) - myMiles) / myMiles) * 100).toFixed(2)} percent`,
    /it covers three things that are not mistakes: the corners that were cut when the file was made smaller, a customer who rounds, and the slope\. The kit measures along the map, and a walk that climbs is longer on the ground than on the map: this one by 1\.6 percent\./,
    num('heights', 'percentLongerThanOnTheMap').toFixed(1) === '1.6' && (((milesOnTheGround(places) - myMiles) / myMiles) * 100).toFixed(1) === '1.6' && near(milesOnTheGround(places), num('heights', 'milesWithTheClimbCounted'), 0.005),
  ],
  [
    `worked out here: a height kept to the metre is out by up to half a metre, which is ${(0.5 / 0.3048).toFixed(2)} feet`,
    /kept to the metre, so a figure in feet can be a foot or two out before any other error/,
    0.5 / 0.3048 > 1 && 0.5 / 0.3048 < 2 && places.every((lonLat) => Number.isInteger(lonLat[2])),
  ],
  [`the three posts before this one (${lastThree.map((entry) => entry.slug).join(', ')}) each say a unit is a millimetre, by agreement`, /\*\*A length of 1 in a drawing is a millimetre,\*\* by agreement, as in the last three posts\./, lastThree.length === 3 && lastThree.every((entry) => entry.says)],
  [
    `files-other-tools-write is part ${frontMatter(coastPost, 'seriesPart')} of "${frontMatter(coastPost, 'series')}", another series, and draws a coastline from a GeoJSON file, a Polygon, with a scale chosen by hand`,
    /\[Part 4 of the first series\]\(\/blog\/files-other-tools-write\) drew a coastline from a GeoJSON file, where the coast was a `Polygon`/,
    frontMatter(coastPost, 'seriesPart') === '4' && frontMatter(coastPost, 'series') !== SERIES && frontMatter(coastPost, 'series') !== '' && /Polygon/.test(coastPost) && /GeoJSON/.test(coastPost) && /coast/i.test(coastPost),
  ],
  [
    `one-guest-list-every-place-card is part ${frontMatter(cardsPost, 'seriesPart')} of this series, and letters with PathBlock.fromGlyph; a-carton-from-three-numbers is part ${frontMatter(cartonPost, 'seriesPart')}, and has a \`names\` that returns a block of text`,
    /\[Part 4 of this series\]\(\/blog\/one-guest-list-every-place-card\) wrote a function that draws such a line with its middle at a point, and makes it smaller if it is wider than the room it has\./,
    frontMatter(cardsPost, 'seriesPart') === '4' && frontMatter(cardsPost, 'series') === SERIES && /PathBlock\.fromGlyph/.test(cardsPost) && frontMatter(cartonPost, 'seriesPart') === '6' && frontMatter(cartonPost, 'series') === SERIES && /`kit\.names\(blank\)` doesn't draw\. It returns the lettering as a block of/.test(cartonPost) && /as `names` did in \[part 6\]\(\/blog\/a-carton-from-three-numbers\)/.test(told),
  ],
  [
    `the series has ${seriesPosts.length} parts, and this is part ${PART}, the last`,
    /That is the eighth craft, and the end of this series: a chord box, a weaving draft, a sampler, a place card, a plywood box, a carton, a crease pattern and a walk\./,
    seriesPosts.length === 8 && PART === 8 && seriesPosts[0]?.slug === 'one-chord-box-twelve-keys' && /\[Part 1\]\(\/blog\/one-chord-box-twelve-keys\) builds both from nothing/.test(told),
  ],
  [
    `proof.pathogen’s import of the walk is its line ${lineOf(proofProgram, TRACK_LINE)}, and stays so when it is changed`,
    /its line 9 highlighted: import track from "\.\/data\/forest-service\.geojson";\./,
    lineOf(proofProgram, TRACK_LINE) === 9,
  ],
  [
    `the file tree in the first screenshot’s alt text lists the sample’s files as a tree orders them: ${TREE.join(', ')}`,
    /The file tree lists a data folder with enchantments\.geojson, forest-service\.geojson and orders\.yaml, a fonts folder with BebasNeue-Regular\.ttf, a parts folder with poster\.pathogen, then main\.pathogen, proof\.pathogen and last pathogen\.json with a lock beside it\./,
    same(
      [...(/The file tree lists (.*?) with a lock beside it/.exec(told)?.[1] ?? '').matchAll(/\b(data|fonts|parts|[\w-]+\.(?:yaml|pathogen|json|geojson|ttf))\b/g)].map((found) => found[1]),
      TREE.map((path) => path.split('/').pop()),
    ),
  ],
];
/** Where the post has a value, with the words around it: for a row that fails. */
const around = (value: string): string[] => [...told.matchAll(new RegExp(`.{0,40}(?<![\\d.])${plain(value)}(?![\\d]|\\.\\d).{0,40}`, 'g'))].map((found) => found[0]).slice(0, 6);
for (const [what, words, also] of STATED) {
  check(`${what}; the post says so (${String(words)})`, words.test(told) && also !== false, {
    postMustMatch: String(words),
    inThePost: words.test(told),
    theOtherCheck: also ?? '(none)',
    whereThePostHasItsFirstNumber: around(/\d+(?:\.\d+)?/.exec(String(words).replace(/\\\./g, '.'))?.[0] ?? '(no number)'),
  });
}
if (notWorked.length) note('rows above that also lean on check-route-results.json, which has no such entry now (so that part of each was not checked)', notWorked);

// 7. What the post says other pages say: b8/sources.md is the record of what each page
// said when it was read. This doesn't open the pages again.
const FROM_PAGES: [string, RegExp, RegExp][] = [
  ['the hike is 18.0 miles one way (Washington Trails Association)', /\[gives as 18\.0 miles one way\]\(https:\/\/www\.wta\.org\/go-hiking\/hikes\/enchantment-lakes\)/, /"18\.0 miles, one-way"/],
  ['its highest point is 7,800 feet (WTA)', /\[gives the hike's highest point as 7,800 feet\]\(/, /highest point 7,800 feet/],
  ['the direction walked, Stuart Lake to Snow Lakes (WTA; the walk’s file says "from" and "to")', /"from": "Stuart Lake trailhead", "to": "Snow Lakes trailhead"/, /The thru-hike is typically done from the Stuart Lake trailhead/],
  ['Colchuck Lake, then Aasgard Pass, then the Upper Enchantments (WTA)', /In \[the hike's description\]\(https:\/\/www\.wta\.org\/go-hiking\/hikes\/enchantment-lakes\) that stretch is the way round Colchuck Lake, the climb over Aasgard Pass and the Upper Enchantments/, /follow the route to Colchuck Lake\..*this is the start of Aasgard Pass.*These are the Upper Enchantments\./],
  ['Central Cascades (WTA’s region; the order’s second line)', /"CENTRAL CASCADES, WASHINGTON"/, /region "Central Cascades > Leavenworth Area"/],
  ['the Enchantments are in a national forest (WTA)', /the Enchantments are in a national forest/, /Okanogan-Wenatchee National Forest/],
  ['OpenStreetMap’s data is open, under the Open Database License', /\[Its data is open, under the Open Database License\]\(https:\/\/www\.openstreetmap\.org\/copyright\)/, /OpenStreetMap is open data, licensed under the Open Data Commons Open Database License \(ODbL\)/],
  ['a print carries a credit, such as "Map data from OpenStreetMap" (the Attribution Guidelines)', /\[carries a credit\]\(https:\/\/osmfoundation\.org\/wiki\/Licence\/Attribution_Guidelines\), such as "Map data from OpenStreetMap"/, /“Map data from OpenStreetMap\.”/],
  ['the address printed out (the Attribution Guidelines)', /with the address `openstreetmap\.org\/copyright` printed out/, /The URL to openstreetmap\.org\/copyright must be printed out\./],
  ['a copy of the data stays under the same licence and says so', /A copy of the data, changed or not, stays under the same licence and says so\./, /you may distribute the result only under the same license.*it must continue to be licensed under the ODbL/],
  ['a finished work can carry whatever terms you like (the FAQ)', /\[own FAQ\]\(https:\/\/osmfoundation\.org\/wiki\/Licence\/Licence_and_Legal_FAQ\) says a finished work made from the data can carry whatever terms you like, and that the same-licence rule is for the data/, /you can apply whatever terms you like to the Produced Work/],
  ['the licence’s own address, in the file’s `licence`', /"licence": "Open Database License \(ODbL\) 1\.0: opendatacommons\.org\/licenses\/odbl\/1-0"/, /https:\/\/opendatacommons\.org\/licenses\/odbl\/1-0\/ \| Title "Open Data Commons Open Database License \(ODbL\) v1\.0"/],
  ['the Survey’s elevation service answers for the bare ground', /\[3D Elevation Program\]\(https:\/\/elevation\.nationalmap\.gov\/arcgis\/rest\/services\/3DEPElevation\/ImageServer\) answers how high the ground is at a place/, /name "3DEPElevation".*Bare Earth DEM/],
  ['what the Survey produces is in the public domain, with a credit asked for', /\[what the Survey produces is in the public domain\]\(https:\/\/www\.usgs\.gov\/information-policies-and-instructions\/copyrights-and-credits\), with a credit asked for/, /USGS-authored or produced data and information are considered to be in the U\.S\. Public Domain\..*credit form "Credit: U\.S\. Geological Survey"/],
  ['the Forest Service publishes its trails as open data, in the public domain', /publishes \[its trails as open data\]\(https:\/\/catalog\.data\.gov\/dataset\/national-forest-system-trails-feature-layer\), in the public domain/, /these data are within the public domain of the United States/],
  ['GpxTrackPoster', /\[GpxTrackPoster\]\(https:\/\/github\.com\/flopp\/GpxTrackPoster\) is one that is open to read: it takes a folder of GPS tracks and writes a poster as an SVG file, in one of several layouts/, /Create a visually appealing poster from your GPX tracks.*takes a directory of GPX files.*writes an SVG.*poster types grid, calendar, heatmap, circular, github; MIT/],
  ['GPX is XML', /\[GPX\]\(https:\/\/www\.topografix\.com\/gpx\.asp\), which is XML/, /GPX \(the GPS Exchange Format\) is a light-weight XML data format/],
  ['togeojson', /\[togeojson\]\(https:\/\/github\.com\/placemark\/togeojson\) is a converter whose page links a web tool for one file at a time/, /Convert KML, GPX, and TCX to GeoJSON\..*"my online tool".*"one KML or GPX file"/],
  ['the Earth’s mean radius (NASA)', /\[mean radius, 6,371 km\]\(https:\/\/nssdc\.gsfc\.nasa\.gov\/planetary\/factsheet\/earthfact\.html\)/, /"Volumetric mean radius \(km\)" 6371\.000/],
  ['A3’s size (ISO 216)', /\[A3 is 297 by 420 mm\]\(https:\/\/en\.wikipedia\.org\/wiki\/ISO_216\)/, /A3 297 × 420 mm/],
];
const fromPages = FROM_PAGES.map(([what, inPost, inSources]) => ({ what, inThePost: inPost.test(told), inSourcesMd: inSources.test(sources) }));
check(`each thing the post says another page says is in b8/sources.md as that page’s (${FROM_PAGES.length} of them)`, fromPages.every((entry) => entry.inThePost && entry.inSourcesMd), fromPages.filter((entry) => !entry.inThePost || !entry.inSourcesMd));

// Every number in the post's prose and captions that is in none of these: facts.json,
// shoot-route-results.json, a sample's file, what quoted-messages.ts prints, or a row
// above. A number is looked for by its digits (a comma between thousands taken out), so a
// small one can be found by chance.
const prose = body
  .replace(/^ *```[\s\S]*?^ *```$/gm, '')
  // An embed's caption and an image's alt text are prose; an address is not.
  .replace(/<mini-workspace src="[^"]*"/g, '<mini-workspace')
  .replace(/\]\([^)]*\)/g, ']')
  .replace(/^> \d+\. /gm, '> ')
  .replace(/^ *\d+\. /gm, '')
  .replace(/\s+/g, ' ');
const NUMBER = /(?<![\w#.]|[a-z]-)(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?![\w]|\.\d)/g;
const digits = (words: string): string[] => [...words.matchAll(NUMBER)].map((found) => found[0].replace(/,/g, ''));
// The two results files are written out a value to a line, so that a list of whole numbers isn't read as one number with commas in it.
// A row above holds the post's own words to a value: the numbers in those words count as
// known (17.94 for facts.json's 17.938). So does the Export dialog's own label for its
// bleed, which is read from the dialog further down.
const BLEED_LABEL = 'Bleed + crop marks (0.125″ / 3 mm)';
const known = new Set([
  ...digits(JSON.stringify(facts, null, 1)),
  ...digits(JSON.stringify(shot, null, 1)),
  ...digits(Object.values(sampleFiles).join('\n')),
  ...digits(messages),
  ...STATED.flatMap(([what, words]) => [...digits(what), ...digits(String(words).replace(/\\(.)/g, '$1'))]),
  ...digits(BLEED_LABEL),
]);
const strangers = [...prose.matchAll(NUMBER)]
  .filter((found) => !known.has(found[0].replace(/,/g, '')))
  .map((found) => `${found[0]}: "…${prose.slice(Math.max(0, found.index - 45), found.index + found[0].length + 30).trim()}…"`);
note('numbers in the post’s prose that are in neither facts.json, shoot-route-results.json, a sample, quoted-messages.ts’ output nor the rows above', strangers);

// The screenshots, as files.
const IMAGES = join(BLOG, 'images');
const sizeOf = (path: string): string => {
  if (!existsSync(path)) return '(no such file)';
  const png = readFileSync(path);
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
};
const pictures = [...post.matchAll(/^!\[(.*)\]\(images\/(\S+?\.png)(?: "([^"]*)")?\)$/gm)].map((found) => ({ alt: found[1], file: found[2], caption: found[3] ?? '' }));
const shotSizes = SHOTS.map((name) => ({ name, light: sizeOf(join(IMAGES, `${SLUG}-${name}.png`)), dark: sizeOf(join(IMAGES, `${SLUG}-${name}.dark.png`)) }));
check(
  `the post shows four screenshots (${SHOTS.join(', ')}), each with alt text and a caption, and each has a dark version beside it of the same pixel size, the size the screenshots’ run wrote down (shoot-route-results.json)`,
  same(
    pictures.map((picture) => picture.file),
    SHOTS.map((name) => `${SLUG}-${name}.png`),
  ) &&
    pictures.every((picture) => picture.alt.trim().length > 40 && picture.caption.length > 20) &&
    shotSizes.every((one) => /^\d+x\d+$/.test(one.light) && one.light === one.dark) &&
    SHOTS.every((name, at) => ['', '.dark'].every((dark) => (shot.pictures[`website/blog/images/${SLUG}-${name}${dark}.png`] ?? []).join('x') === shotSizes[at].light)),
  { pictures: pictures.map((picture) => picture.file), shotSizes, written: shot.pictures },
);
// A light screenshot in the dark file's place shows as a white box on a dark page. Each
// picture is measured by how many of its pixels are dark (a brightness under 90 of 255)
// and how many light (over 170): a light version is nearly all light, and a dark version
// has more dark in it than light. (b7's check went by the mean of every pixel, under 90
// for a dark picture. Here the export's dark version has the print's cream paper across
// the dialog's preview, a third of the picture, and a mean of 105 with 60% of it dark.)
const shadeOf = (path: string): { mean: number; dark: number; light: number } => {
  if (!existsSync(path)) return { mean: -1, dark: -1, light: -1 };
  const png = PNG.sync.read(readFileSync(path));
  let sum = 0;
  let darks = 0;
  let lights = 0;
  const count = png.data.length / 4;
  for (let at = 0; at < png.data.length; at += 4) {
    const brightness = 0.2126 * png.data[at] + 0.7152 * png.data[at + 1] + 0.0722 * png.data[at + 2];
    sum += brightness;
    if (brightness < 90) darks++;
    if (brightness > 170) lights++;
  }
  return { mean: Math.round(sum / count), dark: Math.round((darks / count) * 100), light: Math.round((lights / count) * 100) };
};
const shades = SHOTS.map((name) => ({ name, light: shadeOf(join(IMAGES, `${SLUG}-${name}.png`)), dark: shadeOf(join(IMAGES, `${SLUG}-${name}.dark.png`)) }));
check(
  'each screenshot’s light version is a light picture (over 80% of its pixels light) and its dark version a dark one (over half of its pixels dark, and more dark than light)',
  shades.every((shade) => shade.light.light > 80 && shade.dark.dark > 50 && shade.dark.dark > shade.dark.light && shade.dark.mean < shade.light.mean - 100),
  shades,
);
// The site serves the images as they are in website/blog/images now, byte for byte: a set
// taken again after the site was built shows here as stale until the site is rebuilt.
const SERVED = SHOTS.flatMap((name) => [`${SLUG}-${name}.png`, `${SLUG}-${name}.dark.png`]);
const servedShots = await Promise.all(
  SERVED.map(async (name) => {
    const onDisk = existsSync(join(IMAGES, name)) ? readFileSync(join(IMAGES, name)) : Buffer.alloc(0);
    try {
      const res = await fetch(`${APP}/blog/images/${name}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      return { name, status: res.status, served: bytes.length, onDisk: onDisk.length, same: res.status === 200 && onDisk.length > 0 && bytes.equals(onDisk) };
    } catch (error) {
      return { name, status: String(error), served: 0, onDisk: onDisk.length, same: false };
    }
  }),
);
check(
  'SITE STALE if this fails: the site serves each of the eight screenshot files as it is in website/blog/images now, byte for byte (a failure here alone means the site was built before the pictures were last taken)',
  servedShots.every((one) => one.same),
  servedShots.filter((one) => !one.same),
);

const DEEP = `
  window.__deep = (sel, root = document) => {
    const found = root.querySelector(sel);
    if (found) return found;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) { const f = window.__deep(sel, el.shadowRoot); if (f) return f; }
    }
    return null;
  };
  window.__flat = (el) => (el?.textContent ?? '').replace(/\\s+/g, ' ').trim();
  window.__box = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };`;
// Everything run in a page is passed as text: tsx wraps a named function in a helper the
// page doesn't have.
const ev = async <T>(page: Page, src: string): Promise<T> =>
  (await page.evaluate(`(async () => { ${DEEP} ${src} })()`)) as T;
async function poll<T>(page: Page, src: string, ms = 30_000): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < ms) {
    const value = await ev<T>(page, src).catch(() => null);
    if (value) return value;
    await pause(200);
  }
  return null;
}
/** A real click at the middle of an element; false when it never showed. `count` 3 selects a field's text. */
async function click(page: Page, src: string, ms = 15_000, count = 1): Promise<boolean> {
  const rect = await poll<{ x: number; y: number }>(
    page,
    `const el = ${src}; if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect();
     return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`,
    ms,
  );
  if (!rect) return false;
  await page.mouse.click(rect.x, rect.y, { count });
  return true;
}

/**
 * The whole page as one PNG. This post is taller than the browser draws in one screenshot
 * (16,384 pixels, past which a full-page screenshot is blank), so it is shot in pieces from
 * the top down and the pieces are put together.
 */
async function shootWhole(page: Page, path: string): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, 0));
  await pause(400);
  const size = await page.evaluate(() => ({ width: document.documentElement.clientWidth, height: document.documentElement.scrollHeight, scale: window.devicePixelRatio }));
  const step = Math.floor(8000 / size.scale);
  const whole = new PNG({ width: Math.round(size.width * size.scale), height: Math.round(size.height * size.scale) });
  for (let top = 0; top < size.height; top += step) {
    // The page is brought to each piece before it is shot: a picture far out of sight is
    // otherwise shot as an empty box.
    for (let at = top; at < Math.min(top + step, size.height); at += 700) {
      await page.evaluate(`window.scrollTo(0, ${at})`);
      await pause(120);
    }
    const piece = PNG.sync.read(Buffer.from(await page.screenshot({ clip: { x: 0, y: top, width: size.width, height: Math.min(step, size.height - top) }, captureBeyondViewport: true })));
    const at = Math.round(top * size.scale);
    PNG.bitblt(piece, whole, 0, 0, Math.min(piece.width, whole.width), Math.min(piece.height, whole.height - at), 0, at);
  }
  writeFileSync(path, PNG.sync.write(whole));
}

interface Embed {
  drawn: boolean;
  asOnDisk: boolean;
  menu: string;
  shown: string;
  count: string;
  codeOpen: boolean;
  /** The file the embed's code panel holds open as the page comes. */
  open: string | null;
  files: string[];
  layers: string[];
  paths: string;
  pathsOnDisk: string;
}
interface Source {
  path: string;
  text: string;
  kind: string;
}
const FRAME = `(mw) => mw.shadowRoot?.querySelector('mini-preview')?.shadowRoot?.querySelector('iframe')?.contentDocument`;
// A drawing's fingerprint: each layer's name, element and stroke, every path's data and
// every text, in order.
const PRINT = `(root) => JSON.stringify({
  layers: [...root.querySelectorAll('[data-layer-name]')].map((el) => el.getAttribute('data-layer-name') + ' ' + el.tagName.toLowerCase() + ' ' + (el.getAttribute('stroke') ?? '')),
  paths: [...root.querySelectorAll('path')].map((path) => path.getAttribute('d') ?? ''),
  texts: [...root.querySelectorAll('text')].map((el) => el.textContent.trim()),
})`;
// Each embed's drawing is compared with the one compile:samples wrote, read from the
// samples folder here (not from the site).
const ON_DISK = EMBEDS.map((embed) => read(embed.drawing));
const embeds = (page: Page): Promise<{ seen: Embed[]; sources: Source[][] }> =>
  ev(
    page,
    `const seen = [];
     const sources = [];
     const frame = ${FRAME};
     const print = ${PRINT};
     const disk = ${JSON.stringify(ON_DISK)};
     const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
     const lengths = (printed) => printed ? JSON.parse(printed).paths.map((d) => d.length).join(',') : '';
     let at = 0;
     for (const mw of document.querySelectorAll('mini-workspace')) {
       mw.scrollIntoView({ block: 'center' });
       let drawn = false;
       for (let i = 0; i < 80 && !drawn; i++) {
         drawn = !!frame(mw)?.querySelector('#preview-content path');
         if (!drawn) await new Promise((r) => setTimeout(r, 150));
       }
       const onDisk = at < disk.length ? print(new DOMParser().parseFromString(disk[at], 'image/svg+xml').documentElement) : '';
       let shown = '';
       let asOnDisk = false;
       for (let i = 0; i < 40 && !asOnDisk; i++) {
         const content = frame(mw)?.querySelector('#preview-content');
         shown = content ? print(content) : '';
         asOnDisk = shown !== '' && shown === onDisk;
         if (!asOnDisk) await new Promise((r) => setTimeout(r, 150));
       }
       const viewer = mw.shadowRoot?.querySelector('source-files');
       const menu = viewer?.shadowRoot?.querySelector('.menu');
       const files = viewer?.files ?? [];
       seen.push({ drawn, asOnDisk, menu: menu ? text(menu) : '(one file)',
         shown: menu ? text(menu.querySelector('.p')) : '', count: menu ? text(menu.querySelector('.count')) : '',
         codeOpen: mw.hasAttribute('code-open'),
         open: viewer?.open ?? null,
         files: files.map((f) => f.path),
         layers: shown ? [...new Set(JSON.parse(shown).layers)] : [], paths: lengths(shown), pathsOnDisk: lengths(onDisk) });
       sources.push(files.map((f) => ({ path: f.path, text: f.text ?? '', kind: f.kind ?? '' })));
       at++;
     }
     return { seen, sources };`,
  );

interface Picked {
  error?: string;
  open: string | null;
  asOnDisk: boolean;
  texts: string[];
  /** The panel's label: the file shown, and how many files. */
  label: string;
  count: string;
  rows: string[];
  /** Whether the embed came with its code shut, and its Toggle code button was pressed first. */
  openedTheCode: boolean;
}
/**
 * A file opened in an embed's file list, as a reader does it: the code shown first if the
 * embed came with it shut (its Toggle code button), the file's name clicked for the list,
 * the file clicked. Then whether the embed's preview holds a drawing on disk.
 */
const pick = (page: Page, nth: number, path: string, disk: string): Promise<Picked> =>
  ev(
    page,
    `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
     const frame = ${FRAME};
     const print = ${PRINT};
     const mw = document.querySelectorAll('mini-workspace')[${nth}];
     const none = { open: null, asOnDisk: false, texts: [], label: '', count: '', rows: [], openedTheCode: false };
     if (!mw) return { ...none, error: 'the page has no such embed' };
     mw.scrollIntoView({ block: 'center' });
     const root = mw.shadowRoot;
     let openedTheCode = false;
     if (!mw.hasAttribute('code-open')) {
       const toggle = root.querySelector('#code-toggle');
       if (!toggle) return { ...none, error: 'the embed came with its code shut, and has no Toggle code button' };
       toggle.click();
       openedTheCode = true;
       await sleep(600);
       if (!mw.hasAttribute('code-open')) return { ...none, openedTheCode, error: 'the Toggle code button did not show the code' };
     }
     const files = root.querySelector('source-files');
     const sr = files.shadowRoot;
     // The panel's label, read before anything in it is clicked: the file shown and the count.
     const menu = sr.querySelector('.menu');
     const label = menu ? __flat(menu.querySelector('.p')) : '(no label: ' + (sr.querySelector('.root')?.className ?? 'no panel') + ')';
     const count = menu ? __flat(menu.querySelector('.count')) : '';
     if (sr.querySelector('.root') && !sr.querySelector('.root').classList.contains('open')) sr.querySelector('.menu')?.click();
     await sleep(350);
     const rows = [...sr.querySelectorAll('[data-path]')].map((r) => r.getAttribute('data-path'));
     const row = sr.querySelector('[data-path="${path}"]');
     if (!row) return { ...none, label, count, rows, openedTheCode, error: 'the file list has no ${path}' };
     row.click();
     await sleep(700);
     const want = print(new DOMParser().parseFromString(${JSON.stringify(disk)}, 'image/svg+xml').documentElement);
     let shown = '';
     let asOnDisk = false;
     for (let i = 0; i < 40 && !asOnDisk; i++) {
       const content = frame(mw)?.querySelector('#preview-content');
       shown = content ? print(content) : '';
       asOnDisk = shown !== '' && shown === want;
       if (!asOnDisk) await sleep(150);
     }
     return { open: files.open, asOnDisk, texts: shown ? [...new Set(JSON.parse(shown).texts)] : [], label, count, rows, openedTheCode };`,
  );

// The colour behind what an embed draws, measured on a picture of the page: for a text,
// the commonest colour in its box; for a stroked line, the colour just off the line on
// either side, at points along it. A sample drawn straight onto the page has the page's
// colour there, which in the dark theme is dark.
interface Behind {
  /** The embed's own background, taken in its preview's corner, off the drawing. */
  background: number[];
  texts: { words: string; behind: number[]; pale: boolean }[];
  lines: { layer: string; stroke: string; points: number; withPaper: number; onThePage: number; besideThePage: number; ok: boolean }[];
}
interface Geometry {
  frame: number[];
  texts: { words: string; box: number[] }[];
  lines: { layer: string; stroke: string; points: { left: number[]; right: number[] }[] }[];
}
const luminance = (c: number[]): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const PALE = 180;
const POINTS = 24;
async function behind(page: Page, nth: number): Promise<Behind> {
  await ev(page, `document.querySelectorAll('mini-workspace')[${nth}].shadowRoot.querySelector('mini-preview').scrollIntoView({ block: 'center' }); return 1;`);
  await page.mouse.move(4, 4);
  await pause(900);
  const geometry = await ev<Geometry>(
    page,
    `const mw = document.querySelectorAll('mini-workspace')[${nth}];
     const frame = mw.shadowRoot.querySelector('mini-preview').shadowRoot.querySelector('iframe');
     const f = frame.getBoundingClientRect();
     const doc = frame.contentDocument;
     const out = { frame: [f.left, f.top, f.width, f.height], texts: [], lines: [] };
     for (const t of doc.querySelectorAll('#preview-content text')) { const r = t.getBoundingClientRect(); out.texts.push({ words: t.textContent.trim(), box: [f.left + r.left, f.top + r.top, r.width, r.height] }); }
     for (const p of doc.querySelectorAll('#preview-content path')) {
       const style = doc.defaultView.getComputedStyle(p);
       const total = p.getTotalLength();
       if (style.stroke === 'none' || !total) continue;
       const m = p.getScreenCTM(); const width = parseFloat(style.strokeWidth) * m.a;
       const points = [];
       for (let i = 0; i < ${POINTS}; i++) {
         const at = (total * (i + 0.5)) / ${POINTS}; const a = p.getPointAtLength(at); const b = p.getPointAtLength(Math.min(total, at + 0.5));
         const ax = a.x * m.a + m.e, ay = a.y * m.d + m.f, bx = b.x * m.a + m.e, by = b.y * m.d + m.f;
         const len = Math.hypot(bx - ax, by - ay) || 1; const nx = -(by - ay) / len, ny = (bx - ax) / len; const off = width / 2 + 2.5;
         points.push({ left: [f.left + ax + nx * off, f.top + ay + ny * off], right: [f.left + ax - nx * off, f.top + ay - ny * off] });
       }
       out.lines.push({ layer: p.getAttribute('data-layer-name'), stroke: style.stroke, points });
     }
     return out;`,
  );
  const png = PNG.sync.read(Buffer.from(await page.screenshot()));
  const pixel = (x: number, y: number): number[] => {
    const at = (Math.min(png.height - 1, Math.max(0, Math.round(y))) * png.width + Math.min(png.width - 1, Math.max(0, Math.round(x)))) * 4;
    return [png.data[at], png.data[at + 1], png.data[at + 2]];
  };
  const background = pixel(geometry.frame[0] + 4, geometry.frame[1] + 4);
  const dark = luminance(background) < 80;
  const isPage = (c: number[]): boolean => dark && c.every((channel, at) => Math.abs(channel - background[at]) <= 10);
  const paper = (c: number[]): boolean => luminance(c) >= PALE && !isPage(c);
  const texts = geometry.texts.map((one) => {
    const counts = new Map<string, number>();
    for (let x = one.box[0]; x < one.box[0] + one.box[2]; x++) for (let y = one.box[1]; y < one.box[1] + one.box[3]; y++) counts.set(pixel(x, y).join(','), (counts.get(pixel(x, y).join(',')) ?? 0) + 1);
    const commonest = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0].split(',').map(Number) ?? [0, 0, 0];
    return { words: one.words, behind: commonest, pale: paper(commonest) };
  });
  const lines = geometry.lines.map((one) => {
    const sides = one.points.map((point) => [pixel(point.left[0], point.left[1]), pixel(point.right[0], point.right[1])]);
    const withPaper = sides.filter(([left, right]) => paper(left) || paper(right)).length;
    const onThePage = sides.filter(([left, right]) => isPage(left) && isPage(right)).length;
    const besideThePage = sides.filter(([left, right]) => isPage(left) !== isPage(right)).length;
    // Where lines cross or run close, both of a point's sides can fall on other ink, which
    // is neither paper nor page: a line is on paper when no point of it has the page on
    // both sides and at least half have paper beside them.
    return { layer: one.layer, stroke: one.stroke, points: sides.length, withPaper, onThePage, besideThePage, ok: onThePage === 0 && withPaper >= sides.length / 2 };
  });
  return { background, texts, lines };
}
const readable = (seen: Behind): boolean => seen.lines.length > 0 && seen.texts.every((one) => one.pale) && seen.lines.every((one) => one.ok);

// Each text of an embed's drawing that lies under the preview's own zoom controls, as the
// page comes: the controls sit over the foot of the preview.
interface Covered {
  embed: string;
  words: string;
  text: number[];
  controls: number[];
  opacity: string;
}
const covered = (page: Page): Promise<Covered[]> =>
  ev(
    page,
    `const out = []; const names = ${JSON.stringify(EMBEDS.map((embed) => embed.name))}; let at = 0;
     for (const mw of document.querySelectorAll('mini-workspace')) {
       const preview = mw.shadowRoot.querySelector('mini-preview'); preview.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 500));
       const pill = preview.shadowRoot.querySelector('pathogen-zoom-pill'); const frame = preview.shadowRoot.querySelector('iframe');
       const f = frame.getBoundingClientRect(); const p = pill.getBoundingClientRect(); const style = getComputedStyle(pill);
       if (p.width > 0 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05) {
         for (const t of frame.contentDocument.querySelectorAll('#preview-content text')) {
           const r = t.getBoundingClientRect(); const box = [f.left + r.left, f.top + r.top, f.left + r.right, f.top + r.bottom];
           const wide = Math.min(box[2], p.right) - Math.max(box[0], p.left); const tall = Math.min(box[3], p.bottom) - Math.max(box[1], p.top);
           if (wide > 2 && tall > 2) out.push({ embed: names[at] ?? String(at + 1), words: t.textContent.trim(), text: box.map(Math.round), controls: __box(pill), opacity: style.opacity });
         }
       }
       at++;
     }
     return out;`,
  );
/** A picture of each embed's preview as the page comes, the pointer away from it, kept in tmp/b8/verify/ for whoever reads a failure above. */
async function shootPreviews(page: Page, tag: string): Promise<void> {
  const count = await ev<number>(page, `return document.querySelectorAll('mini-workspace').length;`);
  for (let nth = 0; nth < count; nth++) {
    const clip = await ev<{ x: number; y: number; width: number; height: number }>(
      page,
      `const preview = document.querySelectorAll('mini-workspace')[${nth}].shadowRoot.querySelector('mini-preview'); preview.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 500));
       // A clip is measured from the document's corner, not the window's.
       const r = preview.getBoundingClientRect(); return { x: Math.max(0, r.left) + scrollX, y: Math.max(0, r.top) + scrollY, width: Math.min(r.width, innerWidth - Math.max(0, r.left)), height: Math.min(r.height, innerHeight - Math.max(0, r.top)) };`,
    );
    await page.mouse.move(4, 4);
    await pause(400);
    // These pictures are for reading only: one that can't be taken is said, and nothing fails for it.
    await page.screenshot({ path: join(SCRATCH, `preview-${tag}-${nth + 1}.png`), clip }).catch((error: unknown) => print(`NOTE: no picture of embed ${nth + 1} (${tag}): ${String(error).slice(0, 200)} ${JSON.stringify(clip)}`));
  }
}
// How far each drawing's lowest text is above the top of its zoom controls, in px.
const gapsUnder = (page: Page): Promise<{ embed: string; lowestText: string; itsFoot: number; topOfTheControls: number; gap: number }[]> =>
  ev(
    page,
    `const out = []; const names = ${JSON.stringify(EMBEDS.map((embed) => embed.name))}; let at = 0;
     for (const mw of document.querySelectorAll('mini-workspace')) {
       const preview = mw.shadowRoot.querySelector('mini-preview'); preview.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 400));
       const frame = preview.shadowRoot.querySelector('iframe'); const f = frame.getBoundingClientRect(); const p = preview.shadowRoot.querySelector('pathogen-zoom-pill').getBoundingClientRect();
       const texts = [...frame.contentDocument.querySelectorAll('#preview-content text')].map((t) => ({ words: t.textContent.trim(), foot: f.top + t.getBoundingClientRect().bottom })).sort((a, b) => b.foot - a.foot);
       if (texts.length) out.push({ embed: names[at] ?? String(at + 1), lowestText: texts[0].words, itsFoot: Math.round(texts[0].foot * 10) / 10, topOfTheControls: Math.round(p.top * 10) / 10, gap: Math.round((p.top - texts[0].foot) * 10) / 10 });
       at++;
     }
     return out;`,
  );

const figures = (page: Page): Promise<{ src: string; loaded: boolean; alt: string; width: number; height: number; shownWidth: number; siblings: string[] }[]> =>
  ev(
    page,
    `const out = [];
     for (const img of document.querySelectorAll('figure.doc-figure img')) {
       if (getComputedStyle(img).display === 'none') continue;
       img.scrollIntoView({ block: 'center' });
       for (let i = 0; i < 100 && !(img.complete && img.naturalWidth > 0); i++) await new Promise((r) => setTimeout(r, 100));
       out.push({ src: new URL(img.src).pathname.split('/').pop(), loaded: img.complete && img.naturalWidth > 0, alt: img.getAttribute('alt') ?? '', width: img.naturalWidth, height: img.naturalHeight,
         shownWidth: Math.round(img.getBoundingClientRect().right),
         siblings: [...img.closest('figure').querySelectorAll('img')].map((i) => new URL(i.src).pathname.split('/').pop() + ' ' + i.getAttribute('width') + 'x' + i.getAttribute('height')) });
     }
     return out;`,
  );
interface Head {
  h1: string;
  tab: string;
  part: string;
  description: string;
  heading: string;
  items: { title: string; href: string | null; bold: boolean; own: boolean }[];
}
const head = (page: Page): Promise<Head> =>
  ev(
    page,
    `const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
     const series = document.querySelector('.blog-content blockquote');
     return {
       h1: text(document.querySelector('.post-header h1')),
       tab: document.title,
       part: text(document.querySelector('.blog-content > p > em')),
       description: document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '(no description)',
       heading: text(series?.querySelector('p > strong')),
       items: [...(series?.querySelectorAll('ol > li') ?? [])].map((li) => {
         const link = li.querySelector('a');
         const bold = li.querySelector('strong');
         return { title: text(link ?? bold), href: link?.getAttribute('href') ?? null, bold: !!bold, own: /\\(this post\\)/.test(text(li)) };
       }),
     };`,
  );

const answer = async (url: string): Promise<number | string> => {
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(25_000) });
    await res.arrayBuffer().catch(() => undefined);
    return res.status;
  } catch (error) {
    return `no answer: ${String((error as { cause?: { code?: string } }).cause?.code ?? error)}`;
  }
};

const browser = await puppeteer.launch({ headless: 'shell' });
const errors: string[] = [];
const favicon = (url: string): boolean => /favicon/.test(url);

interface Visit {
  page: Page;
  problems: string[];
  stop: () => void;
}
/** The post, opened in a theme at a size. What fails as it loads and runs is kept: a console
 *  error, a request that fails, an answer of 400 or more. A favicon is let off. The site may
 *  be building as this runs: a page that doesn't load is tried again, twice. */
async function visit(theme: string, viewport: typeof DESKTOP, label: string, slug = SLUG): Promise<Visit> {
  const page = await browser.newPage();
  const problems: string[] = [];
  let listening = true;
  page.on('pageerror', (e) => {
    errors.push(`${label}: ${String(e)}`);
    problems.push(`page error: ${String(e)}`);
  });
  page.on('console', (m) => {
    if (listening && m.type() === 'error' && !favicon(m.location()?.url ?? '')) problems.push(`console error: ${m.text().slice(0, 300)} (${m.location()?.url ?? 'no address'})`);
  });
  page.on('requestfailed', (r) => {
    if (listening && !favicon(r.url())) problems.push(`request failed: ${r.url()} ${r.failure()?.errorText ?? ''}`);
  });
  page.on('response', (r) => {
    if (listening && r.status() >= 400 && !favicon(r.url())) problems.push(`answered ${r.status()}: ${r.url()}`);
  });
  page.on('dialog', (d) => void d.accept());
  await page.evaluateOnNewDocument((t: string) => {
    try {
      localStorage.setItem('pathogen-theme', t);
    } catch {
      /* a sandboxed frame */
    }
  }, theme);
  await page.setViewport(viewport);
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await page.goto(`${APP}/blog/${slug}`, { waitUntil: 'networkidle2', timeout: 60_000 });
      if (res && res.status() < 400) break;
      throw new Error(`answered ${res?.status() ?? 'nothing'}`);
    } catch (error) {
      if (attempt === 3) throw error;
      console.log(`NOTE: ${label}: the page didn't load (${String((error as Error).message)}); trying again`);
      problems.length = 0;
      await pause(8000);
    }
  }
  return {
    page,
    problems,
    stop: () => {
      listening = false;
    },
  };
}

/** Everything checked on the page in one theme; in the light theme, also on a phone, the other parts' lists, the blog's index and Open in Playground. */
const pageChecks = async (theme: string): Promise<void> => {
  const { page, problems, stop } = await visit(theme, DESKTOP, theme);

  const top = await head(page);
  const others = seriesPosts.filter((entry) => entry.part !== PART);
  const linked = await Promise.all(top.items.filter((item) => item.href).map(async (item) => ({ href: item.href, status: await answer(`${APP}${item.href as string}`) })));
  check(
    `[${theme}] the page is headed "${TITLE}", with the "Part ${PART} of ${SERIES}" subtitle, and its description is the post’s`,
    top.h1 === TITLE && top.tab.includes(TITLE) && top.part.startsWith(`Part ${PART} of ${SERIES}`) && top.description === DESCRIPTION && DESCRIPTION.length > 100,
    { h1: top.h1, tab: top.tab, part: top.part, description: top.description, inThePost: DESCRIPTION },
  );
  check(
    `[${theme}] the series list has the series’ eight titles in order, this post’s in bold, marked "(this post)" and not a link, the other seven as links that answer 200`,
    top.heading === `Series: ${SERIES}` &&
      seriesPosts.length === PART &&
      PART === 8 &&
      same(
        top.items,
        seriesPosts.map((entry) => (entry.part === PART ? { title: entry.title, href: null, bold: true, own: true } : { title: entry.title, href: `/blog/${entry.slug}`, bold: false, own: false })),
      ) &&
      linked.length === others.length &&
      linked.every((link) => link.status === 200),
    { heading: top.heading, items: top.items, linked, seriesPosts },
  );
  if (theme === 'light') {
    // The page was built from the post as it is now: its listings, in order, are the post's.
    const listings = await ev<string[]>(page, `return [...document.querySelectorAll('.blog-content pre')].filter((pre) => !pre.closest('mini-workspace')).map((pre) => pre.textContent.replace(/\\s+$/, ''));`);
    const written = allFences(body).map((fence) => fence.listing.replace(/\s+$/, ''));
    const firstOff = written.findIndex((listing, at) => listing !== listings[at]);
    check(
      `SITE STALE if this fails: the page’s ${written.length} listings are the post’s as the file has them now, in order and to the letter (so the page was built from this post)`,
      written.length > 0 && same(listings, written),
      { onThePage: listings.length, inTheFile: written.length, firstThatDiffers: firstOff < 0 ? '(none among the file’s)' : { nth: firstOff + 1, theFileHas: written[firstOff].slice(0, 300), thePageHas: (listings[firstOff] ?? '(no such listing)').slice(0, 300) } },
    );
  }

  const { seen: got, sources: shownSources } = await embeds(page);
  check(`[${theme}] five embeds, each with a drawing`, got.length === EMBEDS.length && got.every((e) => e.drawn), got);
  // The order is told by the programs: each embed opens on its sample's program, to the letter.
  check(
    `[${theme}] the embeds are ${EMBEDS.map((embed) => embed.name).join(', ')}, in that order: each holds its sample’s main.pathogen as it is in the samples folder, and opens on it`,
    same(
      shownSources.map((files, at) => files.find((file) => file.path === MAIN)?.text === read(EMBEDS[at]?.program ?? EMBEDS[0].program)),
      EMBEDS.map(() => true),
    ) && got.every((e) => e.open === MAIN),
    shownSources.map((files, at) => `${got[at]?.open}: ${files.map((file) => file.path).join(', ')}`),
  );
  check(
    `[${theme}] each embed shows the drawing compile:samples wrote for it: the same layers, each on the same element in the same colour, and the same paths and text`,
    got.length === EMBEDS.length && got.every((e) => e.asOnDisk),
    got,
  );
  const filesRight = EMBEDS.map((embed, at) => {
    const files = shownSources[at] ?? [];
    const texts = files.filter((file) => file.kind !== 'font');
    const fonts = files.filter((file) => file.kind === 'font');
    return {
      embed: embed.name,
      listed: files.map((file) => `${file.path}${file.kind === 'font' ? ' (font)' : ''}`),
      count: got[at]?.count,
      right:
        same(texts.map((file) => file.path).sort(), holds(embed.folder).sort()) &&
        texts.every((file) => file.text === read(`${embed.folder}/${file.path}`)) &&
        same(fonts.map((file) => file.path).sort(), fontsOf(embed.folder).sort()) &&
        // An embed that comes with its code shut has no panel to read a count from yet: the fifth's is read below, once it is open.
        (got[at]?.codeOpen ? got[at]?.count === `${files.length} files` : true),
    };
  });
  check(
    `[${theme}] each embed holds every file of its sample, each text file as it is in the samples folder, and the panel of each that comes with its code showing counts them: two in the first three (the program and the walk’s file), ${holds('04-poster').length + fontsOf('04-poster').length} in the fourth; the fifth holds every file of the project (${[...holds(FOLDER), ...fontsOf(FOLDER)].sort().join(', ')})`,
    filesRight.every((one) => one.right) && filesRight.length === 5 && same(filesRight.slice(0, 3).map((one) => one.listed.length), [2, 2, 2]) && filesRight[PRINT_EMBED].listed.length === 8,
    filesRight,
  );
  const tagged = [...body.matchAll(/<mini-workspace [^>]*?caption="[^"]*"( code-open)?><\/mini-workspace>/g)].map((found) => found[1] !== undefined);
  check(
    `[${theme}] each embed comes with its code showing or shut as the post’s tag says (${tagged.every(Boolean) ? 'all five showing' : tagged.map((open, at) => `${at + 1} ${open ? 'showing' : 'shut'}`).join(', ')}); the fifth, whose caption sends a reader to "the panel's menu", comes with its code showing`,
    tagged.length === EMBEDS.length && same(got.map((e) => e.codeOpen), tagged) && tagged[PRINT_EMBED] === true,
    { onThePage: got.map((e) => e.codeOpen), inThePost: tagged },
  );
  if (theme === 'light') {
    // "The embeds on this page show a sample and can't be edited": a click in the first
    // one's code, three letters and a Backspace.
    const CODE = `__deep('.cm-content', document.querySelectorAll('mini-workspace')[0].shadowRoot)`;
    const spot = await ev<{ x: number; y: number }>(page, `document.querySelectorAll('mini-workspace')[0].scrollIntoView({ block: 'center' }); const r = ${CODE}.querySelector('.cm-line').getBoundingClientRect(); return { x: r.left + 60, y: r.top + r.height / 2 };`);
    // What the panel's editor holds (the page draws only the lines in sight, so its words on the page are not the whole of it).
    const HELD = `document.querySelectorAll('mini-workspace')[0].shadowRoot.querySelector('source-files')._view`;
    const codeBefore = await ev<string>(page, `return ${HELD}.state.doc.toString();`);
    await page.mouse.click(spot.x, spot.y);
    const focused = await ev<boolean>(page, `return ${HELD}.hasFocus;`);
    await page.keyboard.type('xyz');
    await page.keyboard.press('Backspace');
    await pause(300);
    const codeAfter = await ev<string>(page, `return ${HELD}.state.doc.toString();`);
    check(
      '[light] an embed’s code can’t be edited, as the post says: a click in the first one’s code, three letters and a Backspace, and it still holds the sample’s program to the letter',
      focused && codeBefore === line1 && codeAfter === line1 && /The embeds on this page show a sample and can't be edited\./.test(told),
      { focused, charactersBefore: codeBefore.length, charactersAfter: codeAfter.length, inTheSample: line1.length },
    );
  }

  // The colour behind every text and every line of the five drawings, as they come.
  const paper: Behind[] = [];
  for (let at = 0; at < EMBEDS.length; at++) paper.push(await behind(page, at));
  const pageIsRight = paper.every((seen) => (theme === 'dark' ? luminance(seen.background) < 80 : luminance(seen.background) >= PALE));
  check(
    `[${theme}] in each of the five embeds every text and every stroked line has pale paper behind it: the commonest colour in each text’s box is pale, and no line is drawn onto the embed’s own background (which is ${theme === 'dark' ? 'dark' : 'light'} here: rgb(${paper[0]?.background.join(', ')}))`,
    pageIsRight && paper.every(readable),
    paper.map((seen, at) => ({ embed: EMBEDS[at].name, background: seen.background, textsNotOnPaper: seen.texts.filter((entry) => !entry.pale), linesNotOnPaper: seen.lines.filter((entry) => !entry.ok), texts: seen.texts.length, lines: seen.lines.length })),
  );

  const underControls = await covered(page);
  check(`[${theme}] no text of an embed’s drawing lies under the preview’s zoom controls (the credit line at the foot of the two prints among them)`, underControls.length === 0, underControls);
  note(`[${theme}] the gap between each drawing’s lowest text and the top of its zoom controls, in px (below 0, the controls’ box reaches over its height)`, await gapsUnder(page));
  await shootPreviews(page, theme);

  // The second program: the caption says proof.pathogen is the second program, "open it
  // there and the preview follows".
  const proofPicked = await pick(page, PRINT_EMBED, PROOF, proofDrawing);
  const allOfIt = [...holds(FOLDER), ...fontsOf(FOLDER)];
  check(
    `[${theme}] the fifth embed’s panel names its program and counts its files, "${MAIN}" and "${allOfIt.length} files", and its list has a row for each`,
    proofPicked.label === MAIN && proofPicked.count === `${allOfIt.length} files` && same([...proofPicked.rows].sort(), [...allOfIt].sort()),
    { label: proofPicked.label, count: proofPicked.count, rows: proofPicked.rows, openedTheCode: proofPicked.openedTheCode },
  );
  check(
    `[${theme}] opening ${PROOF} in the fifth embed’s file list moves the preview to proof’s drawing, as the caption says: it is the drawing compile:samples wrote for ${PROOF}, and reads "${textsOf(proofDrawing).join(' ')}"`,
    !proofPicked.error && proofPicked.open === PROOF && proofPicked.asOnDisk && same(proofPicked.texts, textsOf(proofDrawing)) && /The files are in the panel's menu, and proof\.pathogen is the second program: open it there and the preview follows\./.test(told),
    proofPicked,
  );
  if (proofPicked.openedTheCode) note(`[${theme}] the fifth embed comes with its code shut (its tag has no code-open), and its caption sends a reader to "the panel's menu": the Toggle code button was pressed first to reach it`, { openedTheCode: proofPicked.openedTheCode });
  const proofPaper = await behind(page, PRINT_EMBED);
  check(`[${theme}] proof’s drawing in the embed has pale paper behind its four lines of text and behind every line too`, proofPaper.texts.length === 4 && readable(proofPaper), { background: proofPaper.background, texts: proofPaper.texts, lines: proofPaper.lines });
  const kitOpened = await pick(page, PRINT_EMBED, KIT, proofDrawing);
  const tableOpened = await pick(page, PRINT_EMBED, TABLE, proofDrawing);
  check(`[${theme}] opening the kit there, and then the table, shows each and leaves proof’s drawing in the preview`, !kitOpened.error && kitOpened.open === KIT && kitOpened.asOnDisk && !tableOpened.error && tableOpened.open === TABLE && tableOpened.asOnDisk, { kitOpened, tableOpened });
  const backToMain = await pick(page, PRINT_EMBED, MAIN, mainDrawing);
  check(`[${theme}] opening ${MAIN} again draws the print, as it was`, !backToMain.error && backToMain.open === MAIN && backToMain.asOnDisk, backToMain);

  const dark = theme === 'dark' ? '.dark' : '';
  const shots = await figures(page);
  check(
    `[${theme}] the four screenshots show in their ${theme} version, loaded at their files’ size, each with the alt text the post gives it; each figure holds a light and a dark image of one size`,
    same(
      shots.map((one) => ({ src: one.src, loaded: one.loaded, alt: one.alt })),
      SHOTS.map((name, at) => ({ src: `${SLUG}-${name}${dark}.png`, loaded: true, alt: pictures[at]?.alt ?? '(the post has no such picture)' })),
    ) &&
      shots.every((one, at) => `${one.width}x${one.height}` === shotSizes[at].light && same(one.siblings, [`${SLUG}-${SHOTS[at]}.png ${shotSizes[at].light}`, `${SLUG}-${SHOTS[at]}.dark.png ${shotSizes[at].dark}`])),
    shots.map((one) => ({ ...one, alt: `${one.alt.slice(0, 60)}…` })),
  );
  const figureCaptions = await ev<string[]>(page, `return [...document.querySelectorAll('figure.doc-figure figcaption')].map((c) => c.textContent);`);
  check(`[${theme}] the four figures carry the post’s four captions`, same(figureCaptions, pictures.map((picture) => picture.caption)), figureCaptions);
  const embedCaptions = await ev<string[]>(page, `return [...document.querySelectorAll('mini-workspace')].map((mw) => mw.getAttribute('caption') ?? '');`);
  check(`[${theme}] the five embeds carry the post’s five captions, each with its credit`, same(embedCaptions, captions.map((one) => one.caption)), embedCaptions.map((caption) => caption.slice(0, 80)));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`[${theme}] the page doesn't scroll sideways`, overflow <= 0, overflow);

  if (theme === 'light') {
    // Every link in the post's body. One in the site answers 200, and a link into the
    // docs names a heading the docs page has. One to another site is not fetched: its
    // address is one b8/sources.md lists.
    const links = await ev<{ href: string; words: string }[]>(page, `return [...document.querySelectorAll('.blog-content a[href]')].map((a) => ({ href: a.getAttribute('href'), words: a.textContent.replace(/\\s+/g, ' ').trim() }));`);
    const hrefs = [...new Set(links.map((link) => link.href))];
    const inside = hrefs.filter((href) => href.startsWith('/'));
    const outside = hrefs.filter((href) => /^https?:/.test(href));
    const docs = await (await fetch(`${APP}/docs`)).text();
    const insideAnswers = await Promise.all(
      inside.map(async (href) => {
        const [path, anchor] = href.split('#');
        const status = await answer(`${APP}${path}`);
        const heading = anchor === undefined ? null : path === '/docs' ? docs.includes(`id="${anchor}"`) : (await (await fetch(`${APP}${path}`)).text()).includes(`id="${anchor}"`);
        return { href, status, ...(heading === null ? {} : { heading }) };
      }),
    );
    const anchors = inside.filter((href) => href.startsWith('/docs#'));
    check(
      `every link in the post’s body to a page of the site answers 200, and each link into the docs names a heading the docs page has (${inside.length} links, ${anchors.length} of them into the docs)`,
      inside.length > 0 && hrefs.length === inside.length + outside.length && insideAnswers.every((link) => link.status === 200 && link.heading !== false),
      { broken: insideAnswers.filter((link) => link.status !== 200 || link.heading === false), other: hrefs.filter((href) => !inside.includes(href) && !outside.includes(href)) },
    );
    const written = [...new Set([...body.matchAll(/\]\((\/[^)\s]*|https?:[^)\s]*)\)/g)].map((found) => found[1]))];
    check('the links on the page are the links the post’s file has', same([...hrefs].sort(), [...written].sort()), { onlyOnThePage: hrefs.filter((href) => !written.includes(href)), onlyInTheFile: written.filter((href) => !hrefs.includes(href)) });
    const unlisted = outside.filter((href) => !sources.includes(href));
    check(`each of the post’s links to another site goes to an address b8/sources.md lists (${outside.length} addresses; none is fetched here)`, outside.length > 0 && unlisted.length === 0, { unlisted, outside });
    // The prerequisites: each post is linked by its title, or the title's part before a
    // colon; each docs link by its heading's words.
    const needs = await ev<{ href: string; words: string }[]>(page, `const quote = [...document.querySelectorAll('.blog-content blockquote')].find((q) => /Prerequisites:/.test(q.textContent)); return [...(quote?.querySelectorAll('a') ?? [])].map((a) => ({ href: a.getAttribute('href'), words: a.textContent.replace(/\\s+/g, ' ').trim() }));`);
    const headingOf = (anchor: string): string => (new RegExp(`id="${plain(anchor)}"[^>]*>([\\s\\S]*?)</h`).exec(docs)?.[1] ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const needsRight = needs.map((link) => {
      if (link.href.startsWith('/blog/')) {
        const title = frontMatter(postOf(link.href.slice('/blog/'.length)), 'title');
        return { ...link, target: title, right: title !== '' && (title === link.words || title.startsWith(`${link.words}:`)) };
      }
      const heading = headingOf(link.href.split('#')[1] ?? '');
      return { ...link, target: heading, right: heading.toLowerCase() === link.words.toLowerCase() };
    });
    check(
      'the prerequisites link the five posts they name, each by its title, and the two docs pages by their headings',
      same(needs.map((link) => link.href), ['/blog/move-a-function-into-a-module', '/blog/the-table-says-where', '/blog/files-other-tools-write', '/blog/bring-your-own-font-file', '/blog/one-workspace-several-files', '/docs#modules-modules', '/docs#data-import-data-imports']) && needsRight.every((link) => link.right),
      needsRight,
    );
    note('the counts', {
      listingsOfCode: pathogen.length,
      ofTheKitUnderItsHeading: kitListings.length,
      theChangedLine: 1,
      otherFences: { yaml: yaml.length, json: json.length, text: text.length },
      linksToTheSite: inside.length,
      ofThemPostsOfTheBlog: inside.filter((href) => href.startsWith('/blog/')).length,
      ofThemDocsAnchors: anchors.length,
      docsAnchors: anchors,
      linksToOtherSites: outside,
    });
  }

  await shootWhole(page, join(HERE, `post-${theme}.png`));
  check(`[${theme}] the page loads with no console error and no request that fails (a favicon let off)`, problems.length === 0, problems);
  stop();
  await page.close();

  if (theme === 'light') {
    const small = await visit(theme, PHONE, 'phone');
    const phoneTop = await head(small.page);
    const { seen: phone } = await embeds(small.page);
    const phoneShots = await figures(small.page);
    check(
      '[phone] the four screenshots load, and each is drawn no wider than the phone',
      same(phoneShots.map((one) => ({ src: one.src, loaded: one.loaded })), SHOTS.map((name) => ({ src: `${SLUG}-${name}.png`, loaded: true }))) && phoneShots.every((one) => one.shownWidth <= PHONE.width),
      phoneShots.map((one) => ({ src: one.src, loaded: one.loaded, width: one.width, rightEdge: one.shownWidth })),
    );
    const phoneUnder = await covered(small.page);
    // On a phone the two prints are drawn so small that their credit line, near the foot
    // of the sheet, comes under the embed's zoom controls. That one is a known fault of
    // the embed, left as it is by the team lead's decision of 2026-12-22 (each caption
    // carries the credit in words): it is a NOTE here, by name, and any other text under
    // the controls still fails. At a desk nothing is let off.
    const knownOnAPhone = (entry: Covered): boolean => entry.words === CREDIT && ['04-poster/main', `${FOLDER}/main`].includes(entry.embed);
    check(
      '[phone] no text of an embed’s drawing lies under the preview’s zoom controls, but for the credit line of the two prints (a known fault of the embed on a phone: see the NOTE)',
      phoneUnder.filter((entry) => !knownOnAPhone(entry)).length === 0,
      phoneUnder.filter((entry) => !knownOnAPhone(entry)),
    );
    if (phoneUnder.some(knownOnAPhone)) note('KNOWN FAULT, not counted as a failure by the team lead’s decision (2026-12-22): on a phone the credit line of a print lies under its embed’s zoom controls, which are part see-through (their opacity is given); the embed’s caption carries the credit in words', phoneUnder.filter(knownOnAPhone));
    note('[phone] the gap between each drawing’s lowest text and the top of its zoom controls, in px (below 0, the controls’ box reaches over its height)', await gapsUnder(small.page));
    await shootPreviews(small.page, 'phone');
    // The fifth embed's second program, opened in its panel on the phone. A finding to read, not a check.
    const phoneProof = await pick(small.page, PRINT_EMBED, PROOF, proofDrawing);
    const phoneProofUnder = (await covered(small.page)).filter((entry) => entry.embed === EMBEDS[PRINT_EMBED].name);
    note('[phone] proof.pathogen opened in the fifth embed’s panel: whether its drawing came, and which of its lines of text lie under the zoom controls', { opened: phoneProof.open, drawn: phoneProof.asOnDisk, error: phoneProof.error ?? null, openedTheCode: phoneProof.openedTheCode, under: phoneProofUnder });
    await small.page.screenshot({ path: join(SCRATCH, 'phone-proof-in-the-fifth-embed.png') });
    await pick(small.page, PRINT_EMBED, MAIN, mainDrawing);
    const phoneOverflow = await small.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('[phone] the page is headed, the five embeds draw and the page doesn’t scroll sideways', phoneTop.h1 === TITLE && phone.length === EMBEDS.length && phone.every((e) => e.drawn) && phoneOverflow <= 0, { h1: phoneTop.h1, phone, phoneOverflow });
    await shootWhole(small.page, join(HERE, 'post-phone.png'));
    check('[phone] the page loads with no console error and no request that fails (a favicon let off)', small.problems.length === 0, small.problems);
    small.stop();
    await small.page.close();

    // The other seven parts each list this one, by its title, as a link; and the blog's index.
    const lister = await browser.newPage();
    await lister.setViewport(DESKTOP);
    const listed: { part: number; slug: string; right: boolean; oneMoreFollows: boolean; items: Head['items'] }[] = [];
    for (const other of others) {
      await lister.goto(`${APP}/blog/${other.slug}`, { waitUntil: 'domcontentloaded' });
      const theirs = await head(lister);
      const says1 = await ev<boolean>(lister, `return /One more follows/i.test(document.querySelector('.blog-content')?.textContent ?? '');`);
      listed.push({
        part: other.part,
        slug: other.slug,
        items: theirs.items,
        oneMoreFollows: says1 || /One more follows/i.test(postOf(other.slug)),
        right: same(
          theirs.items.map((item) => ({ title: item.title, href: item.href, bold: item.bold })),
          seriesPosts.map((entry) => (entry.part === other.part ? { title: entry.title, href: null, bold: true } : { title: entry.title, href: `/blog/${entry.slug}`, bold: false })),
        ),
      });
    }
    check(
      `parts 1 to ${PART - 1} each list part ${PART} by its title, "${TITLE}", as a link to this post, in a list of all eight with their own in bold, and none still says "One more follows", on its page or in its file`,
      listed.length === PART - 1 && listed.every((entry) => entry.right && !entry.oneMoreFollows && same(entry.items[PART - 1] && { title: entry.items[PART - 1].title, href: entry.items[PART - 1].href }, { title: TITLE, href: `/blog/${SLUG}` })),
      listed.filter((entry) => !entry.right || entry.oneMoreFollows).map((entry) => ({ part: entry.part, slug: entry.slug, oneMoreFollows: entry.oneMoreFollows, items: entry.items.map((item) => `${item.title} → ${item.href ?? '(no link)'}`) })),
    );
    await lister.goto(`${APP}/blog`, { waitUntil: 'domcontentloaded' });
    const index = await ev<{ eyebrow: string; heading: string; cards: { href: string | null; title: string; date: string | null; part: string; words: string }[] }>(
      lister,
      `const link = document.querySelector('article.blog-card a[href="/blog/${SLUG}"]'); const section = link?.closest('section.blog-series');
       return { eyebrow: __flat(section?.querySelector('.blog-series-eyebrow')), heading: __flat(section?.querySelector('h2')),
         cards: [...(section?.querySelectorAll('article.blog-card') ?? [])].map((card) => ({ href: card.querySelector('a')?.getAttribute('href') ?? null, title: __flat(card.querySelector('h3')), date: card.querySelector('time')?.getAttribute('datetime') ?? null, part: __flat(card.querySelector('.blog-card-part')), words: __flat(card.querySelector('p')) })) };`,
    );
    const ownCard = index.cards.find((card) => card.href === `/blog/${SLUG}`);
    const datesRise = seriesPosts.every((entry, at) => at === 0 || entry.date > seriesPosts[at - 1].date);
    check(
      `the blog’s index shows the post in the series’ section, "${SERIES}", "Series · ${seriesPosts.length} parts": a card with its title, its date ${DATE}, "Part ${PART}" and its description, last of the eight in order; and each part’s date is later than the part before it`,
      index.heading === SERIES &&
        index.eyebrow === `Series · ${seriesPosts.length} parts` &&
        same(index.cards.map((card) => card.href), seriesPosts.map((entry) => `/blog/${entry.slug}`)) &&
        same(ownCard && { title: ownCard.title, date: ownCard.date, part: ownCard.part.replace(/^·\s*/, ''), words: ownCard.words }, { title: TITLE, date: DATE, part: `Part ${PART}`, words: DESCRIPTION }) &&
        datesRise,
      { eyebrow: index.eyebrow, heading: index.heading, cards: index.cards.map((card) => `${card.part} ${card.title} ${card.href}`), ownCard, dates: seriesPosts.map((entry) => `${entry.part}: ${entry.date}`) },
    );
    await lister.close();

    // 6. Open in Playground on the fifth embed: the whole project.
    const from = await visit(theme, DESKTOP, 'open in playground');
    await embeds(from.page);
    const opened = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(from.page, `document.querySelectorAll('mini-workspace')[${PRINT_EMBED}].shadowRoot.querySelector('.playground-link').click(); return 1;`);
    const next = (await (await opened).page())!;
    const heard: string[] = [];
    next.on('pageerror', (e) => errors.push(`new workspace: ${String(e)}`));
    next.on('console', (m) => {
      if (m.type() === 'error' && !favicon(m.location()?.url ?? '')) heard.push(`console error: ${m.text().slice(0, 300)} (${m.location()?.url ?? 'no address'})`);
    });
    next.on('response', (r) => {
      if (r.status() >= 400 && !favicon(r.url())) heard.push(`answered ${r.status()}: ${r.request().method()} ${r.url()}`);
    });
    next.on('dialog', (d) => void d.accept());
    await next.setViewport(DESKTOP);
    const store = `(await import('/state/store.js')).store`;
    const workspaces = `(await import('/services/api.js')).workspaceApi`;
    // The workspace made here, and whose it is: a reader with no account is known by an id
    // the browser keeps. Both are needed to delete it if the page is lost.
    let made: { id: string; reader: string } | null = null;
    interface Card {
      name: string;
      what: string;
      rows: string[];
    }
    const view = `__deep('new-workspace-view')?.shadowRoot`;
    try {
      // The New Workspace page's card for the sample, once it has read the sample.
      await poll(next, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
      const card = await ev<Card>(
        next,
        `const root = ${view}; const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
         return { name: root.querySelector('#name')?.value ?? '(no name field)',
           what: text(root.querySelector('.project-head .what')),
           rows: [...root.querySelectorAll('.project-files li')].map((li) => '  '.repeat(Number(li.getAttribute('aria-level')) - 1) + [...li.querySelectorAll('code, .badge-main, .kind, .new, .note')].map(text).join(' ')) };`,
      );
      note('what the New Workspace page lists for the fifth embed', card);
      const cardRow = (name: string): string => card.rows.find((row) => row.trim().split(' ')[0] === name) ?? `(no row for ${name})`;
      // The card may or may not give pathogen.json a row: the workspace writes that file
      // from the sample's list of programs. What the card shows is in the note above.
      check(
        'Open in Playground on the fifth embed: the card lists the sample’s two programs, its kit, its three data files and its font in their three folders, the kit as a module, the data files as data, main.pathogen as the main and proof.pathogen as a program beside it',
        same(card.rows.map((row) => row.trim().split(' ')[0]).filter((name) => name !== PROJECT), TREE.filter((path) => path !== PROJECT).map((path) => path.split('/').pop())) &&
          ['enchantments.geojson', 'forest-service.geojson', 'orders.yaml'].every((name) => /\bdata\b/.test(cardRow(name).replace(name, ''))) &&
          /\bmodule\b/.test(cardRow('poster.pathogen')) &&
          /\bmain\b/.test(cardRow('main.pathogen').replace('main.pathogen', '')) &&
          /\bfont\b/i.test(cardRow('BebasNeue-Regular.ttf')) &&
          !/\b(module|main|data)\b/.test(cardRow('proof.pathogen')) &&
          /in 3 folders/.test(card.what),
        card,
      );
      await next.screenshot({ path: join(HERE, 'post-open-in-playground.png') });
      // The workspace is named as the post's pictures name theirs: Enchantments, typed
      // into the page's own name field.
      const field = await ev<{ x: number; y: number }>(next, `const r = ${view}.querySelector('#name').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };`);
      await next.mouse.click(field.x, field.y);
      await next.keyboard.press('End');
      for (let i = 0; i < card.name.length; i++) await next.keyboard.press('Backspace');
      await next.keyboard.type(NAME);
      const typedName = await ev<string>(next, `return ${view}.querySelector('#name').value;`);
      await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
      await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
      await poll(next, `return ${store}.get('renderedFiles') ? 1 : null;`, 90_000);
      made = await ev<{ id: string; reader: string } | null>(next, `const id = ${store}.get('workspaceId'); return id ? { id, reader: (await import('/services/user-id.js')).getUserId() } : null;`);
      await pause(2500);
      await ev(next, `const t = __deep('#files-toggle'); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
      await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelector('[role="treeitem"][data-path="${TABLE}"]') ? 1 : null;`, 15_000);
      await pause(1000);
      const slugNow = /^\/workspace\/([^/]+?)--/.exec(new URL(next.url()).pathname)?.[1] ?? null;
      const PREVIEW = `__deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe')?.contentDocument`;
      interface Drawn {
        same: boolean;
        layers: string[];
        paths: string;
        pathsOnDisk: string;
        texts: string[];
        /** Each layer's path data as the preview holds it. */
        data: Record<string, string>;
      }
      /** The workspace's preview against a drawing: the same paths and the same text. */
      const previewIs = (disk: string): Promise<Drawn> =>
        ev(
          next,
          `const print = ${PRINT};
           const want = JSON.parse(print(new DOMParser().parseFromString(${JSON.stringify(disk)}, 'image/svg+xml').documentElement));
           let got = { layers: [], paths: [], texts: [] };
           let same = false;
           let data = {};
           for (let i = 0; i < 40 && !same; i++) {
             const layers = ${PREVIEW}?.getElementById('preview-layers');
             got = layers ? JSON.parse(print(layers)) : got;
             data = layers ? Object.fromEntries([...layers.querySelectorAll('path[data-layer-name]')].map((p) => [p.getAttribute('data-layer-name'), p.getAttribute('d') ?? ''])) : {};
             same = JSON.stringify(got.paths) === JSON.stringify(want.paths) && JSON.stringify(got.texts) === JSON.stringify(want.texts);
             if (!same) await new Promise((r) => setTimeout(r, 200));
           }
           return { same, layers: [...new Set(got.layers)], paths: got.paths.map((d) => d.length).join(','), pathsOnDisk: want.paths.map((d) => d.length).join(','), texts: got.texts, data };`,
        );
      const slim = (drawn: Drawn): Record<string, unknown> => ({ ...drawn, data: undefined });
      // Everything on the page that says a program has failed, and what the preview holds.
      interface Signs {
        status: string;
        program: string | null;
        warnings: string[];
        panel: { who: string; error: string; steps: string[]; words: string } | null;
        stale: boolean;
        staleWords: string;
        chip: string;
        chipDot: { words: string; colour: string } | null;
        treeDots: { path: string; words: string; colour: string }[];
        tabs: string;
      }
      const signs = (): Promise<Signs> =>
        ev(
          next,
          `const s = ${store}; const panel = __deep('error-panel'); const shown = !!panel?.classList.contains('visible'); const root = panel?.shadowRoot;
           const chip = __deep('program-chip')?.shadowRoot; const pick = chip?.querySelector('.pick'); const dot = pick?.querySelector('.pick-err');
           const tree = __deep('file-tree').shadowRoot; const failing = [...tree.querySelectorAll('[role="treeitem"].has-error')];
           const pane = __deep('svg-preview-pane').shadowRoot; const container = pane.querySelector('#preview-container'); const badge = pane.querySelector('#stale-badge');
           const own = (el) => [...el.childNodes].filter((n) => !(n.nodeType === 1 && n.classList.contains('step'))).map((n) => n.textContent).join('').replace(/\\s+/g, ' ').trim();
           return { status: s.get('compilationStatus'), program: s.get('renderedFiles')?.program ?? null,
             warnings: (s.get('warnings') ?? []).map((w) => w.message ?? String(w)),
             panel: shown ? { who: __flat(root.querySelector('.who')), error: root.querySelector('.error') ? own(root.querySelector('.error')) : '', steps: [...root.querySelectorAll('.step')].map(__flat), words: __flat(root.querySelector('.content')) } : null,
             stale: !!container?.classList.contains('stale'), staleWords: container?.classList.contains('stale') ? __flat(badge) : '',
             chip: __flat(pick?.querySelector('.name')),
             chipDot: dot ? { words: dot.title || dot.getAttribute('aria-label') || '', colour: getComputedStyle(dot).backgroundColor } : null,
             treeDots: failing.map((r) => ({ path: r.dataset.path, words: r.querySelector('.icon')?.title ?? '', colour: getComputedStyle(r.querySelector('.icon'), '::after').backgroundColor })),
             tabs: [...__deep('editor-tabs').shadowRoot.querySelectorAll('.tab')].map((t) => __flat(t.querySelector('.label')) + (t.getAttribute('aria-selected') === 'true' ? ' (open)' : '')).join(', ') };`,
        );
      const state = await ev<{ tree: { path: string | null; lock: boolean; badge: string; folded: boolean }[]; texts: Record<string, unknown>; stored: Record<string, { sha256?: string; size?: number }>; entryPoints: unknown; name: string; background: string }>(
        next,
        `const kept = ${made ? `await ${workspaces}.get(${JSON.stringify(made.id)}).catch((e) => ({ files: { ['(the API said: ' + String(e) + ')']: {} } }))` : '{}'};
         return { tree: [...__deep('file-tree').shadowRoot.querySelectorAll('[role="treeitem"]')].map((el) => ({ path: el.getAttribute('data-path'), lock: !!el.querySelector('.lock'), badge: __flat(el.querySelector('.badge-main')), folded: el.getAttribute('aria-expanded') === 'false' })),
           texts: ${store}.get('workspaceFiles') ?? {},
           stored: Object.fromEntries(Object.entries(kept.files ?? {}).map(([path, file]) => [path, { sha256: file?.sha256, size: file?.size }])),
           entryPoints: kept.entryPoints ?? null,
           name: __flat(__deep('app-breadcrumb').shadowRoot.querySelector('nav.breadcrumb')),
           background: String(${store}.get('background')) };`,
      );
      const asOpened = await signs();
      const drawn = await previewIs(mainDrawing);
      check(
        `its workspace, named ${NAME} in the page’s own name field, opens with no error panel, no warning and no red dot, on main.pathogen, and its preview is the print: the drawing compile:samples wrote for main.pathogen, path for path (the lettering’s outlines too) and with its credit line`,
        typedName === NAME &&
          slugNow === NAME.toLowerCase() &&
          state.name.includes(NAME) &&
          asOpened.panel === null &&
          !asOpened.stale &&
          asOpened.warnings.length === 0 &&
          asOpened.chipDot === null &&
          asOpened.treeDots.length === 0 &&
          asOpened.program === MAIN &&
          drawn.same &&
          same(drawn.texts, [CREDIT]),
        { typedName, slugNow, breadcrumb: state.name, asOpened, drawn: slim(drawn) },
      );
      const projectText = typeof state.texts[PROJECT] === 'string' ? (state.texts[PROJECT] as string) : '';
      const projectPrograms = ((): unknown => {
        try {
          return (JSON.parse(projectText) as { entryPoints?: unknown }).entryPoints ?? null;
        } catch {
          return '(not JSON)';
        }
      })();
      const otherKeys = Object.keys(state.texts).filter((path) => path !== PROJECT && !FILES.includes(path));
      check(
        `the workspace’s files are the sample’s: its six text files, each to the letter, its font file (the same bytes, by its sha256 as the workspace stores it), its two programs ${PROGRAMS.join(', then ')}, and nothing else`,
        FILES.every((path) => state.texts[path] === read(`${FOLDER}/${path}`)) &&
          otherKeys.every((path) => path === FONT) &&
          same(Object.keys(state.stored).filter((path) => path !== PROJECT).sort(), [...FILES, FONT].sort()) &&
          state.stored[FONT]?.sha256 === sha(join(SAMPLES, FOLDER, FONT)) &&
          same(state.entryPoints ?? projectPrograms, PROGRAMS) &&
          (projectText === '' || same(projectPrograms, PROGRAMS)),
        { inTheEditor: Object.keys(state.texts), stored: state.stored, theSamplesFont: sha(join(SAMPLES, FOLDER, FONT)), entryPoints: state.entryPoints, projectPrograms, differ: FILES.filter((path) => state.texts[path] !== read(`${FOLDER}/${path}`)) },
      );
      check(
        `the file tree lists what the post’s first screenshot is said to show, in that order: ${TREE.join(', ')}, every folder unfolded, with a lock beside ${PROJECT} alone`,
        same(
          state.tree.map((row) => row.path),
          TREE,
        ) &&
          same(state.tree.filter((row) => row.lock).map((row) => row.path), [PROJECT]) &&
          state.tree.every((row) => !row.folded),
        state.tree,
      );
      await next.screenshot({ path: join(HERE, 'post-workspace-opened.png') });

      // The program chip, beside the zoom controls, and its list.
      const CHIP = `__deep('program-chip')?.shadowRoot`;
      const rest = async (): Promise<void> => {
        // The pointer over the preview: its controls fade when the pointer is elsewhere.
        const at = await ev<number[]>(next, `return __box(__deep('svg-preview-pane'));`);
        await next.mouse.move((at[0] + at[2]) / 2, (at[1] + at[3]) / 2);
        await pause(500);
      };
      const chipNow = (): Promise<{ shown: boolean; name: string; box: number[]; pill: number[] }> =>
        ev(
          next,
          `const host = __deep('program-chip'); const pickEl = host?.shadowRoot?.querySelector('.pick');
           const pill = __deep('svg-preview-pane').shadowRoot.querySelector('pathogen-zoom-pill');
           return { shown: !!pickEl && !host.hidden && pickEl.getBoundingClientRect().width > 0, name: __flat(pickEl?.querySelector('.name')), box: pickEl ? __box(pickEl) : [], pill: pill ? __box(pill) : [] };`,
        );
      interface ListRow {
        path: string;
        name: string;
        under: string;
        check: boolean;
      }
      const openList = async (): Promise<{ head: string; rows: ListRow[] }> => {
        await rest();
        await click(next, `${CHIP}.querySelector('.pick')`);
        await poll(next, `const list = ${CHIP}.querySelector('.list'); return list && !list.hidden && ${CHIP}.querySelectorAll('.prow').length > 0 ? 1 : null;`, 8000);
        return ev(
          next,
          `const root = ${CHIP};
           return { head: __flat(root.querySelector('.head')), rows: [...root.querySelectorAll('.prow')].map((r) => ({ path: r.dataset.path, name: __flat(r.querySelector('.nm')), under: __flat(r.querySelector('.p') ?? r.querySelector('.e')), check: !!r.querySelector('.chk') })) };`,
        );
      };
      /** A program chosen in the chip's list; then the preview at rest. */
      const choose = async (program: string): Promise<void> => {
        await rest();
        await click(next, `${CHIP}.querySelector('.pick')`);
        await poll(next, `const list = ${CHIP}.querySelector('.list'); return list && !list.hidden && ${CHIP}.querySelector('.prow[data-path="${program}"] .show') ? 1 : null;`, 8000);
        await click(next, `${CHIP}.querySelector('.prow[data-path="${program}"] .show')`);
        await poll(next, `return ${store}.get('renderedFiles')?.program === ${JSON.stringify(program)} ? 1 : null;`, 60_000);
        await poll(next, `const status = ${store}.get('compilationStatus'); return status === 'idle' || status === 'error' ? 1 : null;`, 60_000);
        // Choosing a row shuts the list; if it's still open, it's shut from the keyboard.
        if (await ev<boolean>(next, `const list = ${CHIP}.querySelector('.list'); return !!list && !list.hidden;`)) await next.keyboard.press('Escape');
        await pause(800);
      };
      await rest();
      const chip = await chipNow();
      const beside = chip.box.length === 4 && chip.pill.length === 4 && Math.min(chip.box[3], chip.pill[3]) > Math.max(chip.box[1], chip.pill[1]) && Math.min(Math.abs(chip.box[0] - chip.pill[2]), Math.abs(chip.pill[0] - chip.box[2])) <= 40;
      const programList = await openList();
      await next.keyboard.press('Escape');
      await pause(300);
      check(
        'with two programs the workspace shows a chip beside the preview’s zoom controls, as the post says, reading "main"; its list is headed "Programs 2" and has a row for main and one for proof, the check mark on main',
        chip.shown &&
          chip.name === 'main' &&
          beside &&
          programList.head.replace(/\s+/g, '') === `Programs${PROGRAMS.length}` &&
          same(programList.rows, PROGRAMS.map((path) => ({ path, name: path.replace(/\.pathogen$/, ''), under: path, check: path === MAIN }))) &&
          /\[chip beside the preview's zoom controls\]\(\/docs#workspace-files-the-preview-and-the-program-list\) chooses which of the two is drawn/.test(told),
        { chip, programList },
      );

      // The editor, and a change typed as a person types it.
      const treeRow = (path: string): string => `__deep('file-tree').shadowRoot.querySelector('[role="treeitem"][data-path="${path}"]')`;
      const EDITOR = `__deep('code-editor-pane')`;
      const CM = `${EDITOR}._editor`;
      /**
       * A click just after `taken` on the one line that reads `line`, that many Backspaces,
       * and `typed`. What the editor holds afterwards.
       */
      const retype = async (line: string, taken: string, typed: string): Promise<string> => {
        const doc = await ev<string>(next, `return ${CM}.state.doc.toString();`);
        if (doc.split(line).length !== 2) return `(the editor doesn't hold the line "${line.trim()}" exactly once)`;
        const at = doc.indexOf(line) + line.indexOf(taken) + taken.length;
        await ev(next, `const view = ${CM}; view.scrollDOM.scrollTop = Math.max(0, view.lineBlockAt(${at}).top - 200); return 1;`);
        await pause(400);
        const spot = await ev<{ x: number; y: number }>(next, `const c = ${CM}.coordsAtPos(${at}); return { x: c.left, y: (c.top + c.bottom) / 2 };`);
        await next.mouse.click(spot.x, spot.y);
        const caret = await ev<number>(next, `return ${CM}.state.selection.main.head;`);
        if (caret !== at) return `(the click put the caret at ${caret}, not ${at})`;
        for (let i = 0; i < taken.length; i++) await next.keyboard.press('Backspace');
        await next.keyboard.type(typed, { delay: 15 });
        await pause(300);
        if (await ev<boolean>(next, `return !!${CM}.dom.querySelector('.cm-tooltip-autocomplete');`)) await next.keyboard.press('Escape');
        return ev<string>(next, `return ${CM}.state.doc.toString();`);
      };
      const atRest = async (): Promise<void> => {
        await pause(1200);
        await poll(next, `const status = ${store}.get('compilationStatus'); return status === 'idle' || status === 'error' ? 1 : null;`, 60_000);
        await pause(1500);
      };
      const red = (colour: string): boolean => {
        const [r, g, b] = (colour.match(/\d+/g) ?? []).map(Number);
        return r > 180 && g < 110 && b < 110;
      };

      // 1. "Open main.pathogen and change the walk's file to the other one in the data folder".
      await click(next, treeRow(MAIN));
      await poll(next, `return ${EDITOR}?.activePath === ${JSON.stringify(MAIN)} ? 1 : null;`, 10_000);
      await pause(600);
      const mainChanged = mainProgram.replace(TRACK_LINE, SHORT_LINE);
      const mainTyped = await retype(TRACK_LINE, 'enchantments', 'forest-service');
      await poll(next, `return ${store}.get('compilationStatus') === 'error' ? 1 : null;`, 30_000);
      await atRest();
      const stopped = await signs();
      const lastDrawing = await previewIs(mainDrawing);
      const faded = await ev<{ opacity: string; filter: string }>(next, `const frame = __deep('svg-preview-pane').shadowRoot.querySelector('#preview-frame'); const style = getComputedStyle(frame); return { opacity: style.opacity, filter: style.filter };`);
      await next.screenshot({ path: join(HERE, 'post-workspace-error.png') });
      const panelLines = stopped.panel ? [stopped.panel.who, stopped.panel.error, ...stopped.panel.steps] : [];
      check(
        'the walk’s file changed in main.pathogen as the post says (its import typed to read forest-service.geojson): the error panel shows, and says what the command line says for the same change: the kit’s file, "Line n:" with the compiler’s line and message, and "called from main.pathogen line 30"',
        mainTyped === mainChanged &&
          SAID !== null &&
          stopped.status === 'error' &&
          stopped.panel !== null &&
          same(panelLines, [SAID.file, `Line ${SAID.line}: ${SAID.message}`, `called from ${SAID.caller} line ${SAID.callerLine}`]),
        { typedAsWanted: mainTyped === mainChanged, thePanelSays: panelLines, theCommandLineSays: shortCase.said, status: stopped.status },
      );
      check(
        'and the panel’s three lines are the post’s listing ("the error panel says:"), line for line and to the letter',
        stopped.panel !== null && panelLines.join('\n') === panelListing,
        { thePanelSays: panelLines, thePostsListing: panelListing.split('\n') },
      );
      check(
        'and the preview is as the post says: it keeps the last drawing (the print, path for path), faded, under the words "Stale preview"',
        stopped.stale && lastDrawing.same && Number(faded.opacity) < 0.8 && stopped.staleWords.includes('Stale preview') && /The preview keeps the last drawing, faded, under the words "Stale preview", and the error panel says:/.test(told),
        { markedStale: stopped.stale, itsLabel: stopped.staleWords, faded, theLastDrawingIsThePrint: lastDrawing.same },
      );
      const mainBack = await retype(SHORT_LINE, 'forest-service', 'enchantments');
      await atRest();
      const mended = await signs();
      const mendedDrawing = await previewIs(mainDrawing);
      check(
        '"Put main.pathogen back as it was": the print draws as before, with no error panel, no stale mark and no red dot',
        mainBack === mainProgram && mended.status === 'idle' && mended.panel === null && !mended.stale && mended.chipDot === null && mended.treeDots.length === 0 && mendedDrawing.same,
        { typedBack: mainBack === mainProgram, mended, drawing: slim(mendedDrawing) },
      );

      // 2. "Open proof.pathogen, choose proof on the chip beside the preview's zoom controls,
      //    so that the preview shows its drawing, and change its import".
      await click(next, treeRow(PROOF));
      await poll(next, `return ${EDITOR}?.activePath === ${JSON.stringify(PROOF)} ? 1 : null;`, 10_000);
      await atRest();
      const afterOpening = await signs();
      note('proof.pathogen opened from the file tree, before the chip is touched: which program the preview shows (the post tells its reader to choose proof on the chip next, "so that the preview shows its drawing")', { thePreviewShows: afterOpening.program, theChipReads: afterOpening.chip, tabs: afterOpening.tabs });
      await choose(PROOF);
      const whole = await previewIs(proofDrawing);
      check(
        'proof.pathogen opened and proof chosen on the chip, as the post says, with OpenStreetMap’s file as the sample has it: the preview is the drawing compile:samples wrote for proof.pathogen, a dot for every place, "The longest step is 206 m." and no orange line, and the chip reads "proof"',
        whole.same && (await chipNow()).name === 'proof' && piecesOf(whole.data.dots ?? '') === places.length && (whole.data.gaps ?? '') === '' && same(whole.texts, textsOf(proofDrawing)),
        { ...slim(whole), dots: piecesOf(whole.data.dots ?? ''), thePreviewShowedBeforeTheChip: afterOpening.program },
      );
      const proofChanged = proofProgram.replace(TRACK_LINE, SHORT_LINE);
      const proofTyped = await retype(TRACK_LINE, 'enchantments', 'forest-service');
      await poll(next, `const doc = ${PREVIEW}; return doc && [...doc.querySelectorAll('#preview-layers text')].some((t) => __flat(t).startsWith('${shortPlaces.length} places')) ? 1 : null;`, 60_000);
      await atRest();
      await rest();
      const proofSigns = await signs();
      const proofSeen = await ev<{ texts: string[]; dots: number; gaps: string; gapsStroke: string; line: number; lineText: string; activeLine: string }>(
        next,
        `const doc = ${PREVIEW}; const view = ${CM}; const head = view.state.selection.main.head; const line = view.state.doc.lineAt(head);
         const gaps = doc.querySelector('#preview-layers [data-layer-name="gaps"]');
         return { texts: [...doc.querySelectorAll('#preview-layers text')].map((t) => __flat(t)),
           dots: ((doc.querySelector('#preview-layers [data-layer-name="dots"]')?.getAttribute('d') ?? '').match(/M /g) ?? []).length,
           gaps: gaps?.getAttribute('d') ?? '', gapsStroke: gaps ? doc.defaultView.getComputedStyle(gaps).stroke : '',
           line: line.number, lineText: line.text, activeLine: view.dom.querySelector('.cm-activeLine')?.textContent ?? '' };`,
      );
      await next.screenshot({ path: join(HERE, 'post-workspace-proof.png') });
      check(
        `the same change typed into proof.pathogen: proof still draws, and its four lines of words in the preview are the ones the second screenshot’s alt text quotes ("${shot.proofWords.join(' ')}")`,
        proofTyped === proofChanged && proofSigns.program === PROOF && proofSigns.status === 'idle' && proofSigns.panel === null && same(proofSeen.texts, shot.proofWords) && alt2.includes(`"${proofSeen.texts.join(' ')}"`) && same(proofSeen.texts, PROOF_WORDS(shortPlaces, myShortSteps)),
        { typedAsWanted: proofTyped === proofChanged, texts: proofSeen.texts, theAltTextQuotes: shot.proofWords, status: proofSigns.status, panel: proofSigns.panel },
      );
      const gapLine = /^M (-?[\d.]+) (-?[\d.]+) L (-?[\d.]+) (-?[\d.]+)/.exec(proofSeen.gaps)?.slice(1, 5).map(Number) ?? [];
      check(
        'the picture is the one the alt text describes: a dot for each of the Forest Service’s 497 places, and one straight orange line across the gap with a ring at each end, on the left of the drawing; proof.pathogen is open in a second tab, its line 9 the changed import and the editor’s highlighted line; nothing is marked as failing, since main.pathogen reads its own file',
        proofSeen.dots === shortPlaces.length &&
          piecesOf(proofSeen.gaps) === 3 &&
          proofSeen.gapsStroke === 'rgb(232, 89, 12)' &&
          gapLine.length === 4 &&
          gapLine[0] < middleOf(proofDrawing)[0] &&
          gapLine[2] < middleOf(proofDrawing)[0] &&
          proofSeen.line === 9 &&
          proofSeen.lineText === SHORT_LINE &&
          proofSeen.activeLine === SHORT_LINE &&
          proofSigns.tabs === 'main, proof (open)' &&
          proofSigns.chipDot === null &&
          proofSigns.treeDots.length === 0 &&
          !proofSigns.stale &&
          /The same workspace with proof\.pathogen open in a second tab of the editor/.test(told) &&
          /On the left, where the dots stop and start again, one straight orange line crosses the gap, with an orange ring at each end\./.test(told),
        { dots: proofSeen.dots, gapsPieces: piecesOf(proofSeen.gaps), gapsStroke: proofSeen.gapsStroke, gapLine, line: proofSeen.line, lineText: proofSeen.lineText, activeLine: proofSeen.activeLine, tabs: proofSigns.tabs, chipDot: proofSigns.chipDot, treeDots: proofSigns.treeDots },
      );

      // 3. "First, the colour round the edge": the workspace's Background, set through the inspector.
      const canvas = `__deep('canvas-panel')`;
      const picker = `${canvas}.shadowRoot.querySelector('#bg').shadowRoot.querySelector('color-input').shadowRoot`;
      const opener = await ev<{ title: string; box: number[]; pane: number[]; hasPicture: boolean }>(next, `const b = __deep('#inspector-open-btn'); return { title: b.title, box: __box(b), pane: __box(__deep('svg-preview-pane')), hasPicture: !!b.querySelector('svg') };`);
      const backgroundBefore = await ev<string>(next, `return String(${store}.get('background'));`);
      await click(next, `__deep('#inspector-open-btn')`);
      await poll(next, `return ${store}.get('inspectorOpen') && ${canvas} && ${canvas}.getBoundingClientRect().width > 0 ? 1 : null;`, 10_000);
      await pause(800);
      const inspector = await ev<{ header: string; canvasHead: string; rows: string[]; rowBefore: string; swatchRound: boolean; swatchParts: unknown[]; swatchBox: number[] }>(
        next,
        `const i = __deep('inspector-panel').shadowRoot; const c = ${canvas}.shadowRoot; const trigger = ${picker}.querySelector('.trigger');
         // The swatch is round when the trigger, or a part of it, is as wide as it is tall with its corners rounded by half its size or more.
         const round = [trigger, ...trigger.querySelectorAll('*')].map((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const by = parseFloat(cs.borderTopLeftRadius) || 0;
           return { tag: el.tagName.toLowerCase() + (el.className ? '.' + el.className : ''), width: Math.round(r.width), height: Math.round(r.height), radius: cs.borderTopLeftRadius,
             round: r.width >= 10 && Math.abs(r.width - r.height) < 1.5 && (cs.borderTopLeftRadius.endsWith('%') ? by >= 50 : by >= Math.min(r.width, r.height) / 2 - 0.5) }; });
         return { header: __flat(i.querySelector('.inspector-header span')), canvasHead: __flat(c.querySelector('.panel-header')),
           rows: [...c.querySelectorAll('.row')].map((r) => __flat(r.querySelector('.row-label'))), rowBefore: __flat(c.querySelector('.bg-value')),
           swatchRound: round.some((one) => one.round), swatchParts: round, swatchBox: __box(trigger) };`,
      );
      await click(next, `${canvas}.shadowRoot.querySelector('#bg')`);
      await poll(next, `return ${picker}.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 10_000);
      await pause(500);
      const pickerState = `const s = ${picker};
         return { open: s.querySelector('.panel').matches(':popover-open'), field: s.querySelector('.info').value, list: __flat(s.querySelector('.space').selectedOptions[0]),
           row: __flat(${canvas}.shadowRoot.querySelector('.bg-value')), store: String(${store}.get('background')) };`;
      interface Picker {
        open: boolean;
        field: string;
        list: string;
        row: string;
        store: string;
      }
      const pickerOpened = await ev<Picker>(next, pickerState);
      // "Type the order's colour in the picker's text field, in place of what is there".
      await click(next, `${picker}.querySelector('.info')`, 15_000, 3);
      const selected = await ev<string>(next, `const f = ${picker}.querySelector('.info'); return f.value.slice(f.selectionStart, f.selectionEnd);`);
      await next.keyboard.type(FIRST.background, { delay: 30 });
      await pause(700);
      const pickerTyped = await ev<Picker>(next, pickerState);
      await next.screenshot({ path: join(HERE, 'post-workspace-background.png') });
      check(
        `"A new workspace's Background is a pale grey" (${backgroundBefore}), and the steps reach it: the inspector’s button, with a picture on it, is at the preview’s top right corner; its Canvas section has a Background row with a round swatch; a click on the swatch opens a colour picker whose text field holds the colour; with "${FIRST.background}" typed in its place the row reads ${FIRST.background} and the workspace’s Background is the order’s`,
        hue(backgroundBefore) === 'white' &&
          backgroundBefore !== '#ffffff' &&
          backgroundBefore === shot.pdfWithBackgroundAsItComes.background &&
          opener.hasPicture &&
          opener.box[2] >= opener.pane[2] - 80 &&
          opener.box[1] <= opener.pane[1] + 80 &&
          /canvas/i.test(inspector.canvasHead) &&
          inspector.rows.includes('Background') &&
          inspector.swatchRound &&
          pickerOpened.open &&
          pickerOpened.field === backgroundBefore &&
          selected === backgroundBefore &&
          pickerTyped.field === FIRST.background &&
          pickerTyped.row === FIRST.background &&
          pickerTyped.store === FIRST.background &&
          FIRST.background === '#f4f1ea' &&
          /\*\*Type the order's colour\*\* in the picker's text field, in place of what is there/.test(told),
        { backgroundBefore, opener, inspector, pickerOpened, selected, pickerTyped },
      );
      const stepThree = /\*\*Type the order's colour\*\*(.*?)(?= !\[)/.exec(told)?.[1] ?? '';
      // The step as it is written: the colour is typed in place of what is there (above),
      // then each key the step says to press, in its order. Until 2026-12-24 Escape with
      // the caret still in the field put the old colour back and left the picker open, and
      // the step said "press Enter" first, with a warning; the picker now keeps a typed
      // colour on Escape (project-docs/export-and-picker-fixes/), and the step says Escape alone.
      const keysNamed = [...stepThree.matchAll(/\bpress (Enter|Escape|Tab)\b/gi)].map((found) => found[1]);
      const afterEachKey: { key: string; state: Picker }[] = [];
      for (const key of keysNamed) {
        await next.keyboard.press(key as 'Enter' | 'Escape' | 'Tab');
        await pause(900);
        afterEachKey.push({ key, state: await ev<Picker>(next, pickerState) });
      }
      const pickerShut = await ev<Picker>(next, pickerState);
      check(
        `step 3, to the letter: the colour typed, then the key${keysNamed.length === 1 ? '' : 's'} the step says to press (${keysNamed.join(', then ') || 'none'}): the row reads ${FIRST.background} after the first, the picker is shut after the last, and the Background is the order’s in its row and in the workspace`,
        keysNamed.join(',').toLowerCase() === 'escape' &&
          afterEachKey[0]?.state.row === FIRST.background &&
          !pickerShut.open &&
          pickerShut.row === FIRST.background &&
          pickerShut.store === FIRST.background &&
          /in place of what is there: `#f4f1ea`\. The row now reads `#f4f1ea`\. Press Escape to shut the picker\./.test(stepThree),
        { theStepSays: stepThree.trim(), keysPressed: keysNamed, typed: pickerTyped, afterEachKey },
      );
      check(
        'and the step no longer warns about Escape: one press of it, with the caret still in the field, kept the colour',
        !/Enter comes first|puts the old colour back/.test(stepThree) && afterEachKey.length === 1 && afterEachKey[0].state.store === FIRST.background && !afterEachKey[0].state.open,
        { theStepSays: stepThree.trim() },
      );
      // Whatever those keys did, the walk goes on with the Background set, so that what
      // follows (the inspector's picture, the PDF's bleed) is checked for itself: set here,
      // if it isn't, as the screenshots' script sets it (the colour typed, Enter, Escape).
      let setAnotherWay = false;
      if (pickerShut.store !== FIRST.background || pickerShut.open) {
        setAnotherWay = true;
        if (!pickerShut.open) {
          await click(next, `${canvas}.shadowRoot.querySelector('#bg')`);
          await poll(next, `return ${picker}.querySelector('.panel').matches(':popover-open') ? 1 : null;`, 10_000);
          await pause(500);
        }
        await click(next, `${picker}.querySelector('.info')`, 15_000, 3);
        await next.keyboard.type(FIRST.background, { delay: 30 });
        await pause(600);
        await next.keyboard.press('Enter');
        await pause(600);
        await next.keyboard.press('Escape');
        await pause(900);
        const again = await ev<Picker>(next, pickerState);
        note('the Background after the step’s own keys was not the order’s (or the picker was still open), so it was set as b8/shoot-route.ts sets it: the colour typed, Enter, then Escape', { afterTheStepsKeys: pickerShut, afterEnterThenEscape: again });
      }
      // The inspector is shut again with its own button, so the chip is in reach (the post doesn't say to).
      const shutInspector = async (): Promise<void> => {
        await click(next, `__deep('inspector-panel').shadowRoot.querySelector('.close-btn')`);
        await poll(next, `return !${store}.get('inspectorOpen') ? 1 : null;`, 8000);
        await pause(400);
      };
      await shutInspector();

      // 4. "Then the file": with main chosen on the chip, the Export dialog's PDF.
      await choose(MAIN);
      const mainChosen = await previewIs(mainDrawing);
      check('"With main chosen on the chip": the chip reads "main" and the preview is the print again', mainChosen.same && (await chipNow()).name === 'main', slim(mainChosen));
      // The inspector as the third screenshot has it: open beside the print, the picker shut.
      await click(next, `__deep('#inspector-open-btn')`);
      await poll(next, `return ${store}.get('inspectorOpen') && ${canvas} && ${canvas}.getBoundingClientRect().width > 0 ? 1 : null;`, 10_000);
      await pause(800);
      const asShot = await ev<{ header: string; canvasHead: string; rows: { label: string; controls: string[] }[]; layersHead: string; pickerOpen: boolean }>(
        next,
        `const i = __deep('inspector-panel').shadowRoot; const c = ${canvas}.shadowRoot;
         return { header: __flat(i.querySelector('.inspector-header span')), canvasHead: __flat(c.querySelector('.panel-header')),
           rows: [...c.querySelectorAll('.row')].filter((r) => r.getBoundingClientRect().width > 0).map((r) => ({ label: __flat(r.querySelector('.row-label')), controls: [...r.querySelectorAll('.row-controls > *')].map((el) =>
             el.tagName === 'SELECT' ? 'list "' + __flat(el.selectedOptions[0]) + '"'
             : el.tagName === 'INPUT' ? 'tick box ' + (el.checked ? 'ticked' : 'not ticked')
             : el.tagName === 'PATHOGEN-COLOR-INPUT' ? 'swatch ' + el.value
             : 'words "' + __flat(el) + '"') })),
           layersHead: __flat(__deep('layers-panel').shadowRoot.querySelector('.panel-header, button, h3, summary')),
           pickerOpen: ${picker}.querySelector('.panel').matches(':popover-open') };`,
      );
      await next.screenshot({ path: join(HERE, 'post-workspace-inspector.png') });
      const rowOf = (label: string): string[] => asShot.rows.find((row) => row.label === label)?.controls ?? [];
      const layersOfThePrint = new Set(elementsOf(mainDrawing).map((layer) => layer.split(' ')[1])).size;
      const gridSwatch = rowOf('Grid').find((control) => control.startsWith('swatch '))?.slice('swatch '.length) ?? '';
      check(
        'the inspector, opened again beside the print, is as the third screenshot’s alt text reads it: under the heading "Inspector" the Canvas section has three rows: Background, a swatch and "#f4f1ea"; Grid, a ticked box, a grey swatch and a list reading "20px"; Precision, a list reading "Off"; and under them the heading "Layers" with the number 10, which is how many layers the print has',
        asShot.header === 'Inspector' &&
          /canvas/i.test(asShot.canvasHead) &&
          same(asShot.rows.map((row) => row.label), ['Background', 'Grid', 'Precision']) &&
          same(rowOf('Background'), [`swatch ${FIRST.background}`, `words "${FIRST.background}"`]) &&
          rowOf('Grid').includes('tick box ticked') &&
          hue(gridSwatch) === 'grey' &&
          rowOf('Grid').includes('list "20px"') &&
          same(rowOf('Precision'), ['list "Off"']) &&
          /^\W*Layers\s*10$/.test(asShot.layersHead) &&
          layersOfThePrint === 10 &&
          !asShot.pickerOpen &&
          /Under the heading "Inspector" is the Canvas section, with three rows\. Background: a round cream swatch and "#f4f1ea"\. Grid: a ticked box, a grey swatch and a list reading "20px"\. Precision: a list reading "Off"\. Under them is the heading "Layers", with the number 10/.test(told),
        { ...asShot, layersOfThePrint, gridSwatch },
      );
      await shutInspector();
      // The save dialog is the operating system's, which a headless browser can't answer,
      // so window.showSaveFilePicker is replaced with one that keeps what the Download
      // button writes, byte for byte. Everything before it is the dialog's own code.
      await ev(
        next,
        `window.__saved = [];
         window.showSaveFilePicker = async (opts) => ({
           // A real file handle carries the name the file was saved under: here, the one suggested.
           name: opts.suggestedName,
           createWritable: async () => ({
             write: async (blob) => {
               const bytes = new Uint8Array(await new Blob([blob]).arrayBuffer());
               let binary = '';
               for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(at, at + 0x8000));
               window.__saved.push({ name: opts.suggestedName, type: blob.type ?? '', b64: btoa(binary) });
             },
             close: async () => {},
           }),
         });
         return 1;`,
      );
      const crumb = `__deep('app-breadcrumb').shadowRoot`;
      const modal = `__deep('export-modal')`;
      const M = `${modal}.shadowRoot`;
      const menuButton = await ev<{ title: string; box: number[]; bar: number[]; words: string }>(next, `const b = ${crumb}.querySelector('.menu-btn'); return { title: b.title, box: __box(b), bar: __box(__deep('app-breadcrumb')), words: __flat(b) };`);
      await click(next, `${crumb}.querySelector('.menu-btn')`, 8000);
      await poll(next, `return ${crumb}.querySelector('.menu-dropdown [data-action="export"]') ? 1 : null;`, 8000);
      await pause(300);
      const menuRows = await ev<string[]>(next, `return [...${crumb}.querySelectorAll('.menu-dropdown [data-action]')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => __flat(b));`);
      await click(next, `${crumb}.querySelector('.menu-dropdown [data-action="export"]')`, 8000);
      await poll(next, `return ${modal}?.classList.contains('open') && ${M}.querySelector('.preview-area svg') ? 1 : null;`);
      await pause(600);
      interface Dialog {
        open: boolean;
        title: string;
        formats: string[];
        format: string;
        legend: string;
        pageSize: string;
        units: string;
        width: string;
        height: string;
        margins: string;
        summary: string;
        bleed: boolean;
        bleedLabel: string;
        artwork: string;
        artworkChoices: string[];
        detail: string;
        cover: boolean;
        coverLabel: string;
        fillNote: string;
        buttons: string[];
        download: string;
        downloadAsWritten: string;
        labels: string[];
        previewTexts: string[];
      }
      const dialogNow = (): Promise<Dialog> =>
        ev(
          next,
          `const m = ${M}; const shown = (el) => !!el && el.getBoundingClientRect().width > 0;
           const labelFor = (id) => __flat(m.querySelector('label[for="' + id + '"]') ?? m.querySelector('#' + id)?.closest('label'));
           const legend = [...m.querySelectorAll('button[role="switch"], button[aria-checked]')].filter(shown).map((b) => __flat(b.closest('label, .row, div')) + ': ' + (b.getAttribute('aria-checked') === 'true' ? 'on' : 'off'));
           return { open: ${modal}.classList.contains('open'), title: __flat(m.querySelector('.form-header h2')),
             formats: [...m.querySelectorAll('.format-toggle button')].map((b) => b.childNodes[0]?.textContent.trim() || __flat(b)),
             format: [...m.querySelectorAll('.format-toggle button')].filter((b) => b.classList.contains('active')).map((b) => b.childNodes[0]?.textContent.trim() || __flat(b)).join(' | '),
             legend: legend.join(' | '),
             pageSize: __flat(m.querySelector('#pdf-page-size')?.selectedOptions[0]), units: __flat(m.querySelector('#pdf-unit')?.selectedOptions[0]),
             width: m.querySelector('#pdf-art-w')?.value ?? '', height: m.querySelector('#pdf-art-h')?.value ?? '', margins: m.querySelector('#pdf-margin')?.value ?? '',
             summary: __flat(m.querySelector('#pdf-summary')),
             fillNote: m.querySelector('#pdf-page-fill-note')?.hidden === false ? __flat(m.querySelector('#pdf-page-fill-note')) : '',
             bleed: !!m.querySelector('#pdf-print-prep')?.checked, bleedLabel: labelFor('pdf-print-prep'),
             artwork: __flat(m.querySelector('.artwork-toggle button.active')), artworkChoices: [...m.querySelectorAll('.artwork-toggle button')].map(__flat),
             detail: __flat(m.querySelector('#pdf-detail')?.selectedOptions[0]),
             cover: !!m.querySelector('#pdf-cover-sheet')?.checked, coverLabel: labelFor('pdf-cover-sheet'),
             // The Download button's words are followed by a down arrow, which is a picture, not a word.
             buttons: [m.querySelector('.cancel-btn'), m.querySelector('.download-btn')].map((b) => __flat(b).replace(/\\s*↓$/, '')),
             download: __flat(m.querySelector('.download-btn')).replace(/\\s*↓$/, ''),
             downloadAsWritten: __flat(m.querySelector('.download-btn')),
             labels: [...m.querySelectorAll('.form-panel label')].filter(shown).map(__flat),
             previewTexts: [...(m.querySelector('.preview-area svg')?.querySelectorAll('text') ?? [])].map(__flat) };`,
        );
      const asItOpens = await dialogNow();
      await click(next, `${M}.querySelector('.format-toggle [data-format="pdf"]')`);
      await poll(next, `return ${M}.querySelector('.pdf-settings') && !${M}.querySelector('.pdf-settings').hidden ? 1 : null;`, 8000);
      await pause(400);
      const withPdf = await dialogNow();
      /** A list's choice, set as puppeteer sets one (the option chosen, then the list's input and change events). */
      const chooseIn = async (id: string, value: string): Promise<void> => {
        const handle = await next.evaluateHandle(`(() => { ${DEEP} return ${M}.querySelector('#${id}'); })()`);
        await (handle.asElement() as ElementHandle<HTMLSelectElement>).select(value);
        await handle.dispose();
        await pause(300);
      };
      /** A field's text selected with three clicks, and a value typed over it. */
      const typeOver = async (id: string, value: string): Promise<void> => {
        await click(next, `${M}.querySelector('#${id}')`, 15_000, 3);
        await next.keyboard.type(value);
        await pause(250);
      };
      /** The post's steps 4 to 6: centimeters, the width, no margins; then the caret taken out of the field. */
      const setForA3 = async (): Promise<void> => {
        await chooseIn('pdf-unit', 'cm');
        await typeOver('pdf-art-w', '29.7');
        await typeOver('pdf-margin', '0');
        await click(next, `${M}.querySelector('#pdf-summary')`);
        await pause(300);
      };
      await setForA3();
      const asSet = await dialogNow();
      await ev(next, `${M}.querySelector('.form-scroll').scrollTop = 0; return 1;`);
      await pause(400);
      await next.screenshot({ path: join(HERE, 'post-workspace-export.png') });
      check(
        'the Export dialog is reached as the post says: the three dots ("More actions") are at the right end of the workspace’s top bar, Export is the first row of their menu, the dialog is titled "Export main" and offers three formats, SVG, PNG and PDF; with PDF chosen the button reads Download PDF and Page size is at "Match artwork — exact print size"',
        menuButton.title === 'More actions' &&
          menuButton.box[2] >= menuButton.bar[2] - 60 &&
          (menuRows[0] ?? '').startsWith('Export') &&
          asItOpens.open &&
          asItOpens.title === 'Export main' &&
          same(asItOpens.formats, ['SVG', 'PNG', 'PDF']) &&
          withPdf.format === 'PDF' &&
          withPdf.download === 'Download PDF' &&
          withPdf.pageSize === 'Match artwork — exact print size' &&
          /Press the three dots at the right end of the workspace's top bar\. \*\*Export\*\* is the first row of the menu\./.test(told) &&
          /\*\*Leave Page size at "Match artwork — exact print size"\.\*\*/.test(told),
        { menuButton, menuRows, asItOpens: { title: asItOpens.title, formats: asItOpens.formats, format: asItOpens.format }, withPdf: { format: withPdf.format, download: withPdf.download, pageSize: withPdf.pageSize, units: withPdf.units, width: withPdf.width, height: withPdf.height, margins: withPdf.margins, summary: withPdf.summary } },
      );
      check(
        `steps 4 to 7: with Units set to centimeters, 29.7 typed into the field marked w and Margins set to 0, the height follows as 42 and the grey line under Margins reads what the post quotes, "${summaryInPost}"`,
        asSet.units === 'centimeters' && asSet.width === '29.7' && asSet.height === '42' && asSet.margins === '0' && asSet.summary === summaryInPost && summaryInPost !== '',
        { units: asSet.units, width: asSet.width, height: asSet.height, margins: asSet.margins, theGreyLine: asSet.summary, thePostQuotes: summaryInPost },
      );
      check(
        `step 8: "The note under the box names the colour the bleed will be: it should be the order's, \`${FIRST.background}\`": with the Background set as the post's first three steps set it, the note reads that colour`,
        asSet.fillNote.startsWith(`The bleed, the strip a print shop trims off, is filled with the workspace’s Background, ${FIRST.background}.`) &&
          /The note under the box names the colour the bleed will be: it should be the order's, `#f4f1ea`\. If it is another colour, close the dialog, set the Background as above, and open Export again\./.test(told),
        { theNote: asSet.fillNote },
      );
      check(
        'the rest of the dialog is as the fourth screenshot’s alt text reads it: Include legend off; a ticked box, "Bleed + crop marks (0.125″ / 3 mm)"; Vector or Raster with Vector chosen; Detail reading "Full — every segment"; below the picture’s edge since the note of 2026-12-24, a box not ticked, "Cover sheet — preview + print specs"; Cancel and Download PDF; and its preview shows the credit line and, in very small type, the "Created in pathogen.studio" line',
        /Include legend.*: off/.test(asSet.legend) &&
          asSet.bleed &&
          asSet.bleedLabel === BLEED_LABEL &&
          told.includes(`"${BLEED_LABEL}"`) &&
          asSet.artwork === 'Vector' &&
          same(asSet.artworkChoices, ['Vector', 'Raster']) &&
          asSet.detail === 'Full — every segment' &&
          !asSet.cover &&
          asSet.coverLabel === 'Cover sheet — preview + print specs' &&
          same(asSet.buttons, ['Cancel', 'Download PDF']) &&
          asSet.previewTexts.includes(CREDIT) &&
          asSet.previewTexts.some((words) => /^Created in\s*pathogen\.studio$/.test(words)) &&
          /\*\*The file carries a small \*Created in pathogen\.studio\* line\*\* in its bottom right corner, which the dialog's preview shows/.test(told),
        { legend: asSet.legend, bleed: asSet.bleed, bleedLabel: asSet.bleedLabel, artwork: asSet.artwork, artworkChoices: asSet.artworkChoices, detail: asSet.detail, cover: asSet.cover, coverLabel: asSet.coverLabel, buttons: asSet.buttons, previewTexts: asSet.previewTexts, labels: asSet.labels },
      );
      interface Saved {
        name: string;
        type: string;
        bytes: Buffer;
        status: string;
        openAfter: boolean;
        /** The dialog's line for a file that was written. */
        done: string;
      }
      /** The Download button, pressed; the file it wrote, kept. */
      const download = async (): Promise<Saved | null> => {
        const before = await ev<number>(next, `return (window.__saved ?? []).length;`);
        await click(next, `${M}.querySelector('.download-btn')`);
        await poll(next, `return (window.__saved ?? []).length > ${before} ? 1 : null;`, 150_000);
        await pause(600);
        const file = await ev<{ name: string; type: string; b64: string } | null>(next, `return (window.__saved ?? [])[${before}] ?? null;`);
        const after = await ev<{ status: string; open: boolean; done: string }>(next, `return { status: __flat(${M}.querySelector('.export-status')), open: ${modal}.classList.contains('open'), done: __flat(${M}.querySelector('.export-done')) };`);
        return file ? { name: file.name, type: file.type, bytes: Buffer.from(file.b64, 'base64'), status: after.status, openAfter: after.open, done: after.done } : null;
      };
      /** The dialog again, if a download shut it: opened from the menu, PDF chosen, set as before. */
      const dialogAgain = async (format: string): Promise<void> => {
        if (!(await ev<boolean>(next, `return ${modal}.classList.contains('open');`))) {
          await click(next, `${crumb}.querySelector('.menu-btn')`, 8000);
          await click(next, `${crumb}.querySelector('.menu-dropdown [data-action="export"]')`, 8000);
          await poll(next, `return ${modal}?.classList.contains('open') && ${M}.querySelector('.preview-area svg') ? 1 : null;`);
          await pause(600);
        }
        await click(next, `${M}.querySelector('.format-toggle [data-format="${format}"]')`);
        await pause(500);
      };
      const withBleed = await download();
      const withBleedPage = withBleed ? pageOfPdf(withBleed.bytes) : null;
      if (withBleed) writeFileSync(join(SCRATCH, 'enchantments--main.with-bleed.pdf'), withBleed.bytes);
      await dialogAgain('pdf');
      if ((await dialogNow()).summary !== summaryInPost) await setForA3();
      if (await ev<boolean>(next, `return ${M}.querySelector('#pdf-print-prep').checked;`)) await click(next, `${M}.querySelector('#pdf-print-prep')`);
      await pause(400);
      const unticked = await dialogNow();
      const noBleed = await download();
      const noBleedPage = noBleed ? pageOfPdf(noBleed.bytes) : null;
      if (noBleed) writeFileSync(join(SCRATCH, 'enchantments--main.no-bleed.pdf'), noBleed.bytes);
      check(
        'Download PDF, as the dialog is set: the file is named for the workspace and the program, enchantments--main.pdf, and its page, measured here, is 315.7 by 438.7 mm with "Bleed + crop marks" ticked, as the post says and as the screenshots’ run measured',
        withBleed !== null && withBleed.name === `${NAME.toLowerCase()}--main.pdf` && withBleed.name === shot.pdf.namedByTheBrowser && withBleed.bytes.subarray(0, 5).toString('latin1') === '%PDF-' && same(withBleedPage?.millimetres, [315.7, 438.7]) && same(withBleedPage?.points, shot.pdf.page.points),
        { name: withBleed?.name, bytes: withBleed?.bytes.length, page: withBleedPage, theScreenshotsRun: shot.pdf.page, status: withBleed?.status },
      );
      check(
        'step 9: "A line above the buttons says so when the file is written": after the download the dialog is still open and a line in it names the file',
        withBleed !== null && withBleed.openAfter && withBleed.done === `Saved as ${withBleed.name}.` && /A line above the buttons says so when the file is written\./.test(told),
        { theLine: withBleed?.done, stillOpen: withBleed?.openAfter },
      );
      check(
        'and with the box unticked the page is 297 by 420 mm exactly: "Unticked, the page is the print and nothing more"; the grey line then stops after its first sentence, and ticked its second gives the larger page, which is the one measured',
        noBleed !== null &&
          !unticked.bleed &&
          unticked.summary === summaryInPost.split(' With the bleed')[0] &&
          unticked.fillNote === '' &&
          / the file’s page is 31\.57 × 43\.87 cm\.$/.test(summaryInPost) &&
          same(noBleedPage?.millimetres, [297, 420]) &&
          near(noBleedPage?.points[0] ?? NaN, (297 / 25.4) * 72, 0.001) &&
          near(noBleedPage?.points[1] ?? NaN, (420 / 25.4) * 72, 0.001) &&
          /Ticked, it is 315\.7 by 438\.7 mm, the page the grey line's second sentence gives/.test(told),
        { name: noBleed?.name, bytes: noBleed?.bytes.length, page: noBleedPage, unticked: unticked.bleed, theGreyLine: unticked.summary, theNote: unticked.fillNote },
      );
      // The two colours of the file with its bleed, as the repository's own tool reads them
      // (npm run inspect:pdf): the first filled rectangle is the sheet out to the bleed's
      // edge, the first closed outline after it the program's own paper.
      const coloursOf = (pdf: string): { bleed: string; paper: string; commands: number; textCommands: number; pictures: number } | null => {
        const ran = spawnSync('npx', ['tsx', 'scripts/inspect-pdf.ts', 'dump-stream', pdf], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        if (ran.status !== 0) return null;
        const lines = (ran.stdout ?? '').split('\n').map((line) => line.trim());
        let fill = 'none';
        let bleed = '';
        let paper2 = '';
        for (let i = 0; i < lines.length && !paper2; i++) {
          if (/^[\d.]+ g$/.test(lines[i]) || /^[\d.]+ [\d.]+ [\d.]+ rg$/.test(lines[i])) fill = lines[i];
          else if (!bleed && / re$/.test(lines[i]) && lines[i + 1] === 'f') bleed = fill;
          else if (bleed && lines[i] === 'h' && lines[i + 1] === 'f') paper2 = fill;
        }
        // What draws text in a PDF's page: a text object (BT) and its show commands (Tj, TJ); and what draws something kept elsewhere in the file (Do).
        const textCommands = lines.filter((line) => line === 'BT' || / T[jJ]$/.test(line) || /^T[jJ]$/.test(line)).length;
        return bleed && paper2 ? { bleed, paper: paper2, commands: lines.length, textCommands, pictures: lines.filter((line) => / Do$/.test(line)).length } : null;
      };
      const colours = withBleed ? coloursOf(join(SCRATCH, 'enchantments--main.with-bleed.pdf')) : null;
      const asPdfWrites = (hex: string): string => `${rgb(hex).map((channel) => String(Math.round((channel / 255) * 100) / 100)).join(' ')} rg`;
      check(
        `with the Background set to the order’s colour${setAnotherWay ? ' (here with Enter before Escape, since the step’s own keys left it as it came: see the check of step 3)' : ''}, the file’s bleed is the paper’s colour: the sheet out to the bleed’s edge and the program’s own paper are both filled ${asPdfWrites(FIRST.background)}, as in the screenshots’ run`,
        colours !== null && colours.bleed === colours.paper && colours.bleed === asPdfWrites(FIRST.background) && colours.bleed === shot.pdf.bleedFill,
        { colours, wanted: asPdfWrites(FIRST.background), theScreenshotsRun: [shot.pdf.bleedFill, shot.pdf.paperFill] },
      );
      check(
        '"it turns all text into outlines, the credit line too": the dialog’s preview holds two lines of text (the credit and the tool’s own line), and the PDF’s page draws no text at all, only paths: its drawing commands hold no text object and nothing kept elsewhere in the file (read with npm run inspect:pdf)',
        colours !== null && colours.commands > 1000 && colours.textCommands === 0 && colours.pictures === 0 && asSet.previewTexts.length === 2 && /it turns all text into outlines, the credit line too\./.test(told),
        { commands: colours?.commands, textCommands: colours?.textCommands, pictures: colours?.pictures, textsInTheDialogsPreview: asSet.previewTexts },
      );
      // "The same dialog writes the drawing as an SVG": the title is outlines, the credit a
      // line of text in a serif font by name; Drawing only leaves the tool's line out.
      await dialogAgain('svg');
      const svgFile = await download();
      const svgText = svgFile?.bytes.toString('utf8') ?? '';
      await dialogAgain('svg');
      const advanced = `${M}.querySelector('details.advanced-settings')`;
      const only = `${M}.querySelector('#svg-drawing-only')`;
      if (!(await ev<boolean>(next, `return !!${advanced}?.open;`))) await click(next, `${advanced}.querySelector('summary')`);
      await poll(next, `return ${advanced}?.open ? 1 : null;`, 8000);
      await pause(300);
      if (!(await ev<boolean>(next, `return !!${only}?.checked;`))) await click(next, only);
      await poll(next, `return ${only}?.checked ? 1 : null;`, 8000);
      await pause(400);
      const onlyFile = await download();
      const onlyText = onlyFile?.bytes.toString('utf8') ?? '';
      if (svgFile) writeFileSync(join(SCRATCH, 'enchantments--main.svg'), svgFile.bytes);
      if (onlyFile) writeFileSync(join(SCRATCH, 'enchantments--main.drawing-only.svg'), onlyFile.bytes);
      const creditIn = (svg: string): string => [...svg.matchAll(/<text[^>]*>[^<]*<\/text>/g)].map((found) => found[0]).find((tag) => tag.includes(walkProps.credit)) ?? '(no such text)';
      check(
        'the same dialog writes the drawing as an SVG, named enchantments--main.svg: its title is outlines as drawn (the lettering’s path, to the letter) and its credit line is a line of text that asks for a serif font by name; it carries the "Created in pathogen.studio" line, and gives no paper size, only plain numbers; with Drawing only it goes without that line',
        svgFile !== null &&
          svgFile.name === `${NAME.toLowerCase()}--main.svg` &&
          attrOf(svgText, 'ink', 'd') === attrOf(mainDrawing, 'ink', 'd') &&
          /font-family="Georgia, serif"/.test(creditIn(svgText)) &&
          /pathogen\.studio/.test(svgText) &&
          !/(?:width|height)="[\d.]+(?:mm|cm|in|pt)"/.test(/<svg[^>]*>/.exec(svgText)?.[0] ?? '') &&
          onlyFile !== null &&
          !/pathogen\.studio/.test(onlyText) &&
          attrOf(onlyText, 'ink', 'd') === attrOf(mainDrawing, 'ink', 'd') &&
          /<svg[^>]* width="297"[^>]* height="420"/.test(onlyText) &&
          /There the title is outlines, as drawn, and the credit line asks for a serif font by name\./.test(told) &&
          /Only an SVG exported with \[Drawing only\]\(\/docs#exporting-drawing-only\) goes without it, and an SVG carries no paper size\./.test(told),
        { name: svgFile?.name, svgTag: /<svg[^>]*>/.exec(svgText)?.[0], credit: creditIn(svgText).slice(0, 300), hasTheToolsLine: /pathogen\.studio/.test(svgText), drawingOnly: { name: onlyFile?.name, svgTag: /<svg[^>]*>/.exec(onlyText)?.[0], hasTheToolsLine: /pathogen\.studio/.test(onlyText) } },
      );
      note('the Export dialog and the files it wrote (kept in tmp/b8/verify/)', {
        asItOpens: { ...asItOpens, previewTexts: asItOpens.previewTexts.length },
        asSet: { ...asSet, previewTexts: asSet.previewTexts },
        withBleed: { name: withBleed?.name, bytes: withBleed?.bytes.length, page: withBleedPage, theScreenshotsRunsBytes: shot.pdf.bytes, dialogOpenAfter: withBleed?.openAfter, status: withBleed?.status },
        noBleed: { name: noBleed?.name, bytes: noBleed?.bytes.length, page: noBleedPage },
        svg: { name: svgFile?.name, bytes: svgFile?.bytes.length },
        drawingOnly: { name: onlyFile?.name, bytes: onlyFile?.bytes.length },
      });
      if (await ev<boolean>(next, `return ${modal}.classList.contains('open');`)) await click(next, `${M}.querySelector('.cancel-btn')`);
    } catch (error) {
      check('the workspace’s steps ran to their end', false, String((error as Error).stack ?? error).slice(0, 1200));
      await next.screenshot({ path: join(SCRATCH, 'workspace-failed.png') }).catch(() => undefined);
    } finally {
      if (heard.length) note('what the New Workspace page and the workspace said while this ran (console errors, answers of 400 or more)', heard);
      // The workspace made here is deleted: by the page, as its reader; if the page is
      // lost, by the API with the reader's id.
      if (made) {
        const id = made.id;
        let gone = await ev<string>(next, `await ${workspaces}.delete(${JSON.stringify(id)}); return await ${workspaces}.get(${JSON.stringify(id)}).then(() => 'still there', (e) => 'gone (' + (e.status ?? String(e)) + ')');`).catch((e) => `the page couldn't: ${String(e)}`);
        if (!gone.startsWith('gone')) {
          const res = await fetch(`${API}/workspace/${id}`, { method: 'DELETE', headers: { 'X-User-Id': made.reader } });
          const after = await fetch(`${API}/workspace/${id}`, { headers: { 'X-User-Id': made.reader } });
          gone = after.status === 404 ? `gone (deleted through the API, which answered ${res.status})` : `still there (the API answered ${res.status} to the delete and ${after.status} after it)`;
        }
        check('the workspace this check made is deleted again', gone.startsWith('gone'), { id, gone });
      } else {
        check('the workspace this check made is deleted again', false, `no workspace was made, or its id was never read: look for one named ${NAME}`);
      }
      await next.close().catch(() => undefined);
    }
    from.stop();
    await from.page.close();
  }
};
// A step that throws is a failing check, with where it threw, and the other theme still runs.
for (const theme of ['light', 'dark']) {
  try {
    await pageChecks(theme);
  } catch (error) {
    check(`[${theme}] the page’s checks ran to their end`, false, String((error as Error).stack ?? error).slice(0, 1500));
  }
}

await browser.close();

check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-post-results.json'), `${JSON.stringify([...results, ...notes], null, 2)}\n`);
print(`\n${results.length - failures} of ${results.length} checks pass`);
if (failures > 0) process.exitCode = 1;
