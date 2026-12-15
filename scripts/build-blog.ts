import { promises as fs } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Command } from 'commander';
import hljs from 'highlight.js/lib/core';
import { highlightPathogen } from '../src/highlight';
import { sampleFilesHtml, sampleProject } from './lib/sample-files';
import type { SampleIo } from './lib/sample-files';
import { sampleFonts } from './lib/sample-fonts';
import { pathogenCodeCssDark } from './pathogen-code-css';

import { siteHeaderHtml } from '../playground/utils/site-header-template.js';

// Register languages we need
import bash from 'highlight.js/lib/languages/bash';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import plaintext from 'highlight.js/lib/languages/plaintext';
import xml from 'highlight.js/lib/languages/xml';
import { Marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import { docImageCss } from '../playground/utils/doc-image-css.js';
import { BLOG_IMAGES, copyDocImages, docImageRenderer, listDocImages } from './lib/doc-images';

hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('js', javascript);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('shell', bash);
hljs.registerLanguage('json', json);
hljs.registerLanguage('html', xml);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('toml', bash); // Close enough for toml highlighting
// Compiler output, signatures, formulas, config files: shown as typed, not
// guessed at by highlightAuto (tests/docs-examples.test.ts skips this tag).
hljs.registerLanguage('text', plaintext);
// Pathogen fences are highlighted by the real Lezer parser (see the
// markedHighlight callback), NOT by hljs-as-javascript — which split dashed
// style properties like `stroke-width` into two differently-colored tokens.

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const BLOG_DIR = join(ROOT, 'website', 'blog');
const OUTPUT_FILE = join(ROOT, 'playground', 'utils', 'blog-content.js');
const BLOG_DATA_TS = join(ROOT, 'website', 'generated', 'blog-data.ts');
const STATIC_BLOG_DIR = join(ROOT, 'website', 'blog-static');
const HLJS_STYLES_DIR = join(ROOT, 'node_modules', 'highlight.js', 'styles');

// A post's screenshots (website/blog/CLAUDE.md "Screenshots"): PNGs here, each
// with an optional .dark.png beside it, copied to blog-static/images/.
const IMAGES_DIR = join(BLOG_DIR, 'images');

// Syntax highlighting, for each post's own Marked instance
const highlightExtension = markedHighlight({
  emptyLangClass: 'hljs',
  langPrefix: 'hljs language-',
  highlight(code: string, lang: string) {
    if (lang === 'pathogen') {
      return highlightPathogen(code);
    }
    if (lang && hljs.getLanguage(lang)) {
      return hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
    }
    return hljs.highlightAuto(code).value;
  },
});

const MARKED_OPTIONS = {
  gfm: true,
  breaks: false,
};

interface Frontmatter {
  title?: string;
  slug?: string;
  date?: string;
  description?: string;
  [key: string]: string | undefined;
}

/**
 * Parse YAML frontmatter from markdown content
 * Returns { frontmatter, content } where frontmatter is an object
 */
function parseFrontmatter(markdown: string): { frontmatter: Frontmatter; content: string } {
  const frontmatterRegex = /^---\n([\s\S]*?)\n---\n/;
  const match = frontmatterRegex.exec(markdown);

  if (!match) {
    return { frontmatter: {}, content: markdown };
  }

  const frontmatterText = match[1];
  const content = markdown.slice(match[0].length);

  // Simple YAML parser for our frontmatter format
  const frontmatter: Frontmatter = {};
  const lines = frontmatterText.split('\n');

  for (const line of lines) {
    const colonIndex = line.indexOf(':');
    if (colonIndex === -1) continue;

    const key = line.slice(0, colonIndex).trim();
    let value = line.slice(colonIndex + 1).trim();

    // Remove surrounding quotes
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    frontmatter[key] = value;
  }

  return { frontmatter, content };
}

interface BlogEntry {
  slug: string;
  title: string;
  date: string;
  description: string;
  series?: string;
  seriesPart?: number;
  seriesDescription?: string;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** How a sample's folder is read: paths from the blog's folder, with `/` between names. */
function sampleIo(blogDir: string): SampleIo {
  return {
    list: async (folder) => {
      const entries = await fs.readdir(join(blogDir, folder), { recursive: true, withFileTypes: true });
      const top = join(blogDir, folder);
      return entries
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name).slice(top.length + 1).split('\\').join('/'));
    },
    readText: async (path) => fs.readFile(join(blogDir, path), 'utf-8'),
    size: async (path) => (await fs.stat(join(blogDir, path))).size,
  };
}

