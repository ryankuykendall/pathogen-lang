/**
 * Phase 3b, step 5b: in VS Code, an open data file's tab stands for its file
 * only with unsaved edits (packages/vscode-pathogen/src/data-files.ts
 * openTabText; docs/data-import.md "In each tool": "Data files work as in the
 * CLI").
 *
 * VS Code shows a file that isn't UTF-8 anyway: with a replacement character
 * for each byte it can't read, or in an encoding it guessed. The CLI refuses
 * that file, with the Excel advice for a CSV. Before this step, opening the
 * file in a tab sent its decoded text to the language server and the preview,
 * so the error went away while the tab was open (note 96). Now a tab with
 * nothing unsaved leaves the file on disk to count; typing in it still
 * counts, as before.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { document, fake, Uri } from './fakes/vscode';
import { sendDataFiles } from '../packages/vscode-pathogen/src/data-file-texts';
import { openTabText } from '../packages/vscode-pathogen/src/data-files';

import type { Disposable, FakeDocument } from './fakes/vscode';
import type { DataFileText } from '../packages/vscode-pathogen/src/data-file-texts';

const REPLACEMENT = String.fromCharCode(0xfffd);
/** How VS Code shows Excel's plain "CSV" of Tromsø when it reads the file as UTF-8. */
const SHOWN = `name,x\nTroms${REPLACEMENT},75\n`;

describe('openTabText', () => {
  it("a data file's tab counts only with unsaved edits; a .pathogen tab always", () => {
    const csv = document('/p/data/cities.csv', SHOWN, 'csv');
    expect(openTabText(csv)).toBeUndefined();
    csv.isDirty = true;
    expect(openTabText(csv)).toBe(SHOWN);
    for (const file of ['/p/data/gears.json', '/p/data/cities.tsv', '/p/data/LOUD.CSV', '/p/map.geojson']) {
      expect([file, openTabText(document(file, '[]', 'json'))]).toEqual([file, undefined]);
    }
    // pathogen.json is the project's file, never data: as a .pathogen tab, it counts.
    expect(openTabText(document('/p/pathogen.json', '{}', 'json'))).toBe('{}');
    expect(openTabText(document('/p/main.pathogen', 'M 0 0'))).toBe('M 0 0');
  });
});

