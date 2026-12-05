// CodeMirror 6 hover tooltip extension — shows language intelligence on hover
// Uses the shared getHoverInfo from pathogen-lang language services.

import { languageServiceOptions } from '../services/workspace-modules.js';

import type { MarkWords } from './cm-error-highlight.js';

/**
 * Minimal interface for the CodeMirror view module we need.
 * The actual module is loaded dynamically from ESM CDN.
 */
interface CmViewModule {
  hoverTooltip(
    source: (view: CmEditorView, pos: number, side: number) => HoverTooltipResult | null | Promise<HoverTooltipResult | null>,
    options?: { hideOnChange?: boolean },
  ): unknown; // Extension
}

interface CmEditorView {
  state: {
    doc: {
      toString(): string;
      lineAt(pos: number): { number: number; from: number };
    };
  };
}

interface HoverTooltipResult {
  pos: number;
  end?: number;
  above?: boolean;
  create(view: CmEditorView): { dom: HTMLElement };
}

/**
 * The box's content (note 131): each warning's words first, as plain text,
 * then the language's hover under them. The words are a message, not
 * Markdown: a selector or a key in them is shown as written.
 */
export function fillHoverBox(dom: HTMLElement, words: readonly string[], contents: string | null): void {
  dom.className = 'cm-hover-tooltip';
  for (const text of words) {
    const line = dom.ownerDocument.createElement('div');
    line.className = 'cm-hover-warning';
    line.textContent = text;
    dom.appendChild(line);
  }
  if (contents === null) return;
  const info = dom.ownerDocument.createElement('div');
  info.className = 'cm-hover-info';
  info.innerHTML = renderMarkdown(contents);
  dom.appendChild(info);
}

/**
 * Create a CodeMirror hoverTooltip extension that uses the shared
 * language-services getHoverInfo function, and shows a warning underline's
 * words (`markWords`, the editor's marks: utils/cm-error-highlight.ts).
 *
 * @param cmView — The `@codemirror/view` module (dynamically imported)
 * @returns An array of CodeMirror extensions to include in the editor state
 */
export function hoverTooltipExtension(
  cmView: CmViewModule,
  markWords: (view: unknown, pos: number, side: number) => MarkWords | null = () => null,
): unknown[] {
  const { StringTextDocument, getHoverInfo } = window.PathogenLang;

  if (!getHoverInfo || !StringTextDocument) {
    console.warn('Language services not available — hover tooltips disabled');
    return [];
  }

  const tooltip = cmView.hoverTooltip(
    (view: CmEditorView, pos: number, side: number) => {
      const source = view.state.doc.toString();
      const doc = new StringTextDocument(source);

      // Convert CM offset to language-services Position
      const lineInfo = view.state.doc.lineAt(pos);
      const line = lineInfo.number - 1; // CM lines are 1-based, LS is 0-based
      const character = pos - lineInfo.from;

      // With the open file's imports, an imported name hovers with its doc.
      const info = getHoverInfo(doc, { line, character }, languageServiceOptions());
      // A warning underline under the pointer says its words, with or without a hover of the name's own.
      const marked = markWords(view, pos, side);
      if (!info && !marked) return null;

      // The box sits over what it's about: the name's own range, the mark's,
      // or both together when the name is marked (`#outlne` is longer than the
      // word a hover covers, and the box stays while the pointer is on either).
      let tooltipPos = marked ? marked.from : pos;
      let tooltipEnd: number | undefined = marked ? marked.to : undefined;

      if (info?.range) {
        // Convert LS range back to CM offsets
        const lines = source.split('\n');
        const from = offsetFromPosition(lines, info.range.start);
        const to = offsetFromPosition(lines, info.range.end);
        tooltipPos = marked ? Math.min(marked.from, from) : from;
        tooltipEnd = marked ? Math.max(marked.to, to) : to;
      }

      return {
        pos: tooltipPos,
        end: tooltipEnd,
        above: true,
        create() {
          const dom = document.createElement('div');
          fillHoverBox(dom, marked?.words ?? [], info ? info.contents : null);
          return { dom };
        },
      };
    },
    { hideOnChange: true },
  );

  return [tooltip];
}

/**
 * Convert a 0-based Position to a character offset in the source.
 */
function offsetFromPosition(lines: string[], pos: { line: number; character: number }): number {
  let offset = 0;
  for (let i = 0; i < pos.line && i < lines.length; i++) {
    offset += lines[i].length + 1; // +1 for newline
  }
  return offset + pos.character;
}

/**
 * Minimal Markdown-to-HTML rendering for hover content.
 * Handles: **bold**, `code`, ```code blocks```, newlines.
 */
function renderMarkdown(md: string): string {
  return md
    .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/\n\n/g, '<br><br>')
    .replace(/\n/g, '<br>');
}
