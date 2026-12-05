// An SVG file, opened (SVG import, note 118; mockups v1 screen 1a;
// docs/workspace-files.md "SVG files"): read-only, where the editor would be.
// A picture of it, its size and how many shapes it has, the import line to
// copy, each id and class as a selector to copy, and below that the file's
// text, which can't be edited here.
//
// A view only: code-editor-pane shows it in the editor's place, and
// workspace-view gives it what it shows (set `view`):
//   path, text   the file
//   details      its details, or why it can't be read; null while the worker reads it
//   readError    why the worker couldn't answer, or null
//
// The page never reads the file (note 118, decisions 5 and 6): the details
// come from the worker (services/svg-details.ts), and the picture is an <img>
// of the file's own bytes, which runs no script and loads nothing from
// outside the file. The text is shown as text.

import { FILE_ICONS } from '../utils/file-icons.js';
import { formatBytes, utf8Length } from '../utils/format-bytes.js';
import { importLine, namedNote, shapesLine, sizeLine, viewBoxLine } from '../utils/svg-view-text.js';

import type { SvgDetailsAnswer } from '../services/svg-details.js';

export interface SvgFileViewModel {
  path: string;
  text: string;
  details: SvgDetailsAnswer | null;
  readError: string | null;
}

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The largest file whose picture is drawn as the view opens. A browser draws
 * an SVG image on the page's own thread: 60,000 shapes (3.9 MB) held it for
 * 150 ms (verify-step6-gates.ts). A larger file's picture is drawn when it's
 * asked for, so opening the file never holds the page (note 118's gate).
 */
export const PICTURE_AT_ONCE_BYTES = 1_000_000;

/** How much of the file's text the view shows: a drawing's export can be 5 MB on one line. */
export const TEXT_LINES_SHOWN = 1000;
export const TEXT_LINE_LENGTH = 2000;

/**
 * One line of the file's text, coloured as markup: element names and
 * attribute names. One pass over the line's tokens, each escaped as it's
 * written, so nothing of the file reaches the page as markup.
 */
function lineHtml(line: string): string {
  const cut = line.length > TEXT_LINE_LENGTH ? `${line.slice(0, TEXT_LINE_LENGTH)}…` : line;
  let out = '';
  let last = 0;
  const token = /(<\/?)([A-Za-z?!][\w:.-]*)|([\w:.-]+)(=)("[^"]*"|'[^']*')/g;
  for (let m = token.exec(cut); m !== null; m = token.exec(cut)) {
    out += esc(cut.slice(last, m.index));
    if (m[2] !== undefined) out += `${esc(m[1])}<span class="tag">${esc(m[2])}</span>`;
    else out += `<span class="attr">${esc(m[3])}</span>${m[4]}<span class="str">${esc(m[5])}</span>`;
    last = m.index + m[0].length;
  }
  return out + esc(cut.slice(last));
}

/**
 * How many of those lines are written with the view. The rest follow a moment
 * later, in a task of their own: a thousand lines laid out at once was 40 ms
 * of the click that opens a large file (verify-step6-gates.ts).
 */
export const TEXT_LINES_AT_ONCE = 200;

/** The file's text as numbered lines, each one's markup, its first TEXT_LINES_SHOWN: and how many more there are. */
export function sourceLines(text: string): { rows: string[]; more: number } {
  const lines: string[] = [];
  let from = 0;
  // Found one at a time, so a 5 MB file isn't split into every line it has.
  while (lines.length < TEXT_LINES_SHOWN) {
    const end = text.indexOf('\n', from);
    if (end === -1) {
      if (from < text.length) lines.push(text.slice(from));
      from = text.length;
      break;
    }
    lines.push(text.slice(from, end));
    from = end + 1;
  }
  // The lines not shown: each line end after them, and a last line with none.
  let more = 0;
  if (from < text.length) {
    for (let at = text.indexOf('\n', from); at !== -1; at = text.indexOf('\n', at + 1)) more++;
    if (!text.endsWith('\n')) more++;
  }
  const rows = lines.map(
    (line, i) => `<div class="line"><span class="no">${i + 1}</span><span class="text">${lineHtml(line)}</span></div>`,
  );
  return { rows, more };
}

const styles = `
  :host {
    display: block;
    box-sizing: border-box;
    height: 100%;
    overflow: auto;
    padding: 20px 24px 26px;
    background: var(--bg-primary, #fff);
    color: var(--text-primary, #1a1a2e);
    font-family: var(--font-sans, system-ui, sans-serif);
    font-size: 13px;
    line-height: 1.5;
  }
  :host([hidden]) { display: none; }
  .in { display: grid; gap: 16px; align-content: start; }
  .kind { font-size: 12px; color: var(--text-secondary, #64748b); letter-spacing: 0.01em; margin: 0; }
  .top { display: grid; grid-template-columns: minmax(0, 280px) minmax(0, 1fr); gap: 20px; align-items: center; }
  .picture {
    border: 1px solid var(--border-color, #e2e8f0);
    border-radius: var(--radius-md, 8px);
    padding: 12px;
    /* A picture's own colours need a ground that isn't the theme's: white, checked, in both themes. */
    background-color: #fff;
    background-image:
      linear-gradient(45deg, #f1f1f1 25%, transparent 25%, transparent 75%, #f1f1f1 75%),
      linear-gradient(45deg, #f1f1f1 25%, transparent 25%, transparent 75%, #f1f1f1 75%);
    background-size: 16px 16px;
    background-position: 0 0, 8px 8px;
  }
  .picture img { display: block; width: 100%; height: auto; max-height: 280px; object-fit: contain; }
  .picture:focus-visible { outline: 2px solid var(--focus-ring, rgba(148, 97, 196, 0.5)); outline-offset: 2px; }
  /* A large file's picture, not drawn yet: the same place, with the button that draws it. */
  .later {
    display: grid;
    gap: 10px;
    justify-items: start;
    align-content: center;
    min-height: 120px;
    border: 1px dashed var(--border-color, #e2e8f0);
    border-radius: var(--radius-md, 8px);
    padding: 16px;
  }
  .show-picture, .retry {
    border: 1px solid var(--border-color, #e2e8f0);
    border-radius: var(--radius-md, 6px);
    background: var(--bg-secondary, #f8fafc);
    color: var(--text-primary, #1a1a2e);
    padding: 6px 12px;
    font: inherit;
    cursor: pointer;
  }
  .retry { margin-left: 6px; padding: 3px 10px; }
  .show-picture:hover, .retry:hover { background: var(--bg-tertiary, rgba(0, 0, 0, 0.05)); }
  .show-picture:focus-visible, .retry:focus-visible { outline: 2px solid var(--focus-ring, rgba(148, 97, 196, 0.5)); outline-offset: 2px; }
  dl.facts { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px 18px; margin: 0; }
  dt { color: var(--text-secondary, #64748b); }
  dd { margin: 0; overflow-wrap: anywhere; }
  .use { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 10px; align-items: center; }
  h3 { grid-column: 1 / -1; margin: 0; font-size: 12px; font-weight: 600; color: var(--text-secondary, #64748b); }
  .code {
    font-family: var(--font-mono, monospace);
    font-size: 13px;
    background: var(--bg-secondary, #f8fafc);
    border: 1px solid var(--border-color, #e2e8f0);
    border-radius: var(--radius-md, 6px);
    padding: 7px 10px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .copy {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border: 1px solid var(--border-color, #e2e8f0);
    border-radius: var(--radius-md, 6px);
    background: transparent;
    color: var(--text-secondary, #64748b);
    cursor: pointer;
  }
  .copy svg { width: 15px; height: 15px; }
  .copy:hover { color: var(--text-primary, #1a1a2e); background: var(--bg-tertiary, rgba(0, 0, 0, 0.05)); }
  .copy:focus-visible, .chip:focus-visible { outline: 2px solid var(--focus-ring, rgba(148, 97, 196, 0.5)); outline-offset: 2px; }
  .copy.copied, .chip.copied { color: var(--success-color, #16a34a); }
  .find { display: grid; gap: 8px; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip {
    display: inline-flex;
    align-items: baseline;
    gap: 7px;
    border: 1px solid var(--border-color, #e2e8f0);
    border-radius: 999px;
    background: var(--bg-secondary, #f8fafc);
    color: var(--text-primary, #1a1a2e);
    padding: 4px 11px;
    font: inherit;
    font-size: 12px;
    cursor: pointer;
  }
  .chip:hover { background: var(--bg-tertiary, rgba(0, 0, 0, 0.05)); }
  .chip code { font-family: var(--font-mono, monospace); font-size: 12.5px; }
  .chip span { color: var(--text-secondary, #64748b); }
  .note { color: var(--text-secondary, #64748b); line-height: 1.45; margin: 0; }
  .note code { font-family: var(--font-mono, monospace); font-size: 12px; }
  .source {
    border: 1px solid var(--border-color, #e2e8f0);
    border-radius: var(--radius-md, 8px);
    background: var(--bg-secondary, #f8fafc);
    overflow: auto;
    padding: 10px 0;
    font-family: var(--font-mono, monospace);
    font-size: 12.5px;
    line-height: 1.55;
  }
  .line { display: grid; grid-template-columns: 46px max-content; white-space: pre; }
  .text { padding-right: 14px; }
  .no { color: var(--text-secondary, #64748b); opacity: 0.7; text-align: right; padding-right: 12px; user-select: none; }
  .tag { color: var(--accent-color, #c0518e); }
  .attr { color: var(--text-secondary, #64748b); }
  .more { padding: 6px 14px 0 46px; color: var(--text-secondary, #64748b); font-family: var(--font-sans, system-ui, sans-serif); font-size: 12px; }
  .status { color: var(--text-secondary, #64748b); margin: 0; }
  .error { color: var(--error-color, #dc2626); margin: 0; }
  @media (max-width: 560px) { .top { grid-template-columns: minmax(0, 1fr); } }
`;

export class SvgFileView extends HTMLElement {
  private _view: SvgFileViewModel | null = null;

  /** The picture's address: a blob of the file's text, made while the view shows. */
  private _pictureUrl: string | null = null;

  private _pictureFor: string | null = null;

  /** The wait before the rest of the file's lines are written, while there is one. */
  private _linesTimer: ReturnType<typeof setTimeout> | null = null;

  /** The large file whose picture was asked for (its text): drawn while this view shows that text. */
  private _pictureAskedFor: string | null = null;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  /** The click listener is on the shadow root, which outlives every connect: added once. */
  private _listening = false;

  connectedCallback(): void {
    if (!this._listening) {
      this._listening = true;
      this.shadowRoot!.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        const button = target.closest<HTMLButtonElement>('button[data-copy]');
        if (button) this._copy(button).catch(() => undefined);
        if (target.closest('button.retry')) {
          // workspace-view asks the worker again (it keeps what the view shows).
          this.dispatchEvent(new CustomEvent('svg-details-retry', { bubbles: true, composed: true }));
        }
        if (target.closest('button.show-picture') && this._view) {
          this._pictureAskedFor = this._view.text;
          this._draw();
          // The button is gone: the keyboard goes to the picture that took its place.
          this.shadowRoot!.querySelector<HTMLElement>('.picture')?.focus();
        }
      });
    }
    this._draw();
  }

  disconnectedCallback(): void {
    this._dropPicture();
    if (this._linesTimer !== null) clearTimeout(this._linesTimer);
    this._linesTimer = null;
  }

  static get observedAttributes(): string[] {
    return ['hidden'];
  }

  /**
   * Hidden (the editor pane shows another file), the picture's blob is let go; shown again, it's made again.
   * A large file's picture is asked for again: coming back to its tab doesn't hold the page either.
   */
  attributeChangedCallback(): void {
    if (this.hidden) {
      this._dropPicture();
      this._pictureAskedFor = null;
    } else this._draw();
  }

  set view(view: SvgFileViewModel | null) {
    const before = this._view;
    this._view = view;
    if (
      view &&
      before?.path === view.path &&
      before.text === view.text &&
      before.details === view.details &&
      before.readError === view.readError
    ) {
      return;
    }
    this._draw();
  }

  get view(): SvgFileViewModel | null {
    return this._view;
  }

  /** Copy a line or a selector, and say so on the button for a moment. */
  private async _copy(button: HTMLButtonElement): Promise<void> {
    try {
      await navigator.clipboard.writeText(button.dataset.copy ?? '');
    } catch {
      return;
    }
    const title = button.title;
    const icon = button.classList.contains('copy');
    if (icon) button.innerHTML = FILE_ICONS.check;
    button.classList.add('copied');
    button.title = 'Copied';
    setTimeout(() => {
      if (!button.isConnected) return;
      if (icon) button.innerHTML = FILE_ICONS.copy;
      button.classList.remove('copied');
      button.title = title;
    }, 1500);
  }

  /**
   * The picture's address for this text: an <img> of the file's own bytes.
   * Drawn as an image, an SVG file runs no script, loads nothing from outside
   * itself and can't reach the page (docs/security.md).
   */
  private _picture(text: string): string | null {
    if (this._pictureFor === text && this._pictureUrl !== null) return this._pictureUrl;
    this._dropPicture();
    if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function' || typeof Blob === 'undefined') {
      return null;
    }
    this._pictureUrl = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
    this._pictureFor = text;
    return this._pictureUrl;
  }

  private _dropPicture(): void {
    if (this._pictureUrl !== null && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(this._pictureUrl);
    this._pictureUrl = null;
    this._pictureFor = null;
  }

  private _draw(): void {
    const root = this.shadowRoot;
    const view = this._view;
    // Nothing to show: the picture made for the last file is let go, not held until the view is hidden.
    if (!view) this._dropPicture();
    if (!root || !this.isConnected || !view || this.hidden) return;
    const name = view.path.slice(view.path.lastIndexOf('/') + 1);
    const answer = view.details;
    const details = answer?.ok ? answer.details : null;
    // No details (the file is being read again, or doesn't read): no picture is drawn, so none is kept.
    if (!details) this._dropPicture();
    const copy = (text: string, what: string): string =>
      `<button class="copy" type="button" data-copy="${esc(text)}" title="Copy ${esc(what)}" aria-label="Copy ${esc(what)}">${FILE_ICONS.copy}</button>`;

    let problem = '';
    if (view.readError !== null) {
      // The file's text is here, below; what failed is the worker's reading of what's in it.
      problem = `<p class="error">Couldn’t read the shapes in ${esc(name)} (${esc(view.readError)}). <button class="retry" type="button">Try again</button></p>`;
    } else if (answer && !answer.ok) {
      problem = `<p class="error">${esc(name)} ${esc(answer.problem)}</p>`;
    }

    // The picture and the facts beside it. A file that doesn't read has no picture: a browser wouldn't draw it either.
    let top = '';
    const bytes = utf8Length(view.text);
    if (this._pictureAskedFor !== null && this._pictureAskedFor !== view.text) this._pictureAskedFor = null;
    if (details) {
      const atOnce = bytes <= PICTURE_AT_ONCE_BYTES || this._pictureAskedFor === view.text;
      const url = atOnce ? this._picture(view.text) : null;
      if (!atOnce) this._dropPicture();
      const facts: [string, string | null][] = [
        ['Size', sizeLine(details.width, details.height)],
        ['viewBox', viewBoxLine(details.viewBox)],
        ['Shapes', shapesLine(details.shapes, details.shapesByTag)],
      ];
      const rows = facts
        .filter((fact): fact is [string, string] => fact[1] !== null)
        .map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`)
        .join('');
      let picture = '<div></div>';
      if (url) {
        picture = `<div class="picture" role="img" aria-label="${esc(name)}, as a picture" tabindex="-1"><img alt="" src="${esc(url)}"></div>`;
      } else if (!atOnce) {
        // The size isn't named: the first line rounds it, and "over 1 MB" beside "1 MB" would read as a mistake.
        picture = `<div class="later"><button class="show-picture" type="button">Show the picture</button>
          <p class="note">At this size, the page can freeze for a moment while the picture is drawn.</p></div>`;
      }
      top = `<div class="top">${picture}<dl class="facts">${rows}</dl></div>`;
    } else if (!problem) {
      top = '<p class="status">Reading the file…</p>';
    }

    const lib = (window as { PathogenLang?: Partial<Window['PathogenLang']> }).PathogenLang;
    const suggested = lib?.suggestedImportName ?? ((): string => 'art');
    const line = importLine(view.path, suggested);
    const variable = line.slice('import '.length, line.indexOf(' from '));
    const use = `<div class="use"><h3>Import it</h3><code class="code">${esc(line)}</code>${copy(line, 'the import line')}</div>`;

    let find = '';
    if (details) {
      const chips = details.named
        .filter((item) => item.selector !== null)
        .map(
          (item) =>
            `<button class="chip" type="button" data-copy="${esc(item.selector!)}" title="Copy ${esc(item.selector!)}"><code>${esc(item.selector!)}</code> <span>${esc(namedNote(item))}</span></button>`,
        )
        .join('');
      // Not listed: those past the first SVG_VIEW_NAMES, and any with no plain selector (a quote in an id).
      const leftOut = details.namedLeftOut + details.named.filter((item) => item.selector === null).length;
      let more = '';
      if (leftOut === 1) more = ' 1 more id or class isn’t listed here.';
      else if (leftOut > 1) more = ` ${leftOut.toLocaleString('en-US')} more ids and classes aren’t listed here.`;
      const byName = `<code>${esc(variable)}.querySelector("…")</code> also finds an element by its name, such as <code>path</code>, and <code>${esc(variable)}.toPathBlock()</code> takes every shape.`;
      if (chips !== '') {
        find = `<div class="find"><h3>Find its elements</h3><div class="chips">${chips}</div>
          <p class="note">Each is a selector for <code>${esc(variable)}.querySelector("…")</code>. Click one to copy it.${more}</p></div>`;
      } else {
        // None to list: the file has none, or has only ones that can't be written as a selector.
        const none =
          leftOut === 0
            ? 'This file has no ids or classes.'
            : 'This file’s ids and classes can’t be written as selectors here.';
        find = `<div class="find"><h3>Find its elements</h3>
          <p class="note">${none} ${byName}</p></div>`;
      }
    }

    const source = sourceLines(view.text);
    const moreLines =
      source.more > 0
        ? `<div class="more">… ${source.more === 1 ? '1 more line isn’t' : `${source.more.toLocaleString('en-US')} more lines aren’t`} shown</div>`
        : '';

    root.innerHTML = `<style>${styles}</style>
      <div class="in" role="region" aria-label="${esc(name)}, an SVG file">
        <p class="kind">SVG file · ${esc(formatBytes(bytes))} · can’t be edited here</p>
        ${problem}
        ${top}
        ${use}
        ${find}
        <div class="find"><h3>The file</h3><div class="source" role="group" aria-label="The file’s text, read-only" tabindex="0">${source.rows.slice(0, TEXT_LINES_AT_ONCE).join('')}${moreLines}</div></div>
      </div>`;
    this._writeLater(source.rows.slice(TEXT_LINES_AT_ONCE));
  }

  /** The lines after the first TEXT_LINES_AT_ONCE: written in a task of their own, after the lines already there. */
  private _writeLater(rows: string[]): void {
    if (this._linesTimer !== null) clearTimeout(this._linesTimer);
    this._linesTimer = null;
    if (rows.length === 0) return;
    this._linesTimer = setTimeout(() => {
      this._linesTimer = null;
      // Written again since, or hidden: that writing has its own lines coming, or none are wanted.
      const source = this.shadowRoot?.querySelector('.source');
      if (!source || this.hidden || !this.isConnected) return;
      const more = source.querySelector('.more');
      if (more) more.insertAdjacentHTML('beforebegin', rows.join(''));
      else source.insertAdjacentHTML('beforeend', rows.join(''));
    }, 0);
  }
}

customElements.define('svg-file-view', SvgFileView);

declare global {
  interface HTMLElementTagNameMap {
    'svg-file-view': SvgFileView;
  }
}
