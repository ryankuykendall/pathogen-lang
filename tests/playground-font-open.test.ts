// @vitest-environment jsdom
//
// Opening a font file (font files, step 5c; note 110): its tab, the font view
// in the editor's place, and no text anywhere for it. Leaving its tab never
// writes the editor's text at its path; a change that deletes the file shown
// moves to a font beside it with its view; while a font is open, a change
// leaves `code` empty, not undefined; renaming the open font follows it.

import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { closeFile, openFile, tabItems } from '../playground/services/open-files.js';
import { applyToWorkspace, workspaceState } from '../playground/services/workspace-apply.js';
import { planDelete, planRename } from '../playground/services/workspace-edits.js';
import { workspaceNow } from '../playground/services/workspace-files.js';
import { store } from '../playground/state/store.js';

const MAIN = 'M 0 0\n';
const GEARS = 'module;\nexport const n = 1;\n';
const FONT = { sha256: 'a'.repeat(64), size: 138_748 };

beforeAll(async () => {
  (window as unknown as { PathogenLang: unknown }).PathogenLang = await import('../src');
  // jsdom has no matchMedia; the editor pane's theme manager reads the OS preference on load.
  window.matchMedia ??= ((media: string) => ({
    matches: false,
    media,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
});

/** A fake editor: what it was asked to show, and the texts it keeps. */
class FakeEditor {
  shown: string | null = 'main.pathogen';

  font: string | null = null;

  kept = new Map<string, string>();

  calls: string[] = [];

  showFile = (path: string): void => {
    if (this.shown !== null) this.kept.set(this.shown, store.get('code') as string);
    this.calls.push(`file ${path}`);
    this.shown = path;
    this.font = null;
  };

  showNone = (): void => {
    if (this.shown !== null) this.kept.set(this.shown, store.get('code') as string);
    this.calls.push('none');
    this.shown = null;
    this.font = null;
  };

  showFont = (path: string): void => {
    if (this.shown !== null) this.kept.set(this.shown, store.get('code') as string);
    this.calls.push(`font ${path}`);
    this.shown = null;
    this.font = path;
  };

  renameFiles = (moves: { from: string; to: string }[]): void => {
    for (const { from, to } of moves) {
      if (this.font === from) this.font = to;
      if (this.shown === from) this.shown = to;
    }
  };

  editFile = (path: string): void => {
    this.calls.push(`edit ${path}`);
  };

  forgetFiles = (paths: string[]): void => {
    for (const path of paths) this.kept.delete(path);
  };

  refreshShown = (): void => {
    this.calls.push('refresh');
  };

  replaceFiles = (files: { path: string }[]): void => {
    for (const { path } of files) this.kept.delete(path);
  };
}

let editor: FakeEditor;
beforeEach(() => {
  store.update({
    // A saved workspace: every tab can close (a scratch page's last tab stays).
    workspaceId: 'ws-1',
    workspaceFiles: { 'main.pathogen': MAIN, 'parts/gears.pathogen': GEARS },
    workspaceFonts: { 'fonts/Raleway-Bold.ttf': FONT },
    workspaceFolders: [],
    workspaceEntryPoints: ['main.pathogen'],
    openFile: 'main.pathogen',
    openFiles: ['main.pathogen'],
    code: MAIN,
    shownProgram: null,
  });
  editor = new FakeEditor();
});

describe('a font file’s tab', () => {
  it('has the font kind, and keeps its extension', () => {
    const items = tabItems(
      ['main.pathogen', 'fonts/Raleway-Bold.ttf'],
      () => '',
      () => false,
      (path) => path.endsWith('.ttf'),
    );
    expect(items.map((i) => [i.kind, i.name])).toEqual([
      ['program', 'main'],
      ['font', 'Raleway-Bold.ttf'],
    ]);
  });
});

describe('opening a font file', () => {
  it('shows its view, no text: `code` is empty, and the outgoing file’s typed text is kept', () => {
    store.set('code', `${MAIN}M 1 1\n`);
    expect(openFile(editor, 'fonts/Raleway-Bold.ttf')).toBe(true);
    expect(editor.calls).toEqual(['font fonts/Raleway-Bold.ttf']);
    expect([store.get('openFile'), store.get('openFiles'), store.get('code')]).toEqual([
      'fonts/Raleway-Bold.ttf',
      ['main.pathogen', 'fonts/Raleway-Bold.ttf'],
      '',
    ]);
    expect(workspaceNow().texts.get('main.pathogen')).toBe(`${MAIN}M 1 1\n`);
  });

  it('leaving its tab, or closing it, never writes text at its path', () => {
    openFile(editor, 'fonts/Raleway-Bold.ttf');
    openFile(editor, 'parts/gears.pathogen');
    expect(Object.keys(store.get('workspaceFiles') as object).sort()).toEqual([
      'main.pathogen',
      'parts/gears.pathogen',
    ]);
    openFile(editor, 'fonts/Raleway-Bold.ttf');
    closeFile(editor, 'main.pathogen');
    closeFile(editor, 'parts/gears.pathogen');
    closeFile(editor, 'fonts/Raleway-Bold.ttf');
    expect(editor.calls.at(-1)).toBe('none');
    expect(Object.keys(store.get('workspaceFiles') as object).sort()).toEqual([
      'main.pathogen',
      'parts/gears.pathogen',
    ]);
    expect(workspaceNow().texts.has('fonts/Raleway-Bold.ttf')).toBe(false);
  });
});

function planned<T extends { ok: boolean }>(plan: T): Extract<T, { ok: true }> extends { change: infer C } ? C : never {
  if (!plan.ok) throw new Error((plan as { message?: string }).message);
  return (plan as unknown as { change: never }).change;
}

describe('a change while a font is open, or beside it', () => {
  it('deleting the file shown moves to the font beside it: its view, `code` empty', () => {
    store.update({ openFiles: ['main.pathogen', 'fonts/Raleway-Bold.ttf'], openFile: 'main.pathogen' });
    expect(applyToWorkspace(planned(planDelete(workspaceState(), 'main.pathogen')), editor).ok).toBe(true);
    expect(editor.calls).toEqual(['font fonts/Raleway-Bold.ttf']);
    expect([store.get('openFile'), store.get('code')]).toEqual(['fonts/Raleway-Bold.ttf', '']);
  });

  it('with a font open, another file’s rename leaves `code` empty, not undefined', () => {
    openFile(editor, 'fonts/Raleway-Bold.ttf');
    expect(applyToWorkspace(planned(planRename(workspaceState(), 'parts/gears.pathogen', 'cogs')), editor).ok).toBe(
      true,
    );
    expect([store.get('openFile'), store.get('code')]).toEqual(['fonts/Raleway-Bold.ttf', '']);
  });

  it('renaming the open font: its view follows it, and its tab', () => {
    openFile(editor, 'fonts/Raleway-Bold.ttf');
    expect(
      applyToWorkspace(planned(planRename(workspaceState(), 'fonts/Raleway-Bold.ttf', 'Raleway-Heavy')), editor).ok,
    ).toBe(true);
    expect([editor.font, store.get('openFile'), store.get('openFiles'), store.get('code')]).toEqual([
      'fonts/Raleway-Heavy.ttf',
      'fonts/Raleway-Heavy.ttf',
      ['main.pathogen', 'fonts/Raleway-Heavy.ttf'],
      '',
    ]);
  });
});

describe('the editor pane and the tabs', () => {
  it('the pane shows the font view in the editor’s place, then the editor or the zero-state back', async () => {
    await import('../playground/components/code-editor-pane.ts');
    const pane = document.createElement('code-editor-pane') as HTMLElement & {
      showFont: (path: string) => void;
      showFile: (path: string, text: string) => void;
      showNone: () => void;
      renameFiles: (moves: { from: string; to: string }[]) => void;
      fontPath: string | null;
    };
    document.body.appendChild(pane);
    const root = pane.shadowRoot!;
    const hidden = (): Record<string, boolean> => ({
      editor: root.querySelector<HTMLElement>('#editor-container')!.hidden,
      zero: root.querySelector<HTMLElement>('editor-zero-state')!.hidden,
      font: root.querySelector<HTMLElement>('font-file-view')!.hidden,
    });
    pane.showFile('main.pathogen', MAIN);
    expect(hidden()).toEqual({ editor: false, zero: true, font: true });
    pane.showFont('fonts/Raleway-Bold.ttf');
    expect(hidden()).toEqual({ editor: true, zero: true, font: false });
    // Its model, then leaving the font and coming back with nothing else changed: the view
    // is hidden meanwhile (its face off the page) and shows the same model again, never
    // blank (the code review, step 5).
    const viewEl = root.querySelector('font-file-view') as HTMLElement & { view: unknown };
    const fontModel = {
      path: 'fonts/Raleway-Bold.ttf',
      size: FONT.size,
      sha256: FONT.sha256,
      details: null,
      readError: null,
      bytes: new Uint8Array(4),
    };
    (pane as unknown as { fontView: unknown }).fontView = fontModel;
    pane.showFile('main.pathogen', MAIN);
    expect([viewEl.hidden, viewEl.view]).toEqual([true, fontModel]);
    pane.showFont('fonts/Raleway-Bold.ttf');
    expect([viewEl.hidden, viewEl.view]).toEqual([false, fontModel]);
    pane.renameFiles([{ from: 'fonts/Raleway-Bold.ttf', to: 'fonts/Raleway-Heavy.ttf' }]);
    expect(pane.fontPath).toBe('fonts/Raleway-Heavy.ttf');
    pane.showFile('main.pathogen', MAIN);
    expect([hidden(), pane.fontPath]).toEqual([{ editor: false, zero: true, font: true }, null]);
    pane.showFont('fonts/Raleway-Bold.ttf');
    pane.showNone();
    expect(hidden()).toEqual({ editor: true, zero: false, font: true });
    pane.remove();
  });

  it('the tabs’ copy icon is gone for a font: it has no text', async () => {
    await import('../playground/components/editor-tabs.ts');
    const tabs = document.createElement('editor-tabs') as HTMLElement & {
      items: ReturnType<typeof tabItems>;
      active: string | null;
    };
    document.body.appendChild(tabs);
    tabs.items = tabItems(
      ['main.pathogen', 'fonts/Raleway-Bold.ttf'],
      () => MAIN,
      () => false,
      (path) => path.endsWith('.ttf'),
    );
    const cell = (): HTMLElement => tabs.shadowRoot!.querySelector<HTMLElement>('.copy-cell')!;
    tabs.active = 'main.pathogen';
    expect(cell().hidden).toBe(false);
    tabs.active = 'fonts/Raleway-Bold.ttf';
    expect(cell().hidden).toBe(true);
    tabs.remove();
  });
});
