// A font file, opened (font files, note 110; mockup v1 1a; docs/workspace-files.md
// "Font files"): read-only, where the editor would be. The file's kind, size
// and that it can't be edited; a sample set in the font; the @font line and the
// style to copy; the file-name rule; the font's own details, read in the font
// worker (services/font-details.ts), never on the page.
//
// A view only: code-editor-pane shows it in the editor's place, and
// workspace-view gives it what it shows (set `view`):
//   path, size, sha256   the font file
//   details              its details, or the loader's problem; null while read
//   readError            why its bytes couldn't be read, or null
//   bytes                its bytes, for the sample; null until read
//
// The sample's face has a family name of its own (pathogen-font-view-<hash>):
// the page's fonts are the whole document's, so a file named Inter.ttf added
// as "Inter" would set the page's own text in it (note 110, trap 4).

import { FILE_ICONS } from '../utils/file-icons.js';
import { formatBytes } from '../utils/format-bytes.js';
import { isKnownGoogleFont } from '../utils/google-fonts.js';

import type { FontDetailsAnswer } from '../services/font-details.js';

export interface FontFileViewModel {
  path: string;
  size: number;
  sha256: string;
  details: FontDetailsAnswer | null;
  readError: string | null;
  bytes: Uint8Array | null;
}

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const KIND_NAMES: Record<string, string> = {
  ttf: 'TrueType font',
  otf: 'OpenType font',
  woff: 'WOFF font',
  woff2: 'WOFF2 font',
};

/** The kind a file's extension says, until its details say what it holds. */
function kindOfPath(path: string): string {
  const ext = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  return KIND_NAMES[ext] ?? 'Font';
}

/** `936: Latin, Cyrillic, Greek`, `1,204: Latin, Greek, Cyrillic, and 4 more`, or the count alone. */
export function charactersLine(count: number, scripts: readonly { name: string }[]): string {
  const n = count.toLocaleString('en-US');
  if (scripts.length === 0) return n;
  const shown = scripts.slice(0, 3).map((s) => s.name);
  const rest = scripts.length - shown.length;
  return `${n}: ${shown.join(', ')}${rest > 0 ? `, and ${rest} more` : ''}`;
}

