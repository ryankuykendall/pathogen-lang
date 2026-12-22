// "A Carton from Three Numbers" as a reader meets it, on the dev stack, nothing put into
// the page: what the post quotes and counts against the samples (the table and the project
// file to the letter, every listing a piece of a sample file, the compiler's messages, the
// changes it tells a reader to make), each number against b6/facts.json or worked out here
// from the samples, the static page in light and dark and on a phone with nothing failing
// to load, its title, subtitle and series list, each of its five embeds' drawing and files,
// the second program's drawing when large.pathogen is opened in the finished carton's embed
// and the third's when section.pathogen is, the section's embed (the fifth) and what the
// post says its picture shows, the three screenshots in the right theme, every link, and
// Open in Playground on the finished carton through to a workspace that draws: its file
// tree, its program chip and list, its inspector's layers, and what its Export dialog
// writes (an ordinary SVG, Drawing only, the notes group hidden with its eye, Precision at
// 2 decimals, and the second and third programs, each chosen with the chip). The workspace
// is made signed out, as a reader without an account makes it, and is deleted at the end.
//
//   npm run dev:stack   (after npm run build:website:dev)
//   npx tsx project-docs/modules-articles/b6/verify-post.ts

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PNG } from 'pngjs';
import puppeteer from 'puppeteer';

import type { Page } from 'puppeteer';

const ROOT = process.cwd();
const APP = 'http://localhost:3000';
const API = 'http://localhost:8787';
const HERE = join(ROOT, 'project-docs', 'modules-articles', 'b6');
const BLOG = join(ROOT, 'website', 'blog');
const SAMPLES = join(BLOG, 'samples', 'post69');
const SCRATCH = join(ROOT, 'tmp', 'b6');
const SLUG = 'a-carton-from-three-numbers';
const SHOTS = ['files', 'board', 'programs'];
const FOLDER = '04-carton';
const MAIN = 'main.pathogen';
const LARGE = 'large.pathogen';
const SECTION = 'section.pathogen';
const KIT = 'parts/carton.pathogen';
const TABLE = 'data/board.yaml';
const PROJECT = 'pathogen.json';
// The finished sample's files, in the order a file tree lists them: folders, then files,
// then the project file.
const FILES = [TABLE, KIT, LARGE, MAIN, SECTION];
const TREE = ['data', TABLE, 'parts', KIT, LARGE, MAIN, SECTION, PROJECT];
// The post's five embeds, in its order: the program each opens on, and its drawing. The last
// two are the same project, opened on two of its programs.
const EMBEDS = [
  { name: '01-body', program: '01-body.pathogen', drawing: '01-body.svg', folder: null, opensOn: null },
  { name: '02-flaps', program: '02-flaps.pathogen', drawing: '02-flaps.svg', folder: null, opensOn: null },
  { name: '03-thickness', program: '03-thickness.pathogen', drawing: '03-thickness.svg', folder: null, opensOn: null },
  { name: `${FOLDER}/main`, program: `${FOLDER}/${MAIN}`, drawing: `${FOLDER}/main.svg`, folder: FOLDER, opensOn: MAIN },
  { name: `${FOLDER}/section`, program: `${FOLDER}/${SECTION}`, drawing: `${FOLDER}/section.svg`, folder: FOLDER, opensOn: SECTION },
];
// The finished carton's embed (the last but one), and the section's (the last).
const CARTON = EMBEDS.findIndex((embed) => embed.opensOn === MAIN);
const CHECK = EMBEDS.findIndex((embed) => embed.opensOn === SECTION);
const ONE_FILE = EMBEDS.filter((embed) => !embed.folder).length;
// The finished drawing's layers: a group for people, and two layers for the box maker.
const GROUP = 'notes';
const IN_GROUP = ['sheet', 'names'];
const LAYERS = ['cut', 'crease'];
const BRAND = 'pathogen.studio';
const DESKTOP = { width: 1320, height: 1000, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 2 };

let failures = 0;
const results: { label: string; ok: boolean; detail?: unknown }[] = [];
const notes: { label: string; ok: boolean; detail?: unknown }[] = [];
const check = (label: string, ok: boolean, detail?: unknown): void => {
  console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}${ok ? '' : ` ${JSON.stringify(detail)?.slice(0, 1800)}`}`);
  results.push(ok ? { label, ok } : { label, ok, detail });
  if (!ok) failures++;
};
// Something to read, which is neither right nor wrong: it isn't counted among the checks.
const note = (label: string, detail: unknown): void => {
  console.log(`NOTE: ${label} ${JSON.stringify(detail)?.slice(0, 3000)}`);
  notes.push({ label: `NOTE: ${label}`, ok: true, detail });
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const pause = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const read = (path: string): string => readFileSync(join(SAMPLES, path), 'utf8');
const plain = (words: string): string => words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** A regular expression for words as they are written. */
const says = (words: string): RegExp => new RegExp(plain(words));

// What the post quotes and counts, against the samples.
const post = readFileSync(join(BLOG, `${SLUG}.md`), 'utf8');
// The post without its front matter and its header comment: what a reader is told.
const body = post.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/<!--[\s\S]*?-->/g, '');
const told = body.replace(/\s+/g, ' ');
// Every fence of a tag, with the indent of a fence inside a list item taken off its lines.
const fences = (tag: string): string[] => {
  const out: string[] = [];
  const lines = post.split('\n');
  for (let at = 0; at < lines.length; at++) {
    const open = /^( *)```(\w+)$/.exec(lines[at]);
    if (!open || open[2] !== tag) continue;
    const indent = open[1];
    const listing: string[] = [];
    for (at++; at < lines.length && lines[at] !== `${indent}\`\`\``; at++) listing.push(lines[at].slice(indent.length));
    out.push(`${listing.join('\n')}\n`);
  }
  return out;
};

// Every file of the samples a workspace can hold, by its path under samples/post69.
const sampleFiles: Record<string, string> = {};
const walk = (folder: string): void => {
  for (const name of readdirSync(join(SAMPLES, folder)).sort()) {
    const path = folder === '' ? name : `${folder}/${name}`;
    if (name.startsWith('.') || name === 'previews') continue;
    if (statSync(join(SAMPLES, path)).isDirectory()) walk(path);
    else if (/\.(pathogen|yaml|json)$/.test(name)) sampleFiles[path] = read(path);
  }
};
walk('');
const holds = (folder: string): string[] =>
  Object.keys(sampleFiles)
    .filter((path) => path.startsWith(`${folder}/`))
    .map((path) => path.slice(folder.length + 1));

const table = read(`${FOLDER}/${TABLE}`);
const project = read(`${FOLDER}/${PROJECT}`);
const kit = read(`${FOLDER}/${KIT}`);
const mainProgram = read(`${FOLDER}/${MAIN}`);
const largeProgram = read(`${FOLDER}/${LARGE}`);
const sectionProgram = read(`${FOLDER}/${SECTION}`);
const mainDrawing = read(`${FOLDER}/main.svg`);
const largeDrawing = read(`${FOLDER}/large.svg`);
const sectionDrawing = read(`${FOLDER}/section.svg`);
const body1 = read('01-body.pathogen');
const flaps2 = read('02-flaps.pathogen');
const thickness3 = read('03-thickness.pathogen');
const PROGRAMS = (JSON.parse(project) as { entryPoints: string[] }).entryPoints;

