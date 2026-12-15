// <source-files> — read-only code, one file or several (2e, step 3b; note 59,
// mockups v12 to v14, approved 2026-11-14).
//
// The one viewer for code the web app shows but doesn't edit: the code panel
// of <mini-workspace> (blog embeds, the snapshots page, the review modal) and,
// from step 6, the public workspace page. So it imports nothing that needs the
// playground's store: the file icons and the tree's own order are pure.
//
// Several files: a list beside the code, in the workspace tree's order and
// look (folders first, pathogen.json last, the `main` badge on the tree's
// rule), and a line naming the open file with the copy icon in a cell of its
// own. Narrower than NARROW_PX, the list becomes a menu above the code that
// opens the files as a bottom sheet, or, with `picker = 'drawer'`
// (<mini-workspace>; modules-articles note 03), as a drawer that slides in
// from the panel's left edge over the code. One file: the code alone, the
// copy icon floating in its top right corner.
//
// Properties: files (each with its path, text and kind, which the caller
// knows: a program or a module is the engine's call, not a regex), folders,
// main, open, copyLabel. activate() loads CodeMirror, from esm.sh as the blog
// viewer always has; until then the text shows plain. Switching files swaps
// the document, not the view. The theme follows `data-active-theme`.
//
// Events (bubbles + composed): source-file-open { path } when the reader opens a file.

import {
  COPY_FEEDBACK_MS,
  COPY_STATUS_HTML,
  COPY_TIP_CSS,
  copyIconFor,
  copyStatusText,
  copyTipHtml,
} from '../../utils/copy-feedback.js';
import { csvLanguage, tableHighlighting } from '../../utils/cm-csv-language.js';
import type { CsvEngine } from '../../utils/cm-csv-language.js';
import { jsonLanguage, viewerLanguage } from '../../utils/cm-json-language.js';
import { isYamlPath, yamlLanguage } from '../../utils/cm-yaml-language.js';
import { FILE_ICONS, fileIcon, MAIN_BADGE_TITLE } from '../../utils/file-icons.js';
import { treeRows } from '../../utils/file-tree-rows.js';
import { formatBytes } from '../../utils/format-bytes.js';
import { functionNameHighlighting } from '../../utils/function-name-colours.js';
import { PROJECT_FILE } from '../../utils/workspace-names.js';

import type { CopyState } from '../../utils/copy-feedback.js';
import type { TreeFile, TreeRow } from '../../utils/file-tree-rows.js';

export interface SourceFile {
  /** Its workspace path: `parts/gears.pathogen`, or `pathogen.json`. */
  path: string;
  text: string;
  /**
   * A program or a module, as the tree draws them; pathogen.json is the project file;
   * `data`, a data file (phase 3a): the braces, and its JSON highlighted.
   * `file`: not known yet, its text still to come (a plain icon; 2e step 6).
   * `svg`, an SVG file (SVG import, note 118): its own icon, and its text shown plain,
   * as text: never read as Pathogen, never drawn as markup.
   * `font`, a font file (note 108): never text. Its place shows its name, its size and
   * `note` (mockup v1 3a). Its text is ''.
   */
  kind: 'program' | 'library' | 'project' | 'data' | 'svg' | 'file' | 'font';
  /** A font file's size in bytes. */
  size?: number;
  /** What a font file's place says under its name and size: why there's no text, and what that means here. */
  note?: string;
  /**
   * Its bytes couldn't be read (2e step 5d; note 59, requirement 9): it keeps its
   * place, with a warning, and says so where its code would be. Its text is ''.
   */
  unreadable?: boolean;
  /**
   * Its text hasn't come (2e step 6; mockup v12 P2 and P4): the public page holds the
   * main's text, and the others load when View source opens. `loading`: a spinner on
   * its row, and it says so where its code would be. `failed`: a "!" on its row, and
   * Try again, which sends `source-files-retry`. Its text is ''.
   */
  pending?: 'loading' | 'failed';
}

/** What a file that couldn't be read says where its code would be. */
export const UNREADABLE_TITLE = 'This file couldn’t be read.';
export const UNREADABLE_DETAIL = 'The other files show as saved.';
/** What a file whose text didn't come says (only the public page loads texts later). */
export const FAILED_TITLE = 'This file’s text didn’t load.';
export const FAILED_DETAIL = 'Only the main’s text comes with the page.';
export const FAILED_FOOT = 'The other files couldn’t load.';

/**
 * A re-review's marks (2e step 5e; note 59 answer 4, mockup v12 R3 and R4): what
 * changed since the approved version. Opt-in: without them the viewer is as before.
 */
export interface SourceFileMarks {
  /** A mark for a file among the files; where a moved one was. */
  files: Record<string, { mark: 'new' | 'changed' | 'moved'; from?: string }>;
  /** Files no longer held: shown in their place, struck out, not openable. */
  removed: string[];
  /** Empty folders added: a badge on their row. */
  foldersAdded: string[];
}

const MARK_CLASS = { new: 'new', changed: 'chg', moved: 'mov', removed: 'gone' } as const;
export type MarkKind = keyof typeof MARK_CLASS;

/**
 * A file's mark in the list: a small badge with a sign and a colour, the word on hover.
 * A screen reader hears the word in the row's name instead (the badge is hidden from it).
 * The review screen's changes box draws the same badges.
 */
export function markDot(mark: MarkKind, word: string): string {
  return `<span class="mdot ${MARK_CLASS[mark]}" title="${esc(word)}" aria-hidden="true"></span>`;
}

/** The changed mark's colour (the mockup's --mark-chg), set as `--sf-mark-chg` by whoever draws marks. */
export const MARK_CHG_COLOR = { light: '#b45309', dark: '#e0a840' } as const;

/**
 * The badges' styles, shared with the review screen's changes box. A sign as well as a
 * colour, so a mark doesn't rest on colour alone. Reads `--sf-mark-chg`.
 */
export const MARK_DOT_STYLES = `
  .mdot { width: 15px; height: 15px; border-radius: 4px; flex: none; display: inline-grid; place-items: center;
    font: 700 10px/1 var(--font-sans, system-ui, sans-serif); }
  .mdot.new { background: var(--success-bg, #ecfdf5); color: var(--success-color, #10b981); }
  .mdot.new::before { content: '+'; font-size: 12px; }
  .mdot.chg { background: var(--warning-bg, #fffbeb); color: var(--sf-mark-chg); }
  .mdot.chg::before { content: '•'; font-size: 15px; }
  .mdot.mov { background: var(--info-bg, #eff6ff); color: var(--info-color, #3b82f6); }
  .mdot.mov::before { content: '→'; }
  .mdot.gone { background: var(--bg-tertiary, rgba(0, 0, 0, 0.05)); color: var(--text-tertiary, #9087a0); }
  .mdot.gone::before { content: '−'; font-size: 12px; }
`;

/** A CodeMirror module or object, loaded at run time from esm.sh: no types here. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CmModule = any;

/** Below this width, the list becomes a menu (the review modal's ~520 px pane keeps the list). */
export const NARROW_PX = 480;
/** Narrower than this, the viewer is folded away (a closed code panel), not narrow. */
const FOLDED_PX = 120;
/** A width must hold this long before the layout follows it, so a panel opening doesn't flip it midway. */
export const SETTLE_MS = 150;
/** The drawer's id, for the button that shows and hides it (one viewer per shadow root). */
const DRAWER_ID = 'files-drawer';