/** A link as people read it: no scheme, no trailing slash. */
const linkText = (url: string): string => url.replace(/^[a-z]+:\/\//i, '').replace(/\/$/, '');

const styles = `
  :host {
    display: block;
    box-sizing: border-box;
    height: 100%;
    overflow: auto;
    padding: 24px 26px 32px;
    background: var(--bg-secondary, #fff);
    color: var(--text-primary, #1a1a2e);
    font-family: var(--font-sans, system-ui, sans-serif);
    font-size: 13px;
    line-height: 1.5;
  }
  :host([hidden]) { display: none; }
  .in { max-width: 520px; }
  .kind { color: var(--text-secondary, #64748b); margin: 0 0 14px; }
  .sample {
    border: 1px solid var(--border-color, #e2e8f0);
    border-radius: var(--radius-lg, 10px);
    background: var(--bg-primary, #fff);
    padding: 18px 22px 20px;
    margin-bottom: 22px;
    overflow: hidden;
    color: var(--text-primary, #1a1a2e);
  }
  .sample p { margin: 0; overflow-wrap: anywhere; }
  .s1 { font-size: 44px; line-height: 1.15; margin-bottom: 10px !important; }
  .s2 { font-size: 20px; line-height: 1.3; margin-bottom: 12px !important; }
  .s3 { font-size: 15px; line-height: 1.45; color: var(--text-secondary, #475569); }
  .sample.reading p { visibility: hidden; }
  h3 { margin: 0 0 6px; font-size: 13px; font-weight: 600; }
  .copyrow { display: grid; grid-template-columns: 1fr auto; gap: 8px; align-items: center; margin-bottom: 14px; }
  .copyrow code {
    display: block;
    padding: 8px 11px;
    border: 1px solid var(--border-color, #e2e8f0);
    border-radius: var(--radius-md, 6px);
    background: var(--bg-primary, #fff);
    font-family: var(--font-mono, monospace);
    font-size: 12px;
    overflow-x: auto;
    white-space: pre;
  }
  .copy {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border: 1px solid var(--border-color, #e2e8f0);
    border-radius: var(--radius-md, 6px);
    background: var(--bg-primary, #fff);
    color: var(--text-secondary, #64748b);
    cursor: pointer;
  }
  .copy svg { width: 14px; height: 14px; }
  .copy:hover { color: var(--text-primary, #1a1a2e); background: var(--bg-tertiary, rgba(0, 0, 0, 0.05)); }
  .copy:focus-visible { outline: 2px solid var(--focus-ring, rgba(148, 97, 196, 0.5)); outline-offset: 2px; }
  .copy.copied { color: var(--success-color, #16a34a); }
  .rule { color: var(--text-secondary, #64748b); margin: 0 0 20px; }
  .rule b { color: var(--text-primary, #1a1a2e); font-weight: 600; }
  .rule code { font-family: var(--font-mono, monospace); font-size: 11.5px; }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 6px 22px; margin: 0; }
  dt { color: var(--text-secondary, #64748b); }
  dd { margin: 0; }
  a { color: var(--accent-color, #c0518e); text-decoration: none; }
  a:hover { text-decoration: underline; }
  .status { color: var(--text-secondary, #64748b); }
  .error { color: var(--error-color, #dc2626); margin: 0 0 16px; }
`;

export class FontFileView extends HTMLElement {
  private _view: FontFileViewModel | null = null;

  /** The sample's face, added to the page's fonts while shown. */
  private _face: FontFace | null = null;

  private _faceFor: string | null = null;

  /**
   * The sample: hidden until its face is ready (no flash of another font), then
   * shown; shown in another font if the browser can't use the face.
   */
  private _sample: 'waiting' | 'ready' | 'fallback' = 'waiting';

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
  }

  connectedCallback(): void {
    if (!this.shadowRoot!.firstChild) {
      this.shadowRoot!.addEventListener('click', (e) => {
        const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-copy]');
        if (button) this._copy(button).catch(() => undefined);
      });
    }
    this._syncFace();
    this._draw();
  }

  /** Copy a line, and say so on the button for a moment (its icon becomes a check). */
  private async _copy(button: HTMLButtonElement): Promise<void> {
    try {
      await navigator.clipboard.writeText(button.dataset.copy ?? '');
    } catch {
      return;
    }
    const title = button.title;
    button.innerHTML = FILE_ICONS.check;
    button.classList.add('copied');
    button.title = 'Copied';
    setTimeout(() => {
      if (!button.isConnected) return;
      button.innerHTML = FILE_ICONS.copy;
      button.classList.remove('copied');
      button.title = title;
    }, 1500);
  }

  disconnectedCallback(): void {
    this._dropFace();
  }

  static get observedAttributes(): string[] {
    return ['hidden'];
  }

  /**
   * Hidden (the editor pane shows a program), its face leaves the page, so a
   * 20 MB font's isn't kept while unseen; shown again, it comes back from the
   * same bytes, with no read (the code review, step 5).
   */
  attributeChangedCallback(): void {
    if (this.hidden) {
      this._dropFace();
      return;
    }
    this._syncFace();
    this._draw();
  }

  set view(view: FontFileViewModel | null) {
    const before = this._view;
    this._view = view;
    if (
      view &&
      before?.path === view.path &&
      before.sha256 === view.sha256 &&
      before.details === view.details &&
      before.readError === view.readError &&
      before.bytes === view.bytes &&
      before.size === view.size
    ) {
      return;
    }
    this._syncFace();
    this._draw();
  }

  get view(): FontFileViewModel | null {
    return this._view;
  }

  /** The family name the sample is set in: the file's own, so no page text uses it. */
  private get _family(): string {
    return `pathogen-font-view-${(this._view?.sha256 ?? '').slice(0, 12)}`;
  }

  private _syncFace(): void {
    const view = this._view;
    const key = view?.bytes ? view.sha256 : null;
    if (key === this._faceFor) return;
    this._dropFace();
    // Hidden, no face: it's added when the view is shown (attributeChangedCallback).
    if (!view?.bytes || !this.isConnected || this.hidden) return;
    this._faceFor = key;
    if (typeof FontFace === 'undefined' || !document.fonts) {
      this._sample = 'fallback';
      return;
    }
    try {
      const face = new FontFace(this._family, view.bytes as Uint8Array<ArrayBuffer>);
      document.fonts.add(face);
      this._face = face;
      face.load().then(
        () => {
          if (this._face !== face) return;
          this._sample = 'ready';
          this._draw();
        },
        () => {
          if (this._face !== face) return;
          // The browser can't set text in it: the sample shows in another font, the details stay.
          document.fonts.delete(face);
          this._face = null;
          this._sample = 'fallback';
          this._draw();
        },
      );
    } catch {
      this._sample = 'fallback';
    }
  }

  private _dropFace(): void {
    if (this._face) document.fonts?.delete(this._face);
    this._face = null;
    this._faceFor = null;
    this._sample = 'waiting';
  }

  private _draw(): void {
    const root = this.shadowRoot;
    const view = this._view;
    if (!root || !this.isConnected || !view) return;
    const name = view.path.slice(view.path.lastIndexOf('/') + 1);
    const stem = name.replace(/\.[^.]+$/, '');
    const answer = view.details;
    const details = answer?.ok ? answer.details : null;
    const kind = details ? KIND_NAMES[details.kind] : kindOfPath(view.path);

    let problem = '';
    if (view.readError !== null) {
      problem = `<p class="error">Couldn’t read ${esc(name)}: ${esc(view.readError)}. Try opening it again.</p>`;
    } else if (answer && !answer.ok) {
      problem = `<p class="error">${esc(name)} ${esc(answer.problem)}</p>`;
    }

    const sample = `<div class="sample${this._sample === 'waiting' ? ' reading' : ''}" style="font-family: '${this._family}'">
        <p class="s1">Gear Works</p>
        <p class="s2">The quick brown fox jumps over the lazy dog</p>
        <p class="s3">ABCDEFGHIJKLMNOPQRSTUVWXYZ<br>abcdefghijklmnopqrstuvwxyz 0123456789 &amp;?!</p>
      </div>`;

    let use = '';
    let rule = '';
    let facts = '';
    if (details) {
      const load = `@font "./${view.path}" ${details.weight};`;
      // `Inter.var` and `3D-Font` go in quotes (the engine's familyNameInStyle; note 110, Question 2).
      const lib = (window as { PathogenLang?: Partial<Window['PathogenLang']> }).PathogenLang;
      const styleName = lib?.familyNameInStyle ? lib.familyNameInStyle(stem) : stem;
      const style = `font-family: ${styleName}; font-weight: ${details.weight};`;
      const copy = (text: string, what: string): string =>
        `<button class="copy" type="button" data-copy="${esc(text)}" title="Copy ${what}" aria-label="Copy ${what}">${FILE_ICONS.copy}</button>`;
      use = `<h3>Load it</h3>
        <div class="copyrow"><code>${esc(load)}</code>${copy(load, 'the @font line')}</div>
        <h3>Use it in a style</h3>
        <div class="copyrow"><code>${esc(style)}</code>${copy(style, 'the style')}</div>`;
      const own = details.family;
      if (own && own.toLowerCase() !== stem.toLowerCase()) {
        const instead = isKnownGoogleFont(own)
          ? `would use ${esc(own)} from Google Fonts instead`
          : 'would show another font instead';
        rule = `<p class="rule">Styles name a font file by the file’s name, <b>${esc(stem)}</b>, not by the font’s own name, ${esc(own)}: <code>font-family: ${esc(own)}</code> ${instead}.</p>`;
      } else {
        rule = `<p class="rule">Styles name a font file by the file’s name, <b>${esc(stem)}</b>.</p>`;
      }
      const rows: [string, string][] = [
        ['Family', esc(own)],
        ['Style', `${esc(details.style)}, weight ${details.weight}`],
        ['Characters', esc(charactersLine(details.characterCount, details.scripts))],
      ];
      if (details.version) rows.push(['Version', esc(details.version)]);
      if (details.licenseUrl) {
        const url = /^https?:\/\//i.test(details.licenseUrl) ? details.licenseUrl : `https://${details.licenseUrl}`;
        rows.push([
          'License',
          `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(linkText(details.licenseUrl))}</a>`,
        ]);
      }
      facts = `<dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
    } else if (!problem) {
      facts = '<p class="status">Reading the font…</p>';
    }

    root.innerHTML = `<style>${styles}</style>
      <div class="in" role="region" aria-label="${esc(name)}, a font file">
        <p class="kind">${esc(kind)} · ${esc(formatBytes(view.size))} · can’t be edited</p>
        ${problem}
        ${view.readError === null ? sample : ''}
        ${use}${rule}${facts}
      </div>`;
  }
}

customElements.define('font-file-view', FontFileView);

declare global {
  interface HTMLElementTagNameMap {
    'font-file-view': FontFileView;
  }
}
