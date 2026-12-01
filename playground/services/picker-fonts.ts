// The font pickers' view of the workspace (font files, note 110): its font
// files from the file being edited (utils/font-picker-choices.ts), and each
// font's own weight, read in the font worker by the file's hash and kept for
// the session (a hash's bytes never change).

import { fontDetailsFor } from './font-details.js';
import { store } from '../state/store.js';
import { workspaceFontChoices } from '../utils/font-picker-choices.js';

import type { FontPathEngine, PickerFonts, WorkspaceFontChoice } from '../utils/font-picker-choices.js';

const weights = new Map<string, number | null>();

function engine(): FontPathEngine | null {
  const lib = (window as { PathogenLang?: Partial<FontPathEngine> }).PathogenLang;
  return lib?.relativeImportPath && lib.projectPathStem && lib.classifyFontSource && lib.resolveProjectPath
    ? (lib as FontPathEngine)
    : null;
}

export const pickerFonts: PickerFonts = {
  engine,

  choices(): WorkspaceFontChoice[] {
    const paths = engine();
    const fonts = store.get('workspaceFonts') as Record<string, { sha256: string }> | undefined;
    if (!paths || !fonts) return [];
    return workspaceFontChoices(fonts, store.get('openFile') as string | null, paths);
  },

  openFile(): string | null {
    return store.get('openFile') as string | null;
  },

  knownWeight(sha256: string): number | null | undefined {
    return weights.get(sha256);
  },

  async weight(sha256: string): Promise<number | null> {
    if (weights.has(sha256)) return weights.get(sha256) ?? null;
    const id = store.get('workspaceId') as string | null;
    if (id === null) return null;
    try {
      // Loaded when a weight is first read: the editor pane, which hands this to
      // the pickers, doesn't load the workspace's server calls with it.
      const { fontFileBytes } = await import('./font-files.js');
      const answer = await fontDetailsFor(sha256, async () => fontFileBytes(id, sha256));
      // A file the loader refuses has no weight to give; its answer is kept.
      const weight = answer.ok ? answer.details.weight : null;
      weights.set(sha256, weight);
      return weight;
    } catch {
      // A read that failed is tried again the next time a picker asks.
      return null;
    }
  },
};

/** Forget every weight read (tests). */
export function forgetPickerWeights(): void {
  weights.clear();
}
