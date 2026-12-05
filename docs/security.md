# Security & SVG Sanitization

Pathogen produces SVG that is meant to be safe to embed inline in a host page or serve as `image/svg+xml` from a top-level navigation, even when the source `.pathogen` was authored by an untrusted party. This page documents the contract — what the compiler will accept, what it will reject, and what guarantees the output gives downstream consumers.

The contract exists because SVG renderers have a long history of being used to exfiltrate data, restyle host pages, and execute scripts. The article [*On Scratch SVG Sanitization*](https://muffin.ink/blog/scratch-svg-sanitization/) catalogs eleven classes of attacks against the Scratch project's SVG pipeline, several of which apply to any system that emits user-influenced SVG. Pathogen's contract closes those attack classes at the producer.

## Compiler contract

> **Compiled SVG output is safe to embed inline OR serve as `image/svg+xml` from arbitrary `.pathogen` source.**

This means the SVG that comes out of `compile() → buildSvgTree() → toSvgString()` is guaranteed to contain:

- No `<script>`, `<iframe>`, `<foreignObject>`, `<a>`, `<animate>`, `<animateTransform>`, `<animateMotion>`, `<set>`, `<discard>`, `<handler>`, or `<listener>` elements.
- No `on*` event-handler attributes on any element.
- No `href` or `xlink:href` attribute pointing anywhere except a local fragment (`#name`) or a `data:image/...` URI. No `http:`, `https:`, `javascript:`, `data:text/html`, or protocol-relative URLs.
- No CSS `url(...)`, `image-set(...)`, `image(...)`, `src(...)`, `var(...)`, `calc(...)`, `expression(...)`, `attr(...)`, `@import`, or CSS escape sequences (`\xx`) in any style value.
- No CSS comments inside style values.
- Identifiers (layer names, mask/clipPath/gradient/pattern/marker IDs, `CSSVar()` names) restricted to the CSS-ident grammar: `--?[A-Za-z_][A-Za-z0-9_-]*`.

Anything that would violate this contract is rejected at evaluate-time with a Pathogen error citing the source line and column.

## What's allowed in `style { … }` blocks

Pathogen uses a strict allow-list for style values. Allowed value forms are:

- **Numbers**, with optional unit: `px`, `em`, `rem`, `%`, `deg`, `rad`, `turn`, `s`, `ms`, `pt`, `pc`, `in`, `cm`, `mm`, `vw`, `vh`, `vmin`, `vmax`, `fr`, `ch`, `ex`. Example: `stroke-width: 2`, `font-size: 1.25rem`, `transform: rotate(45deg)`. The unit is optional for a bare value like this, but **inside a CSS function it is checked per function** — `blur()` requires a length, `cubic-bezier()` requires bare numbers — see [Argument Units](#syntax-argument-units). That check is a correctness guard, not a security boundary: it prevents emitting declarations browsers silently drop.
- **CSS hex colors**: `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`. Example: `fill: "#e63946"`.
- **CSS keyword identifiers** (matching `[A-Za-z_][A-Za-z0-9_-]*`): `none`, `currentColor`, `bold`, `inherit`, `initial`, etc.
- **CSS color functions** from a fixed allow-list: `oklch(...)`, `oklab(...)`, `lch(...)`, `lab(...)`, `rgb(...)`, `rgba(...)`, `hsl(...)`, `hsla(...)`, `hwb(...)`, `color(...)`, `color-mix(...)`, `light-dark(...)`. Example: `fill: oklch(0.7 0.15 240)`.
- **CSS transform, filter, basic-shape, and timing functions** from the same fixed allow-list: the `translate`/`rotate`/`scale`/`skew`/`matrix`/`perspective` families, the 10 filter functions (`blur`, `brightness`, `contrast`, `drop-shadow`, `grayscale`, `hue-rotate`, `invert`, `opacity`, `saturate`, `sepia`), `inset`/`circle`/`ellipse`/`polygon`/`path`, and `cubic-bezier`/`steps`. Filter functions are **space-separated** — a top-level comma inside them (or between chained filters) is a compile error, since it would emit invalid CSS the browser silently drops. See [CSS Function Values](#syntax-css-function-values).
- **Local fragment refs** (`#ident`) on properties that take URLs: `mask`, `clip-path`, `filter`, `fill`, `stroke`. Example: `mask: "#myMask"`.
- **Quoted strings** on string-typed properties: `font-family`, `content`. Pathogen's own string quotes are gone before the value is checked, so `font-family: "Inter, sans-serif"` is checked as a list of names. A value whose text itself starts and ends with the same quote, such as `font-family: "'Inter', 'Inter Fallback'"`, is accepted as a whole: the forms listed under [Compiler contract](#security-compiler-contract), and angle brackets, are refused anywhere in it, and nothing else inside it is checked. CSS's own list form works too: `font-family: Arial, "Times New Roman", serif`. Each quoted name is taken whole and keeps its quotes. As above, the forms listed under [Compiler contract](#security-compiler-contract), and angle brackets, are refused anywhere in the value, quotes included, and nothing else inside the quotes is checked. Text right after a closing quote, such as `"a"b`, is refused. Either way, the value can't reach another property: every style value goes into the SVG as an attribute of its own, such as `font-family="…"`, with any `"` written as `&quot;`, so a `;` inside it starts no new property. A `font-family` that is a single name with a dot in it or a leading digit, such as a font file's name (`Inter.var`, `3D-Font`), goes into the SVG in quotes, since CSS reads such a name only in quotes: `font-family: '3D-Font'` gives `font-family="'3D-Font'"`. The quotes are added only to a name that starts with a letter or digit and holds nothing but letters, digits, `.`, `-` and `_`, so nothing in it can close the quotes or start a second name.
- **Pathogen `CSSVar()` values** (auto-converted to `var(...)` during emission). Use this instead of writing `var()` literally — see below.

Backtick template interpolation (whole-value or fragments inside a value) is evaluated **before** this allow-list runs — the interpolated result is validated exactly like a hand-written value, so interpolation cannot smuggle in a rejected form. `var()` is the one form the compiler may emit itself (from a `CSSVar()` reference); those emitted strings are allow-listed individually, so a `var()` that merely appears elsewhere in the same value — hand-typed or produced by interpolation — is still rejected.

What's **rejected**:

```pathogen
// Rejected: url() with any argument
define PathLayer('a') #{ background-image: "url(https://evil.example/log)"; };

// Rejected: var() — use CSSVar() instead
define PathLayer('a') #{ fill: "var(--brand)"; };

// Rejected: calc() in style values
define PathLayer('a') #{ stroke-width: "calc(2px + 1em)"; };

// Rejected: image-set, image, src, expression, attr
define PathLayer('a') #{ background-image: "image-set('foo.png' 1x)"; };

// Rejected: CSS escape sequences
define PathLayer('a') #{ fill: "\\75\\72\\6c(...)"; };

// Rejected: CSS comments in values
define PathLayer('a') #{ fill: "/* comment */ red"; };
```

If your design needs CSS variables, use Pathogen's `CSSVar()` constructor — see the [CSSVar docs](#css-var-cssvar-type). The compiler will emit a properly-formed `var(--name, fallback)` reference for you.

## What's allowed as identifiers

`CSSVar()` names, layer names, and the `id` argument to `Mask()`, `ClipPath()`, `Pattern()`, `Marker()`, `LinearGradient()`, `RadialGradient()`, `ConicGradient()`, `MeshGradient()`, `FreeformGradient()`, and `TopoGradient()` must match the CSS-ident grammar:

- `CSSVar()` names: `--?[A-Za-z_][A-Za-z0-9_-]*` and must start with `--`. Example: `--primary`, `--brand-color`.
- Other identifiers: `[A-Za-z_][A-Za-z0-9_-]*`. Example: `myMask`, `gradient_1`.

Spaces, punctuation, quotes, braces, semicolons, and CSS escape sequences are rejected. The restriction exists because identifiers reach the SVG `id` attribute, the CSS `@property` rule, and various URL-fragment refs — anywhere a parser-mismatch could let an attacker break out into a different syntactic context.

## What `SVGDocumentFragment()` rejects

`SVGDocumentFragment("...")` accepts a literal string of SVG markup and inserts it into the compiled output. Because the string is user-supplied, it is run through a sanitizer that rejects:

- **All elements except** an explicit allow-list: `defs`, `g`, `symbol`, `use`, `path`, `circle`, `ellipse`, `line`, `polygon`, `polyline`, `rect`, `image`, `text`, `tspan`, `linearGradient`, `radialGradient`, `pattern`, `mask`, `clipPath`, `marker`, `stop`, `filter`, and the SVG filter primitives (`feBlend`, `feColorMatrix`, `feGaussianBlur`, `feMerge`, `feMergeNode`, … the full `fe*` family). Anything not on this list — including HTML/MathML containers such as `<div>`, `<meta>`, `<img>`, `<math>` — is rejected. (This is an allow-list: unknown elements fail closed, so a novel breakout element cannot slip through.)
- All `on*` event-handler attributes (including any namespace-prefixed `*:on…` alias).
- Inline `style="..."` attributes (and `*:style` aliases) and `<style>` blocks. Use a Pathogen `style { … }` block on the surrounding layer instead — that goes through the value allow-list above.
- `href` / `xlink:href` (and any namespace-prefixed `*:href`) attributes whose value is not a local fragment (`#name`). A `data:image/(png|jpeg|gif|webp|svg+xml);base64,...` URI is additionally allowed **only** on `<image>` / `<feImage>` (rendered in image mode); on `<use>` and every other element the value must be a local fragment.
- Presentation attributes that take a `url(...)` value — `fill`, `stroke`, `mask`, `clip-path`, `filter`, `marker`, `marker-start`, `marker-mid`, `marker-end` — whose `url(...)` is not a local fragment (`url(#name)`). A remote or `data:` `url()` is rejected (outbound-fetch / tracking vector).
- Unquoted attribute values (not valid XML, and a tokenizer/parser mismatch surface).
- XML comments, CDATA sections, DOCTYPE declarations, and processing instructions.

A malformed fragment, a blocked element, or a forbidden attribute throws a Pathogen evaluator error with line/column information.

## Playground & blog rendering

When the playground or the static blog renders compiled SVG, it does so inside a sandboxed iframe with a strict Content-Security-Policy (`default-src 'none'; script-src 'none'; style-src 'unsafe-inline' data:; font-src data:; img-src data:; connect-src 'none'`). The fonts it draws text with reach it as `data:` URIs from the page, never by the iframe fetching them. This is defense in depth: even if the compiler produced unsafe content (it won't), the iframe sandbox prevents the SVG from affecting the host page or making outbound requests.

The VS Code preview renders compiled SVG inside the extension's webview, under its own Content-Security-Policy: everything is refused by default (`default-src 'none'`, including `connect-src 'none'`), scripts load only from the extension's own bundled files, and fonts and images come only as `data:` URIs or from the extension's own files. Fonts reach the preview from the extension itself, never by the page fetching them.

If you embed `dist/index.global.js` in your own page and feed it user-supplied `.pathogen` source, you inherit the compiler contract automatically — the SVG produced is safe to embed inline. We still recommend you mount it inside your own iframe + CSP for layered defense.

## Compile-side inputs

Everything above is about what a program *outputs*. A program can also cause files to be *read* while it compiles: the fonts named by `@font`, and the files it imports. These reads follow fixed rules:

- **Only inside the project folder.** A file path can't leave the program's [project folder](#projects-the-project-folder): a path that tries (`../../.ssh/id_rsa`) is an error before anything is read, and so is a symbolic link inside the project that points outside it. A link leaves if it leads to a folder outside the project, or passes through one on its way back in; the folders above the project, which a link written as a full path goes through, don't count. Nothing outside the project is looked at, so the error messages never tell a program what exists there. The search for `pathogen.json` stops before your home folder, so a stray `pathogen.json` there can't widen the fence. A font *family name* is looked up in your font folders and the system font folders, but there the tool picks the file by the font naming convention — a program can't name an arbitrary file that way.
- **Only fonts, and only for reading.** A file named by `@font` must be a font file. A program can't make the tools write or delete anything: they write only the outputs you ask for (`-o`, `--output-svg-file`, `--png`) and the font cache.
- **One kind of download.** The CLI and the VS Code extension may download a font family from Google Fonts (`fonts.googleapis.com` and `fonts.gstatic.com`) when it isn't on your computer. Nothing else is fetched: a font file is taken only from `fonts.gstatic.com`, redirects aren't followed, and a download is abandoned past 64 MB, after 10 minutes, or when no data arrives for 30 seconds. `--offline` or `PATHOGEN_OFFLINE=1` turns this off. The VS Code extension stays off until you trust a folder (VS Code's Restricted Mode); a single file opened without a folder is trusted unless you've changed VS Code's `security.workspace.trust.emptyWindow` setting.
- **An imported SVG file is read, never passed through.** An [SVG import](#svg-import-svg-import) is read by Pathogen's own reader, not a browser's. Scripts, `<foreignObject>`, animation, event attributes and links out of the file are dropped as it's read. An entity the file declares is read only when it's plain text (no `<`, `&` or `%`, so it can't hold markup or name another entity), and the text a file's entities come to is limited: to the file's own length, or to 64,000 characters for a shorter file. A file past that is refused, so a file reads as at most twice its length, or, for a shorter file, its length plus 64,000 characters. Only numbers (a shape's outline) and text (an attribute, a style value) come out of it. `el.styles` is checked against the [allow-list](#security-whats-allowed-in-style-blocks) as it's read, and text from `getAttribute` or `el.computedStyles` is checked when a program puts it into a style, as a value you type is. Nothing from the file is written into the output as markup. In the playground, the picture of an SVG file, your own or one on a public page's View source, is drawn as an image, which runs no scripts and loads nothing from outside the file.
- **The playground reads only the workspace's own files.** An `@font` path loads a font file from the workspace, by the same rules: only inside the workspace, and only a font file. Font families are fetched from Google Fonts in your browser.

## Reporting a vulnerability

If you find a way to violate the compiler contract above (CSS injection, identifier escape, fragment sanitizer bypass, or any path to an outbound request from rendered SVG), please open a GitHub issue tagged `security` with a minimal reproducing `.pathogen` source. We'll acknowledge within a few days and ship a fix.
