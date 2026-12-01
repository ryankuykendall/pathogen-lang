// A blog sample's font files, as the blog build lists them for Open in
// Playground (font files, note 110, step 5h; scripts/lib/sample-fonts.ts):
// each @font path inside the sample's folder, by its path in the new
// workspace (the sample becomes its main.pathogen, at the top) and where the
// blog serves it.

import { describe, expect, it } from 'vitest';

import { sampleFonts } from '../scripts/lib/sample-fonts';

const there =
  (...files: string[]) =>
  async (blogPath: string) =>
    files.includes(blogPath);

describe('a sample’s font files', () => {
  it('a path from the sample’s folder: its path in the workspace, and the blog’s address', async () => {
    const source = '@font "./fonts/Baumans-Regular.ttf";\nlet s = #{ font-family: Baumans-Regular; };\n';
    expect(
      await sampleFonts(
        source,
        'samples/post27/07-glyph-spine.pathogen',
        there('samples/post27/fonts/Baumans-Regular.ttf'),
      ),
    ).toEqual([{ path: 'fonts/Baumans-Regular.ttf', url: '/blog/samples/post27/fonts/Baumans-Regular.ttf' }]);
  });

  it('each file once; a family name, a path out of the folder, a project path and a file not there are not carried', async () => {
    const source = [
      '@font "./fonts/A.ttf";',
      '@font "fonts/../fonts/A.ttf";',
      '@font "./fonts/A.ttf" 700;',
      '@font "Raleway" 700;',
      '@font "../../../../fonts/Baumans/Baumans-Regular.ttf";',
      '@font "/fonts/B.ttf";',
      '@font "./fonts/Missing.ttf";',
      '',
    ].join('\n');
    expect(
      await sampleFonts(
        source,
        'samples/post9/a.pathogen',
        there('samples/post9/fonts/A.ttf', 'samples/post9/fonts/B.ttf'),
      ),
    ).toEqual([{ path: 'fonts/A.ttf', url: '/blog/samples/post9/fonts/A.ttf' }]);
  });

  it('the four samples that load Baumans bring it along', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { access } = await import('node:fs/promises');
    const blog = join(__dirname, '..', 'website', 'blog');
    const exists = async (p: string): Promise<boolean> =>
      access(join(blog, p)).then(
        () => true,
        () => false,
      );
    for (const src of [
      'samples/post27/07-glyph-spine.pathogen',
      'samples/post27/08-glyph-aura.pathogen',
      'samples/post27/09-finale-wordmark.pathogen',
      'samples/post30/meridian-bloom.pathogen',
    ]) {
      const folder = src.slice(0, src.lastIndexOf('/'));
      expect(await sampleFonts(readFileSync(join(blog, src), 'utf-8'), src, exists)).toEqual([
        { path: 'fonts/Baumans-Regular.ttf', url: `/blog/${folder}/fonts/Baumans-Regular.ttf` },
      ]);
    }
  });
});