/**
 * Process <mini-workspace src="..."> tags in HTML.
 * Reads the .pathogen source + .svg file, generates progressive-enhancement HTML.
 */
async function processMiniWorkspaceTags(html: string, blogDir: string): Promise<string> {
  // Match <mini-workspace src="..."> with optional attributes
  const tagRegex =
    /<mini-workspace\s+([^>]*?)src="([^"]+)"([^>]*?)(?:\/>|><\/mini-workspace>|>[\s\S]*?<\/mini-workspace>)/g;

  const replacements: { match: string; replacement: string }[] = [];

  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(html)) !== null) {
    const [fullMatch, preAttrs, srcPath, postAttrs] = m;
    const allAttrs = `${preAttrs} ${postAttrs}`.trim();

    // Parse attributes
    const hasCodeOpen = /\bcode-open\b/.test(allAttrs);
    const captionMatch = /caption="([^"]*)"/.exec(allAttrs);
    const caption = captionMatch ? captionMatch[1] : '';

    // Resolve source file
    const sourceFile = join(blogDir, srcPath);
    let sourceCode = '';
    try {
      sourceCode = await fs.readFile(sourceFile, 'utf-8');
    } catch {
      console.warn(`  ⚠ mini-workspace: source not found: ${srcPath}`);
      continue;
    }

    // Read corresponding SVG file (same basename, .svg extension)
    const svgPath = sourceFile.replace(/\.[^.]+$/, '.svg');
    const svgFilename = srcPath.replace(/\.[^.]+$/, '.svg');
    let hasSvg = false;
    try {
      await fs.access(svgPath);
      hasSvg = true;
    } catch {
      // No SVG file available
    }

    // A sample with several files (a folder inside the post's samples folder;
    // modules-articles notes 02 and 03): its files go with it, for the code panel
    // and for Open in Playground. A sample the build can't use stops the build.
    const project = await sampleProject(srcPath, sampleIo(blogDir));

    // The font files a one-file sample loads from its folder (font files, note 110, 5h):
    // Open in Playground brings them into the new workspace. A sample with several
    // files lists its fonts among them.
    const fonts = project
      ? []
      : await sampleFonts(sourceCode, srcPath, async (blogPath) =>
          fs.access(join(blogDir, blogPath)).then(
            () => true,
            () => false,
          ),
        );

    // Build replacement HTML — raw source in <code> (HTML-escaped), no base64 or pre-highlighting.
    // The web component extracts source via textContent; CodeMirror highlights at runtime.
    const attrs = [
      hasCodeOpen ? 'code-open' : '',
      caption ? `caption="${caption}"` : '',
      fonts.length > 0 ? `data-fonts="${escapeHtml(JSON.stringify(fonts)).replace(/"/g, '&quot;')}"` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const svgFallback = hasSvg
      ? `\n  <img src="/blog/${svgFilename}" alt="${caption || 'SVG preview'}" loading="lazy">`
      : '';
    const sampleFiles = project ? `\n  ${sampleFilesHtml(project)}` : '';

    const replacement = `<mini-workspace ${attrs}>
  <code>${escapeHtml(sourceCode)}</code>${svgFallback}${sampleFiles}
</mini-workspace>`;

    replacements.push({ match: fullMatch, replacement });
  }

  // Apply replacements
  for (const { match, replacement } of replacements) {
    // A function, so a `$&` or `$$` in a sample's text is kept as written, not read as a pattern.
    html = html.replace(match, () => replacement);
  }

  return html;
}

