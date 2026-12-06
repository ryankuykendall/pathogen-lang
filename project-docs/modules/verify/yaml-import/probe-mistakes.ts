// YAML import: which error the `yaml` library gives for each mistake a person
// writing YAML by hand is likely to make, and where it places it (note 134).
// The docs draft's message table maps these codes to our own words.
//
//   npx tsx project-docs/modules/verify/yaml-import/probe-mistakes.ts
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { LineCounter, parseAllDocuments } from 'yaml';

const here = dirname(fileURLToPath(import.meta.url));
const OPTIONS = { version: '1.2', merge: true, stringKeys: true, uniqueKeys: true, logLevel: 'silent' } as const;

const MISTAKES: [string, string][] = [
  ['a tab for indentation', 'gear:\n\tradius: 4\n'],
  ['an item indented less than the one before', 'gear:\n  radius: 4\n teeth: 8\n'],
  ['an item indented more than the one before', 'gear:\n  radius: 4\n    teeth: 8\n'],
  ['a key written twice', 'radius: 4\nteeth: 8\nradius: 5\n'],
  ['a double quote never closed', 'title: "Gears\nwidth: 2\n'],
  ['a single quote never closed', "title: 'Gears\nwidth: 2\n"],
  ['a colon and space inside plain text', 'title: Gears: a study\n'],
  ['text after a closing quote', 'title: "Gears" and more\n'],
  ['no space after the colon', 'gear:\n  radius:4\n  teeth: 8\n'],
  ['a list never closed', 'sizes: [1, 2, 3\nwidth: 2\n'],
  ['a mapping never closed', 'gear: { radius: 4, teeth: 8\nwidth: 2\n'],
  ['a closing bracket too many', 'sizes: [1, 2]]\n'],
  ['an escape that is not one', 'path: "C:\\data"\n'],
  ['a key over 1,024 characters', `${'k'.repeat(1100)}: 1\n`],
  ['a list as a key', '? [1, 2]\n: pair\n'],
  ['a mapping as a key', '{ a: 1 }: pair\n'],
  ['two anchors on one value', 'a: &x &y 1\n'],
  ['an alias with an anchor', 'a: &x 1\nb: &y *x\n'],
  ['a custom tag', 'a: !Ref thing\n'],
  ['a YAML 1.1 directive', '%YAML 1.1\n---\nflag: yes\nmode: 0755\n'],
  ['a directive Pathogen does not know', '%FOO bar\n---\na: 1\n'],
  ['a value starting with @', 'handle: @gears\n'],
  ['a value starting with a backtick', 'cmd: `run`\n'],
  ['a key spread over two lines', 'long\nkey: 1\n'],
  ['a list item and a key at one level', 'items:\n- a\nb: 1\n'],
  ['a mapping on the line of its key', 'a: b: c\n'],
  ['a dash with no space', 'sizes:\n  -1\n  -2\n'],
  ['a comment with no space before it', 'colour: red#comment\nwidth: 2 #comment\n'],
  ['a document end then more', 'a: 1\n...\nb: 2\n'],
  ['two documents', 'a: 1\n---\nb: 2\n'],
  ['a byte order mark at the start', `${String.fromCharCode(0xfeff)}a: 1\n`],
  ['Windows line ends', 'a: 1\r\nb: [2, 3]\r\n'],
];

const rows: Record<string, unknown>[] = [];
for (const [name, text] of MISTAKES) {
  const lineCounter = new LineCounter();
  const docs = [...parseAllDocuments(text, { ...OPTIONS, lineCounter })];
  const found = docs.flatMap((doc) =>
    [...doc.errors.map((e) => ['error', e] as const), ...doc.warnings.map((e) => ['warning', e] as const)].map(
      ([kind, e]) => {
        const at = lineCounter.linePos(e.pos[0]);
        return `${kind} ${e.code} at ${at.line}:${at.col}: ${e.message.split('\n')[0]}`;
      },
    ),
  );
  let value = '';
  if (found.length === 0) {
    try {
      value = JSON.stringify(docs.map((d) => d.toJS()));
    } catch (e) {
      value = `toJS threw: ${(e as Error).message}`;
    }
  }
  const row = { mistake: name, documents: docs.length, said: found, ...(value ? { readAs: value } : {}) };
  rows.push(row);
  console.log(`${name}\n    ${found.length > 0 ? found.join('\n    ') : `no error: ${docs.length} document(s), ${value}`}`);
}
writeFileSync(join(here, 'probe-mistakes-results.json'), `${JSON.stringify({ ran: new Date().toISOString(), rows }, null, 2)}\n`);