describe("the extension's sends to the language server (sendDataFiles)", () => {
  let sent: DataFileText[] = [];
  let subscriptions: Disposable[] = [];

  beforeEach(() => {
    vi.useFakeTimers();
    fake.reset();
    sent = [];
    subscriptions = [];
  });

  afterEach(() => {
    for (const s of subscriptions) s.dispose();
    vi.useRealTimers();
  });

  const start = (): void => sendDataFiles(subscriptions, (params) => sent.push(params));
  /** Typing in the tab, as VS Code reports it. */
  const edit = (doc: FakeDocument, text: string): void => {
    Object.assign(doc, { text, isDirty: true });
    fake.textChanged.fire({ document: doc });
  };
  /** A save: the dirty state changes, then the save itself. */
  const save = (doc: FakeDocument): void => {
    Object.assign(doc, { isDirty: false });
    fake.textChanged.fire({ document: doc });
    fake.documentSaved.fire(doc);
  };

  it('a data file open with nothing unsaved is never sent, at start or when opened: the disk counts', () => {
    const csv = document('/p/data/cities.csv', SHOWN, 'csv');
    fake.documents.push(csv);
    start();
    const json = document('/p/data/gears.json', '[]', 'json');
    fake.documents.push(json);
    fake.documentOpened.fire(json);
    fake.documentClosed.fire(csv);
    vi.advanceTimersByTime(5000);
    expect(sent).toEqual([]);
  });

  it('an edit is sent after a pause; a save takes it back, once; an edit after that is sent again', () => {
    const csv = document('/p/data/cities.csv', 'name,x\nOslo,60\n', 'csv');
    fake.documents.push(csv);
    start();
    edit(csv, 'name,x\nOslo,60\nBergen,25\n');
    vi.advanceTimersByTime(149);
    expect(sent).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(sent).toEqual([{ uri: csv.uri.toString(), text: 'name,x\nOslo,60\nBergen,25\n' }]);
    // VS Code fires both a change (the dirty state) and a save: one take-back.
    save(csv);
    expect(sent.slice(1)).toEqual([{ uri: csv.uri.toString(), text: null }]);
    edit(csv, 'name,x\n');
    vi.advanceTimersByTime(150);
    expect(sent.slice(2)).toEqual([{ uri: csv.uri.toString(), text: 'name,x\n' }]);
  });

  it('saved during the pause: nothing is sent, and nothing taken back that was never sent', () => {
    const csv = document('/p/data/cities.csv', 'name,x\n', 'csv');
    fake.documents.push(csv);
    start();
    edit(csv, 'name,x\nOslo,60\n');
    vi.advanceTimersByTime(100);
    save(csv);
    vi.advanceTimersByTime(5000);
    expect(sent).toEqual([]);
  });

  it('closed with unsaved edits (Don’t Save): taken back, so the disk counts again', () => {
    const csv = document('/p/data/cities.csv', 'name,x\n', 'csv');
    fake.documents.push(csv);
    start();
    edit(csv, 'name,x\nOslo,60\n');
    vi.advanceTimersByTime(150);
    fake.documentClosed.fire(csv);
    expect(sent.map((s) => s.text)).toEqual(['name,x\nOslo,60\n', null]);
  });

  it('closed while its text waits to be sent: nothing is sent; reopened with nothing unsaved: still nothing (code review)', () => {
    const csv = document('/p/data/cities.csv', 'name,x\n', 'csv');
    fake.documents.push(csv);
    start();
    edit(csv, 'name,x\nOslo,60\n');
    vi.advanceTimersByTime(100);
    Object.assign(csv, { text: 'name,x\n', isDirty: false });
    fake.documentClosed.fire(csv);
    fake.documentOpened.fire(csv);
    vi.advanceTimersByTime(5000);
    expect(sent).toEqual([]);
  });

  it('undo back to the saved text: the tab is clean again, and taken back', () => {
    const csv = document('/p/data/cities.csv', 'name,x\n', 'csv');
    fake.documents.push(csv);
    start();
    edit(csv, 'name,x\nOslo,60\n');
    vi.advanceTimersByTime(150);
    csv.text = 'name,x\n';
    csv.isDirty = false;
    fake.textChanged.fire({ document: csv });
    expect(sent.map((s) => s.text)).toEqual(['name,x\nOslo,60\n', null]);
  });

  it('a .pathogen tab, or a data file not on disk, is not this channel’s', () => {
    const program = document('/p/main.pathogen', 'M 0 0');
    const untitled = document(Uri.untitled('Untitled-1.csv'), '', 'csv');
    fake.documents.push(program, untitled);
    start();
    edit(program, 'M 1 1');
    edit(untitled, 'name,x\n');
    vi.advanceTimersByTime(5000);
    expect(sent).toEqual([]);
  });

  it('an SVG file’s tab goes the same way (SVG import, step 7): clean, never sent; edited, sent; saved, taken back', () => {
    const before = '<svg xmlns="http://www.w3.org/2000/svg"><rect id="outline" width="190" height="100"/></svg>';
    const after = before.replace('id="outline"', 'id="edge"');
    const svg = document('/p/art/plate.svg', before, 'xml');
    fake.documents.push(svg);
    start();
    fake.documentOpened.fire(svg);
    vi.advanceTimersByTime(5000);
    expect(sent).toEqual([]);
    edit(svg, after);
    vi.advanceTimersByTime(150);
    expect(sent).toEqual([{ uri: svg.uri.toString(), text: after }]);
    save(svg);
    expect(sent.slice(1)).toEqual([{ uri: svg.uri.toString(), text: null }]);
  });
});
