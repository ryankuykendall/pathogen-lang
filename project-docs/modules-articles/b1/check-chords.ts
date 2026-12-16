// "One Chord Box, Twelve Keys": the chord shapes and tunings, checked by arithmetic.
//
//   npx tsx project-docs/modules-articles/b1/check-chords.ts
//
// The shapes are common knowledge and written by us, so there is no source to copy them
// from. What can be checked is what they sound: a chord is right when the notes its
// strings sound are the notes of the chord it is named for, and nothing else.
//
//   a major chord   its root, the note 4 above, the note 7 above
//   a minor chord   its root, the note 3 above, the note 7 above
//   a power chord   its root and the note 7 above ("5": a root and a fifth)
//
// The tunings are from Wikipedia, read 2026-12-15:
//   guitar    E2 A2 D3 G3 B3 E4   https://en.wikipedia.org/wiki/Standard_tuning
//   ukulele   G4 C4 E4 A4         https://en.wikipedia.org/wiki/Ukulele
//   drop D    D2 A2 D3 G3 B3 E4   https://en.wikipedia.org/wiki/Drop_D_tuning
//
// Also read there, and said in the post: a barre chord's shape moves up and down the
// neck (the E shape one fret up is F, 133211), https://en.wikipedia.org/wiki/Barre_chord;
// a power chord is a root and a fifth, written "C5", and in drop D is one finger across
// the low strings, https://en.wikipedia.org/wiki/Power_chord.
//
// It checks, for every sample of the post:
//   1. tunings.yaml holds those notes, as numbers where C is 0;
//   2. each open shape sounds its chord, and has a finger wherever a fret is pressed;
//   3. each movable shape sounds its chord at every fret from 1 to 12, when its open
//      strings are barred, and is named as the kit names it;
//   4. the lists written in the two programs that hold their own match the tables.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const POST = join('website', 'blog', 'samples', 'post64');
const NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const KINDS: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], '5': [0, 7] };

const TUNINGS: Record<string, string> = {
  guitar: 'E A D G B E',
  dropD: 'D A D G B E',
  ukulele: 'G C E A',
};

interface Shape {
  title?: string;
  tuning?: string;
  frets: (number | null)[];
  fingers: number[];
  root: number;
  suffix: string;
}

let failed = 0;
const check = (ok: boolean, what: string): void => {
  if (!ok) failed += 1;
  console.log(`${ok ? '  ok  ' : '  FAIL'}  ${what}`);
};
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The notes a shape sounds with its barre at `barre` (0: none), and its name. */
function sounded(shape: Shape, tuning: number[], barre: number): { notes: number[]; name: string } {
  const notes = shape.frets.flatMap((fret, string) => (fret === null ? [] : [(tuning[string] + fret + barre) % 12]));
  // `root` is the string's number as players count it: 1 is the last in the lists.
  const at = shape.frets.length - shape.root;
  const root = (tuning[at] + (shape.frets[at] ?? 0) + barre) % 12;
  return { notes, name: `${NAMES[root]}${shape.suffix}` };
}

/** True when the notes are exactly the chord's: every one in it, and each of its notes sounded. */
function isChord(notes: number[], name: string, suffix: string): boolean {
  const root = NAMES.indexOf(name.slice(0, name.length - suffix.length));
  const wanted = KINDS[suffix].map((step) => (root + step) % 12);
  return notes.every((note) => wanted.includes(note)) && wanted.every((note) => notes.includes(note));
}

// 1. The tunings.
const yaml = readFileSync(join(POST, '03-twelve-keys', 'data', 'tunings.yaml'), 'utf8');
const tunings: Record<string, number[]> = {};
for (const [, key, list] of yaml.matchAll(/^(\w+):\n(?:.*\n)*?\s+strings: \[([^\]]+)\]/gm)) {
  tunings[key] = list.split(',').map((item) => Number(item.trim()));
}
console.log('tunings.yaml');
for (const [key, letters] of Object.entries(TUNINGS)) {
  const wanted = letters.split(' ').map((letter) => LETTER[letter]);
  check(same(tunings[key], wanted), `${key}: ${letters} is ${JSON.stringify(wanted)}`);
}

// 2 and 3. The shapes.
const chordsPath = join(POST, '03-twelve-keys', 'data', 'chords.json');
const chords = JSON.parse(readFileSync(chordsPath, 'utf8')) as { open: Shape[]; movable: Record<string, Shape> };
const OPEN_NAMES = ['C', 'G', 'D', 'Am', 'E'];

console.log('chords.json, open');
chords.open.forEach((shape, index) => {
  const { notes, name } = sounded(shape, tunings.guitar, 0);
  check(name === OPEN_NAMES[index] && isChord(notes, name, shape.suffix), `${name}: sounds ${notes.map((n) => NAMES[n]).join(' ')}`);
  const fingersFit = shape.frets.every((fret, string) => (fret !== null && fret > 0) === shape.fingers[string] > 0);
  check(fingersFit, `${name}: a finger on each pressed string and on no other`);
});

console.log('chords.json, movable');
const FIRST: Record<string, string> = { major: 'F', minor: 'Fm', power: 'Eb5', ukulele: 'Bb' };
for (const [key, shape] of Object.entries(chords.movable)) {
  const tuning = tunings[shape.tuning ?? ''];
  check(tuning !== undefined && tuning.length === shape.frets.length, `${key}: its tuning, ${shape.tuning}, has its ${shape.frets.length} strings`);
  if (!tuning) continue;
  const names: string[] = [];
  let all = true;
  for (let barre = 1; barre <= 12; barre += 1) {
    const { notes, name } = sounded(shape, tuning, barre);
    names.push(name);
    if (!isChord(notes, name, shape.suffix)) all = false;
  }
  check(all, `${key}: sounds its chord at every fret: ${names.join(' ')}`);
  check(names[0] === FIRST[key], `${key}: at fret 1 it is ${FIRST[key]}`);
  check(new Set(names).size === 12, `${key}: twelve different chords`);
  const fingersFit = shape.frets.every((fret, string) => (fret !== null && fret > 0) === shape.fingers[string] > 0);
  check(fingersFit, `${key}: a finger on each pressed string and on no other`);
}

// 4. The copies.
console.log('the other samples');
check(same(JSON.parse(readFileSync(join(POST, '02-chords', 'data', 'chords.json'), 'utf8')), chords), '02-chords has the same table');
const listIn = (text: string, name: string): unknown => {
  const found = new RegExp(`${name}[:=]? *=? *\\[([^\\]]*)\\]`).exec(text);
  return found ? JSON.parse(`[${found[1].replace(/,\s*$/, '')}]`) : undefined;
};
const box = readFileSync(join(POST, '01-box', 'main.pathogen'), 'utf8');
check(same(listIn(box, 'frets'), chords.open[0].frets), "01-box: the chord's frets are the table's C");
check(same(listIn(box, 'fingers'), chords.open[0].fingers), "01-box: the chord's fingers are the table's C");
check(same(listIn(box, 'let tuning'), tunings.guitar), '01-box: its tuning is the guitar');
const five = readFileSync(join(POST, '02-chords', 'main.pathogen'), 'utf8');
check(same(listIn(five, 'let tuning'), tunings.guitar), '02-chords: its tuning is the guitar');

console.log(failed === 0 ? '\nAll checks pass.' : `\n${failed} check(s) FAILED.`);
process.exit(failed === 0 ? 0 : 1);
