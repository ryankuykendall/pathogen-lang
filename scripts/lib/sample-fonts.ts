// A blog sample's font files (font files, note 110, step 5h; your answer to
// note 109's Q1, (b)): each `@font` path the sample loads from its own folder,
// by its path in the workspace Open in Playground makes (the sample becomes
// main.pathogen at its top, so the path from the sample is the path in it)
// and the address the blog serves it at (the website build copies
// website/blog/samples whole). A path that leaves the sample's folder, starts
// at a project root (`/`), or names no file is not carried.

import { classifyFontSource, fontRefsIn, resolveProjectPath } from '../../src';

/** A font file a sample brings along. */
export interface SampleFont {
  /** Its path in the new workspace: `fonts/Baumans-Regular.ttf`. */
  path: string;
  /** Where the blog serves it: `/blog/samples/post27/fonts/Baumans-Regular.ttf`. */
  url: string;
}

/**
 * The font files `source` (the sample at `srcPath`, relative to the blog's
 * folder, as a `<mini-workspace src="…">` names it) loads, in the order its
 * lines name them, each once. `exists` says whether a file is there
 * (relative to the blog's folder).
 */
export async function sampleFonts(
  source: string,
  srcPath: string,
  exists: (blogPath: string) => Promise<boolean>,
): Promise<SampleFont[]> {
  const folder = srcPath.includes('/') ? srcPath.slice(0, srcPath.lastIndexOf('/')) : '';
  const fonts: SampleFont[] = [];
  for (const ref of fontRefsIn(source)) {
    if (ref.kind !== 'font-path' || ref.written.startsWith('/')) continue;
    if (classifyFontSource(ref.written).kind !== 'file') continue;
    const resolved = resolveProjectPath(ref.written, '/sample.pathogen');
    if (!resolved.ok) continue;
    const path = resolved.path.slice(1);
    if (fonts.some((font) => font.path === path)) continue;
    const blogPath = folder ? `${folder}/${path}` : path;
    if (!(await exists(blogPath))) continue;
    fonts.push({ path, url: `/blog/${blogPath}` });
  }
  return fonts;
}
