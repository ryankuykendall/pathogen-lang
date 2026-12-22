// The name an export is offered under (docs/exporting.md "The file's name").
//
// One rule for every export of a program, whether the workspace has one program
// or several: the workspace, then the program's folder if it is in one, then
// the program's file name, with `--` between:
//
//   cartons--main.svg            main.pathogen
//   cartons--large.svg           large.pathogen
//   cartons--tries--large.svg    tries/large.pathogen
//
// The workspace's part is the slug in its address, `/workspace/<slug>--<id>`.
// The legend's Name field has no part in it: that is the title on the legend's
// card, and changing it changes the card.
//
// An export of something that isn't a program (a snapshot: the snapshots page
// hands the dialog the snapshot's name and no program) is named after that
// thing alone.

/** A name as a file name: anything but letters, digits, `_` and `-` becomes `-`. */
export function safeFileName(name: string): string {
  return (name || 'untitled').replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-');
}

/**
 * The slug in a workspace's address, or null when the address has none
 * (`/workspace/<id>`, the scratch workspace, any other page).
 */
export function slugInAddress(pathname: string): string | null {
  const slugId = /^\/workspace\/([^/]+)/.exec(pathname)?.[1];
  if (!slugId) return null;
  const at = slugId.indexOf('--');
  return at > 0 ? slugId.slice(0, at) : null;
}

/**
 * A program's own parts of the name: each folder it is in, then its file name
 * without `.pathogen`. `large.pathogen` is `['large']`; `tries/large.pathogen`
 * is `['tries', 'large']`. A program at the workspace's root has no folder
 * part, so its name has none.
 */
export function programFileParts(programPath: string): string[] {
  return programPath
    .replace(/^\/+/, '')
    .replace(/\.pathogen$/i, '')
    .split('/')
    .filter((part) => part !== '')
    .map(safeFileName);
}

export interface ExportNameInput {
  /** The workspace's own name (or a snapshot's, on the snapshots page). Never the legend's Name field. */
  workspaceName: string;
  /** The slug in the workspace's address (slugInAddress), when it has one. */
  slug: string | null;
  /** The program being exported, the one that drew the preview; null when what is exported isn't a program. */
  program: string | null;
  /** svg, png or pdf. */
  format: string;
}

/** The whole name, with its extension. */
export function exportFileName({ workspaceName, slug, program, format }: ExportNameInput): string {
  if (program === null) return `${safeFileName(workspaceName)}.${format}`;
  // The slug is read from the address, which a person can type: made safe like any other part.
  return `${[safeFileName(slug ?? workspaceName), ...programFileParts(program)].join('--')}.${format}`;
}
