import * as vscode from 'vscode';

import { isImportedFile, openTabText } from './data-files';

/** What the server takes for one data file or SVG file (packages/pathogen-language-server/src/server.ts `pathogen/dataFile`). */
export interface DataFileText {
  uri: string;
  /** The tab's unsaved text, or null: the file on disk counts again. */
  text: string | null;
}

/**
 * The unsaved text of open data files and SVG files, for the server
 * (docs/data-import.md "In each tool": editing a data file "rechecks the open
 * files that import it"; docs/svg-import.md says the same of an SVG file).
 * They aren't the server's documents, so it gives them no hover or
 * diagnostics of its own: it only reads them, for the files that import them.
 *
 * Only a tab with unsaved edits stands for its file (openTabText): a tab
 * with none, or one just saved or closed, is taken back, and the file on disk
 * counts, as in the CLI. A text is sent a moment after typing stops. The
 * server is told only about files it holds a text for, so opening a tab
 * rechecks nothing.
 */
export function sendDataFiles(subscriptions: vscode.Disposable[], notify: (params: DataFileText) => void): void {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const held = new Set<string>();
  const takeBack = (uri: string): void => {
    if (held.delete(uri)) notify({ uri, text: null });
  };
  const send = (doc: vscode.TextDocument, open: boolean): void => {
    if (doc.uri.scheme !== 'file' || !isImportedFile(doc.uri.fsPath)) return;
    const uri = doc.uri.toString();
    const pending = timers.get(uri);
    if (pending) clearTimeout(pending);
    timers.delete(uri);
    if (!open || openTabText(doc) === undefined) {
      takeBack(uri);
      return;
    }
    // A pause after typing, longer for a large file (whose whole text crosses
    // to the server): 150 ms, and 100 ms more for each MB, at most 2 s.
    const pause = Math.min(2000, 150 + Math.floor(doc.getText().length / 10_000));
    timers.set(
      uri,
      setTimeout(() => {
        timers.delete(uri);
        // Saved while it waited: the disk counts.
        const text = openTabText(doc);
        if (text === undefined) {
          takeBack(uri);
          return;
        }
        held.add(uri);
        notify({ uri, text });
      }, pause),
    );
  };
  vscode.workspace.textDocuments.forEach((doc) => send(doc, true));
  subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((doc) => send(doc, true)),
    // VS Code fires this when a tab's dirty state changes too, as on a save or an undo back to it.
    vscode.workspace.onDidChangeTextDocument((e) => send(e.document, true)),
    vscode.workspace.onDidSaveTextDocument((doc) => send(doc, true)),
    vscode.workspace.onDidCloseTextDocument((doc) => send(doc, false)),
  );
}