const yaml = fences('yaml');
check(`the table the post shows is ${TABLE}, whole and to the letter`, same(yaml, [table]), yaml);
const json = fences('json');
check(`the project file the post shows is ${PROJECT}, whole and to the letter, and it lists three programs, ${MAIN} first, then ${LARGE}, then ${SECTION}`, same(json, [project]) && same(PROGRAMS, [MAIN, LARGE, SECTION]), { json, PROGRAMS });
check(
  `the finished sample is the files the post names: ${[...FILES, PROJECT].join(', ')}`,
  same(holds(FOLDER).sort(), [...FILES, PROJECT].sort()) &&
    says('`parts/carton.pathogen` is the kit').test(told) &&
    says('`data/board.yaml` is the table').test(told) &&
    says('`main.pathogen` and `large.pathogen` are the cartons').test(told) &&
    says('`section.pathogen` is a check you can look at').test(told) &&
    says('`pathogen.json` lists the workspace\'s programs').test(told),
  holds(FOLDER),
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
/**
 * A listing whose lines are whole lines of a file in the file's order, with lines of the
 * file left out between them: the lines left out, or null when it isn't even that.
 */
function inOrder(listing: string, file: string): string[] | null {
  const want = listing.replace(/\n$/, '').split('\n');
  const have = file.split('\n');
  for (let start = 0; start < have.length; start++) {
    if (have[start] !== want[0]) continue;
    const leftOut: string[] = [];
    let at = start;
    let n = 0;
    for (; n < want.length; n++) {
      let found = at;
      while (found < have.length && have[found] !== want[n]) found++;
      if (found === have.length) break;
      for (let skipped = at; skipped < found; skipped++) leftOut.push(`${skipped + 1}: ${have[skipped]}`);
      at = found + 1;
    }
    if (n === want.length) return leftOut;
  }
  return null;
}

// A kit listing is headed with the file's name and `module;`, which are not at that place
// in the file: the rest is the excerpt.
const KIT_HEAD = `// ${KIT}\nmodule;\n\n`;
const pathogen = fences('pathogen');
const kitListings = pathogen.filter((listing) => listing.startsWith(KIT_HEAD)).map((listing) => listing.slice(KIT_HEAD.length));
const kitStrays = kitListings.filter((listing) => !excerptOf(listing, kit));
check(
  `each piece of the kit the post prints is in ${KIT} to the letter (${kitListings.length} listings)`,
  kitListings.length > 0 && kitStrays.length === 0,
  kitStrays.map((listing) => ({ listing: listing.split('\n')[0], ...nearest(listing, { [`${FOLDER}/${KIT}`]: kit }) })),
);
const programListings = pathogen.filter((listing) => !listing.startsWith(KIT_HEAD));
const programStrays = programListings.filter((listing) => !Object.values(sampleFiles).some((file) => excerptOf(listing, file)));
const pieced = programStrays.map((listing) => {
  const found = Object.entries(sampleFiles)
    .map(([path, file]) => ({ path, leftOut: inOrder(listing, file) }))
    .filter((one) => one.leftOut !== null)
    .sort((a, b) => (a.leftOut as string[]).length - (b.leftOut as string[]).length)[0];
  return { listing: listing.split('\n')[0], lines: listing.split('\n').length - 1, file: found?.path ?? 'NO FILE', linesOfTheFileLeftOut: found?.leftOut ?? null, ...nearest(listing, sampleFiles) };
});
check(
  `every other listing of code in the post is a run of whole lines of a file under samples/post69, to the letter (${programListings.length} listings)`,
  programListings.length > 0 && programStrays.length === 0,
  pieced,
);
check(
  'a listing that is no run of a file’s lines is at least that file’s whole lines in the file’s order, with lines left out between them (none is reworded)',
  pieced.every((one) => one.linesOfTheFileLeftOut !== null),
  pieced.filter((one) => one.linesOfTheFileLeftOut === null),
);
note(
  'where each listing of code is found',
  pathogen.map((listing) => {
    const kitOwn = listing.startsWith(KIT_HEAD);
    const excerpt = kitOwn ? listing.slice(KIT_HEAD.length) : listing;
    const found = Object.keys(sampleFiles).filter((path) => excerptOf(excerpt, sampleFiles[path]));
    return `${excerpt.split('\n')[0].trim()} (${excerpt.split('\n').length - 1} lines): ${found.join(', ') || 'NOWHERE as a run of lines'}`;
  }),
);

// The one listing the post takes from the third program: the line that places the dots.
const sectionListings = programListings.filter((listing) => listing.startsWith('let room = Point('));
check(
  `the post prints one piece of ${SECTION}, the line that places the dotted line’s corner, and it is a run of whole lines of that file, to the letter`,
  sectionListings.length === 1 && excerptOf(sectionListings[0], sectionProgram) && !Object.entries(sampleFiles).some(([path, file]) => path !== `${FOLDER}/${SECTION}` && excerptOf(sectionListings[0], file)),
  { listings: sectionListings, ...(sectionListings[0] ? nearest(sectionListings[0], { [`${FOLDER}/${SECTION}`]: sectionProgram }) : {}) },
);

const programs = [body1, flaps2, thickness3, mainProgram, largeProgram, sectionProgram];
check(
  'every program keeps its layers in variables: none looks a layer up by its name, and none uses define for one',
  programs.every((program) => !/\blayer\(/.test(program) && !/define (Path|Text|Group)Layer/.test(program)) &&
    mainProgram.includes("let cut = PathLayer('cut') << kit.cutStyle;") &&
    mainProgram.includes("let crease = PathLayer('crease') << kit.creaseStyle;"),
);

// The kit's colours, read from the kit: the post, the drawings and the export follow them.
const styleOf = (style: string, property: string): string => new RegExp(`export const ${style} = #\\{[^}]*?\\b${property}: ([^;]+);`).exec(kit)?.[1] ?? `(no ${property} in ${style})`;
const COLOURS: Record<string, string> = { cut: styleOf('cutStyle', 'stroke'), crease: styleOf('creaseStyle', 'stroke') };
const BOARD_FILL = styleOf('sheetStyle','fill');
const rgb = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const hue = (hex: string): string => {
  const [r, g, b] = rgb(hex);
  if (b > r && b > g) return 'blue';
  if (r > g && g > b && g > r * 0.6) return 'brown';
  if (r > g && r > b) return 'red';
  return 'another colour';
};
const firstSampleStroke = (layer: string): string => new RegExp(`let ${layer} = PathLayer\\('${layer}'\\) #\\{[^}]*?stroke: (#[0-9a-fA-F]{3,8});`).exec(body1)?.[1] ?? '(none)';
check(
  `the colours are the ones the post names: the kit’s cut line ${COLOURS.cut} is blue and its crease line ${COLOURS.crease} red, the first sample’s the same two, and the board’s fill ${BOARD_FILL} a brown with no line`,
  hue(COLOURS.cut) === 'blue' &&
    hue(COLOURS.crease) === 'red' &&
    hue(BOARD_FILL) === 'brown' &&
    firstSampleStroke('cut') === COLOURS.cut &&
    firstSampleStroke('crease') === COLOURS.crease &&
    styleOf('sheetStyle','stroke') === 'none' &&
    styleOf('cutStyle', 'fill') === 'none' &&
    /Blue is where the board is cut and red is where it is creased/.test(told) &&
    /a sheet of brown board/.test(told) &&
    /a blue line with no fill/.test(told),
  { COLOURS, BOARD_FILL, hues: [hue(COLOURS.cut), hue(COLOURS.crease), hue(BOARD_FILL)], firstSample: [firstSampleStroke('cut'), firstSampleStroke('crease')] },
);

// facts.json (b6/check-carton.ts writes it): the numbers the post states.
type Facts = { [key: string]: Facts } & Record<string, unknown>;
const facts = JSON.parse(readFileSync(join(HERE, 'facts.json'), 'utf8')) as Facts;
/** An entry of facts.json, by its keys. The script stops if facts.json no longer has it. */
const fact = (...keys: string[]): string => {
  let at: unknown = facts;
  for (const key of keys) at = (at as Record<string, unknown> | undefined)?.[key];
  if (at === undefined || typeof at === 'object') throw new Error(`facts.json no longer has ${keys.join(' > ')}`);
  return String(at);
};
interface Board {
  name: string;
  caliper: number;
  'panel allowance': number;
  'height allowance': number;
  'has numbers of its own': boolean;
}
const boards = (facts.table as unknown as { boards: Board[] }).boards;
const board = (name: string): Board => {
  const found = boards.find((one) => one.name === name);
  if (!found) throw new Error(`facts.json has no board named ${name}`);
  return found;
};
// The section's facts: as published, and with another row of the table named in its place.
const AS_PUBLISHED = 'as published';
const OTHER_ROW = 'with another row of the table named in its place';
const DOTS_FROM_WALL = "the dots lie this far inside the wall's inner face";
const DOTS_FROM_FLAP = "the dots lie this far inside the inner flap's lower face";
const LONGER = 'so the box is longer and wider than asked by (twice the first)';
const HIGHER = 'and higher than asked by (twice the second)';
const PAGE = {
  main: { width: fact('main', 'page width'), height: fact('main', 'page height') },
  large: { width: fact('large', 'page width'), height: fact('large', 'page height') },
  section: { width: fact('section', AS_PUBLISHED, 'page width'), height: fact('section', AS_PUBLISHED, 'page height') },
};

// The drawings compile:samples wrote for the two programs.
const elementsOf = (svg: string): string[] => {
  const out: string[] = [];
  for (const found of svg.matchAll(/<(\w+) data-layer-name="([^"]*)"/g)) {
    const one = `${found[1]} ${found[2]}`;
    if (out[out.length - 1] !== one) out.push(one);
  }
  return out;
};
const attrOf = (svg: string, layer: string, attr: string): string => new RegExp(`data-layer-name="${layer}"[^>]*? ${attr}="([^"]*)"`).exec(svg)?.[1] ?? '';
const textsOf = (svg: string): string[] => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((found) => found[1]);
const STRUCTURE = [`g ${GROUP}`, 'path sheet', 'text names', 'path cut', 'path crease'];
for (const [name, svg, page] of [
  ['main', mainDrawing, PAGE.main],
  ['large', largeDrawing, PAGE.large],
] as const) {
  const group = /<g data-layer-name="notes"[^>]*>([\s\S]*?)<\/g>/.exec(svg)?.[1] ?? '';
  check(
    `the drawing ${name}.pathogen compiles to is a group ${GROUP} holding sheet and names, then the path cut in ${COLOURS.cut} and the path crease in ${COLOURS.crease}, on a page the size facts.json gives (${page.width} by ${page.height})`,
    same(elementsOf(svg), STRUCTURE) &&
      same(elementsOf(group), ['path sheet', 'text names']) &&
      attrOf(svg, 'cut', 'stroke') === COLOURS.cut &&
      attrOf(svg, 'crease', 'stroke') === COLOURS.crease &&
      attrOf(svg, 'sheet', 'fill') === BOARD_FILL &&
      attrOf(svg, 'sheet', 'd') === attrOf(svg, 'cut', 'd') &&
      svg.includes(`viewBox="0 0 ${page.width} ${page.height}"`),
    { elements: elementsOf(svg), inTheGroup: elementsOf(group), svg: /<svg[^>]*>/.exec(svg)?.[0] },
  );
}

// The drawing compile:samples wrote for the third program: the board in a group, the two
// creases, the dotted line, the lettering, on the page facts.json gives.
const SECTION_STRUCTURE = ['path paper', 'g boards', 'path wall', 'path under', 'path crease', 'path asked', 'text words'];
const SECTION_COLOURS = { crease: attrOf(sectionDrawing, 'crease', 'stroke'), asked: attrOf(sectionDrawing, 'asked', 'stroke') };
{
  const group = /<g data-layer-name="boards"[^>]*>([\s\S]*?)<\/g>/.exec(sectionDrawing)?.[1] ?? '';
  check(
    `the drawing ${SECTION} compiles to is the paper, a group boards holding wall and under, then the paths crease and asked and the text words, on a page the size facts.json gives (${PAGE.section.width} by ${PAGE.section.height})`,
    same(elementsOf(sectionDrawing), SECTION_STRUCTURE) && same(elementsOf(group), ['path wall', 'path under']) && sectionDrawing.includes(`viewBox="0 0 ${PAGE.section.width} ${PAGE.section.height}"`),
    { elements: elementsOf(sectionDrawing), inTheGroup: elementsOf(group), svg: /<svg[^>]*>/.exec(sectionDrawing)?.[0] },
  );
  check(
    `the section’s creases are dashes in a red (${SECTION_COLOURS.crease}) and the room asked for is dots in a blue (${SECTION_COLOURS.asked}), as its caption says: "Red dashes are the creases. Blue dots mark the room that was asked for."`,
    hue(SECTION_COLOURS.crease) === 'red' &&
      hue(SECTION_COLOURS.asked) === 'blue' &&
      attrOf(sectionDrawing, 'crease', 'stroke-dasharray') !== '' &&
      attrOf(sectionDrawing, 'asked', 'stroke-dasharray') !== '' &&
      Number(attrOf(sectionDrawing, 'asked', 'stroke-dasharray').split(/[\s,]+/)[0]) <= Number(attrOf(sectionDrawing, 'asked', 'stroke-width')) &&
      /Red dashes are the creases\. Blue dots mark the room that was asked for\./.test(told),
    { SECTION_COLOURS, creaseDashes: attrOf(sectionDrawing, 'crease', 'stroke-dasharray'), askedDashes: attrOf(sectionDrawing, 'asked', 'stroke-dasharray'), askedWidth: attrOf(sectionDrawing, 'asked', 'stroke-width') },
  );
  const lettering = (facts.section as unknown as Record<string, { lettering: string[] }>)[AS_PUBLISHED].lettering;
  check(
    'the section’s lettering is the lettering facts.json holds for it: a name on each part, and two sentences with the board’s numbers',
    same(textsOf(sectionDrawing), lettering) && ['outer flap', 'inner flap', 'side wall', 'the room inside'].every((name) => lettering.includes(name)) && lettering.length === 6,
    { inTheDrawing: textsOf(sectionDrawing), inFactsJson: lettering },
  );
}

// The compiler's messages, and the changes the post tells a reader to make.
const messages = execFileSync('npx', ['tsx', join('project-docs', 'modules-articles', 'b6', 'quoted-messages.ts')], { encoding: 'utf8' });
const text = fences('text');
const quoted = text.filter((listing) => listing.startsWith('Error: ')).map((listing) => listing.trim());
const unsaid = quoted.filter((message) => !messages.includes(message));
const factMessages = Object.values(facts.messages as unknown as Record<string, string>).map((message) => message.replace(/tmp\/b6\/check\/[^/]+\//g, ''));
check(
  `each compiler message the post quotes is what the compiler says for the sample, changed as the post says, its "called from" line with it, and is the message facts.json holds (${quoted.length} messages)`,
  // facts.json holds the two refusals check-carton.ts makes itself (a board the table
  // lacks, a box wider than long); the post quotes those and a third, the mistyped
  // allowance, which only quoted-messages.ts makes.
  quoted.length > 0 && unsaid.length === 0 && factMessages.length === 2 && factMessages.every((message) => quoted.includes(message)),
  { unsaid, inFactsJsonAndNotQuoted: factMessages.filter((message) => !quoted.includes(message)), messages },
);
// quoted-messages.ts prints each case as "== n. what ==" and what the command line said.
const cases = [...messages.matchAll(/== (\d+)\. ([^\n]*) ==\n([\s\S]*?)(?=\n== \d+\. |\s*$)/g)].map((found) => ({ n: Number(found[1]), what: found[2], said: found[3].trim() }));
// The post's "Change it" section, where the changes are told.
const changeIt = /## Change it\s([\s\S]*?)(?=\n## |$)/.exec(body)?.[1].replace(/\s+/g, ' ') ?? '';
const CHANGES: [RegExp, RegExp][] = [
  [/another board: E flute/, /change `'B flute'` to `'E flute'`/],
  [/the B flute row given numbers of its own/, /give the B flute row a `panel:` and a `height:` of its own/],
  [/a new row, and a program reading it/, /Add a row with a name and a caliper/],
  [/a wider glue flap and wider slots.*main compiles/, /Change `joint` or `slot` in the table/],
  [/the same table change: large compiles/, /Every carton in the workspace changes/],
  [/a third carton/, /choose \*\*Duplicate\*\* in `large\.pathogen`'s menu and change the three numbers in the copy, `large-2\.pathogen`/],
];
// Not a change the post invites, but one it warns of: a number typed with its unit stops
// the program that reads that row, and leaves the other program drawing.
const mistyped = cases.filter((one) => /typed with/.test(one.what));
check(
  'a number typed with its unit or with a comma stops the program that reads that row with a message naming the row and the key, and a program that reads another row still draws',
  mistyped.length === 3 &&
    mistyped.every((one) => /which is not a number\. Write digits alone/.test(one.said)) &&
    cases.some((one) => /the same mistyped C flute row.*main compiles/.test(one.what) && one.said === '(compiled with no error)') &&
    /`main\.pathogen` still draws, because it reads another row\. The caliper gets the same test/.test(told),
  cases.filter((one) => /typed|mistyped/.test(one.what)),
);
const tried =CHANGES.map(([which, words]) => {
  const found = cases.find((one) => which.test(one.what));
  return { change: String(which), inThePost: words.test(changeIt), said: found?.said ?? '(quoted-messages.ts has no such case)' };
});
check(
  'the changes the post tells a reader to try compile: another board, numbers of its own for a row, a new board, a wider glue flap and wider slots (both programs), a third carton',
  changeIt !== '' && tried.every((one) => one.inThePost && one.said === '(compiled with no error)'),
  tried,
);
const compiles = cases.filter((one) => one.what.endsWith('compiles'));
check('every case of quoted-messages.ts that should compile does, with no warning', compiles.length > 0 && compiles.every((one) => one.said === '(compiled with no error)'), compiles.filter((one) => one.said !== '(compiled with no error)'));
// "Every program that uses that row follows: here that is …", said of the B flute row: the
// programs the post names there are the sample's programs that read that row, all of them.
const rowUsers = PROGRAMS.filter((program) => read(`${FOLDER}/${program}`).includes("kit.boardNamed(table.boards, 'B flute')"));
const followers = /give the B flute row a `panel:` and a `height:` of its own\. Every program that uses that row follows: here that is ([^.]*(?:\.pathogen[^.]*)*)\./.exec(changeIt)?.[1] ?? '(the post no longer says which programs follow)';
const followersNamed = [...followers.matchAll(/`([^`]+\.pathogen)`/g)].map((found) => found[1]);
check(
  'where "Change it" says of the B flute row that "every program that uses that row follows: here that is …", the programs it names are the sample’s programs that read that row, all of them',
  followersNamed.length > 0 && same([...followersNamed].sort(), [...rowUsers].sort()),
  { thePostSays: `Every program that uses that row follows: here that is ${followers}.`, thePostNames: followersNamed, programsThatReadTheBFluteRow: rowUsers, eachProgramReads: Object.fromEntries(PROGRAMS.map((program) => [program, /kit\.boardNamed\(table\.boards, '([^']+)'\)/.exec(read(`${FOLDER}/${program}`))?.[1] ?? '(no row)'])) },
);
// "Check another board by eye": the third program, with each other row of the table named in
// its place. b6/check-carton.ts makes those copies, compiles each and checks its drawing;
// facts.json holds what each showed.
const sectionRow = /kit\.boardNamed\(table\.boards, '([^']+)'\)/.exec(sectionProgram)?.[1] ?? '';
const otherRows = Object.keys((facts.section as unknown as Record<string, Record<string, unknown>>)[OTHER_ROW] ?? {});
const tableRows = [...read(`${FOLDER}/${TABLE}`).matchAll(/^ {2}- name: (.*)$/gm)].map((found) => found[1]);
check(
  `"Change it" tells a reader to name another row in ${SECTION}, which names ${sectionRow}; facts.json has the section drawn for every other row of the table (${otherRows.join(', ')})`,
  /In `section\.pathogen`, change `'B flute'` to another row's name/.test(changeIt) && sectionRow === 'B flute' && otherRows.length > 0 && same([...otherRows].sort(), tableRows.filter((name) => name !== sectionRow).sort()),
  { sectionRow, otherRows, tableRows },
);
const uncovered = compiles.filter((one) => !CHANGES.some(([which]) => which.test(one.what)));
if (uncovered.length) note('cases of quoted-messages.ts this script matches to no sentence of "Change it"', uncovered);

// The numbers. Values come from facts.json or are worked out here from the samples; each
// row has the words of the post that state it. A row with a third entry is also checked
// against something else, named in its first words.
const num = (file: string, pattern: RegExp): number => {
  const found = pattern.exec(file);
  if (!found) throw new Error(`a sample no longer has ${String(pattern)}`);
  return Number(found[1]);
};
const round = (value: number, places = 3): string => String(Number(value.toFixed(places)));
const WORDS: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 10: 'ten' };
const word = (n: number): string => WORDS[n] ?? String(n);
const insideOf = (program: string): { long: number; wide: number; high: number } => ({
  long: num(program, /let inside = \{\n {2}long: (\d+),/),
  wide: num(program, /\n {2}wide: (\d+),/),
  high: num(program, /\n {2}high: (\d+),/),
});
const inside = { first: insideOf(body1), main: insideOf(mainProgram), large: insideOf(largeProgram) };
const flaps = { long: num(flaps2, /let inside = \{\n {2}long: (\d+),/), wide: num(flaps2, /\n {2}wide: (\d+),/) };
const thick = { long: num(thickness3, /let inside = \{\n {2}long: (\d+),/), caliper: num(thickness3, /let caliper = (\d+);/) };
const E = board('E flute');
const B = board('B flute');
const C = board('C flute');
const mainBoard = /kit\.boardNamed\(table\.boards, '([^']+)'\)/.exec(mainProgram)?.[1] ?? '';
const largeBoard = /kit\.boardNamed\(table\.boards, '([^']+)'\)/.exec(largeProgram)?.[1] ?? '';
// The third program: the board it names, how many times life size it draws, and what
// facts.json found when the C flute row was named in its place.
const zoom = num(sectionProgram, /let zoom = (\d+);/);
const sectionFact = (key: string): string => fact('section', AS_PUBLISHED, key);
const cFluteFact = (key: string): string => fact('section', OTHER_ROW, 'C flute', key);
const roomOver = (program: 'main' | 'large'): string[] => [
  round(Number(fact(program, 'room inside, length (length panel less one caliper)')) - Number(fact(program, 'inside', 'long'))),
  round(Number(fact(program, 'room inside, width (width panel less one caliper)')) - Number(fact(program, 'inside', 'wide'))),
  round(Number(fact(program, 'room inside, height (body less two calipers: an inner flap inside the crease at each end)')) - Number(fact(program, 'inside', 'high'))),
];
const tableLines = table.replace(/\n$/, '').split('\n');
const rowNames = [...table.matchAll(/^ {2}- name: (.*)$/gm)].map((found) => found[1]);
const yamlNumber = (key: string): number => num(table, new RegExp(`^${key}: ([\\d.]+)$`, 'm'));
// The lines of a function of the kit, between its first line and its closing brace.
const fnBody = (name: string): string[] => {
  const lines = kit.split('\n');
  const from = lines.findIndex((line) => line.startsWith(`export fn ${name}(`));
  const to = lines.findIndex((line, at) => at > from && line === '}');
  if (from < 0 || to < 0) throw new Error(`the kit no longer has fn ${name}`);
  return lines.slice(from + 1, to);
};
const cutBody = fnBody('cutLine');
const lastLoopEnd = cutBody.lastIndexOf('  }');
const afterLoops = cutBody.slice(lastLoopEnd + 1);
const asserts = fnBody('blank').filter((line) => line.trim().startsWith('assert(')).length;
// How many lines a loop draws for each panel: the h and v commands in its body.
const drawsIn = (lines: string[]): number => lines.filter((line) => /^\s+[hv] /.test(line)).length;
const creaseLoop = ((): string[] => {
  const lines = fnBody('creaseLines');
  return lines.slice(lines.findIndex((line) => line.trim().startsWith('for (')));
})();
const firstLoop = ((): string[] => {
  const lines = body1.split('\n');
  const from = lines.indexOf('crease.apply {');
  return lines.slice(from, lines.indexOf('}', from));
})();
// large.pathogen against main.pathogen, comments and empty lines aside: the lines that differ.
const code = (program: string): string[] => program.split('\n').filter((line) => line.trim() !== '' && !line.trim().startsWith('//'));
const differing = code(mainProgram).filter((line, at) => line !== code(largeProgram)[at]);
const sizes = new Set(Object.keys(facts['the grid']).map((key) => key.split(', ')[1]));
const mainTexts = textsOf(mainDrawing);
const largeTexts = textsOf(largeDrawing);
const cutD = attrOf(mainDrawing, 'cut', 'd');
const topEdges = (cutD.split(` v ${fact('main', 'blank height')} `)[0].match(/ h /g) ?? []).length;
// The figure the post gives as what sums leave in a file, and what two decimals make of it.
const residue = /\d+\.\d{10,}/.exec(told)?.[0] ?? '(the post names no such figure)';
const trimmed = String(Number(Number(residue).toFixed(2)));
const residues = (facts['numbers with floating-point residue in the published drawings (attributes and path data; none is in the lettering)'] as unknown as Record<string, string[]>)['main.svg'];

const STATED: [string, RegExp, boolean?][] = [
  [`facts.json, main: the long panels ${fact('main', 'length panel, crease to crease')}`, says(`the long panels are ${fact('main', 'length panel, crease to crease')}`)],
  [`facts.json, main: the short panels ${fact('main', 'width panel, crease to crease')}`, says(`the short ones ${fact('main', 'width panel, crease to crease')}`)],
  [`facts.json, main: the body ${fact('main', 'body height, crease to crease')} and each flap ${fact('main', 'flap length, crease to cut edge')}`, says(`the body ${fact('main', 'body height, crease to crease')} and each flap ${fact('main', 'flap length, crease to cut edge')}`)],
  [`facts.json, main: the blank ${fact('main', 'blank width')} by ${fact('main', 'blank height')}`, says(`${fact('main', 'blank width')} wide and ${fact('main', 'blank height')} tall`)],
  [
    `the sample main.pathogen is the box facts.json works out: ${inside.main.long} by ${inside.main.wide} by ${inside.main.high} in ${mainBoard}`,
    says(`For the box ${inside.main.long} by ${inside.main.wide} by ${inside.main.high} in ${mainBoard}`),
    same([fact('main', 'inside', 'long'), fact('main', 'inside', 'wide'), fact('main', 'inside', 'high'), fact('main', 'board', 'name')], [String(inside.main.long), String(inside.main.wide), String(inside.main.high), mainBoard]),
  ],
  [
    `the finished carton’s caption: ${inside.main.long} by ${inside.main.wide} by ${inside.main.high} inside, in ${mainBoard}, a panel ${B['panel allowance']} longer and the body ${B['height allowance']} taller (facts.json’s allowances for the board)`,
    says(`${inside.main.long} by ${inside.main.wide} by ${inside.main.high} inside, in ${mainBoard}. Each side panel is ${fact('main', 'board', 'panel allowance')} longer than the room it gives, and the body ${fact('main', 'board', 'height allowance')} taller`),
    mainBoard === B.name,
  ],
  [
    `facts.json, main: the inner flaps leave ${fact('main', 'gap the inner flaps leave open')} open; the second sample (${flaps.long} long, ${flaps.wide} wide) works the same out: ${flaps.long - flaps.wide}, each flap ${flaps.wide / 2}`,
    says(`\`open\` is ${fact('main', 'gap the inner flaps leave open')}`),
    String(flaps.long - flaps.wide) === fact('one-file drawings', '02-flaps', 'left open between the inner flaps') && String(flaps.wide / 2) === fact('one-file drawings', '02-flaps', 'flap length') && /that length is \[half the box's width\]\(/.test(told),
  ],
  [
    `the first sample: a box ${inside.first.long} long, ${inside.first.wide} wide and ${inside.first.high} high, four panels and a glue flap ${num(body1, /let joint = (\d+);/)} wide`,
    says(`for a box ${inside.first.long} long, ${inside.first.wide} wide and ${inside.first.high} high: four panels, with a glue flap`),
    String(inside.first.high) === fact('one-file drawings', '01-body', 'strip height') && num(body1, /let joint = (\d+);/) === yamlNumber('joint'),
  ],
  [
    `the third sample: board drawn ${thick.caliper} thick, the room ${thick.long} long, the creases ${thick.long + thick.caliper} apart (facts.json: ${fact('one-file drawings', '03-thickness', 'crease to crease, long')})`,
    says(`with the board drawn ${thick.caliper} thick so that it shows. The room inside is ${thick.long} long. The creases, in dashed red, are ${thick.long + thick.caliper} apart`),
    String(thick.long + thick.caliper) === fact('one-file drawings', '03-thickness', 'crease to crease, long') && /stroke-dasharray/.test(thickness3),
  ],
  [`the table: joint ${yamlNumber('joint')} (facts.json: ${fact('table', 'joint')})`, says(`\`table.joint\` is ${fact('table', 'joint')}`), yamlNumber('joint') === Number(fact('table', 'joint'))],
  [`the table: slot ${yamlNumber('slot')} (facts.json: ${fact('table', 'slot')})`, says(`The slot's ${fact('table', 'slot')} is this post's own example`), yamlNumber('slot') === Number(fact('table', 'slot'))],
  [
    `the table is ${tableLines.length} lines, with ${word(rowNames.length)} rows named ${rowNames.join(', ')}, then joint and slot`,
    says(`all ${tableLines.length} lines of it`),
    says(`${word(rowNames.length)} rows named ${rowNames.slice(0, -1).join(', ')} and ${rowNames[rowNames.length - 1]}, the last with two more numbers, then joint: ${yamlNumber('joint')} and slot: ${yamlNumber('slot')}`).test(told) && same(rowNames, boards.map((one) => one.name)),
  ],
  [
    `the table’s calipers are the ones the post gives from Wikipedia: B ${B.caliper}, C ${C.caliper.toFixed(1)}, E ${E.caliper}`,
    says(`B flute as ${B.caliper} thick, C flute as ${C.caliper.toFixed(1)} and E flute as ${E.caliper}`),
    table.includes(`- name: B flute\n    caliper: ${B.caliper}\n`) && table.includes(`- name: E flute\n    caliper: ${E.caliper}\n`) && table.includes(`- name: C flute\n    caliper: ${C.caliper}\n`),
  ],
  [
    'facts.json: E flute and B flute have no numbers of their own and get the rule, one caliper and two',
    /E flute and B flute get what the rule gives/,
    [E, B].every((one) => !one['has numbers of its own'] && one['panel allowance'] === one.caliper && one['height allowance'] === one.caliper * 2),
  ],
  [
    `facts.json: C flute has numbers of its own, ${C['panel allowance']} and ${C['height allowance']} on a board ${C.caliper.toFixed(1)} thick, more than the rule’s ${C.caliper} and ${C.caliper * 2}`,
    says(`C flute gets more: ${C['panel allowance']} for a panel and ${C['height allowance']} for the height, on a board ${C.caliper.toFixed(1)} thick`),
    C['has numbers of its own'] && C['panel allowance'] > C.caliper && C['height allowance'] > C.caliper * 2 && table.includes(`panel: ${C['panel allowance']}\n    height: ${C['height allowance']}\n`),
  ],
  [
    `the sample large.pathogen is the box facts.json works out: ${inside.large.long} by ${inside.large.wide} by ${inside.large.high} in ${largeBoard}; its panels ${fact('large', 'length panel, crease to crease')} and ${fact('large', 'width panel, crease to crease')}, its body ${fact('large', 'body height, crease to crease')}, its page ${PAGE.large.width} by ${PAGE.large.height}`,
    says(`panels are ${fact('large', 'length panel, crease to crease')} and ${fact('large', 'width panel, crease to crease')}, its body ${fact('large', 'body height, crease to crease')}, and the page it sits on ${PAGE.large.width} by ${PAGE.large.height}`),
    same([fact('large', 'inside', 'long'), fact('large', 'inside', 'wide'), fact('large', 'inside', 'high'), fact('large', 'board', 'name')], [String(inside.large.long), String(inside.large.wide), String(inside.large.high), largeBoard]) && largeBoard === C.name && /C flute is the row with allowances of its own/.test(told),
  ],
  [
    `large.pathogen against main.pathogen, comments aside: ${differing.length} lines differ (${differing.map((line) => line.trim()).join(' | ')})`,
    says(`\`large.pathogen\` is the same program with ${word(differing.length)} things changed`),
    code(mainProgram).length === code(largeProgram).length,
  ],
  [
    `the larger blank’s panels are lettered ${fact('large', 'length panel, crease to crease')} by ${fact('large', 'body height, crease to crease')} and ${fact('large', 'width panel, crease to crease')} by ${fact('large', 'body height, crease to crease')} in the compiled drawing`,
    says(`its panels marked ${fact('large', 'length panel, crease to crease')} by ${fact('large', 'body height, crease to crease')} and ${fact('large', 'width panel, crease to crease')} by ${fact('large', 'body height, crease to crease')}`),
    largeTexts.includes(`${fact('large', 'length panel, crease to crease')} by ${fact('large', 'body height, crease to crease')}`) && largeTexts.includes(`${fact('large', 'width panel, crease to crease')} by ${fact('large', 'body height, crease to crease')}`),
  ],
  [
    'the lettering of the compiled blank: each panel has its side’s name and its size from crease to crease, each flap "outer flap" or "inner flap", and nothing else',
    /Each side panel gets its name and its size from crease to crease \(the last panel's runs from its crease to the cut edge\), and each flap gets "outer flap" or "inner flap"/,
    same([...new Set(mainTexts)].sort(), ['outer flap', 'inner flap', 'length', 'width', `${fact('main', 'length panel, crease to crease')} by ${fact('main', 'body height, crease to crease')}`, `${fact('main', 'width panel, crease to crease')} by ${fact('main', 'body height, crease to crease')}`].sort()) && mainTexts.length === 16,
  ],
  [
    `another board: with ${E.name} a panel is ${round(B['panel allowance'] - E['panel allowance'])} shorter than with ${B.name} and the body ${round(B['height allowance'] - E['height allowance'])} (facts.json’s grid: the blank ${fact('the grid', `E flute, ${inside.main.long} by ${inside.main.wide} by ${inside.main.high}`, 'blank')} against ${fact('the grid', `B flute, ${inside.main.long} by ${inside.main.wide} by ${inside.main.high}`, 'blank')})`,
    says(`Every panel shrinks by ${round(B['panel allowance'] - E['panel allowance'])} and the body by ${round(B['height allowance'] - E['height allowance'])}`),
    round((Number(fact('the grid', `B flute, ${inside.main.long} by ${inside.main.wide} by ${inside.main.high}`, 'blank').split(' by ')[0]) - Number(fact('the grid', `E flute, ${inside.main.long} by ${inside.main.wide} by ${inside.main.high}`, 'blank').split(' by ')[0])) / 4) === round(B['panel allowance'] - E['panel allowance']),
  ],
  [
    `facts.json’s grid is ${word(boards.length)} boards and ${word(sizes.size)} sizes of box (${Object.keys(facts['the grid']).length} blanks)`,
    says(`for ${word(boards.length)} boards and ${word(sizes.size)} sizes of box`),
    Object.keys(facts['the grid']).length === boards.length * sizes.size,
  ],
  [`a freight rule’s 1¼ inches is ${round(1.25 * 25.4, 2)} mm, about ${Math.round(1.25 * 25.4)}`, says(`at least 1¼ inches of overlap`), says(`which is about ${Math.round(1.25 * 25.4)} mm`).test(told)],
  [`the glue flap’s ends slant by a third of its width: the kit’s joint / 3, and facts.json’s ${fact('main', 'glue flap slant at each end')} for a joint of ${fact('main', 'glue flap width')}`, /cut at a slant, a third of its width/, kit.includes('let slant = blank.joint / 3;') && round(Number(fact('main', 'glue flap width')) / 3, 6) === fact('main', 'glue flap slant at each end')],
  [`cutLine’s last ${afterLoops.length} lines, after its two loops: ${afterLoops.map((line) => line.trim()).join(' | ')}`, says(`The last ${word(afterLoops.length)} lines climb the left side`), afterLoops[afterLoops.length - 1].trim() === 'z'],
  [`fn blank has ${asserts} asserts: the first, and ${word(asserts - 1)} more`, says(`The other ${word(asserts - 1)} refuse a blank that couldn't be made or glued`), /The first `assert` holds the program to the way of naming the sides given above/.test(told)],
  [
    `creaseLines’ loop draws ${drawsIn(creaseLoop)} lines for each panel where the first sample’s loop draws ${drawsIn(firstLoop)} (read here as lines drawn, not lines of code)`,
    says(`This is the first sample's loop, drawing ${word(drawsIn(creaseLoop) - drawsIn(firstLoop))} more creases for each panel`),
    drawsIn(firstLoop) === 1,
  ],
  [`\`0..last\` counts both ends: with four panels the compiled cut line has ${topEdges} level strokes along its top, four flap edges and three slots`, /`0\.\.last` counts from 0 to `last`, both included/, topEdges === 7],
  [
    `the figure the post names, ${residue}, is one facts.json lists in main.svg, and two decimals make it ${trimmed}`,
    says(`leave figures like ${residue} in a file, and that setting writes ${trimmed}`),
    residues.includes(residue) && attrOf(mainDrawing, 'crease', 'd').includes(residue),
  ],
  [`"Still missing": a long panel is ${fact('main', 'length panel, crease to crease')} mm`, says(`a panel is ${fact('main', 'length panel, crease to crease')} mm long`)],
  [
    `the program list in the third screenshot’s words: ${PROGRAMS.length} programs, main, large and section, the check on large`,
    says(`headed "Programs ${PROGRAMS.length}" and has ${word(PROGRAMS.length)} rows`),
    /"main", with main\.pathogen under it, "large", with large\.pathogen under it and a check at its right, and "section", with section\.pathogen under it/.test(told) && same(PROGRAMS, [MAIN, LARGE, SECTION]),
  ],
  [`the file tree in the first screenshot’s words lists ${TREE.join(', ')}`, /a data folder with board\.yaml, a parts folder with carton\.pathogen, then large\.pathogen, main\.pathogen, section\.pathogen and last pathogen\.json with a lock/],
  [
    `the sample has ${word(PROGRAMS.length)} programs, and the post counts them so wherever it counts: the prerequisites, the project’s files, the two screenshots’ captions, the front matter’s description`,
    // The sentence is in the prerequisites' block quote, so a line's ">" may fall inside it.
    new RegExp(`Its finished project has ${word(PROGRAMS.length)} programs(?: >)? in one workspace`),
    says(`a module, a YAML file and ${word(PROGRAMS.length)} programs`).test(told) &&
      /two programs that each draw a carton, and one that checks the rule by eye/.test(told) &&
      /"Three programs, one kit: the chip beside the zoom controls chooses which drawing the preview shows\."/.test(told) &&
      /a second program draws a second carton from the same kit, and a third draws a corner of the box in section/.test(post) &&
      !/\btwo programs\b(?! that each draw a carton)/i.test(told),
  ],
  [
    `${SECTION} is the third of the project’s programs, after the two cartons`,
    /`section\.pathogen` is the project's third program/,
    PROGRAMS[2] === SECTION && /lists the project's programs in order, the two cartons and a third that the next section is about/.test(told) && /The project's third program draws that, further down/.test(told),
  ],
  [
    `the section is drawn ${zoom} times its size (the program’s zoom; facts.json: ${sectionFact('drawn at this many times its size')}), and the post says so in its prose and in the embed’s caption`,
    says(`a section through a top corner of the closed box, ${word(zoom)} times its size`),
    String(zoom) === sectionFact('drawn at this many times its size') && says(`a top corner of the closed carton in section, in ${sectionRow}, ${word(zoom)} times its size`).test(told) && sectionFact('the board, drawn thick') === round(B.caliper * zoom),
  ],
  [
    `the section as published names ${sectionRow} (facts.json: ${fact('section', AS_PUBLISHED, 'board', 'name')}), a row on the kit’s rule, and facts.json finds its dots exactly on the board’s faces`,
    says(`For ${sectionRow} the dots lie on the board's faces`),
    sectionRow === fact('section', AS_PUBLISHED, 'board', 'name') && sectionRow === B.name && !B['has numbers of its own'] && sectionFact('the dots lie exactly on both faces') === 'true' && sectionFact(DOTS_FROM_WALL) === '0' && sectionFact(DOTS_FROM_FLAP) === '0',
  ],
  [
    `the model’s reading: on the rule the room starts half a caliper from a wall’s crease and a whole caliper from an end’s (facts.json, ${sectionRow}: ${sectionFact("the room asked for starts this far from the wall's crease (half the panel allowance)")} and ${sectionFact("the room asked for starts this far from the closed end's crease (half the height allowance)")} for a caliper of ${B.caliper})`,
    /the room starts half a caliper from a wall's crease and a whole caliper from an end's, which is where one caliper for a panel and two for the height come from/,
    sectionFact("the room asked for starts this far from the wall's crease (half the panel allowance)") === round(B.caliper / 2) &&
      sectionFact("the room asked for starts this far from the closed end's crease (half the height allowance)") === round(B.caliper) &&
      sectionProgram.includes('let room = Point(corner.x + board.panel / 2 * zoom, corner.y + board.height / 2 * zoom);'),
  ],
  [
    `facts.json, the section with C flute named: the dots are ${cFluteFact(DOTS_FROM_WALL)} inside the wall’s face and ${cFluteFact(DOTS_FROM_FLAP)} inside the flap’s, half of what C flute’s allowances (${C['panel allowance']} and ${C['height allowance']}) are over one caliper and two (${C.caliper} and ${C.caliper * 2})`,
    says(`Change \`'${sectionRow}'\` to \`'C flute'\` in this file and the dots move into the room, ${cFluteFact(DOTS_FROM_WALL)} from the wall and ${cFluteFact(DOTS_FROM_FLAP)} from the flap`),
    cFluteFact(DOTS_FROM_WALL) === round((C['panel allowance'] - C.caliper) / 2) && cFluteFact(DOTS_FROM_FLAP) === round((C['height allowance'] - C.caliper * 2) / 2) && cFluteFact('the dots lie exactly on both faces') === 'false',
  ],
  [
    `facts.json, the section with C flute named: the box is ${cFluteFact(LONGER)} longer and wider and ${cFluteFact(HIGHER)} higher than asked; large.pathogen’s box, in C flute, folded up by arithmetic, is over by ${roomOver('large').join(', ')}`,
    says(`its box comes out a little roomy: ${cFluteFact(LONGER)} longer and wider and ${cFluteFact(HIGHER)} higher, as "What to know first" said`),
    same(roomOver('large'), [cFluteFact(LONGER), cFluteFact(LONGER), cFluteFact(HIGHER)]) && same(roomOver('main'), ['0', '0', '0']) && largeBoard === C.name && cFluteFact(LONGER) === round(Number(cFluteFact(DOTS_FROM_WALL)) * 2) && cFluteFact(HIGHER) === round(Number(cFluteFact(DOTS_FROM_FLAP)) * 2),
  ],
  [
    `the finished carton’s caption points at both other programs, and the section’s own caption says what it is not`,
    /Open the code to read the kit and the table, large\.pathogen for the second carton, or section\.pathogen for a corner of the box in section\./,
    /One way to see the rule, not a measurement of a real box/.test(told) && /Nobody has checked it against a box/.test(told) && sectionProgram.includes('It is one way to see the kit\'s rule, not a') ,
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

// "Folded up by arithmetic it gives the room that was asked for", for three boards and six
// sizes: facts.json's grid has, for each blank, the room it folds up to.
const rooms = Object.entries(facts['the grid'] as unknown as Record<string, { room: string }>).map(([key, one]) => ({ blank: key, asked: key.split(', ')[1], room: one.room }));
// As first drafted the post said every blank gives the room asked for, and this check
// failed on the six C flute blanks. The post now says which boards do: the two on the
// kit's rule exactly, and the board with allowances of its own a little more.
const onTheRule = new Set(boards.filter((one) => !one['has numbers of its own']).map((one) => one.name));
const threeSizes = (words: string): number[] => words.split(' by ').map(Number);
const roomSaid = /Folded up by arithmetic, the two boards on the kit's rule give the room that was asked for, and C flute, with its larger allowances, a little more/.test(told);
check(
  'facts.json’s grid: folded up, a blank in a board on the kit’s rule gives the room that was asked for, and one in C flute a little more each way, as "What to know first" says',
  roomSaid &&
    onTheRule.size === 2 &&
    rooms.every((one) => {
      const board = one.blank.split(', ')[0];
      const asked = threeSizes(one.asked);
      const got = threeSizes(one.room);
      return onTheRule.has(board) ? one.room === one.asked : board === C.name && got.every((size, i) => size > asked[i] && size - asked[i] < 2);
    }),
  { saidInThePost: roomSaid, onTheRule: [...onTheRule], blanksWhoseRoomIsNotTheRoomAskedFor: rooms.filter((one) => one.room !== one.asked) },
);

// What the post says other pages say, in figures: b6/sources.md is the record of what each
// page said when it was read. This doesn't open the pages again.
const sources = readFileSync(join(HERE, 'sources.md'), 'utf8');
const FROM_PAGES: [string, RegExp, RegExp][] = [
  ['Wikipedia’s table of flutes', /B flute as 3\.2 thick, C flute as 4\.0 and E flute as 1\.6/, /B 3\.2, C 4\.0, E 1\.6/],
  ['THIMM’s range for B flute', /2\.2 to 3\.0 for the wave of B flute alone/, /B 2\.2 to 3\.0/],
  ['the freight rule’s overlap', /at least 1¼ inches of overlap/, /minimum 1 1\/4 inch overlap/],
  ['the allowance table’s C flute row', /4\.8 for a panel and 9\.5 for the height/, /takes 4\.8 and 9\.5 from here/],
  ['one guide’s black cuts and red creases', /draws cuts in black and creases in red/, /cut lines solid black, fold lines solid red/],
  ['another guide’s green cuts and red folds', /draws cuts in green and folds in red/, /red lines are folds, green lines are cuts/],
  ['the generator’s inputs', /asks for the three sizes, the board's thickness and the width of the glue flap/, /stock thickness, joint width/],
  ['the generator writes DXF', /There is no DXF, which the generator named above also writes/, /writes SVG, PDF, DXF, PNG/],
];
const fromPages = FROM_PAGES.map(([what, inPost, inSources]) => ({ what, inThePost: inPost.test(told), inSourcesMd: inSources.test(sources) }));
check('each figure and colour the post gives from another page is in b6/sources.md as that page’s', fromPages.every((one) => one.inThePost && one.inSourcesMd), fromPages.filter((one) => !one.inThePost || !one.inSourcesMd));

// Every number in the post's prose and captions that is in none of these: facts.json, a
// sample's file, what quoted-messages.ts prints, or a row above. A number is looked for
// by its digits, so a small one can be found by chance.
const prose = body
  .replace(/^ *```[\s\S]*?^ *```$/gm, '')
  // An embed's caption and an image's alt text are prose; an address is not.
  .replace(/<mini-workspace src="[^"]*"/g, '<mini-workspace')
  .replace(/\]\([^)]*\)/g, ']')
  .replace(/^> \d+\. /gm, '> ')
  .replace(/\s+/g, ' ');
const NUMBER = /(?<![\w#.]|[a-z]-)\d+(?:\.\d+)?(?![\w]|\.\d)/g;
const digits = (words: string): string[] => [...words.matchAll(NUMBER)].map((found) => found[0]);
const known = new Set([...digits(JSON.stringify(facts)), ...digits(Object.values(sampleFiles).join('\n')), ...digits(messages), ...STATED.flatMap(([what]) => digits(what))]);
const strangers = [...prose.matchAll(NUMBER)]
  .filter((found) => !known.has(found[0]))
  .map((found) => `${found[0]}: "…${prose.slice(Math.max(0, found.index - 45), found.index + found[0].length + 30).trim()}…"`);
note('numbers in the post’s prose that are in neither facts.json, a sample, quoted-messages.ts’ output nor the rows above', strangers);

// The screenshots, as files: each has a dark version of the same size, and its alt text.
const IMAGES = join(BLOG, 'images');
const sizeOf = (path: string): string => {
  if (!existsSync(path)) return '(no such file)';
  const png = readFileSync(path);
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
};
const pictures = [...post.matchAll(/^!\[(.*)\]\(images\/(\S+?\.png)(?: "([^"]*)")?\)$/gm)].map((found) => ({ alt: found[1], file: found[2] }));
const shotSizes = SHOTS.map((name) => ({ name, light: sizeOf(join(IMAGES, `${SLUG}-${name}.png`)), dark: sizeOf(join(IMAGES, `${SLUG}-${name}.dark.png`)) }));
check(
  `the post shows three screenshots (${SHOTS.join(', ')}), each with alt text, and each has a dark version beside it of the same pixel size`,
  same(
    pictures.map((picture) => picture.file),
    SHOTS.map((name) => `${SLUG}-${name}.png`),
  ) &&
    pictures.every((picture) => picture.alt.trim().length > 40) &&
    shotSizes.every((shot) => /^\d+x\d+$/.test(shot.light) && shot.light === shot.dark),
  { pictures: pictures.map((picture) => picture.file), shotSizes },
);
// A light screenshot in the dark file's place shows as a white box on a dark page: each
// dark version is the darker of its pair, by the mean of every pixel's brightness.
const brightness = (path: string): number => {
  if (!existsSync(path)) return -1;
  const png = PNG.sync.read(readFileSync(path));
  let sum = 0;
  for (let at = 0; at < png.data.length; at += 4) sum += 0.2126 * png.data[at] + 0.7152 * png.data[at + 1] + 0.0722 * png.data[at + 2];
  return Math.round(sum / (png.data.length / 4));
};
const shades = SHOTS.map((name) => ({ name, light: brightness(join(IMAGES, `${SLUG}-${name}.png`)), dark: brightness(join(IMAGES, `${SLUG}-${name}.dark.png`)) }));
check('each screenshot’s light version is a light picture and its dark version a dark one (mean brightness, of 255)', shades.every((shade) => shade.light > 170 && shade.dark >= 0 && shade.dark < 90), shades);
// The site serves the screenshots as they are in website/blog/images now, byte for byte: a
// set taken again after the site was built shows here as stale until the site is rebuilt.
const servedShots = await Promise.all(
  SHOTS.flatMap((name) => [`${SLUG}-${name}.png`, `${SLUG}-${name}.dark.png`]).map(async (name) => {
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
  'the site serves each of the six screenshot files as it is in website/blog/images, byte for byte (a failure here alone means the site was built before the screenshots were last taken)',
  servedShots.every((shot) => shot.same),
  servedShots.filter((shot) => !shot.same),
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
/** A real click at the middle of an element; false when it never showed. */
async function click(page: Page, src: string, ms = 15_000): Promise<boolean> {
  const rect = await poll<{ x: number; y: number }>(
    page,
    `const el = ${src}; if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect();
     return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;`,
    ms,
  );
  if (!rect) return false;
  await page.mouse.click(rect.x, rect.y);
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
       sources.push(files.map((f) => ({ path: f.path, text: f.text ?? '' })));
       at++;
     }
     return { seen, sources };`,
  );

interface Picked {
  error?: string;
  open: string | null;
  asOnDisk: boolean;
  texts: string[];
  /** The panel's label once the code is open: the file shown, and how many files. */
  label: string;
  count: string;
  rows: string[];
  toggleShown: boolean;
  codeOpen: boolean;
}
/**
 * A file opened in an embed's file list, as a reader does it: the code opened with the
 * embed's own toggle if it's shut, the file's name clicked for the list, the file clicked.
 * Then whether the embed's preview holds a drawing on disk.
 */
const pick = (page: Page, nth: number, path: string, disk: string): Promise<Picked> =>
  ev(
    page,
    `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
     const frame = ${FRAME};
     const print = ${PRINT};
     const mw = document.querySelectorAll('mini-workspace')[${nth}];
     const none = { open: null, asOnDisk: false, texts: [], label: '', count: '', rows: [], toggleShown: false, codeOpen: false };
     if (!mw) return { ...none, error: 'the page has no such embed' };
     mw.scrollIntoView({ block: 'center' });
     const root = mw.shadowRoot;
     let toggleShown = true;
     if (!mw.hasAttribute('code-open')) {
       const summary = root.querySelector('#summary');
       if (summary && summary.getAttribute('aria-expanded') !== 'true') summary.click();
       const toggle = root.querySelector('#code-toggle');
       if (!toggle) return { ...none, error: 'the embed has no code toggle' };
       toggleShown = false;
       for (let i = 0; i < 20 && !toggleShown; i++) {
         const r = toggle.getBoundingClientRect();
         toggleShown = r.width > 0 && r.height > 0 && getComputedStyle(toggle).visibility !== 'hidden';
         if (!toggleShown) await sleep(100);
       }
       toggle.click();
       await sleep(500);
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
     if (!row) return { ...none, label, count, rows, toggleShown, codeOpen: mw.hasAttribute('code-open'), error: 'the file list has no ${path}' };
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
     return { open: files.open, asOnDisk, texts: shown ? [...new Set(JSON.parse(shown).texts)] : [], label, count, rows, toggleShown, codeOpen: mw.hasAttribute('code-open') };`,
  );

const figures = (page: Page): Promise<{ src: string; loaded: boolean; alt: string; width: number }[]> =>
  ev(
    page,
    `const out = [];
     for (const img of document.querySelectorAll('figure.doc-figure img')) {
       if (getComputedStyle(img).display === 'none') continue;
       img.scrollIntoView({ block: 'center' });
       for (let i = 0; i < 100 && !(img.complete && img.naturalWidth > 0); i++) await new Promise((r) => setTimeout(r, 100));
       out.push({ src: new URL(img.src).pathname.split('/').pop(), loaded: img.complete && img.naturalWidth > 0, alt: img.getAttribute('alt') ?? '', width: img.naturalWidth });
     }
     return out;`,
  );
interface Head {
  h1: string;
  tab: string;
  part: string;
  heading: string;
  items: { title: string; href: string | null; bold: boolean }[];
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
       heading: text(series?.querySelector('p > strong')),
       items: [...(series?.querySelectorAll('ol > li') ?? [])].map((li) => {
         const link = li.querySelector('a');
         const bold = li.querySelector('strong');
         return { title: text(link ?? bold), href: link?.getAttribute('href') ?? null, bold: !!bold };
       }),
     };`,
  );

const frontMatter = (file: string, key: string): string => new RegExp(`^${key}: "?(.*?)"?$`, 'm').exec(file)?.[1] ?? '';
const TITLE = frontMatter(post, 'title');
const SERIES = frontMatter(post, 'series');
const PART = Number(frontMatter(post, 'seriesPart'));
// The series so far: every post that names the series in its front matter, by its part.
const seriesPosts = readdirSync(BLOG)
  .filter((name) => name.endsWith('.md'))
  .map((name) => readFileSync(join(BLOG, name), 'utf8'))
  .filter((file) => frontMatter(file, 'series') === SERIES)
  .map((file) => ({ part: Number(frontMatter(file, 'seriesPart')), title: frontMatter(file, 'title'), slug: frontMatter(file, 'slug') }))
  .sort((a, b) => a.part - b.part);

const answer = async (url: string): Promise<number | string> => {
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(25_000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link-check)' } });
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
 *  error, a request that fails, an answer of 400 or more. A favicon is let off. */
async function visit(theme: string, viewport: typeof DESKTOP, label: string): Promise<Visit> {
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
  await page.goto(`${APP}/blog/${SLUG}`, { waitUntil: 'networkidle2' });
  return {
    page,
    problems,
    stop: () => {
      listening = false;
    },
  };
}

for (const theme of ['light', 'dark']) {
  const { page, problems, stop } = await visit(theme, DESKTOP, theme);

  const top = await head(page);
  const others = seriesPosts.filter((one) => one.part !== PART);
  const linked = await Promise.all(top.items.filter((item) => item.href).map(async (item) => ({ href: item.href, status: await answer(`${APP}${item.href as string}`) })));
  check(
    `[${theme}] the page is headed "${TITLE}", with the "Part ${PART} of ${SERIES}" subtitle`,
    top.h1 === TITLE && top.tab.includes(TITLE) && top.part.startsWith(`Part ${PART} of ${SERIES}`),
    { h1: top.h1, tab: top.tab, part: top.part },
  );
  check(
    `[${theme}] the series list has the series’ ${word(seriesPosts.length)} titles in order, this post’s in bold and not a link, the other ${word(others.length)} as links that answer 200`,
    top.heading === `Series: ${SERIES}` &&
      seriesPosts.some((one) => one.part === PART) &&
      same(
        top.items,
        seriesPosts.map((one) => (one.part === PART ? { title: one.title, href: null, bold: true } : { title: one.title, href: `/blog/${one.slug}`, bold: false })),
      ) &&
      linked.length === others.length &&
      linked.every((link) => link.status === 200),
    { heading: top.heading, items: top.items, linked, seriesPosts },
  );

  const { seen: got, sources } = await embeds(page);
  check(`[${theme}] ${word(EMBEDS.length)} embeds, each with a drawing`, got.length === EMBEDS.length && got.every((e) => e.drawn), got);
  // The order is told by the programs: each embed opens on its sample's program, to the letter.
  check(
    `[${theme}] the embeds are ${EMBEDS.map((embed) => embed.name).join(', ')}, in that order: each holds its sample’s program as it is in the samples folder`,
    same(
      sources.map((files, at) => files.find((file) => file.path === (EMBEDS[at]?.opensOn ?? file.path))?.text === read(EMBEDS[at]?.program ?? EMBEDS[0].program)),
      EMBEDS.map(() => true),
    ),
    sources.map((files) => files.map((file) => `${file.path}: ${file.text.split('\n')[0]}`)),
  );
  // The last two embeds are one project: what tells them apart is the program each opens on.
  check(
    `[${theme}] the finished carton’s embed opens on ${MAIN} and the section’s on ${SECTION}: each one’s code panel holds that file open`,
    same(
      got.map((e) => e.open),
      EMBEDS.map((embed, at) => embed.opensOn ?? got[at]?.open ?? null),
    ) &&
      got[CARTON]?.open === MAIN &&
      got[CHECK]?.open === SECTION,
    got.map((e) => ({ open: e.open, shown: e.shown, count: e.count })),
  );
  check(
    `[${theme}] each embed shows the drawing compile:samples wrote for it: the same layers, each on the same element in the same colour, and the same paths and text`,
    got.length === EMBEDS.length && got.every((e) => e.asOnDisk),
    got,
  );
  check(
    `[${theme}] the finished carton’s embed draws the group ${GROUP} with sheet and names in it, then cut in ${COLOURS.cut} and crease in ${COLOURS.crease}`,
    same(got[CARTON]?.layers, [`${GROUP} g `, 'sheet path none', 'names text ', `cut path ${COLOURS.cut}`, `crease path ${COLOURS.crease}`]),
    got[CARTON]?.layers,
  );
  check(
    `[${theme}] the section’s embed draws the paper, the group boards with wall and under in it, then crease in ${SECTION_COLOURS.crease}, asked in ${SECTION_COLOURS.asked} and the text words`,
    same(got[CHECK]?.layers, ['paper path none', 'boards g ', `wall path ${attrOf(sectionDrawing, 'wall', 'stroke')}`, `under path ${attrOf(sectionDrawing, 'under', 'stroke')}`, `crease path ${SECTION_COLOURS.crease}`, `asked path ${SECTION_COLOURS.asked}`, 'words text ']),
    got[CHECK]?.layers,
  );
  check(
    // The last two have a file label, which shows once their code is opened: checked below.
    `[${theme}] the first three embeds are one file each, with no file label`,
    same(
      got.slice(0, ONE_FILE).map((e) => e.menu),
      EMBEDS.slice(0, ONE_FILE).map(() => '(one file)'),
    ) && ONE_FILE === 3 && EMBEDS.slice(0, ONE_FILE).every((embed) => !embed.folder),
    got.map((e) => e.menu),
  );
  check(
    `[${theme}] the last two embeds each list ${holds(FOLDER).join(', ')}, each as it is in the samples folder, and the others one file each`,
    EMBEDS.every((embed, at) => {
      const files = sources[at] ?? [];
      if (!embed.folder) return files.length === 1;
      return same(files.map((file) => file.path).sort(), holds(embed.folder).sort()) && files.every((file) => file.text === read(`${embed.folder}/${file.path}`));
    }),
    sources.map((files) => files.map((file) => file.path)),
  );
  check(
    `[${theme}] the first three embeds open with their code showing and the last two with their code shut, as the post’s tags say`,
    same(
      got.map((e) => e.codeOpen),
      [...body.matchAll(/<mini-workspace [^>]*?(code-open)?><\/mini-workspace>/g)].map((found) => found[1] !== undefined),
    ) &&
      same(
        got.map((e) => e.codeOpen),
        EMBEDS.map((embed) => !embed.folder),
      ),
    got.map((e) => e.codeOpen),
  );

  // The second program: the post says opening large.pathogen in the finished carton's file
  // list makes its preview draw the larger blank. That embed comes with its code shut, and
  // its file label shows once the code is open.
  const larger = await pick(page, CARTON, LARGE, largeDrawing);
  const count = holds(FOLDER).length;
  check(
    // The embed counts what the sample's folder holds for a workspace: three programs, the
    // kit, the table, and the pathogen.json a sample with several programs brings.
    `[${theme}] the finished carton’s embed, its code opened, names its program and counts its files: "${MAIN}" and "${count} files"`,
    larger.label === MAIN && larger.count === `${count} files` && same([...larger.rows].sort(), holds(FOLDER).sort()),
    { label: larger.label, count: larger.count, rows: larger.rows },
  );
  check(
    `[${theme}] in the finished carton’s embed, opening ${LARGE} in the file list draws the larger blank: the preview is the drawing compile:samples wrote for ${LARGE}`,
    !larger.error && larger.open === LARGE && larger.asOnDisk && /open the code and choose `large\.pathogen` in the file list, and the preview draws the larger blank/.test(told),
    larger,
  );
  const kitOpened = await pick(page, CARTON, KIT, largeDrawing);
  check(`[${theme}] opening the kit there shows its code and leaves the larger blank in the preview`, !kitOpened.error && kitOpened.open === KIT && kitOpened.asOnDisk, kitOpened);
  // The third program, from the same list: the caption says to open section.pathogen "for a
  // corner of the box in section".
  const sectioned = await pick(page, CARTON, SECTION, sectionDrawing);
  check(
    `[${theme}] opening ${SECTION} there draws the corner in section, as that embed’s caption says: the preview is the drawing compile:samples wrote for ${SECTION}`,
    !sectioned.error && sectioned.open === SECTION && sectioned.asOnDisk && /or section\.pathogen for a corner of the box in section/.test(told),
    sectioned,
  );
  const tableOpened = await pick(page, CARTON, TABLE, sectionDrawing);
  check(`[${theme}] opening the table there shows it and leaves the section in the preview`, !tableOpened.error && tableOpened.open === TABLE && tableOpened.asOnDisk, tableOpened);
  const backToMain = await pick(page, CARTON, MAIN, mainDrawing);
  check(`[${theme}] opening ${MAIN} again draws the first blank, as it was`, !backToMain.error && backToMain.open === MAIN && backToMain.asOnDisk, backToMain);
  if (theme === 'light') note('the finished carton’s embed: its file label and file list, and whether its code toggle showed once its bar was opened', { label: larger.label, count: larger.count, rows: larger.rows, toggleShown: larger.toggleShown, codeOpenAfter: larger.codeOpen });

  // The section's own embed, the fifth: the same project, opened on section.pathogen. Its
  // code opened, it names that file; a carton opened from its list redraws the preview, and
  // section.pathogen opened again brings the section back.
  const sectionOwn = await pick(page, CHECK, LARGE, largeDrawing);
  check(
    `[${theme}] the section’s embed, its code opened, names its program and counts its files: "${SECTION}" and "${count} files"`,
    sectionOwn.label === SECTION && sectionOwn.count === `${count} files` && same([...sectionOwn.rows].sort(), holds(FOLDER).sort()),
    { label: sectionOwn.label, count: sectionOwn.count, rows: sectionOwn.rows },
  );
  check(`[${theme}] in the section’s embed, opening ${LARGE} in the file list draws the larger blank`, !sectionOwn.error && sectionOwn.open === LARGE && sectionOwn.asOnDisk, sectionOwn);
  const sectionBack = await pick(page, CHECK, SECTION, sectionDrawing);
  check(`[${theme}] and opening ${SECTION} again draws the section, as it was`, !sectionBack.error && sectionBack.open === SECTION && sectionBack.asOnDisk, sectionBack);
  // Both code panels shut again, as the page came.
  for (const at of [CARTON, CHECK]) {
    await ev(page, `const mw = document.querySelectorAll('mini-workspace')[${at}]; if (mw.hasAttribute('code-open')) mw.shadowRoot.querySelector('#code-toggle').click(); return 1;`);
    await pause(400);
  }

  const dark = theme === 'dark' ? '.dark' : '';
  const shots = await figures(page);
  check(
    `[${theme}] three screenshots show in their ${theme} version, loaded, each with the alt text the post gives it`,
    same(
      shots.map((shot) => ({ src: shot.src, loaded: shot.loaded, alt: shot.alt })),
      SHOTS.map((name, at) => ({ src: `${SLUG}-${name}${dark}.png`, loaded: true, alt: pictures[at]?.alt ?? '(the post has no such picture)' })),
    ) && shots.every((shot, at) => `${shot.width}` === shotSizes[at].light.split('x')[0]),
    shots.map((shot) => ({ ...shot, alt: `${shot.alt.slice(0, 60)}…` })),
  );
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`[${theme}] the page doesn't scroll sideways`, overflow <= 0, overflow);

  if (theme === 'light') {
    // Every link in the post's body. One in the site answers 200, and a link into the
    // docs names a heading the docs page has. One to another site is listed with what it
    // answered, and is no check: some sites refuse a request that isn't a person's.
    const hrefs = await ev<string[]>(page, `return [...new Set([...document.querySelectorAll('.blog-content a[href]')].map((a) => a.getAttribute('href')))];`);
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
    const outsideAnswers = await Promise.all(outside.map(async (href) => `${await answer(href)}  ${href}`));
    note('the post’s links to other sites, each with what it answered a request from this script', outsideAnswers);
    note('the counts', {
      listingsOfCode: pathogen.length,
      ofTheKit: kitListings.length,
      otherFences: { yaml: yaml.length, json: json.length, text: text.length },
      linksToTheSite: inside.length,
      ofThemPostsOfTheBlog: inside.filter((href) => href.startsWith('/blog/')).length,
      ofThemDocsAnchors: anchors.length,
      docsAnchors: anchors,
      linksToOtherSites: outside.length,
      otherSitesThatDidNotAnswer200: outsideAnswers.filter((line) => !line.startsWith('200 ')),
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
    const phoneOverflow = await small.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`[phone] the page is headed, the ${word(EMBEDS.length)} embeds draw and the page doesn’t scroll sideways`, phoneTop.h1 === TITLE && phone.length === EMBEDS.length && phone.every((e) => e.drawn) && phoneOverflow <= 0, {
      h1: phoneTop.h1,
      phone,
      phoneOverflow,
    });
    await shootWhole(small.page, join(HERE, 'post-phone.png'));
    check('[phone] the page loads with no console error and no request that fails (a favicon let off)', small.problems.length === 0, small.problems);
    small.stop();
    await small.page.close();

    // Open in Playground on the finished carton: the kit, the table and the three programs.
    const from = await visit(theme, DESKTOP, 'open in playground');
    await embeds(from.page);
    const opened = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(from.page, `document.querySelectorAll('mini-workspace')[${CARTON}].shadowRoot.querySelector('.playground-link').click(); return 1;`);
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
    /** The New Workspace page's card for a sample, once it has read the sample. */
    const cardOf = async (on: Page): Promise<Card> => {
      await poll(on, `const what = ${view}?.querySelector('.project-head .what')?.textContent; return what && what !== 'Reading…' ? 1 : null;`);
      return ev<Card>(
        on,
        `const root = ${view}; const text = (n) => (n?.textContent ?? '').replace(/\\s+/g, ' ').trim();
         return { name: root.querySelector('form input[type="text"], form input:not([type])')?.value ?? '(no name field)',
           what: text(root.querySelector('.project-head .what')),
           rows: [...root.querySelectorAll('.project-files li')].map((li) => '  '.repeat(Number(li.getAttribute('aria-level')) - 1) + [...li.querySelectorAll('code, .badge-main, .kind, .new, .note')].map(text).join(' ')) };`,
      );
    };
    let cartonCard: Card | null = null;
    try {
      const card = await cardOf(next);
      cartonCard = card;
      note('what the New Workspace page lists for the finished carton', card);
      const cardRow = (name: string): string => card.rows.find((row) => row.trim().split(' ')[0] === name) ?? `(no row for ${name})`;
      // The card may or may not give pathogen.json a row: the workspace writes that file
      // from the sample's list of programs. What the card shows is in the note above.
      check(
        'Open in Playground on the finished carton: the card lists the sample’s three programs, kit and table in their two folders, the kit as a module, the table as data, main.pathogen as the main and large.pathogen and section.pathogen as programs beside it',
        same(card.rows.map((row) => row.trim().split(' ')[0]).filter((name) => name !== PROJECT), ['data', 'board.yaml', 'parts', 'carton.pathogen', 'large.pathogen', 'main.pathogen', 'section.pathogen']) &&
          /\bdata\b/.test(cardRow('board.yaml').replace('board.yaml', '')) &&
          /\bmodule\b/.test(cardRow('carton.pathogen')) &&
          /\bmain\b/.test(cardRow('main.pathogen').replace('main.pathogen', '')) &&
          !/\b(module|main|data)\b/.test(cardRow('large.pathogen').replace('large.pathogen', '')) &&
          !/\b(module|main|data)\b/.test(cardRow('section.pathogen').replace('section.pathogen', '')) &&
          /in 2 folders/.test(card.what),
        card,
      );
      await ev(next, `${view}.querySelector('form').requestSubmit(); return 1;`);
      await poll<string>(next, `return /^\\/workspace\\/(?!new)/.test(location.pathname) ? location.pathname : null;`);
      await poll(next, `return ${store}.get('renderedFiles') ? 1 : null;`, 90_000);
      made = await ev<{ id: string; reader: string } | null>(next, `const id = ${store}.get('workspaceId'); return id ? { id, reader: (await import('/services/user-id.js')).getUserId() } : null;`);
      await pause(2500);
      await ev(next, `const t = __deep('#files-toggle'); if (t && t.getAttribute('aria-pressed') !== 'true') t.click(); return 1;`);
      await poll(next, `return __deep('file-tree')?.shadowRoot?.querySelector('[role="treeitem"][data-path="${TABLE}"]') ? 1 : null;`, 15_000);
      await pause(1000);
      const PREVIEW = `__deep('svg-preview-pane')?.shadowRoot?.querySelector('iframe')?.contentDocument`;
      // Whether a layer shows in the preview: its first element, and everything above it up
      // to the layers' own group, is displayed.
      const SHOWS = `(name) => {
        const el = doc.querySelector('#preview-layers [data-layer-name="' + name + '"]');
        if (!el) return false;
        for (let n = el; n && n.nodeType === 1 && n.id !== 'preview-layers'; n = n.parentNode) {
          const style = doc.defaultView.getComputedStyle(n);
          if (style.display === 'none' || style.visibility === 'hidden') return false;
        }
        return true;
      }`;
      /** The workspace's preview against a drawing on disk: the same paths and the same text. */
      const previewIs = (disk: string): Promise<{ same: boolean; layers: string[]; paths: string; pathsOnDisk: string; texts: string[] }> =>
        ev(
          next,
          `const print = ${PRINT};
           const want = JSON.parse(print(new DOMParser().parseFromString(${JSON.stringify(disk)}, 'image/svg+xml').documentElement));
           let got = { layers: [], paths: [], texts: [] };
           let same = false;
           for (let i = 0; i < 40 && !same; i++) {
             const layers = ${PREVIEW}?.getElementById('preview-layers');
             got = layers ? JSON.parse(print(layers)) : got;
             same = JSON.stringify(got.paths) === JSON.stringify(want.paths) && JSON.stringify(got.texts) === JSON.stringify(want.texts);
             if (!same) await new Promise((r) => setTimeout(r, 200));
           }
           return { same, layers: [...new Set(got.layers)], paths: got.paths.map((d) => d.length).join(','), pathsOnDisk: want.paths.map((d) => d.length).join(','), texts: [...new Set(got.texts)] };`,
        );
      const state = await ev<{ error: boolean; errorText: string; warnings: string[]; tree: { path: string | null; lock: boolean; badge: string }[]; texts: Record<string, string>; stored: string[]; entryPoints: unknown; program: string | null }>(
        next,
        `const panel = __deep('error-panel');
         const kept = ${made ? `await ${workspaces}.get(${JSON.stringify(made.id)}).catch((e) => ({ files: { ['(the API said: ' + String(e) + ')']: {} } }))` : '{}'};
         return { error: !!panel?.classList.contains('visible'), errorText: (panel?.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 300),
           warnings: (${store}.get('warnings') ?? []).map((w) => w.message ?? String(w)),
           tree: [...__deep('file-tree').shadowRoot.querySelectorAll('[role="treeitem"]')].map((el) => ({ path: el.getAttribute('data-path'), lock: !!el.querySelector('.lock'), badge: __flat(el.querySelector('.badge-main')) })),
           texts: ${store}.get('workspaceFiles') ?? {},
           stored: Object.keys(kept.files ?? {}),
           entryPoints: kept.entryPoints ?? null,
           program: ${store}.get('renderedFiles')?.program ?? null };`,
      );
      const drawn = await previewIs(mainDrawing);
      check(
        'its workspace opens with no error panel and no warning, on main.pathogen, and its preview draws the group notes (sheet, names) and the layers cut and crease, each line in its colour',
        !state.error && state.warnings.length === 0 && state.program === MAIN && same(drawn.layers, [`${GROUP} g `, 'sheet path none', 'names text ', `cut path ${COLOURS.cut}`, `crease path ${COLOURS.crease}`]),
        { error: state.error, errorText: state.errorText, warnings: state.warnings, program: state.program, layers: drawn.layers },
      );
      // The playground compiles the program itself: the same paths as the command line wrote.
      check('the workspace’s preview is the drawing compile:samples wrote for main.pathogen, path for path and word for word', drawn.same, drawn);
      const projectText = state.texts[PROJECT] ?? '';
      const projectPrograms = ((): unknown => {
        try {
          return (JSON.parse(projectText) as { entryPoints?: unknown }).entryPoints ?? null;
        } catch {
          return '(not JSON)';
        }
      })();
      check(
        `the workspace’s files are the sample’s three programs, kit and table, each to the letter, with a pathogen.json that lists ${PROGRAMS.join(', then ')}, and nothing else`,
        FILES.every((path) => state.texts[path] === read(`${FOLDER}/${path}`)) &&
          same(Object.keys(state.texts).filter((path) => path !== PROJECT).sort(), [...FILES].sort()) &&
          same(state.entryPoints ?? projectPrograms, PROGRAMS) &&
          (projectText === '' || same(projectPrograms, PROGRAMS)),
        { inTheEditor: Object.keys(state.texts), stored: state.stored, entryPoints: state.entryPoints, projectPrograms, differ: FILES.filter((path) => state.texts[path] !== read(`${FOLDER}/${path}`)) },
      );
      check(
        `the file tree lists what the post’s first screenshot is said to show, in that order: ${TREE.join(', ')}, with a lock beside ${PROJECT} alone`,
        same(
          state.tree.map((row) => row.path),
          TREE,
        ) && same(state.tree.filter((row) => row.lock).map((row) => row.path), [PROJECT]),
        state.tree,
      );
      await next.screenshot({ path: join(HERE, 'post-open-in-playground.png') });
      // pathogen.json, opened from the tree: what a reader who looks for the post's listing sees.
      const treeRow = (path: string): string => `__deep('file-tree').shadowRoot.querySelector('[role="treeitem"][data-path="${path}"]')`;
      const EDITOR = `__deep('code-editor-pane')`;
      await click(next, treeRow(PROJECT));
      await poll(next, `return ${EDITOR}?.activePath === ${JSON.stringify(PROJECT)} ? 1 : null;`, 10_000);
      await pause(500);
      const shownProject = await ev<{ active: string | null; text: string }>(next, `const pane = ${EDITOR}; return { active: pane?.activePath ?? null, text: pane?._editor?.state.doc.toString() ?? '' };`);
      const shownPrograms = ((): unknown => {
        try {
          return (JSON.parse(shownProject.text) as { entryPoints?: unknown }).entryPoints ?? null;
        } catch {
          return '(not JSON)';
        }
      })();
      check(`${PROJECT}, opened from the tree, lists the programs in the order the post’s listing has them: ${PROGRAMS.join(', ')}`, shownProject.active === PROJECT && same(shownPrograms, PROGRAMS), shownProject);
      note('the new workspace: its tree’s rows, the files the API holds for it, and its pathogen.json as the editor shows it', {
        tree: state.tree,
        stored: state.stored,
        entryPoints: state.entryPoints,
        projectFileInTheEditor: shownProject.text,
        theSameTextAsThePostsListing: shownProject.text === project,
      });
      await click(next, treeRow(MAIN));
      await poll(next, `return ${EDITOR}?.activePath === ${JSON.stringify(MAIN)} ? 1 : null;`, 10_000);
      await pause(500);

      // The program chip, beside the zoom controls, and its list.
      const CHIP = `__deep('program-chip')?.shadowRoot`;
      const rest = async (): Promise<void> => {
        // The pointer over the preview: its controls fade when the pointer is elsewhere.
        const at = await ev<number[]>(next, `return __box(__deep('svg-preview-pane'));`);
        await next.mouse.move((at[0] + at[2]) / 2, (at[1] + at[3]) / 2);
        await pause(500);
      };
      interface Chip {
        shown: boolean;
        name: string;
        box: number[];
        pill: number[];
      }
      const chipNow = (): Promise<Chip> =>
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
        picture: string;
        /** The words of the dot before a name, when a row has one. */
        dot?: string;
      }
      const plainRows = (list: ListRow[]): Omit<ListRow, 'dot'>[] => list.map(({ path, name, under, check: on, picture }) => ({ path, name, under, check: on, picture }));
      const openList = async (): Promise<{ head: string; rows: ListRow[] }> => {
        await rest();
        await click(next, `${CHIP}.querySelector('.pick')`);
        await poll(next, `const list = ${CHIP}.querySelector('.list'); return list && !list.hidden && ${CHIP}.querySelectorAll('.prow').length > 0 ? 1 : null;`, 8000);
        // Each row's small drawing, loaded.
        await poll(next, `return [...${CHIP}.querySelectorAll('.prow')].every((r) => { const img = r.querySelector('.tile img'); return img && img.complete && img.naturalWidth > 0; }) ? 1 : null;`, 20_000);
        return ev(
          next,
          `const root = ${CHIP};
           return { head: __flat(root.querySelector('.head')), rows: [...root.querySelectorAll('.prow')].map((r) => { const img = r.querySelector('.tile img'); return { path: r.dataset.path, name: __flat(r.querySelector('.nm')), under: __flat(r.querySelector('.p') ?? r.querySelector('.e')), check: !!r.querySelector('.chk'), picture: img && img.naturalWidth > 0 ? 'drawn' : 'none', ...(r.querySelector('.udot') ? { dot: r.querySelector('.udot').title } : {}) }; }) };`,
        );
      };
      await rest();
      const chip = await chipNow();
      const beside = chip.box.length === 4 && chip.pill.length === 4 && Math.min(chip.box[3], chip.pill[3]) > Math.max(chip.box[1], chip.pill[1]) && Math.min(Math.abs(chip.box[0] - chip.pill[2]), Math.abs(chip.pill[0] - chip.box[2])) <= 40;
      check(
        'with three programs the workspace shows a chip beside the preview’s zoom controls, as the post says, and it reads "main"',
        chip.shown && chip.name === 'main' && beside && PROGRAMS.length === 3 && /A workspace with more than one program shows a chip beside the preview's zoom controls/.test(told),
        chip,
      );
      const listed = await openList();
      const names = PROGRAMS.map((path) => path.replace(/\.pathogen$/, ''));
      check(
        `the chip’s list is headed "Programs ${PROGRAMS.length}" and has a row for each program, its name with its file under it and a small drawing, the check on main`,
        listed.head.replace(/\s+/g, '') === `Programs${PROGRAMS.length}` &&
          same(
            plainRows(listed.rows),
            PROGRAMS.map((path, at) => ({ path, name: names[at], under: path, check: path === MAIN, picture: 'drawn' })),
          ),
        listed,
      );
      await next.keyboard.press('Escape');
      await pause(300);

      // The Export dialog. The save dialog is the operating system's, which a headless
      // browser can't answer, so window.showSaveFilePicker is replaced with one that keeps
      // what the Download button writes. Everything before it is the dialog's own code.
      await ev(
        next,
        `window.__saved = [];
         window.showSaveFilePicker = async (opts) => ({
           createWritable: async () => ({
             write: async (blob) => { window.__saved.push({ name: opts.suggestedName, type: blob.type, text: await blob.text() }); },
             close: async () => {},
           }),
         });
         return 1;`,
      );
      const crumb = `__deep('app-breadcrumb').shadowRoot`;
      const modal = `__deep('export-modal')`;
      const M = `${modal}.shadowRoot`;
      const advanced = `${M}.querySelector('details.advanced-settings')`;
      const only = `${M}.querySelector('#svg-drawing-only')`;
      const precision = `${M}.querySelector('#export-precision')`;
      /** The breadcrumb's "More actions" menu, then Export; the event the menu sends if the menu isn't there. */
      const openExport = async (): Promise<string> => {
        const byMenu = (await click(next, `${crumb}.querySelector('.menu-btn')`, 8000)) && (await click(next, `${crumb}.querySelector('.menu-dropdown [data-action="export"]')`, 8000));
        if (!byMenu) await ev(next, `document.dispatchEvent(new Event('open-export')); return 1;`);
        await poll(next, `return ${modal}?.classList.contains('open') && ${M}.querySelector('.preview-area svg') ? 1 : null;`);
        await pause(600);
        return byMenu ? 'the breadcrumb’s "More actions" menu, then Export' : 'the open-export event';
      };
      const closeExport = async (): Promise<void> => {
        await click(next, `${M}.querySelector('.cancel-btn')`);
        await poll(next, `return !${modal}.classList.contains('open') ? 1 : null;`, 8000);
        await pause(300);
      };
      interface Dialog {
        title: string;
        format: string;
        formats: string[];
        legend: string | null;
        advancedOpen: boolean;
        advancedSummary: string;
        drawingOnly: boolean;
        drawingOnlyLabel: string;
        drawingOnlyInAdvanced: boolean;
        precision: string;
        precisionLabel: string;
        precisionOptions: string[];
        precisionInAdvanced: boolean;
        status: string;
      }
      const dialogNow = (): Promise<Dialog> =>
        ev(
          next,
          `const root = ${M}; const box = ${only}; const sel = ${precision}; const adv = ${advanced};
           return { title: __flat(root.querySelector('.form-header h2')),
             format: [...root.querySelectorAll('.format-toggle button')].filter((b) => b.classList.contains('active')).map(__flat).join(' | '),
             formats: [...root.querySelectorAll('.format-toggle button')].map(__flat),
             legend: root.querySelector('#include-legend')?.getAttribute('aria-checked') ?? null,
             advancedOpen: !!adv?.open,
             advancedSummary: __flat(adv?.querySelector('summary')),
             drawingOnly: !!box?.checked,
             drawingOnlyLabel: __flat(root.querySelector('label[for="svg-drawing-only"]')),
             drawingOnlyInAdvanced: !!box && !!adv && adv.contains(box),
             precision: sel ? sel.selectedOptions[0]?.textContent.trim() ?? '' : '(no such control)',
             precisionLabel: __flat(root.querySelector('label[for="export-precision"]')),
             precisionOptions: sel ? [...sel.options].map((o) => o.textContent.trim()) : [],
             precisionInAdvanced: !!sel && !!adv && adv.contains(sel),
             status: __flat(root.querySelector('.export-status')) };`,
        );
      const openAdvanced = async (): Promise<void> => {
        if (!(await ev<boolean>(next, `return !!${advanced}?.open;`))) await click(next, `${advanced}.querySelector('summary')`);
        await poll(next, `return ${advanced}?.open ? 1 : null;`, 8000);
        await pause(300);
      };
      /** Drawing only turned on or off with its own checkbox, the section opened first. */
      const setDrawingOnly = async (want: boolean): Promise<void> => {
        await openAdvanced();
        if ((await ev<boolean>(next, `return !!${only}?.checked;`)) !== want) await click(next, only);
        await poll(next, `return ${only}?.checked === ${want} ? 1 : null;`, 8000);
        await pause(400);
      };
      /** Precision chosen in its list by the words of an option. */
      const setPrecision = async (words: string): Promise<boolean> => {
        await openAdvanced();
        const done = await ev<boolean>(
          next,
          `const sel = ${precision}; const option = sel ? [...sel.options].find((o) => o.textContent.trim() === ${JSON.stringify(words)}) : null;
           if (!option) return false;
           sel.value = option.value; sel.dispatchEvent(new Event('change', { bubbles: true })); return true;`,
        );
        await pause(400);
        return done;
      };
      interface Exported {
        name: string;
        characters: number;
        text: string;
        broken: boolean;
        svg: Record<string, string>;
        /** Every element with a layer's name, as "tag name", a text layer's lines once. */
        layers: string[];
        /** The children of the <svg>, as "tag name" or tag#id. */
        children: string[];
        paths: Record<string, string>;
        strokes: Record<string, string>;
        rects: (Record<string, string> & { inLayer: string })[];
        texts: { words: string; inLayer: boolean }[];
        /** Every element under the <svg> that isn't a layer's, as tag#id. */
        others: string[];
        status: string;
      }
      const NOTHING: Exported = { name: '(nothing was written)', characters: 0, text: '', broken: true, svg: {}, layers: [], children: [], paths: {}, strokes: {}, rects: [], texts: [], others: [], status: '' };
      /** The Download button, pressed; the file it wrote, read. */
      const download = async (keep: string): Promise<Exported> => {
        const before = await ev<number>(next, `return (window.__saved ?? []).length;`);
        await click(next, `${M}.querySelector('.download-btn')`);
        await poll(next, `return (window.__saved ?? []).length > ${before} ? 1 : null;`, 60_000);
        await pause(300);
        const file =
          (await ev<Exported | null>(
            next,
            `const saved = (window.__saved ?? [])[${before}];
             const status = __flat(${M}.querySelector('.export-status'));
             if (!saved) return null;
             const doc = new DOMParser().parseFromString(saved.text, 'image/svg+xml');
             const attrs = (el) => Object.fromEntries([...el.attributes].map((a) => [a.name, a.value.length > 90 ? a.value.slice(0, 90) : a.value]));
             const named = [...doc.querySelectorAll('[data-layer-name]')];
             const layers = []; for (const el of named) { const one = el.tagName + ' ' + el.getAttribute('data-layer-name'); if (layers[layers.length - 1] !== one) layers.push(one); }
             return { name: saved.name, characters: saved.text.length, text: saved.text, broken: !!doc.querySelector('parsererror'), status,
               svg: attrs(doc.documentElement),
               layers,
               children: [...doc.documentElement.children].map((el) => el.hasAttribute('data-layer-name') ? el.tagName + ' ' + el.getAttribute('data-layer-name') : el.tagName + (el.id ? '#' + el.id : '')),
               paths: Object.fromEntries(named.filter((el) => el.tagName === 'path').map((el) => [el.getAttribute('data-layer-name'), el.getAttribute('d') ?? ''])),
               strokes: Object.fromEntries(named.filter((el) => el.tagName === 'path').map((el) => [el.getAttribute('data-layer-name'), el.getAttribute('stroke') ?? ''])),
               rects: [...doc.querySelectorAll('rect')].map((el) => ({ ...attrs(el), inLayer: String(!!el.closest('[data-layer-name]')) })),
               texts: [...doc.querySelectorAll('text')].map((el) => ({ words: [...el.querySelectorAll('tspan')].map((span) => span.textContent.trim()).join(' ') || el.textContent.trim(), inLayer: !!el.closest('[data-layer-name]') })),
               others: [...doc.documentElement.querySelectorAll('*')].filter((el) => !el.hasAttribute('data-layer-name')).map((el) => el.tagName + (el.id ? '#' + el.id : '')) };`,
          )) ?? { ...NOTHING, status: await ev<string>(next, `return __flat(${M}.querySelector('.export-status'));`).catch(() => '') };
        mkdirSync(SCRATCH, { recursive: true });
        if (file.text) writeFileSync(join(SCRATCH, keep), file.text);
        return file;
      };
      const brief = (file: Exported): Record<string, unknown> => ({ name: file.name, characters: file.characters, svg: file.svg, children: file.children, layers: file.layers, rects: file.rects, texts: file.texts.filter((line) => !line.inLayer), others: file.others, status: file.status });

      // 1. The ordinary export, as the dialog opens.
      const openedBy = await openExport();
      const dialog = await dialogNow();
      check(
        'the Export dialog opens on SVG; the formats it offers include SVG and PDF, and none is DXF, as "Still missing" says',
        dialog.format.startsWith('SVG') && dialog.formats.some((name) => /^SVG/.test(name)) && dialog.formats.some((name) => /^PDF/.test(name)) && dialog.formats.some((name) => /^PNG/.test(name)) && dialog.formats.length === 3 && !dialog.formats.some((name) => /DXF/i.test(name)) && /The drawing leaves as SVG, PDF or PNG\. There is no DXF/.test(told),
        { openedBy, dialog },
      );
      const ordinary = await download('verify-export.svg');
      const background = ordinary.rects.filter((rect) => rect.width === PAGE.main.width && rect.height === PAGE.main.height && !!rect.fill && rect.inLayer === 'false');
      const branding = ordinary.texts.filter((line) => line.words.includes(BRAND) && !line.inLayer);
      check(
        'an ordinary export is an SVG file that parses and holds, besides the drawing, a background rectangle the size of the page and one line of text, "Created in pathogen.studio", neither of them in a layer: the two things the post says an ordinary export adds',
        !ordinary.broken && ordinary.name.endsWith('.svg') && background.length === 1 && branding.length === 1 && /so are the background and the line of text an ordinary export adds/.test(told),
        brief(ordinary),
      );
      check(
        `the ordinary export gives the drawing’s size as plain numbers with no unit: width="${PAGE.main.width}" height="${PAGE.main.height}"`,
        ordinary.svg.width === PAGE.main.width && ordinary.svg.height === PAGE.main.height && /gives the drawing's size as plain numbers/.test(told),
        ordinary.svg,
      );

      // 2. Drawing only, with every layer showing: the group is in the file.
      await setDrawingOnly(true);
      const withOnly = await dialogNow();
      check(
        'the dialog has a checkbox named "Drawing only" under "Advanced Export Settings", as the post says',
        withOnly.drawingOnlyLabel === 'Drawing only' && withOnly.advancedSummary.toLowerCase() === 'advanced export settings' && withOnly.drawingOnlyInAdvanced && withOnly.drawingOnly && /\*\*Drawing only\*\* turned on, under "Advanced Export Settings"/.test(told),
        withOnly,
      );
      const everyLayer = await download('verify-export-drawing-only-every-layer.svg');
      check(
        `with Drawing only on and no layer hidden, the file holds the group ${GROUP} with sheet and names in it, then cut and crease, and nothing else`,
        !everyLayer.broken && same(everyLayer.children, [`g ${GROUP}`, 'path cut', 'path crease']) && same(everyLayer.layers, STRUCTURE) && everyLayer.others.length === 0 && !everyLayer.text.includes(BRAND),
        brief(everyLayer),
      );
      await closeExport();

      // 3. The inspector: its button, its rows, and the eye beside notes.
      const INSPECTOR = `__deep('inspector-panel')?.shadowRoot?.querySelector('layers-panel')?.shadowRoot`;
      await rest();
      const button = await ev<{ there: boolean; title: string; box: number[]; pane: number[]; open: boolean }>(
        next,
        `const pane = __deep('svg-preview-pane'); const btn = pane.shadowRoot.querySelector('#inspector-open-btn');
         return { there: !!btn, title: btn?.title ?? '', box: btn ? __box(btn) : [], pane: __box(pane), open: !!${store}.get('inspectorOpen') };`,
      );
      if (!button.open) await click(next, `__deep('svg-preview-pane').shadowRoot.querySelector('#inspector-open-btn')`);
      await poll(next, `return ${store}.get('inspectorOpen') && ${INSPECTOR}?.querySelectorAll('.layer-row').length >= ${LAYERS.length + 1} ? 1 : null;`, 15_000);
      await pause(900);
      interface Row {
        name: string;
        inGroup: boolean;
        kind: string;
        eye: string | null;
      }
      const rowsNow = (): Promise<Row[]> =>
        ev(next, `return [...(${INSPECTOR}?.querySelectorAll('.layer-row:not(.defs-row)') ?? [])].map((r) => ({ name: r.getAttribute('data-layer-name'), inGroup: r.classList.contains('group-child'), kind: __flat(r.querySelector('.type-badge')), eye: r.querySelector('.eye-btn')?.title ?? null }));`);
      const rows = await rowsNow();
      const nearCorner = button.box.length === 4 && button.pane[2] - button.box[2] <= 60 && button.box[1] - button.pane[1] <= 60 && button.box[0] > (button.pane[0] + button.pane[2]) / 2;
      check(
        `the preview’s inspector opens with the button at the preview’s top right corner and lists ${GROUP}, cut and crease, each with an eye, as the post says (sheet and names are listed under ${GROUP})`,
        button.there && nearCorner &&
          same(rows.filter((row) => !row.inGroup).map((row) => row.name), [GROUP, ...LAYERS]) &&
          same(rows.filter((row) => row.inGroup).map((row) => row.name), IN_GROUP) &&
          rows.every((row) => row.eye === 'Hide layer') &&
          /lists `notes`, `cut` and `crease`, each with an eye/.test(told),
        { button, wasOpenAlready: button.open, rows },
      );
      const eye = `${INSPECTOR}.querySelector('.layer-row[data-layer-name="${GROUP}"] .eye-btn')`;
      await click(next, eye);
      await poll(next, `return ${eye}?.title === 'Show layer' ? 1 : null;`, 10_000);
      await pause(500);
      const hidden = await ev<{ eye: string; group: string | null; showing: Record<string, boolean> }>(
        next,
        `const doc = ${PREVIEW}; const shows = ${SHOWS};
         return { eye: ${eye}?.title ?? '', group: doc.querySelector('#preview-layers [data-layer-name="${GROUP}"]')?.getAttribute('style') ?? null,
           showing: Object.fromEntries(${JSON.stringify([GROUP, ...IN_GROUP, ...LAYERS])}.map((name) => [name, shows(name)])) };`,
      );
      check(
        `closing the eye beside ${GROUP} takes the board and the names out of the preview and leaves cut and crease`,
        hidden.eye === 'Show layer' && same(hidden.showing, { [GROUP]: false, sheet: false, names: false, cut: true, crease: true }),
        hidden,
      );
      await next.screenshot({ path: join(SCRATCH, 'verify-notes-hidden.png') });

      // 4. The file for a machine: notes hidden, Drawing only on.
      await openExport();
      const kept = await dialogNow();
      await setDrawingOnly(true);
      const forMachine = await download('verify-export-drawing-only.svg');
      check(
        `with ${GROUP} hidden and Drawing only on, the file holds the cut and crease layers and nothing else: no ${GROUP} group, no board, no names, no background, no line of text`,
        !forMachine.broken &&
          same(forMachine.children, ['path cut', 'path crease']) &&
          same(forMachine.layers, ['path cut', 'path crease']) &&
          forMachine.others.length === 0 &&
          forMachine.rects.length === 0 &&
          forMachine.texts.length === 0 &&
          !forMachine.text.includes(BRAND) &&
          /The file then holds the `cut` and `crease` layers and nothing else/.test(told),
        brief(forMachine),
      );
      check(
        `in that file cut is one path in ${COLOURS.cut} and crease one path in ${COLOURS.crease}, each with the path data compile:samples wrote, on a page ${PAGE.main.width} by ${PAGE.main.height}`,
        same(forMachine.strokes, COLOURS) &&
          forMachine.paths.cut === attrOf(mainDrawing, 'cut', 'd') &&
          forMachine.paths.crease === attrOf(mainDrawing, 'crease', 'd') &&
          forMachine.svg.viewBox === `0 0 ${PAGE.main.width} ${PAGE.main.height}` &&
          forMachine.svg.width === PAGE.main.width &&
          forMachine.svg.height === PAGE.main.height,
        { strokes: forMachine.strokes, svg: forMachine.svg, cut: `${forMachine.paths.cut?.length} characters, ${attrOf(mainDrawing, 'cut', 'd').length} on disk`, crease: `${forMachine.paths.crease?.length} characters, ${attrOf(mainDrawing, 'crease', 'd').length} on disk` },
      );
      check(`before Precision is set, that file has the figure the post names, ${residue}`, forMachine.text.includes(residue), { has: forMachine.text.match(/\d+\.\d{10,}/g) ?? [] });

      // 5. Precision at 2 decimals, in the same section.
      const TWO = '2 decimals';
      const chosen = await setPrecision(TWO);
      const withPrecision = await dialogNow();
      const exact = await download('verify-export-drawing-only-2-decimals.svg');
      const decimals = Object.values(exact.paths).flatMap((d) => d.match(/-?\d+\.\d+/g) ?? []);
      const tokens = Object.values(exact.paths).flatMap((d) => d.split(/[\s,]+|(?=[A-Za-z])|(?<=[A-Za-z])/));
      check(
        `"Precision" is in the same section, with "${TWO}" among its choices; with that chosen the file has no ${residue}: it has ${trimmed}, as the post says, and no number in its path data keeps more than two decimals`,
        chosen &&
          withPrecision.precisionLabel === 'Precision' &&
          withPrecision.precisionInAdvanced &&
          withPrecision.precision === TWO &&
          !exact.broken &&
          !exact.text.includes(residue) &&
          tokens.includes(trimmed) &&
          decimals.length > 0 &&
          decimals.every((value) => value.split('.')[1].length <= 2) &&
          /set \*\*Precision\*\* to 2 decimals/.test(told),
        { chosen, precision: withPrecision.precision, options: withPrecision.precisionOptions, inAdvanced: withPrecision.precisionInAdvanced, hasTheLongFigure: exact.text.includes(residue), hasTheShortOne: tokens.includes(trimmed), longest: decimals.sort((a, b) => b.split('.')[1].length - a.split('.')[1].length).slice(0, 5), characters: exact.characters },
      );
      check(
        'with Precision at 2 decimals the file is still the cut and crease layers and nothing else, on the same page',
        same(exact.children, ['path cut', 'path crease']) && exact.others.length === 0 && exact.svg.viewBox === forMachine.svg.viewBox && same(exact.strokes, COLOURS),
        brief(exact),
      );
      await closeExport();

      // 6. The second program: chosen with the chip, drawn, and exported.
      await rest();
      await click(next, `${CHIP}.querySelector('.pick')`);
      await poll(next, `const list = ${CHIP}.querySelector('.list'); return list && !list.hidden && ${CHIP}.querySelector('.prow[data-path="${LARGE}"] .show') ? 1 : null;`, 8000);
      await click(next, `${CHIP}.querySelector('.prow[data-path="${LARGE}"] .show')`);
      await poll(next, `return ${store}.get('renderedFiles')?.program === ${JSON.stringify(LARGE)} ? 1 : null;`, 60_000);
      await poll(next, `return ${store}.get('compilationStatus') === 'idle' ? 1 : null;`, 60_000);
      // Choosing a row shuts the list; if it's still open, it's shut from the keyboard.
      if (await ev<boolean>(next, `const list = ${CHIP}.querySelector('.list'); return !!list && !list.hidden;`)) await next.keyboard.press('Escape');
      await pause(800);
      const largeDrawn = await previewIs(largeDrawing);
      const chipLarge = await chipNow();
      const listedLarge = await openList();
      await next.screenshot({ path: join(SCRATCH, 'verify-large-chosen.png') });
      await next.keyboard.press('Escape');
      await pause(300);
      check(
        'choosing large in the chip’s list redraws the preview: it is the drawing compile:samples wrote for large.pathogen, path for path and word for word, the chip reads "large", and the list’s check is on large',
        largeDrawn.same && chipLarge.name === 'large' && same(listedLarge.rows.map((row) => row.check), PROGRAMS.map((path) => path === LARGE)) && /the chip's list chooses which one the preview draws/.test(told),
        { largeDrawn, chip: chipLarge, list: listedLarge },
      );
      note('the chip’s list with large chosen and main.pathogen in the editor (the third screenshot’s state): a row with a dot has its words here', listedLarge);
      const showingNow = await ev<Record<string, boolean>>(
        next,
        `const doc = ${PREVIEW}; const shows = ${SHOWS};
         return Object.fromEntries(${JSON.stringify([GROUP, ...IN_GROUP, ...LAYERS])}.map((name) => [name, shows(name)]));`,
      );
      await openExport();
      const forLarge = await dialogNow();
      // The dialog as it opens for the second program is recorded; then Precision is put
      // back to "Match workspace" if it isn't, so the path data can be compared to the letter.
      check(
        'the dialog opened again, for the second program, has Precision back at "Match workspace" and Drawing only still on, as the post says ("Set it at each export: unlike Drawing only, it isn’t kept for the next one")',
        forLarge.precision.startsWith('Match workspace') && forLarge.drawingOnly === true && /Set it at each export: unlike Drawing only, it isn't kept for the next one/.test(told),
        forLarge,
      );
      if (forLarge.precision !== 'Match workspace') await setPrecision('Match workspace');
      const second = await download('verify-export-large.svg');
      // A workspace with more than one program names each file <slug>--<program>
      // (docs/exporting.md "The file's name"). The slug is the one in this workspace's
      // address; the post gives the names for a workspace called Cartons.
      const slugNow = /^\/workspace\/([^/]+?)--/.exec(new URL(next.url()).pathname)?.[1] ?? null;
      check(
        'each program’s file is named for its program, <the workspace’s slug>--main.svg and --large.svg, as the post says of a workspace called Cartons',
        slugNow !== null &&
          forMachine.name === `${slugNow}--main.svg` &&
          second.name === `${slugNow}--large.svg` &&
          /each file is named for its program: in a workspace called Cartons, `cartons--main\.svg` and `cartons--large\.svg`/.test(told),
        { slug: slugNow, main: forMachine.name, large: second.name },
      );
      check(
        `Export takes the program shown: with large chosen the file’s page is ${PAGE.large.width} by ${PAGE.large.height} and its cut and crease are the path data compile:samples wrote for large.pathogen`,
        !second.broken &&
          second.svg.viewBox === `0 0 ${PAGE.large.width} ${PAGE.large.height}` &&
          second.svg.width === PAGE.large.width &&
          second.svg.height === PAGE.large.height &&
          second.paths.cut === attrOf(largeDrawing, 'cut', 'd') &&
          second.paths.crease === attrOf(largeDrawing, 'crease', 'd') &&
          /Export takes the program shown, so two cartons are two exports/.test(told),
        { dialog: forLarge, file: brief(second) },
      );
      await closeExport();
      note('the Export dialog and its files', {
        openedBy,
        asItOpens: dialog,
        whenOpenedAgainWithNotesHidden: kept,
        whenOpenedForLarge: forLarge,
        layersShowingInThePreviewWithLargeChosen: showingNow,
        files: {
          ordinary: { ...brief(ordinary), keptAt: 'tmp/b6/verify-export.svg' },
          drawingOnlyEveryLayer: { ...brief(everyLayer), keptAt: 'tmp/b6/verify-export-drawing-only-every-layer.svg' },
          drawingOnlyNotesHidden: { ...brief(forMachine), keptAt: 'tmp/b6/verify-export-drawing-only.svg' },
          twoDecimals: { ...brief(exact), keptAt: 'tmp/b6/verify-export-drawing-only-2-decimals.svg' },
          large: { ...brief(second), keptAt: 'tmp/b6/verify-export-large.svg' },
        },
      });
      await next.screenshot({ path: join(HERE, 'post-workspace-large.png') });

      // 7. The third program: chosen with the chip, drawn, and exported. The eye beside the
      //    cartons' notes group is still shut, and Drawing only is still on.
      await rest();
      await click(next, `${CHIP}.querySelector('.pick')`);
      await poll(next, `const list = ${CHIP}.querySelector('.list'); return list && !list.hidden && ${CHIP}.querySelector('.prow[data-path="${SECTION}"] .show') ? 1 : null;`, 8000);
      await click(next, `${CHIP}.querySelector('.prow[data-path="${SECTION}"] .show')`);
      await poll(next, `return ${store}.get('renderedFiles')?.program === ${JSON.stringify(SECTION)} ? 1 : null;`, 60_000);
      await poll(next, `return ${store}.get('compilationStatus') === 'idle' ? 1 : null;`, 60_000);
      if (await ev<boolean>(next, `const list = ${CHIP}.querySelector('.list'); return !!list && !list.hidden;`)) await next.keyboard.press('Escape');
      await pause(800);
      const sectionDrawn = await previewIs(sectionDrawing);
      const chipSection = await chipNow();
      const listedSection = await openList();
      await next.keyboard.press('Escape');
      await pause(300);
      // The section's text layer is `words`, named apart from the cartons' `notes` group:
      // hiding `notes` (as the post tells a reader to, before exporting) keeps it showing.
      const SECTION_LAYERS = ['paper', 'boards', 'wall', 'under', 'crease', 'asked', 'words'];
      const sectionState = await ev<{ error: boolean; errorText: string; warnings: string[]; program: string | null; showing: Record<string, boolean> }>(
        next,
        `const panel = __deep('error-panel'); const doc = ${PREVIEW}; const shows = ${SHOWS};
         return { error: !!panel?.classList.contains('visible'), errorText: (panel?.textContent ?? '').replace(/\\s+/g, ' ').trim().slice(0, 300),
           warnings: (${store}.get('warnings') ?? []).map((w) => w.message ?? String(w)),
           program: ${store}.get('renderedFiles')?.program ?? null,
           showing: Object.fromEntries(${JSON.stringify(SECTION_LAYERS)}.map((name) => [name, shows(name)])) };`,
      );
      check(
        'choosing section in the chip’s list redraws the preview: it is the drawing compile:samples wrote for section.pathogen, path for path and word for word, with no error panel and no warning, the chip reads "section", and the list’s check is on section alone',
        sectionDrawn.same && !sectionState.error && sectionState.warnings.length === 0 && sectionState.program === SECTION && chipSection.name === 'section' && same(listedSection.rows.map((row) => row.check), PROGRAMS.map((path) => path === SECTION)),
        { sectionDrawn, state: sectionState, chip: chipSection, list: listedSection },
      );
      check(
        `the workspace’s preview of the section draws the paper, the group boards with wall and under in it, then crease in ${SECTION_COLOURS.crease}, asked in ${SECTION_COLOURS.asked} and the text words`,
        same(sectionDrawn.layers, ['paper path none', 'boards g ', `wall path ${attrOf(sectionDrawing, 'wall', 'stroke')}`, `under path ${attrOf(sectionDrawing, 'under', 'stroke')}`, `crease path ${SECTION_COLOURS.crease}`, `asked path ${SECTION_COLOURS.asked}`, 'words text ']),
        sectionDrawn.layers,
      );
      // The section's lettering is a layer named notes, and the cartons' group of that name
      // was hidden with its eye above. Whether the section's lettering shows now is neither
      // right nor wrong by the post's words: it is recorded for whoever reads the post.
      const sectionRows = await rowsNow();
      note('with section chosen after the eye beside the cartons’ notes group was shut: which of the section’s layers show in the preview, and the inspector’s rows', { showing: sectionState.showing, inspector: sectionRows });
      await openExport();
      const forSection = await dialogNow();
      if (!forSection.precision.startsWith('Match workspace')) await setPrecision('Match workspace');
      const third = await download('verify-export-section.svg');
      const SECTION_PATHS = ['wall', 'under', 'crease', 'asked'];
      check(
        `Export takes the program shown here too: with section chosen the file is named <the workspace’s slug>--section.svg, its page is ${PAGE.section.width} by ${PAGE.section.height}, and its wall, under, crease and asked are the path data compile:samples wrote for section.pathogen`,
        !third.broken &&
          slugNow !== null &&
          third.name === `${slugNow}--section.svg` &&
          third.svg.viewBox === `0 0 ${PAGE.section.width} ${PAGE.section.height}` &&
          third.svg.width === PAGE.section.width &&
          third.svg.height === PAGE.section.height &&
          SECTION_PATHS.every((layer) => third.paths[layer] === attrOf(sectionDrawing, layer, 'd')),
        { dialog: forSection, file: brief(third), paths: Object.fromEntries(SECTION_PATHS.map((layer) => [layer, { inTheFile: third.paths[layer] ?? '(none)', onDisk: attrOf(sectionDrawing, layer, 'd') }])) },
      );
      await closeExport();
      note('the Export dialog as it opens for the section, and the section’s file', { whenOpenedForSection: forSection, file: { ...brief(third), keptAt: 'tmp/b6/verify-export-section.svg' } });
      await next.screenshot({ path: join(HERE, 'post-workspace-section.png') });
    } catch (error) {
      check('the workspace’s steps ran to their end', false, String((error as Error).stack ?? error).slice(0, 1200));
      mkdirSync(SCRATCH, { recursive: true });
      await next.screenshot({ path: join(SCRATCH, 'verify-failed.png') }).catch(() => undefined);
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
        check('the workspace this check made is deleted again', false, 'no workspace was made, or its id was never read: look for one named after the post');
      }
      await next.close().catch(() => undefined);
    }

    // Open in Playground on the section's embed: the same project is offered, so its card
    // is the finished carton's card. No workspace is made from it here.
    const openedAgain = browser.waitForTarget((t) => t.url().includes('/workspace/new?import='), { timeout: 20_000 });
    await ev(from.page, `document.querySelectorAll('mini-workspace')[${CHECK}].shadowRoot.querySelector('.playground-link').click(); return 1;`);
    const again = await (await openedAgain.catch(() => null))?.page();
    if (!again) {
      check('Open in Playground on the section’s embed offers the same project as on the finished carton’s: the same card, row for row', false, 'no New Workspace page opened');
    } else {
      again.on('pageerror', (e) => errors.push(`new workspace, from the section: ${String(e)}`));
      again.on('dialog', (d) => void d.accept());
      await again.setViewport(DESKTOP);
      const sectionCard = await cardOf(again).catch((error) => ({ name: '(the card was never read)', what: String(error), rows: [] as string[] }));
      check(
        'Open in Playground on the section’s embed offers the same project as on the finished carton’s: the same card, row for row',
        cartonCard !== null && sectionCard.rows.length > 0 && same(sectionCard.rows, cartonCard.rows) && sectionCard.what === cartonCard.what,
        { fromTheSection: sectionCard, fromTheCarton: cartonCard },
      );
      note('what the New Workspace page lists when it is opened from the section’s embed (the row badged main is the program the new workspace opens on)', sectionCard);
      await again.close().catch(() => undefined);
    }
    from.stop();
    await from.page.close();
  }
}

await browser.close();
check('no page errors', errors.length === 0, errors);
writeFileSync(join(HERE, 'verify-post-results.json'), `${JSON.stringify([...results, ...notes], null, 2)}\n`);
console.log(`\n${results.length - failures} of ${results.length} checks pass`);
if (failures > 0) process.exitCode = 1;