/**
 * The file shown: `open` when it's among the files, else the first program that could be
 * read, else the first file that could, else the first file (2e step 5d: a file that
 * couldn't be read is opened only when asked for, or when nothing else can be).
 * Exported so a caller that needs the shown file's text (Open in Playground) picks the same one.
 */
export function shownPathOf(files: readonly SourceFile[], open: string | null): string | null {
  if (open !== null && files.some((f) => f.path === open)) return open;
  // A font file has no text to show: opened only when asked for, or when nothing else can be.
  const readable = files.filter((f) => f.unreadable !== true && f.pending === undefined && f.kind !== 'font');
  return (readable.find((f) => f.kind === 'program') ?? readable[0] ?? files[0])?.path ?? null;
}

/** What a font file's place says where its code would be: its name and size, over its note. */
export function fontInfoHtml(file: Pick<SourceFile, 'path' | 'size' | 'note'>): string {
  const name = file.path.slice(file.path.lastIndexOf('/') + 1);
  const size = file.size !== undefined ? ` · ${formatBytes(file.size)}` : '';
  return `<strong>${esc(name)}${esc(size)}</strong> <span>${esc(file.note ?? '')}</span>`;
}

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/** A file's name with its extension quiet, as the tree draws it: `kit` and `.pathogen`. */
function nameHtml(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return esc(name);
  return `${esc(name.slice(0, dot))}<span class="ext">${esc(name.slice(dot))}</span>`;
}

/** A path with its folder quiet: `parts/` and `gears.pathogen`. */
function pathHtml(path: string): string {
  const slash = path.lastIndexOf('/');
  return slash < 0
    ? esc(path)
    : `<span class="dir">${esc(path.slice(0, slash + 1))}</span>${esc(path.slice(slash + 1))}`;
}

/** A file's kind, held to the seven the viewer draws (it lands in a class name and picks an icon). */
const kindOf = (file: SourceFile | undefined): SourceFile['kind'] =>
  file?.kind === 'library' ||
  file?.kind === 'project' ||
  file?.kind === 'data' ||
  file?.kind === 'svg' ||
  file?.kind === 'file' ||
  file?.kind === 'font'
    ? file.kind
    : 'program';

/** A file's text still to come, or one that didn't (2e step 6). */
const pendingOf = (file: SourceFile | undefined): 'loading' | 'failed' | null =>
  file?.pending === 'loading' || file?.pending === 'failed' ? file.pending : null;