async function buildBlog(): Promise<void> {
  console.log('Building blog...\n');

  // Check if blog directory exists
  try {
    await fs.access(BLOG_DIR);
  } catch {
    console.log('No blog directory found. Creating empty blog-content.js...');
    await fs.writeFile(
      OUTPUT_FILE,
      `// Auto-generated by scripts/build-blog.ts
// No blog posts found

export const blogIndex = [];
export const posts = {};
`,
    );
    return;
  }

  // Read all markdown files
  const files = await fs.readdir(BLOG_DIR);
  const mdFiles = files.filter((f) => f.endsWith('.md'));

  if (mdFiles.length === 0) {
    console.log('No markdown files found in website/blog/');
    await fs.writeFile(
      OUTPUT_FILE,
      `// Auto-generated by scripts/build-blog.ts
// No blog posts found

export const blogIndex = [];
export const posts = {};
`,
    );
    return;
  }

  const blogIndex: BlogEntry[] = [];
  const posts: Record<string, string> = {};
  // Every image file a post shows, and every image that can't be shown.
  const usedImages = new Set<string>();
  const imageProblems: string[] = [];

  for (const filename of mdFiles) {
    const filepath = join(BLOG_DIR, filename);
    const markdown = await fs.readFile(filepath, 'utf-8');

    const { frontmatter, content } = parseFrontmatter(markdown);

    // Validate required frontmatter
    if (!frontmatter.title || !frontmatter.slug || !frontmatter.date) {
      console.log(`  ✗ ${filename} (missing required frontmatter: title, slug, date)`);
      continue;
    }

    if (content.includes('Prerequisites callout: name what the reader')) {
      console.warn(`  ⚠ ${filename}: leftover Prerequisites scaffold from new-blog-post.ts — fill in or delete the callout`);
    }

    // An image on a line of its own (`![What it shows](images/name.png "Caption")`) becomes a
    // <figure> with its dark version; every other paragraph is unchanged. A Marked instance per
    // post, as the docs build has: the renderer names this post in its messages.
    const renderer = docImageRenderer(filename, IMAGES_DIR, usedImages, imageProblems, BLOG_IMAGES);
    let html = new Marked(highlightExtension, { ...MARKED_OPTIONS, renderer }).parse(content) as string;

    // Process <mini-workspace src="..."> tags
    html = await processMiniWorkspaceTags(html, BLOG_DIR);

    blogIndex.push({
      slug: frontmatter.slug,
      title: frontmatter.title,
      date: frontmatter.date,
      description: frontmatter.description || '',
      ...(frontmatter.series ? { series: frontmatter.series } : {}),
      ...(frontmatter.seriesPart ? { seriesPart: Number.parseInt(frontmatter.seriesPart, 10) } : {}),
      ...(frontmatter.seriesDescription ? { seriesDescription: frontmatter.seriesDescription } : {}),
    });

    posts[frontmatter.slug] = html;

    console.log(`  ✓ ${filename} → ${frontmatter.slug}`);
  }

  // Before anything is written: a post never ships with a broken image.
  if (imageProblems.length > 0) {
    throw new Error(
      `${imageProblems.length} image(s) can't be shown (${BLOG_IMAGES.guide}):\n${imageProblems.map((p) => `  - ${p}`).join('\n')}`,
    );
  }

  // Sort by date (newest first)
  blogIndex.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Generate the JavaScript module
  const escapeForTemplate = (str: string): string =>
    str.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

  let output = `// Auto-generated by scripts/build-blog.ts
// Do not edit manually - edit the markdown files in /website/blog/ instead

export const blogIndex = ${JSON.stringify(blogIndex, null, 2)};

export const posts = {
`;

  for (const [slug, html] of Object.entries(posts)) {
    output += `  '${slug}': \`${escapeForTemplate(html)}\`,\n`;
  }

  output += `};
`;

  await fs.writeFile(OUTPUT_FILE, output);

  console.log(`\nGenerated: playground/utils/blog-content.js`);
  console.log(`Posts: ${blogIndex.length}`);

  // Also emit a typed TS module for the worker bundle.
  // Pick only the BlogPostMeta fields — series keys on the latest post would
  // fail the emitted object literal's excess-property check.
  const latestEntry = blogIndex[0];
  const latest = latestEntry
    ? {
        slug: latestEntry.slug,
        title: latestEntry.title,
        date: latestEntry.date,
        description: latestEntry.description,
      }
    : undefined;
  const blogDataTs = latest
    ? `// Auto-generated by scripts/build-blog.ts. Do not edit by hand.
export interface BlogPostMeta {
  slug: string;
  title: string;
  date: string;
  description: string;
}

export const latestBlogPost: BlogPostMeta = ${JSON.stringify(latest, null, 2)};
`
    : `// Auto-generated by scripts/build-blog.ts. Do not edit by hand.
export interface BlogPostMeta {
  slug: string;
  title: string;
  date: string;
  description: string;
}

export const latestBlogPost: BlogPostMeta | null = null;
`;
  await fs.mkdir(dirname(BLOG_DATA_TS), { recursive: true });
  await fs.writeFile(BLOG_DATA_TS, blogDataTs);
  console.log(`Generated: website/generated/blog-data.ts`);

  // ─── Generate static HTML blog pages ──────────────────────────────
  console.log('\nGenerating static blog HTML pages...');

  const githubDark = await fs.readFile(join(HLJS_STYLES_DIR, 'github-dark.css'), 'utf-8');

  await fs.mkdir(STATIC_BLOG_DIR, { recursive: true });

  // The posts' screenshots, served at /blog/images/ (build-website copies blog-static to /blog).
  const unusedImages = copyDocImages(usedImages, IMAGES_DIR, join(STATIC_BLOG_DIR, 'images'), listDocImages(IMAGES_DIR));
  if (usedImages.size > 0) console.log(`Copied: ${usedImages.size} image(s) to website/blog-static/images/`);
  if (unusedImages.length > 0) {
    console.log(`Note: ${unusedImages.length} image(s) in website/blog/images/ are in no post: ${unusedImages.join(', ')}`);
  }

  const SITE_URL = 'https://pathogen.studio';

  function escapeHtmlAttr(str: string): string {
    return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderBlogShell({
    title,
    description,
    path,
    content,
    headExtra = '',
    breadcrumbs = [] as { label: string; href?: string }[],
  }: {
    title: string;
    description: string;
    path: string;
    content: string;
    headExtra?: string;
    breadcrumbs?: { label: string; href?: string }[];
  }): string {
    const fullTitle = `${title} — Pathogen Studio`;
    const canonical = `${SITE_URL}${path}`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtmlAttr(fullTitle)}</title>
  <meta name="description" content="${escapeHtmlAttr(description)}">
  <link rel="canonical" href="${canonical}">
  <meta property="og:title" content="${escapeHtmlAttr(fullTitle)}">
  <meta property="og:description" content="${escapeHtmlAttr(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:type" content="article">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Baumans&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=DM+Serif+Display:ital@0;1&family=Inconsolata:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/styles/theme.css">
  <script>
    // Flash prevention — apply saved theme before paint
    (function(){var t=localStorage.getItem('pathogen-theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);document.documentElement.setAttribute('data-active-theme',t)}else{document.documentElement.setAttribute('data-active-theme',window.matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')}})();
  </script>
  ${headExtra}
  <style>
    /* Reset */
    * { box-sizing: border-box; margin: 0; padding: 0; }
    /* body styles (font-family, background, color, atmospheric grain) are
     * defined globally in /styles/theme.css. */

    /* Site header is shared via /styles/site-header.css */
    .site-header { position: sticky; top: 0; z-index: 50; }

    /* Breadcrumb */
    .breadcrumb-bar {
      border-bottom: 1px solid var(--border-color, #e2e8f0);
      padding: 0.625rem 1rem;
      min-height: 32px;
    }
    .breadcrumb {
      display: flex; align-items: center;
      font-size: 0.8125rem; color: var(--text-secondary, #666);
      max-width: 800px; margin: 0 auto;
    }
    .breadcrumb-link {
      color: var(--text-secondary, #666); text-decoration: none;
      transition: color 0.15s ease;
    }
    .breadcrumb-link:hover { color: var(--accent-color, #10b981); text-decoration: underline; }
    .breadcrumb-current { color: var(--text-primary, #1a1a2e); font-weight: 500; }
    .breadcrumb .separator { margin: 0 0.5rem; color: var(--text-tertiary, #94a3b8); }

    /* Blog content area */
    .blog-main { max-width: 800px; margin: 0 auto; padding: 2rem 1rem; }

    /* Content styling — mirrors docs content area */
    .blog-content h2 { margin: 1.5rem 0 1rem; font-size: 1.25rem; font-weight: 600; padding-bottom: 0.5rem; border-bottom: 1px solid var(--border-color, #e2e8f0); }
    .blog-content h3 { margin: 1.5rem 0 0.75rem; font-size: 1rem; font-weight: 600; }
    .blog-content h4 { margin: 1rem 0 0.5rem; font-size: 0.9375rem; font-weight: 600; }
    .blog-content p { margin: 0 0 1rem; line-height: 1.6; }
    code { font-family: 'Inconsolata', monospace; font-size: 0.875em; background: var(--bg-tertiary, #f0f1f2); padding: 0.125rem 0.375rem; border-radius: 3px; }
    pre { border-radius: 8px; overflow-x: auto; font-family: monospace; font-size: 0.875rem; line-height: 1.5; margin: 0 0 1rem; }
    pre code { background: none; padding: 1rem; display: block; font-size: inherit; font-family: inherit; }
    .blog-content ul, .blog-content ol { margin: 0 0 1rem; padding-left: 1.5rem; }
    .blog-content li { margin-bottom: 0.5rem; line-height: 1.5; }
    table { width: 100%; border-collapse: collapse; margin: 0 0 1rem; font-size: 0.875rem; }
    th, td { padding: 0.75rem; text-align: left; border-bottom: 1px solid var(--border-color, #e2e8f0); }
    th { font-weight: 600; background: var(--bg-secondary, #fff); }
    td code { white-space: nowrap; }
    hr { border: none; border-top: 1px solid var(--border-color, #e2e8f0); margin: 2rem 0; }
    .blog-content a { color: var(--accent-color, #10b981); }
    .blog-content img { max-width: 100%; height: auto; border-radius: 8px; }
    /* A post's screenshots: the docs' figure, with a dark version (playground/utils/doc-image-css.ts). */
    ${docImageCss}
    .blog-content blockquote { border-left: 3px solid var(--accent-color, #10b981); padding-left: 1rem; margin: 0 0 1rem; color: var(--text-secondary, #64748b); }
    reactive-svg { display: block; margin: 1.5rem 0; }

    /* Blog index cards */
    .blog-cards { display: flex; flex-direction: column; gap: 1.5rem; }
    .blog-card {
      display: block; padding: 1.5rem; border-radius: 12px;
      border: 1px solid var(--border-color, #e2e8f0);
      background: var(--bg-secondary, #fff);
      text-decoration: none; color: inherit;
      transition: box-shadow 0.15s ease, border-color 0.15s ease;
    }
    .blog-card:hover {
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.07), 0 2px 4px -1px rgba(0,0,0,0.04);
      border-color: var(--accent-color, #10b981);
    }
    .blog-card h2, .blog-card h3 { margin: 0 0 0.5rem; font-size: 1.125rem; font-weight: 600; border: none; padding: 0; }
    .blog-card time, .blog-card-part { font-size: 0.8125rem; color: var(--text-tertiary, #94a3b8); }
    .blog-card p { margin: 0.5rem 0 0; font-size: 0.9375rem; color: var(--text-secondary, #64748b); line-height: 1.5; }

    /* Series grouping on the index */
    .blog-series {
      display: flex; flex-direction: column; gap: 1rem;
      padding: 1.5rem; border-radius: 12px;
      border: 1px solid var(--border-color, #e2e8f0);
      background: var(--bg-primary, #f8fafc);
    }
    .blog-series-header h2 { margin: 0 0 0.5rem; font-size: 1.25rem; font-weight: 600; border: none; padding: 0; }
    .blog-series-eyebrow {
      margin: 0 0 0.375rem; font-size: 0.75rem; font-weight: 600;
      letter-spacing: 0.05em; text-transform: uppercase;
      color: var(--accent-color, #10b981);
    }
    .blog-series-description { margin: 0; font-size: 0.9375rem; color: var(--text-secondary, #64748b); line-height: 1.5; }
    .blog-series-spotlight { border-color: var(--accent-color, #10b981); background: var(--bg-secondary, #fff); }
    .blog-series-pill {
      display: inline-block; margin-bottom: 0.5rem; padding: 0.1875rem 0.625rem;
      border-radius: 999px; font-size: 0.6875rem; font-weight: 700;
      letter-spacing: 0.06em; text-transform: uppercase;
      color: var(--bg-secondary, #fff); background: var(--accent-color, #10b981);
    }
    .blog-series-earlier-label { margin: 0 0 0.375rem; font-size: 0.8125rem; font-weight: 600; color: var(--text-secondary, #64748b); }
    .blog-series-earlier ol { margin: 0; padding-left: 1.375rem; display: flex; flex-direction: column; gap: 0.375rem; }
    .blog-series-earlier li { font-size: 0.9375rem; line-height: 1.4; }
    .blog-series-earlier a { color: inherit; text-decoration: none; }
    .blog-series-earlier a:hover { color: var(--accent-color, #10b981); text-decoration: underline; }
    .blog-series-earlier time { font-size: 0.8125rem; color: var(--text-tertiary, #94a3b8); margin-left: 0.375rem; }

    /* Post header */
    .post-header { margin-bottom: 2rem; }
    .post-header h1 { font-size: 1.75rem; font-weight: 600; margin-bottom: 0.5rem; }
    .post-meta { font-size: 0.875rem; color: var(--text-secondary, #64748b); }
    .back-link { display: inline-block; margin-bottom: 1.5rem; font-size: 0.875rem; color: var(--accent-color, #10b981); text-decoration: none; }
    .back-link:hover { text-decoration: underline; }

    /* Syntax highlighting */
    ${githubDark.replace(/\\/g, '\\\\').replace(/`/g, '\\`')}
    ${pathogenCodeCssDark}

    @media (max-width: 768px) {
      .blog-main { padding: 1.5rem 0.75rem; }
      .blog-content pre { font-size: 0.8125rem; }
      .blog-content table { display: block; overflow-x: auto; }
    }
  </style>
  <link rel="stylesheet" href="/styles/site-header.css">
</head>
<body>
  ${siteHeaderHtml({ pathname: path, context: 'static' })}
  ${
    breadcrumbs.length > 0
      ? `<div class="breadcrumb-bar"><nav class="breadcrumb" aria-label="Breadcrumb">${breadcrumbs
          .map(
            (crumb, i) =>
              `${i > 0 ? '<span class="separator">/</span>' : ''}${
                crumb.href
                  ? `<a class="breadcrumb-link" href="${crumb.href}">${crumb.label}</a>`
                  : `<span class="breadcrumb-current">${crumb.label}</span>`
              }`,
          )
          .join('')}</nav></div>`
      : ''
  }
  <main class="blog-main">
    ${content}
  </main>
  <auth-modal></auth-modal>
  <!-- Eagerly register the <color-input> custom element so the chip and inspector
       color pickers can mount. Same load pattern as playground/index.html.
       Without this, <pathogen-color-input> waits on whenDefined('color-input')
       indefinitely and renders an empty shadow root — the bug was that the
       inspector chips and mini-workspace glass-bar chips both looked blank and
       didn't respond to clicks on blog pages. -->
  <script type="importmap">
    {
      "imports": {
        "hdr-color-input": "/vendor/hdr-color-input.js"
      }
    }
  </script>
  <script type="module" src="/vendor/hdr-color-input.js"></script>
  <script src="/components/shared/theme-toggle.js" type="module"></script>
  <script src="/components/shared/account-menu.js" type="module"></script>
  <script src="/components/shared/auth-modal.js" type="module"></script>
  <script src="/components/blog/reactive-svg.js" type="module"></script>
  <!-- shared pan/zoom controller (window.PathogenPanZoom) — load before mini-preview -->
  <script src="/dist/pan-zoom.global.js"></script>
  <script src="/components/blog/mini-workspace.js" type="module"></script>
  <script src="/components/blog/mini-preview.js" type="module"></script>
</body>
</html>`;
  }

  // Generate blog index page
  const blogPostingsJsonLd = blogIndex.map((entry) => ({
    '@type': 'BlogPosting',
    headline: entry.title,
    description: entry.description,
    datePublished: entry.date,
    url: `${SITE_URL}/blog/${entry.slug}`,
  }));

  const indexJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: 'Pathogen Blog',
    description: 'Tutorials, deep-dives, and updates about pathogen-lang — written in plain language for people who build things with code',
    url: `${SITE_URL}/blog`,
    publisher: { '@type': 'Organization', name: 'Pedestal Design', url: SITE_URL },
    blogPost: blogPostingsJsonLd,
  });

  const formatCardDate = (date: string): string =>
    new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    });

  // Card titles are h3 inside a series section so the series h2 keeps
  // heading authority over its children.
  const renderIndexCard = (entry: BlogEntry, headingTag: 'h2' | 'h3' = 'h2'): string => `    <article class="blog-card" onclick="location.href='/blog/${entry.slug}'">
      <a href="/blog/${entry.slug}" style="text-decoration:none;color:inherit;display:block;">
        <${headingTag}>${escapeHtmlAttr(entry.title)}</${headingTag}>
        <time datetime="${entry.date}">${formatCardDate(entry.date)}</time>${entry.seriesPart ? `<span class="blog-card-part"> · Part ${entry.seriesPart}</span>` : ''}
        ${entry.description ? `<p>${escapeHtmlAttr(entry.description)}</p>` : ''}
      </a>
    </article>`;

  // Group same-series posts — wherever they fall in the date-desc index, so an
  // interleaved non-series post can't split the section — into one labeled
  // series section anchored at the series' newest post; parts render ascending.
  type IndexGroup = { series: string; entries: BlogEntry[] } | { series?: undefined; entry: BlogEntry };
  const seriesEntries = new Map<string, BlogEntry[]>();
  for (const entry of blogIndex) {
    if (!entry.series) continue;
    const run = seriesEntries.get(entry.series) ?? [];
    run.push(entry);
    seriesEntries.set(entry.series, run);
  }
  const indexGroups: IndexGroup[] = [];
  const emittedSeries = new Set<string>();
  for (const entry of blogIndex) {
    if (entry.series) {
      if (emittedSeries.has(entry.series)) continue;
      emittedSeries.add(entry.series);
      indexGroups.push({ series: entry.series, entries: seriesEntries.get(entry.series)! });
    } else {
      indexGroups.push({ entry });
    }
  }

  const indexCards = indexGroups
    .map((group) => {
      if (group.series === undefined) return renderIndexCard(group.entry);
      const parts = [...group.entries].sort((a, b) => (a.seriesPart ?? 0) - (b.seriesPart ?? 0));
      const seriesDescription = parts.find((e) => e.seriesDescription)?.seriesDescription;
      const seriesId = `series-${group.series
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}`;
      // Latest-part spotlight: when the newest part is a LATE ADDITION to
      // the series (published well after the part before it), it renders as
      // a full accented card under the series header and earlier parts
      // collapse into a compact ordered list. A series published in one
      // sequential run keeps the plain all-cards layout — its last part
      // isn't news relative to the block.
      const newest = parts.reduce((best, e) => {
        if (e.date > best.date) return e;
        if (e.date === best.date && (e.seriesPart ?? 0) > (best.seriesPart ?? 0)) return e;
        return best;
      }, parts[0]);
      const earlier = parts.filter((e) => e !== newest);
      const LATE_ADDITION_GAP_MS = 14 * 24 * 60 * 60 * 1000;
      const prevDate = earlier.reduce<string | null>((max, e) => (max === null || e.date > max ? e.date : max), null);
      const isLateAddition = prevDate !== null &&
        new Date(newest.date).getTime() - new Date(prevDate).getTime() >= LATE_ADDITION_GAP_MS;
      if (!isLateAddition) {
        return `    <section class="blog-series" aria-labelledby="${seriesId}">
      <header class="blog-series-header">
        <p class="blog-series-eyebrow">Series · ${parts.length} ${parts.length === 1 ? 'part' : 'parts'}</p>
        <h2 id="${seriesId}">${escapeHtmlAttr(group.series)}</h2>
        ${seriesDescription ? `<p class="blog-series-description">${escapeHtmlAttr(seriesDescription)}</p>` : ''}
      </header>
${parts.map((e) => renderIndexCard(e, 'h3')).join('\n')}
    </section>`;
      }
      const NEW_WINDOW_MS = 45 * 24 * 60 * 60 * 1000;
      const pillWord = Date.now() - new Date(newest.date).getTime() < NEW_WINDOW_MS ? 'New' : 'Latest';
      const spotlight = `    <article class="blog-card blog-series-spotlight" onclick="location.href='/blog/${newest.slug}'">
      <a href="/blog/${newest.slug}" style="text-decoration:none;color:inherit;display:block;">
        <span class="blog-series-pill">${pillWord}${newest.seriesPart ? ` · Part ${newest.seriesPart}` : ''}</span>
        <h3>${escapeHtmlAttr(newest.title)}</h3>
        <time datetime="${newest.date}">${formatCardDate(newest.date)}</time>
        ${newest.description ? `<p>${escapeHtmlAttr(newest.description)}</p>` : ''}
      </a>
    </article>`;
      const earlierList = earlier.length === 0 ? '' : `    <nav class="blog-series-earlier" aria-label="Earlier parts of ${escapeHtmlAttr(group.series)}">
      <p class="blog-series-earlier-label">Earlier in this series:</p>
      <ol>
${earlier.map((e) => `        <li${e.seriesPart ? ` value="${e.seriesPart}"` : ''}><a href="/blog/${e.slug}">${escapeHtmlAttr(e.title)}</a><time datetime="${e.date}">${formatCardDate(e.date)}</time></li>`).join('\n')}
      </ol>
    </nav>`;
      return `    <section class="blog-series" aria-labelledby="${seriesId}">
      <header class="blog-series-header">
        <p class="blog-series-eyebrow">Series · ${parts.length} ${parts.length === 1 ? 'part' : 'parts'}</p>
        <h2 id="${seriesId}">${escapeHtmlAttr(group.series)}</h2>
        ${seriesDescription ? `<p class="blog-series-description">${escapeHtmlAttr(seriesDescription)}</p>` : ''}
      </header>
${spotlight}
${earlierList}
    </section>`;
    })
    .join('\n');

  const indexPage = renderBlogShell({
    title: 'Blog',
    description: 'Tutorials, deep-dives, and updates about pathogen-lang — written in plain language for people who build things with code',
    path: '/blog',
    breadcrumbs: [{ label: 'Home', href: '/' }, { label: 'Blog' }],
    content: `
    <h1>Blog</h1>
    <p style="color:var(--text-secondary);margin-bottom:2rem;">Tutorials, deep-dives, and updates about pathogen-lang — written in plain language for people who build things with code</p>
    <div class="blog-cards">
${indexCards}
    </div>`,
    headExtra: `<script type="application/ld+json">${indexJsonLd}</script>`,
  });

  await fs.writeFile(join(STATIC_BLOG_DIR, 'index.html'), indexPage);
  console.log('  ✓ blog-static/index.html');

  // Generate individual post pages
  for (const entry of blogIndex) {
    const html = posts[entry.slug];
    if (!html) continue;

    const dateFormatted = new Date(entry.date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    });

    const postJsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: entry.title,
      description: entry.description,
      datePublished: entry.date,
      url: `${SITE_URL}/blog/${entry.slug}`,
      author: { '@type': 'Organization', name: 'Pedestal Design', url: SITE_URL },
    });

    const postPage = renderBlogShell({
      title: entry.title,
      description: entry.description || `${entry.title} — a blog post from Pathogen`,
      path: `/blog/${entry.slug}`,
      breadcrumbs: [
        { label: 'Home', href: '/' },
        { label: 'Blog', href: '/blog' },
        { label: entry.title },
      ],
      content: `<article>
      <header class="post-header">
        <h1>${escapeHtmlAttr(entry.title)}</h1>
        <p class="post-meta"><time datetime="${entry.date}">${dateFormatted}</time></p>
      </header>
      <div class="blog-content">
        ${html.replace(/^<h1[^>]*>[\s\S]*?<\/h1>\n?/, '')}
      </div>
    </article>`,
      headExtra: `<script type="application/ld+json">${postJsonLd}</script>`,
    });

    await fs.writeFile(join(STATIC_BLOG_DIR, `${entry.slug}.html`), postPage);
    console.log(`  ✓ blog-static/${entry.slug}.html`);
  }

  console.log(`\nStatic blog pages: ${blogIndex.length + 1} files`);
}

const program = new Command();
program
  .name('build-blog')
  .description('Convert blog markdown posts to a JavaScript module')
  .action(async () => {
    try {
      await buildBlog();
    } catch (err) {
      console.error('Build failed:', err);
      process.exit(1);
    }
  });
program.parse();