const styles = `
  :host { display: flex; flex-direction: column; min-width: 0; min-height: 0; height: 100%; }
  * { box-sizing: border-box; }
  .root { --sf-bg: #ffffff; --sf-mark-chg: ${MARK_CHG_COLOR.light}; display: flex; flex: 1; min-height: 0; min-width: 0; background: var(--sf-bg); }
  .root.dark { --sf-bg: #0d1117; --sf-mark-chg: ${MARK_CHG_COLOR.dark}; }
  .root.several { flex-direction: row; }
  .root.narrow, .root.one { flex-direction: column; }
  .pane { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; position: relative; }

  /* The list: the workspace tree's rows (components/file-tree.css), a little smaller */
  .list { width: 188px; flex: none; overflow: auto; border-right: 1px solid var(--border-color, #e2e8f0); background: var(--bg-secondary, #fdf6ed); padding: 0 0 4px; }
  .head { display: flex; align-items: center; justify-content: space-between; height: 34px; padding: 0 10px 0 12px;
    font-family: var(--font-sans, system-ui, sans-serif); font-size: 10.5px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-tertiary, #9087a0); }
  .head .count { font-family: var(--font-mono, monospace); letter-spacing: 0; font-weight: 500; }
  [role='tree'] { outline: none; }
  .row { --indent: calc(6px + (var(--level, 1) - 1) * 16px); display: flex; align-items: center; gap: 6px; height: 26px;
    padding: 0 6px 0 var(--indent); font-family: var(--font-mono, 'Inconsolata', monospace); font-size: 12px; font-weight: 500;
    color: var(--text-primary, #1a1a2e); white-space: nowrap; user-select: none; outline: none; }
  .row.file, .row.project { cursor: pointer; }
  .row.file:hover, .row.project:hover { background: var(--hover-bg, rgba(0, 0, 0, 0.04)); }
  .row:focus-visible { box-shadow: inset 0 0 0 2px var(--focus-ring, rgba(148, 97, 196, 0.5)); }
  .row.active { background: var(--secondary-accent-subtle, rgba(148, 97, 196, 0.16)); color: var(--secondary-accent-text, #5e3590); font-weight: 600; }
  .chev, .icon, .lock { flex: none; display: grid; place-items: center; }
  .chev { width: 14px; color: var(--text-tertiary, #9087a0); }
  .chev svg { width: 12px; height: 12px; }
  .icon { width: 14px; height: 14px; color: var(--text-secondary, #64748b); }
  .icon svg, .lock svg { width: 100%; height: 100%; }
  .row.library .icon, .path.library .icon, .menu.library .icon { color: var(--secondary-accent, #9461c4); }
  .row.folder .icon { color: var(--text-tertiary, #9087a0); }
  .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  .ext { color: var(--text-tertiary, #9087a0); font-weight: 400; }
  .row.active .ext { color: inherit; opacity: 0.6; }
  .badge-main { flex: none; padding: 0 6px; border-radius: 999px; font-family: var(--font-sans, system-ui, sans-serif); font-size: 9.5px;
    font-weight: 600; letter-spacing: 0.02em; line-height: 14px; background: var(--secondary-accent-subtle, rgba(148, 97, 196, 0.16));
    color: var(--secondary-accent-text, #5e3590); }
  .row.active .badge-main { background: var(--bg-elevated, #fff); }
  .row.project:not(.active) { color: var(--text-secondary, #64748b); font-weight: 400; }
  .row.project:not(.active) .icon { color: var(--text-tertiary, #9087a0); }
  .lock { width: 20px; height: 13px; color: var(--text-tertiary, #9087a0); }
  .lock svg { width: 13px; }
  .row.empty { padding-left: calc(var(--indent) + 20px); font-family: var(--font-sans, system-ui, sans-serif); font-style: italic;
    font-weight: 400; color: var(--text-tertiary, #9087a0); }
  /* A re-review's marks (2e step 5e; mockup v12 R3, R4): a badge in the list, in words on the open file's line. */
  ${MARK_DOT_STYLES}
  .mk { flex: none; padding: 0 6px; border-radius: 999px; font: 600 10px/16px var(--font-sans, system-ui, sans-serif); }
  .mk.new { background: var(--success-bg, #ecfdf5); color: var(--success-color, #10b981); }
  .mk.chg { background: var(--warning-bg, #fffbeb); color: var(--sf-mark-chg); }
  .mk.mov { background: var(--info-bg, #eff6ff); color: var(--info-color, #3b82f6); }
  .row.gone { cursor: default; }
  .row.gone:hover { background: none; }
  .row.gone .name { text-decoration: line-through; color: var(--text-tertiary, #9087a0); }
  .row.gone .icon { color: var(--text-tertiary, #9087a0); }

  /* A file that couldn't be read (2e step 5d): a warning, its name quiet. Doubled classes, so the
     warning wins over a kind's icon colour (.row.library .icon …) wherever the rules sit. */
  .row.file.unreadable .name { color: var(--text-tertiary, #9087a0); }
  .row.file.unreadable.unreadable .icon, .path.unreadable.unreadable .icon, .menu.unreadable.unreadable .icon {
    color: var(--error-text, #dc2626); }

  /* The line naming the open file, and the phone's menu: the tabs' height, 34 px */
  .path, .menu-row { flex: none; display: flex; align-items: stretch; height: 34px; border-bottom: 1px solid var(--border-subtle, rgba(0, 0, 0, 0.06));
    background: var(--sf-bg); position: relative; z-index: 2; }
  .path .p, .menu .p { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .path { gap: 6px; align-items: center; padding-left: 12px; font-family: var(--font-mono, monospace); font-size: 12px; font-weight: 600;
    color: var(--text-primary, #1a1a2e); }
  .path .icon, .menu .icon { width: 13px; height: 13px; }
  .dir { color: var(--text-tertiary, #9087a0); font-weight: 500; }
  .menu { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; padding: 0 10px; border: 0; background: none; cursor: pointer;
    font-family: var(--font-mono, monospace); font-size: 12.5px; font-weight: 600; color: var(--text-primary, #1a1a2e); text-align: left; }
  .menu .cv { display: grid; color: var(--text-tertiary, #9087a0); }
  .menu .cv svg { width: 12px; height: 12px; }
  .menu .count { margin-left: auto; font-family: var(--font-sans, system-ui, sans-serif); font-weight: 500; font-size: 11.5px; color: var(--text-tertiary, #9087a0); }

  /* The copy icon: in a cell of its own in a header (v14), floating with one file (v13) */
  .cell { position: relative; flex: none; display: grid; place-items: center; }
  .path .cell, .menu-row .cell { align-self: stretch; width: 38px; margin-left: auto; border-left: 1px solid var(--border-color, #e2e8f0); }
  .menu-row .cell { margin-left: 0; }
  /* Where the floating icon sits; a host can move it clear of its own controls. */
  .float { position: absolute; top: var(--source-files-float-top, 6px); right: var(--source-files-float-right, 8px); z-index: 5; }
  .cp { width: 26px; height: 26px; padding: 0; border: 1px solid transparent; border-radius: 6px; background: none; color: var(--text-secondary, #64748b);
    display: grid; place-items: center; cursor: pointer; }
  .cp svg { width: 15px; height: 15px; }
  .cp:hover { background: var(--hover-bg, rgba(0, 0, 0, 0.04)); color: var(--text-primary, #1a1a2e); }
  .cp:focus-visible { outline: 2px solid var(--focus-ring, rgba(148, 97, 196, 0.5)); outline-offset: 1px; }
  .float .cp { background: var(--bg-elevated, #fff); border-color: var(--border-color, #e2e8f0); box-shadow: var(--shadow-sm, 0 1px 2px rgba(0, 0, 0, 0.05)); }
  .cp.ok { color: var(--success-color, #10b981); }
  .cp.fail { color: var(--error-text, #dc2626); }
  .cp:disabled { opacity: 0.4; cursor: default; }
  .cp:disabled:hover { background: none; color: var(--text-secondary, #64748b); }
  ${COPY_TIP_CSS}

  /* The code */
  .code { flex: 1; min-height: 0; overflow: auto; position: relative; }
  .fallback { margin: 0; }
  .fallback code { display: block; padding: 0.75rem; font-family: var(--font-mono, 'Inconsolata', monospace); font-size: 13px; line-height: 1.5;
    white-space: pre; color: var(--text-primary, #1a1a2e); background: none; }
  .cm .cm-editor { height: 100%; font-size: 13px; }
  .cm .cm-editor .cm-content { cursor: default; }
  .cm .cm-editor .cm-scroller { font-family: var(--font-mono, 'Inconsolata', monospace); font-weight: 500; }
  .cm .cm-editor.cm-focused { outline: none; }
  .code.loaded .fallback { display: none; }
  .cm { height: 100%; }
  /* The file shown couldn't be read: it says so in its place, and the code is hidden */
  .unread { display: none; gap: 6px; align-content: start; padding: 18px 20px; font-family: var(--font-sans, system-ui, sans-serif);
    font-size: 13px; line-height: 1.45; color: var(--text-secondary, #5a4f6a); }
  .unread strong { color: var(--text-primary, #1c1722); font-weight: 600; }
  .code.lost .unread { display: grid; }
  .code.lost .fallback, .code.lost .cm { display: none; }
  /* A font file: its name and size over its note, in the same place (mockup v1 3a) */
  .fontinfo { display: none; gap: 6px; align-content: start; padding: 18px 20px; font-family: var(--font-sans, system-ui, sans-serif);
    font-size: 13px; line-height: 1.45; color: var(--text-secondary, #5a4f6a); }
  .fontinfo strong { color: var(--text-primary, #1c1722); font-weight: 600; }
  .code.font .fontinfo { display: grid; }
  .code.font .fallback, .code.font .cm { display: none; }

  /* A text still to come, or one that didn't (2e step 6; mockup v12 P2, P4) */
  .spin { width: 10px; height: 10px; flex: none; border-radius: 50%; border: 1.5px solid var(--border-strong, rgba(0, 0, 0, 0.18));
    border-top-color: var(--secondary-accent, #9461c4); animation: sf-spin 0.9s linear infinite; }
  @keyframes sf-spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .spin { animation-duration: 2.7s; } }
  .bad { width: 14px; height: 14px; flex: none; border-radius: 50%; background: var(--warning-bg, #fffbeb); color: var(--sf-mark-chg);
    font: 700 10px/1 var(--font-sans, system-ui, sans-serif); display: grid; place-items: center; }
  .row.file.waiting .name, .row.file.failed .name { color: var(--text-secondary, #64748b); }
  .waitmsg { display: none; flex: 1; place-items: center; padding: 24px; text-align: center; font-family: var(--font-sans, system-ui, sans-serif);
    font-size: 13px; line-height: 1.5; color: var(--text-secondary, #64748b); }
  .waitmsg b { color: var(--text-primary, #1c1722); font-weight: 600; }
  .waitmsg .spin { display: inline-block; vertical-align: -1px; margin-right: 8px; }
  .code.waiting .waitmsg.loading, .code.failed .waitmsg.failed { display: grid; height: 100%; box-sizing: border-box; }
  .code.waiting .fallback, .code.waiting .cm, .code.failed .fallback, .code.failed .cm { display: none; }
  .retry { margin-top: 6px; padding: 3px 10px; border-radius: 6px; border: 1px solid var(--border-strong, rgba(0, 0, 0, 0.18));
    background: var(--bg-elevated, #fff); color: var(--text-primary, #1c1722); font: 600 12px/1.4 var(--font-sans, system-ui, sans-serif); cursor: pointer; }
  .retry:focus-visible { outline: 2px solid var(--focus-ring, rgba(148, 97, 196, 0.5)); outline-offset: 1px; }
  .foot { padding: 8px 12px; font-family: var(--font-sans, system-ui, sans-serif); font-size: 11.5px; line-height: 1.4;
    color: var(--text-secondary, #64748b); border-top: 1px solid var(--border-subtle, rgba(0, 0, 0, 0.06)); }
  .list { display: flex; flex-direction: column; }
  .list .foot { margin-top: auto; }

  /* The phone's sheet: fixed to the window, over a scrim */
  .scrim { position: fixed; inset: 0; z-index: 10040; background: rgba(20, 16, 28, 0.42); }
  .sheet { position: fixed; left: 0; right: 0; bottom: 0; z-index: 10041; max-height: 70vh; overflow: auto; padding: 8px 10px 16px;
    border-radius: 18px 18px 0 0; background: var(--bg-elevated, #fff); box-shadow: var(--shadow-xl, 0 20px 25px rgba(0, 0, 0, 0.1)); }
  .grab { display: block; width: 40px; height: 4px; border-radius: 2px; background: var(--border-strong, rgba(0, 0, 0, 0.18)); margin: 2px auto 8px; }
  .sheet .head { padding: 0 6px 4px; height: 28px; }
  .sheet .row { --indent: calc(10px + (var(--level, 1) - 1) * 16px); height: 38px; font-size: 13px; border-radius: 8px; }

  /* The drawer (picker = 'drawer'; modules-articles note 03, mockup v2 B): the list in its own
     look, slid in from the panel's left edge under the file's line, the code shaded beside it.
     Its box clips it while it's away, so the panel itself needn't clip (the copy tip hangs out). */
  .drawer-box { position: absolute; inset: 34px 0 0 0; z-index: 3; overflow: hidden; pointer-events: none; }
  .root.open .drawer-box { pointer-events: auto; }
  .shade { position: absolute; inset: 0; background: rgba(20, 16, 28, 0.28); opacity: 0; transition: opacity 0.18s ease; }
  .root.open .shade { opacity: 1; }
  .drawer { position: absolute; top: 0; left: 0; bottom: 0; width: min(204px, calc(100% - 56px)); display: flex; flex-direction: column;
    overflow: auto; padding: 0 0 4px; border-right: 1px solid var(--border-color, #e2e8f0); background: var(--bg-secondary, #fdf6ed);
    transform: translateX(-100%); visibility: hidden; transition: transform 0.18s ease, visibility 0s linear 0.18s; }
  .root.open .drawer { transform: none; visibility: visible; box-shadow: 8px 0 18px rgba(0, 0, 0, 0.14);
    transition: transform 0.18s ease, visibility 0s; }
  .drawer .head { height: 30px; flex: none; }
  .drawer .foot { margin-top: auto; }
  .root.with-drawer { position: relative; }
  .root.with-drawer .menu .cv { transform: rotate(-90deg); transition: transform 0.18s ease; }
  .root.with-drawer.open .menu .cv { transform: rotate(90deg); }
  .root.with-drawer.open .menu { background: var(--hover-bg, rgba(0, 0, 0, 0.04)); }
  @media (prefers-reduced-motion: reduce) {
    .shade, .drawer, .root.open .drawer, .root.with-drawer .menu .cv { transition: none; }
  }
`;

export class SourceFiles extends HTMLElement {
  private _files: SourceFile[] = [];

  private _folders: string[] = [];

  private _main: string | null = null;

  private _open: string | null = null;

  private _copyLabel: string | null = null;

  /** A re-review's marks (2e step 5e): null shows none. */
  private _marks: SourceFileMarks | null = null;

  private _narrow = false;

  /** The narrow layout's files are showing: the sheet, or the drawer. */
  private _sheet = false;

  /** How the narrow layout shows its files: a bottom sheet, or a drawer over the code. */
  private _picker: 'sheet' | 'drawer' = 'sheet';

  private _copied: CopyState = '';

  private _copiedTimer: ReturnType<typeof setTimeout> | null = null;

  private _settleTimer: ReturnType<typeof setTimeout> | null = null;

  private _resize: ResizeObserver | null = null;

  private _themeWatch: MutationObserver | null = null;

  private _dark = false;

  /** What the loading region last said (2e step 6): it speaks only when that changes. */
  private _loadSaid = '';

  private _connected = false;

  /** activate() was asked for: the editor is wanted, now or once connected. */
  private _active = false;

  private readonly _onDocKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Escape' || !this._sheet) return;
    e.stopPropagation();
    if (this._picker === 'drawer') this._setDrawer(false);
    else this._closeSheet();
  };

  // CodeMirror, loaded by activate(): modules from esm.sh, untyped here as in <mini-workspace>.
  private _cm: {
    state: CmModule;
    view: CmModule;
    language: CmModule;
    github: CmModule;
    lang: unknown;
    json: unknown;
    /** The engine's CSV calls: the playground's library, or the highlight bundle on a static page. */
    engine: CsvEngine | undefined;
  } | null = null;

  private _cmLoading: Promise<void> | null = null;

  /** The engine the file icons were last drawn with (_engine): none on a static page until activate() loads one. */
  private _iconsEngine: CsvEngine | undefined = undefined;

  private _view: CmModule = null;

  private _themeCompartment: CmModule = null;

  /** The text the editor holds now. */
  private _viewText: string | null = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  set files(value: SourceFile[]) {
    this._files = [...value];
    this._render();
  }

  get files(): SourceFile[] {
    return this._files;
  }

  /** The workspace's folders, the empty ones shown too. */
  set folders(value: string[]) {
    this._folders = [...value];
    this._render();
  }

  /** The main: badged when it isn't main.pathogen, as in the tree. */
  set main(value: string | null) {
    this._main = value;
    this._render();
  }

  /** The file shown. One that isn't among the files falls back to the first program. */
  set open(value: string | null) {
    this._open = value;
    if (this._connected) this._showOpen();
  }

  get open(): string | null {
    return this._shownPath();
  }

  /** For a text that isn't a file (a blog sample): the copy icon's label, "the code". */
  set copyLabel(value: string | null) {
    this._copyLabel = value;
    this._render();
  }

  /**
   * A re-review's marks (2e step 5e): a badge on each file that's new, changed or
   * moved, a removed file struck out in its place, a badge on an added empty folder,
   * and the mark in words on the open file's line. Null shows none.
   */
  set marks(value: SourceFileMarks | null) {
    this._marks = value
      ? { files: { ...value.files }, removed: [...value.removed], foldersAdded: [...value.foldersAdded] }
      : null;
    this._render();
  }

  /** The list (false) or the menu (true). The viewer sets it from its own width, once the width settles. */
  set narrow(value: boolean) {
    if (value === this._narrow) return;
    this._narrow = value;
    this._sheet = false;
    // One file looks the same at any width.
    if (this._several()) this._render();
  }

  get narrow(): boolean {
    return this._narrow;
  }

  /**
   * How the narrow layout shows its files (modules-articles note 03): `sheet`, a bottom
   * sheet over the page (the default: a public page's View source), or `drawer`, the list
   * slid in from the panel's left edge over the code (<mini-workspace>, where the code
   * sits beside a drawing and a sheet at the window's foot is far from it).
   */
  set picker(value: 'sheet' | 'drawer') {
    const next = value === 'drawer' ? 'drawer' : 'sheet';
    if (next === this._picker) return;
    this._picker = next;
    this._sheet = false;
    if (this._narrow && this._several()) this._render();
  }

  get picker(): 'sheet' | 'drawer' {
    return this._picker;
  }

  /** The text of the file shown: what the copy icon copies. */
  get shownText(): string {
    return this._fileAt(this._shownPath())?.text ?? '';
  }

  connectedCallback(): void {
    this._connected = true;
    this._dark = document.documentElement.getAttribute('data-active-theme') === 'dark';
    this._themeWatch = new MutationObserver(() => this._themeChanged());
    this._themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-active-theme'] });
    // Escape closes the sheet wherever the keyboard is.
    document.addEventListener('keydown', this._onDocKey);
    // Laid out already (not folded away): the first layout fits, with no flip after.
    const width = this.getBoundingClientRect().width;
    if (width >= FOLDED_PX) this._narrow = width < NARROW_PX;
    if (typeof ResizeObserver !== 'undefined') {
      this._resize = new ResizeObserver((entries) => {
        const width = entries[entries.length - 1]?.contentRect.width ?? 0;
        if (this._settleTimer) clearTimeout(this._settleTimer);
        this._settleTimer = setTimeout(() => {
          this._settleTimer = null;
          this._fitWidth(width);
        }, SETTLE_MS);
      });
      this._resize.observe(this);
    }
    this._render();
    // Re-attached after being activated: the editor comes back (its modules are already loaded).
    if (this._active) this.activate().catch(() => undefined);
  }

  disconnectedCallback(): void {
    this._connected = false;
    this._resize?.disconnect();
    this._resize = null;
    this._themeWatch?.disconnect();
    this._themeWatch = null;
    document.removeEventListener('keydown', this._onDocKey);
    if (this._copiedTimer) clearTimeout(this._copiedTimer);
    if (this._settleTimer) clearTimeout(this._settleTimer);
    this._settleTimer = null;
    this._view?.destroy?.();
    this._view = null;
    this._viewText = null;
    this._cmLoading = null;
  }

  /** The list or the menu for this width. Folded away (a closed panel), it keeps the one it has. */
  private _fitWidth(width: number): void {
    if (width < FOLDED_PX) return;
    // A few pixels of give, so a width sitting at the line doesn't flip back and forth.
    if (width < NARROW_PX) this.narrow = true;
    else if (width > NARROW_PX + 8) this.narrow = false;
  }

  /** Load CodeMirror and show the open file in it (until then the text shows plain). */
  async activate(): Promise<void> {
    this._active = true;
    if (!this._connected) return;
    if (!this._cmLoading) {
      this._cmLoading = this._loadCodeMirror()
        .then(() => {
          this._mountEditor();
          // On a static page the engine comes with CodeMirror (the highlight bundle):
          // a CSV or TSV file drawn with the braces before it came gets its sheet.
          if (this._engine() !== this._iconsEngine && this._files.some((f) => f.kind === 'data')) this._render();
        })
        .catch((err: unknown) => {
          // The plain text stays; the next activate() tries again.
          this._cmLoading = null;
          console.warn('source-files: CodeMirror load failed:', err);
        });
    }
    await this._cmLoading;
  }

  // ─── What's shown ───────────────────────────────────────────────────

  private _several(): boolean {
    return this._files.length > 1 || this._folders.length > 0;
  }

  private _fileAt(path: string | null): SourceFile | undefined {
    return path === null ? undefined : this._files.find((f) => f.path === path);
  }

  private _shownPath(): string | null {
    return shownPathOf(this._files, this._open);
  }

  /**
   * The rows: the tree's order, with pathogen.json last only when it's among the files.
   * A re-review's removed files keep their place among them (2e step 5e).
   */
  private _rows(): TreeRow[] {
    const treeFiles: TreeFile[] = this._files
      .filter((f) => f.kind !== 'project')
      .map((f) => ({
        path: f.path,
        kind: f.kind === 'library' || f.kind === 'data' || f.kind === 'svg' || f.kind === 'font' ? f.kind : 'program',
      }));
    for (const path of this._removedPaths()) treeFiles.push({ path, kind: 'program' });
    const rows = treeRows(treeFiles, this._folders, { collapsed: new Set(), main: this._main });
    return this._files.some((f) => f.path === PROJECT_FILE) ? rows : rows.filter((r) => r.type !== 'project');
  }

  /**
   * The removed files to show struck out: never one that's among the files (the file
   * wins), nor pathogen.json, which a workspace with files always has.
   */
  private _removedPaths(): string[] {
    return (this._marks?.removed ?? []).filter(
      (path) => path !== PROJECT_FILE && !this._files.some((f) => f.path === path),
    );
  }

  /** A file's mark, with its words: "moved from springs.pathogen". */
  private _markOf(path: string): { mark: MarkKind; word: string } | null {
    if (!this._marks) return null;
    if (this._removedPaths().includes(path)) return { mark: 'removed', word: 'removed' };
    if (!Object.hasOwn(this._marks.files, path)) return null;
    const marked = this._marks.files[path];
    const word = marked.mark === 'moved' && marked.from ? `moved from ${marked.from}` : marked.mark;
    return { mark: marked.mark, word };
  }

  private _rowHtml(row: TreeRow): string {
    const level = `style="--level: ${row.level}"`;
    if (row.type === 'empty') return `<div class="row empty" aria-hidden="true" ${level}>Empty</div>`;
    if (row.type === 'folder') {
      const added = this._marks?.foldersAdded.includes(row.path) ? markDot('new', 'new') : '';
      return `<div class="row folder" role="treeitem" aria-level="${row.level}" aria-expanded="true" ${level}><span class="chev">${FILE_ICONS.chevron}</span><span class="icon">${FILE_ICONS.folder}</span><span class="name">${esc(row.name)}</span>${added}</div>`;
    }
    if (row.type === 'input') return '';
    const marked = this._markOf(row.path);
    // A removed file: in its place, struck out, not openable (no data-path, so the arrow keys pass it too).
    if (marked?.mark === 'removed') {
      return `<div class="row file gone" role="treeitem" aria-level="${row.level}" aria-disabled="true" aria-label="${esc(`${row.name}, removed`)}" title="${esc(`${row.path} was removed`)}" ${level}><span class="chev"></span><span class="icon">${FILE_ICONS.program}</span><span class="name">${nameHtml(row.name)}</span>${markDot('removed', 'removed')}</div>`;
    }
    const dot = marked ? markDot(marked.mark, marked.word) : '';
    const shown = row.path === this._shownPath();
    const file = this._fileAt(row.path);
    const lost = file?.unreadable === true;
    const pending = pendingOf(file);
    const title = lost
      ? `${row.path} couldn't be read`
      : pending === 'loading'
        ? `${row.path}: loading`
        : pending === 'failed'
          ? `${row.path}: its text didn't load`
          : row.path;
    // A screen reader hears these in the row's name, not only in a hover title or a badge.
    const said = [
      lost ? "couldn't be read" : '',
      pending === 'loading' ? 'loading' : pending === 'failed' ? "didn't load" : '',
      marked?.word ?? '',
    ].filter(Boolean);
    const label = said.length > 0 ? ` aria-label="${esc([row.name, ...said].join(', '))}"` : '';
    const attrs = `role="treeitem" data-path="${esc(row.path)}" aria-level="${row.level}" aria-selected="${shown}" tabindex="${shown ? 0 : -1}" title="${esc(title)}"${label} ${level}`;
    if (row.type === 'project') {
      return `<div class="row project${shown ? ' active' : ''}" ${attrs}><span class="chev"></span><span class="icon">${FILE_ICONS.json}</span><span class="name">${nameHtml(row.name)}</span>${dot}<span class="lock" title="Read-only: written from the program list">${FILE_ICONS.lock}</span></div>`;
    }
    const badge = row.main ? `<span class="badge-main" title="${esc(MAIN_BADGE_TITLE)}">main</span>` : '';
    // A kind not known yet (its text to come) draws a plain page.
    const icon = lost
      ? FILE_ICONS.warning
      : file?.kind === 'file'
        ? FILE_ICONS.file
        : fileIcon(row.kind, row.path, this._engine());
    const state =
      pending === 'loading'
        ? '<span class="spin" aria-hidden="true"></span>'
        : pending === 'failed'
          ? '<span class="bad" aria-hidden="true">!</span>'
          : '';
    const cls = `${row.kind}${lost ? ' unreadable' : ''}${pending === 'loading' ? ' waiting' : pending === 'failed' ? ' failed' : ''}${shown ? ' active' : ''}`;
    return `<div class="row file ${cls}" ${attrs}><span class="chev"></span><span class="icon">${icon}</span><span class="name">${nameHtml(row.name)}</span>${badge}${dot}${state}</div>`;
  }

  private _treeHtml(): string {
    // Texts that didn't come: the list says so once, with Try again (mockup v12 P4).
    const failed = this._files.some((f) => f.pending === 'failed');
    const foot = failed
      ? `<div class="foot">${esc(FAILED_FOOT)}<br><button class="retry" type="button">Try again</button></div>`
      : '';
    return `<div class="head"><span>Files</span><span class="count">${this._files.length}</span></div><div role="tree" aria-label="Files">${this._rows()
      .map((r) => this._rowHtml(r))
      .join('')}</div>${foot}`;
  }

  /** Whether the file shown couldn't be read (2e step 5d). */
  private _shownLost(): boolean {
    return this._fileAt(this._shownPath())?.unreadable === true;
  }

  /** Whether the file shown has no text yet: loading, or it didn't load (2e step 6). */
  private _shownPending(): 'loading' | 'failed' | null {
    return pendingOf(this._fileAt(this._shownPath()));
  }

  /** Whether the file shown is a font file (note 108): no text, its name and size instead. */
  private _shownFont(): boolean {
    return this._fileAt(this._shownPath())?.kind === 'font';
  }

  private _copyHtml(): string {
    const path = this._shownPath();
    // Nothing to copy from a file that couldn't be read, whose text hasn't come, or that has none
    // (a font file): the icon is off and says why.
    const pending = this._shownPending();
    if (this._shownLost() || pending || this._shownFont()) {
      const why = this._shownLost()
        ? "Nothing to copy: this file couldn't be read"
        : this._shownFont()
          ? 'Nothing to copy: a font file has no text'
          : pending === 'loading'
            ? "Nothing to copy yet: this file's text is loading"
            : "Nothing to copy: this file's text didn't load";
      return `<button class="cp" type="button" disabled aria-label="${esc(why)}" title="${esc(why)}">${copyIconFor('')}</button>`;
    }
    const what = this._copyLabel ?? path ?? '';
    const label = `Copy ${what}`;
    const named = this._copyLabel ? esc(this._copyLabel) : `<code>${esc(what)}</code>`;
    return `<button class="cp ${this._copied}" type="button" aria-label="${esc(label)}" title="${esc(label)}">${copyIconFor(this._copied)}</button>${copyTipHtml(this._copied, named)}`;
  }

  /** The code box's state classes: a file that couldn't be read, whose text hasn't come, or a font file. */
  private _codeClass(): string {
    const pending = this._shownPending();
    // A font whose source hasn't come (View source, before source.json) shows the wait, not its place.
    const font = this._shownFont() && !this._shownLost() && pending === null ? ' font' : '';
    return `${this._shownLost() ? ' lost' : ''}${pending === 'loading' ? ' waiting' : pending === 'failed' ? ' failed' : ''}${font}`;
  }

  /** The shown font file's place: its name and size over its note (none when no font is shown). */
  private _fontHtml(): string {
    const file = this._fileAt(this._shownPath());
    return file?.kind === 'font' ? fontInfoHtml(file) : '';
  }

  /** "Loading parts/gears.pathogen…": the shown file's name, for the code box's message. */
  private _waitHtml(): string {
    return `<div><span class="spin" aria-hidden="true"></span>Loading <b>${esc(this._shownPath() ?? '')}</b>…</div>`;
  }

  private _codeHtml(): string {
    return `<div class="code${this._codeClass()}"><pre class="fallback"><code>${esc(this.shownText)}</code></pre><div class="cm"></div><div class="unread"><strong>${esc(UNREADABLE_TITLE)}</strong> <span>${esc(UNREADABLE_DETAIL)}</span></div><div class="fontinfo">${this._fontHtml()}</div><div class="waitmsg loading">${this._waitHtml()}</div><div class="waitmsg failed"><div><b>${esc(FAILED_TITLE)}</b><br>${esc(FAILED_DETAIL)}<br><button class="retry" type="button">Try again</button></div></div></div>`;
  }

  private _headerHtml(): string {
    const path = this._shownPath() ?? '';
    const kind = kindOf(this._fileAt(path));
    // A file that couldn't be read: its kind can't be known, so the header shows the warning.
    const lost = this._shownLost();
    const icon = lost ? FILE_ICONS.warning : this._iconOf(kind, path);
    const cls = `${kind}${lost ? ' unreadable' : ''}`;
    const title = lost ? `${path} couldn't be read` : path;
    // A re-review's mark, in words (2e step 5e; the list has the badge).
    // A removed file is never shown (it isn't among the files), so it never has a pill.
    const marked = this._markOf(path);
    const from = marked?.mark === 'moved' ? this._marks?.files[path]?.from : undefined;
    const pill =
      marked && marked.mark !== 'removed'
        ? `<span class="mk ${MARK_CLASS[marked.mark]}"${from ? ` title="${esc(`Moved from ${from}`)}"` : ''}>${marked.mark}</span>`
        : '';
    if (this._narrow) {
      const n = this._files.length;
      // The sheet is a dialog over the page; the drawer is a part of the panel this button shows and hides.
      const opens = this._picker === 'drawer' ? `aria-controls="${DRAWER_ID}"` : 'aria-haspopup="dialog"';
      return `<div class="menu-row"><button class="menu ${cls}" type="button" ${opens} aria-expanded="${this._sheet}" title="${esc(title)}"><span class="icon">${icon}</span><span class="p">${pathHtml(path)}</span>${pill}<span class="cv">${FILE_ICONS.chevron}</span><span class="count">${n} file${n === 1 ? '' : 's'}</span></button><span class="cell">${this._copyHtml()}</span></div>`;
    }
    return `<div class="path ${cls}" title="${esc(title)}"><span class="icon">${icon}</span><span class="p">${pathHtml(path)}</span>${pill}<span class="cell">${this._copyHtml()}</span></div>`;
  }

  /** Lay everything out again: the files, their shape or the width changed. */
  private _render(): void {
    if (!this._connected) return;
    this._iconsEngine = this._engine();
    const root = this.shadowRoot!;
    const several = this._several();
    const mode = !several ? 'one' : this._narrow ? 'narrow' : 'several';
    let body: string;
    if (mode === 'one') {
      body = `<div class="pane">${this._codeHtml()}<span class="cell float">${this._copyHtml()}</span></div>`;
    } else if (mode === 'narrow' && this._picker === 'drawer') {
      // Always there, so it can slide: away, it's hidden and takes no keyboard (inert).
      body = `<div class="pane">${this._headerHtml()}${this._codeHtml()}</div><div class="drawer-box"><div class="shade"></div><div class="drawer" id="${DRAWER_ID}"${this._sheet ? '' : ' inert'}>${this._treeHtml()}</div></div>`;
    } else if (mode === 'narrow') {
      const sheet = this._sheet
        ? `<div class="scrim"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="Files"><span class="grab"></span>${this._treeHtml()}</div>`
        : '';
      body = `<div class="pane">${this._headerHtml()}${this._codeHtml()}</div>${sheet}`;
    } else {
      body = `<div class="list">${this._treeHtml()}</div><div class="pane">${this._headerHtml()}${this._codeHtml()}</div>`;
    }
    // The editor's DOM survives a re-layout: it's moved into the new code box, keeping its place.
    const editorDom = this._view?.dom as HTMLElement | undefined;
    const scrollTop = this._view ? (this._view.scrollDOM.scrollTop as number) : 0;
    const drawer = mode === 'narrow' && this._picker === 'drawer' ? ` with-drawer${this._sheet ? ' open' : ''}` : '';
    root.innerHTML = `<style>${styles}</style><div class="root ${mode}${drawer}${this._dark ? ' dark' : ''}">${body}</div>${COPY_STATUS_HTML}<span class="copy-status load-status" role="status"></span>`;
    this._sayLoading();
    if (editorDom) {
      root.querySelector('.cm')?.appendChild(editorDom);
      root.querySelector('.code')?.classList.add('loaded');
      // New files, or a file now gone: the editor follows. A width change alone keeps its place.
      if (this._viewText !== this.shownText) this._showInEditor();
      else {
        this._view.scrollDOM.scrollTop = scrollTop;
        // Moved into a new box, the editor measures its lines again, or the gutter's numbers drift.
        this._view.requestMeasure();
      }
    }
    this._wire();
  }

  /**
   * Texts still to come, or that didn't, said to a screen reader as they change (2e step 6):
   * "Loading 2 files", "2 files didn't load", "The files have loaded". The region is new
   * after each layout, so a change is set a moment after it, which is when it's heard.
   */
  private _sayLoading(): void {
    const loading = this._files.filter((f) => f.pending === 'loading').length;
    const failed = this._files.filter((f) => f.pending === 'failed').length;
    const files = (n: number): string => `${n} file${n === 1 ? '' : 's'}`;
    const said = loading
      ? `Loading ${files(loading)}`
      : failed
        ? `${files(failed)} didn't load`
        : this._loadSaid
          ? 'The files have loaded'
          : '';
    const region = this.shadowRoot!.querySelector('.load-status');
    if (!region) return;
    if (said === this._loadSaid) {
      region.textContent = said;
      return;
    }
    this._loadSaid = said;
    setTimeout(() => {
      if (region.isConnected) region.textContent = said;
    }, 50);
  }

  /** The file shown changed: rows, the header and the code follow, keeping the layout (and focus). */
  private _showOpen(): void {
    const root = this.shadowRoot!;
    const shown = this._shownPath();
    root.querySelectorAll<HTMLElement>('[data-path]').forEach((row) => {
      const on = row.dataset.path === shown;
      row.classList.toggle('active', on);
      row.setAttribute('aria-selected', String(on));
      row.tabIndex = on ? 0 : -1;
    });
    this._copied = '';
    const status = root.querySelector('.copy-status');
    if (status) status.textContent = '';
    const header = root.querySelector('.path, .menu-row');
    if (header) header.outerHTML = this._headerHtml();
    const float = root.querySelector('.float');
    if (float) float.innerHTML = this._copyHtml();
    const fallback = root.querySelector('.fallback code');
    if (fallback) fallback.textContent = this.shownText;
    const code = root.querySelector('.code');
    if (code) code.className = `code${this._codeClass()}${code.classList.contains('loaded') ? ' loaded' : ''}`;
    const wait = root.querySelector('.waitmsg.loading');
    if (wait) wait.innerHTML = this._waitHtml();
    const font = root.querySelector('.fontinfo');
    if (font) font.innerHTML = this._fontHtml();
    this._wireHeader();
    this._showInEditor();
  }

  // ─── Events ─────────────────────────────────────────────────────────

  /** Close the sheet, and give the keyboard back to the menu that opened it. */
  private _closeSheet(): void {
    this._sheet = false;
    this._render();
    this.shadowRoot!.querySelector<HTMLElement>('.menu')?.focus();
  }

  /**
   * Open or close the drawer where it stands, so it slides: nothing is laid out again.
   * Opened, the shown file's row has the keyboard; closed, the button that opened it.
   */
  private _setDrawer(open: boolean): void {
    this._sheet = open;
    const root = this.shadowRoot!;
    root.querySelector('.root')?.classList.toggle('open', open);
    const drawer = root.querySelector<HTMLElement>('.drawer');
    drawer?.toggleAttribute('inert', !open);
    const menu = root.querySelector<HTMLElement>('.menu');
    menu?.setAttribute('aria-expanded', String(open));
    // No scrolling for the focus (the drawer is still on its way in, and the page mustn't
    // move): the drawer's own list is moved instead, so the shown file's row is in view
    // where the panel is short (a phone's is about 165 px).
    if (open && drawer) {
      const row = drawer.querySelector<HTMLElement>('[aria-selected="true"]');
      if (row) {
        const top = row.offsetTop;
        const bottom = top + row.offsetHeight;
        if (bottom > drawer.scrollTop + drawer.clientHeight) drawer.scrollTop = bottom - drawer.clientHeight + 4;
        else if (top < drawer.scrollTop) drawer.scrollTop = top;
        row.focus({ preventScroll: true });
      }
    } else {
      menu?.focus({ preventScroll: true });
    }
  }

  private _pick(path: string): void {
    const changed = path !== this._shownPath();
    this._open = path;
    if (this._sheet && this._picker === 'drawer') {
      if (changed) this._showOpen();
      this._setDrawer(false);
    } else if (this._sheet) {
      this._closeSheet();
    } else if (changed) {
      this._showOpen();
    }
    if (changed)
      this.dispatchEvent(new CustomEvent('source-file-open', { detail: { path }, bubbles: true, composed: true }));
  }

  private _wire(): void {
    const root = this.shadowRoot!;
    root.querySelectorAll<HTMLElement>('[role="tree"]').forEach((tree) => {
      tree.addEventListener('click', (e) => {
        const row = (e.target as HTMLElement).closest<HTMLElement>('[data-path]');
        if (row?.dataset.path) this._pick(row.dataset.path);
      });
      tree.addEventListener('keydown', (e) => this._treeKey(e, tree));
    });
    root.querySelector('.scrim')?.addEventListener('click', () => this._closeSheet());
    root.querySelector('.shade')?.addEventListener('click', () => this._setDrawer(false));
    if (this._sheet) root.querySelector<HTMLElement>('.sheet [aria-selected="true"]')?.focus();
    // Laid out again with the drawer open (the theme changed, files came): the keyboard
    // was in it, and the rows are new, so it goes back to the shown file's row.
    if (this._sheet) {
      root.querySelector<HTMLElement>('.drawer [aria-selected="true"]')?.focus({ preventScroll: true });
    }
    // Try again, on the list's foot or in the code box: the host fetches the texts again.
    root.querySelectorAll('.retry').forEach((button) => {
      button.addEventListener('click', () => {
        this.dispatchEvent(new CustomEvent('source-files-retry', { bubbles: true, composed: true }));
      });
    });
    this._wireHeader();
  }

  /** The header's own controls, freshly drawn: the copy icon, and the phone's menu. */
  private _wireHeader(): void {
    this._wireCopy();
    this.shadowRoot!.querySelector('.menu')?.addEventListener('click', () => {
      // The drawer's button shows and hides it; the sheet's opens it (the sheet covers the button).
      if (this._picker === 'drawer') {
        this._setDrawer(!this._sheet);
        return;
      }
      this._sheet = true;
      this._render();
    });
  }

  private _wireCopy(): void {
    this.shadowRoot!.querySelectorAll<HTMLButtonElement>('.cp').forEach((button) => {
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        this._copy().catch(() => undefined);
      });
    });
  }

  /** Arrow keys move between the files (folders are passed over); Enter or Space opens one. */
  private _treeKey(e: KeyboardEvent, tree: HTMLElement): void {
    const rows = [...tree.querySelectorAll<HTMLElement>('[data-path]')];
    const at = rows.indexOf((e.target as HTMLElement).closest<HTMLElement>('[data-path]') as HTMLElement);
    let next = -1;
    if (e.key === 'ArrowDown') next = Math.min(rows.length - 1, at + 1);
    else if (e.key === 'ArrowUp') next = Math.max(0, at - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = rows.length - 1;
    else if ((e.key === 'Enter' || e.key === ' ') && at >= 0) {
      e.preventDefault();
      this._pick(rows[at].dataset.path!);
      return;
    } else return;
    e.preventDefault();
    if (next < 0 || !rows[next]) return;
    rows.forEach((r, i) => {
      r.tabIndex = i === next ? 0 : -1;
    });
    rows[next].focus();
  }

  /** Copy the file shown. "Copied" only once the clipboard has taken it; a refusal says so. */
  private async _copy(): Promise<void> {
    // Nothing to copy from a file that couldn't be read, or whose text hasn't come (its icon is off too).
    if (this._shownLost() || this._shownPending()) return;
    const path = this._shownPath();
    let state: CopyState;
    try {
      await navigator.clipboard.writeText(this.shownText);
      state = 'ok';
    } catch {
      state = 'fail';
    }
    // Another file shown by now: say nothing, rather than name a file that isn't on the clipboard.
    if (!this._connected || this._shownPath() !== path) return;
    this._copied = state;
    // After the wait: a second copy made meanwhile mustn't leave this one's timer to cut its "Copied" short.
    if (this._copiedTimer) clearTimeout(this._copiedTimer);
    this._refreshCopy();
    this._copiedTimer = setTimeout(() => {
      this._copied = '';
      this._refreshCopy();
    }, COPY_FEEDBACK_MS);
  }

  private _refreshCopy(): void {
    this.shadowRoot!.querySelectorAll('.cell').forEach((cell) => {
      cell.innerHTML = this._copyHtml();
    });
    this._wireCopy();
    const status = this.shadowRoot!.querySelector('.copy-status');
    if (status) status.textContent = copyStatusText(this._copied, this._copyLabel ?? this._shownPath() ?? '');
  }

  // ─── Theme ──────────────────────────────────────────────────────────

  private _themeChanged(): void {
    const dark = document.documentElement.getAttribute('data-active-theme') === 'dark';
    if (dark === this._dark) return;
    this._dark = dark;
    this.shadowRoot!.querySelector('.root')?.classList.toggle('dark', dark);
    if (this._view && this._themeCompartment && this._cm) {
      this._view.dispatch({ effects: this._themeCompartment.reconfigure(this._themeExtension()) });
    }
  }

  private _themeExtension(): unknown {
    // Function and method names in a colour
    // of our own, before the github style so it wins where both colour a name.
    return [
      ...functionNameHighlighting(this._cm!.language, this._cm!.engine, 'github', this._dark),
      this._dark ? this._cm!.github.githubDark : this._cm!.github.githubLight,
    ];
  }

  // ─── CodeMirror ─────────────────────────────────────────────────────

  private async _loadCodeMirror(): Promise<void> {
    if (this._cm) return;
    const [state, view, language, github] = await Promise.all([
      import('https://esm.sh/@codemirror/state@6'),
      import('https://esm.sh/@codemirror/view@6'),
      import('https://esm.sh/@codemirror/language@6'),
      import('https://esm.sh/@uiw/codemirror-theme-github@4'),
    ]);
    // Pathogen's own parser: the playground's, else the small highlight bundle (static pages).
    type Engine = CsvEngine & { editorParser?: unknown; lezerParser?: unknown };
    const global = (window as unknown as { PathogenLang?: Engine }).PathogenLang;
    let parser: unknown = global?.editorParser ?? global?.lezerParser ?? null;
    let engine: Engine | undefined = global;
    if (!parser) {
      try {
        // A variable, so the test runner's bundler doesn't try to load it (it's served, not a module of the repo).
        const bundle = '/dist/highlight.global.js';
        const mod = (await import(/* @vite-ignore */ bundle)) as Engine;
        parser = mod.editorParser ?? mod.lezerParser ?? null;
        engine = mod;
      } catch {
        parser = null;
      }
    }
    const lang = parser
      ? new language.LanguageSupport(
          language.LRLanguage.define({ parser, languageData: { commentTokens: { line: '//' } } }),
        )
      : [];
    // JSON from the same @codemirror/language: a second copy from the CDN would be refused by CodeMirror.
    this._cm = { state, view, language, github, lang, json: jsonLanguage(language), engine };
  }

  /**
   * A read-only state for a file's text. JSON (a data file, pathogen.json) is
   * highlighted as JSON, and a YAML file as YAML, never as Pathogen; a data file with a line too long to
   * lay out whole is shown plain and unwrapped, as the editor shows it. A CSV
   * or TSV file is highlighted as a table, split with its extension's defaults:
   * the viewer doesn't work out how imports read it (phase 3b step 7).
   */
  private _stateFor(text: string, kind: SourceFile['kind'], path: string): unknown {
    const { state, view, language, lang, json, engine } = this._cm!;
    const table = kind === 'data' ? tableHighlighting(path, engine) : null;
    const yaml = kind === 'data' && isYamlPath(path, engine);
    const shown = viewerLanguage(kind, text, table !== null ? 'csv' : yaml ? 'yaml' : 'json');
    const highlighting =
      shown === 'csv' && table
        ? csvLanguage(language as never, table.defaults, table.kindOf)
        : shown === 'plain'
          ? []
          : shown === 'json'
            ? json
            : shown === 'yaml'
              ? yamlLanguage(language as never)
              : lang;
    return state.EditorState.create({
      doc: text,
      extensions: [
        view.lineNumbers(),
        view.highlightSpecialChars(),
        view.drawSelection(),
        view.highlightActiveLine(),
        this._themeCompartment.of(this._themeExtension()),
        highlighting,
        shown === 'plain' ? [] : view.EditorView.lineWrapping,
        state.EditorState.readOnly.of(true),
      ],
    });
  }

  /**
   * The engine's calls for a data file's format: the playground's library, or
   * on a static page the highlight bundle once activate() has loaded it.
   */
  private _engine(): CsvEngine | undefined {
    return this._cm?.engine ?? (window as unknown as { PathogenLang?: CsvEngine }).PathogenLang;
  }

  /** A file's icon: pathogen.json's braces, and the sheet for a CSV or TSV file (fileIcon). */
  private _iconOf(kind: SourceFile['kind'], path: string): string {
    return kind === 'project' ? FILE_ICONS.json : fileIcon(kind, path, this._engine());
  }

  /** The kind of the file shown, for its highlighting. */
  private _shownKind(): SourceFile['kind'] {
    return kindOf(this._fileAt(this._shownPath()));
  }

  private _mountEditor(): void {
    if (!this._cm || !this._connected) return;
    const host = this.shadowRoot!.querySelector('.cm');
    if (!host || this._view) return;
    this._themeCompartment = new this._cm.state.Compartment();
    this._viewText = this.shownText;
    this._view = new this._cm.view.EditorView({
      state: this._stateFor(this._viewText, this._shownKind(), this._shownPath() ?? ''),
      parent: host,
    });
    this.shadowRoot!.querySelector('.code')?.classList.add('loaded');
  }

  /** Swap the document for the file shown: a fresh state in the same view. */
  private _showInEditor(): void {
    if (!this._view || !this._cm) return;
    this._viewText = this.shownText;
    this._view.setState(this._stateFor(this._viewText, this._shownKind(), this._shownPath() ?? ''));
    this._view.scrollDOM.scrollTop = 0;
  }
}

customElements.define('source-files', SourceFiles);
