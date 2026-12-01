# Semantics audit

1512 programs, 2026-12-01. Baseline `929505451c63` vs the working tree. Seeded `Math.random`, fonts loaded once with downloads off; compared on the error message, the whole CompileResult and `generateSvg()`, with trace on for programs that draw up to 20000 commands (10 larger ones are listed under "compared with trace off").

| Outcome | Programs |
|---|---|
| unexplained | 1 |
| too-large | 4 |
| skipped | 50 |
| unchanged | 1457 |

## compared with trace off

These draw more than 20000 commands, where a traced compile takes minutes to hours. They are compared the same way without the per-command trace (`records`, `commands`): path data, layers, logs, warnings and the SVG still have to match.

- `project-docs/editor-perf/generated-heavy.pathogen` (52824 commands; unchanged)
- `project-docs/editor-perf/generated-wide.pathogen` (60003 commands; unchanged)
- `project-docs/glyph-halo-diagnosis/programs/01-as-written-standin-font.pathogen` (1026661 commands; unchanged)
- `project-docs/glyph-halo-diagnosis/programs/02-dash-unit-floor-3.pathogen` (109499 commands; unchanged)
- `project-docs/glyph-halo-diagnosis/programs/03-dash-unit-floor-6.pathogen` (72604 commands; unchanged)
- `project-docs/glyph-halo-diagnosis/programs/04-anchored-placement.pathogen` (75662 commands; unchanged)
- `project-docs/modules/verify/step1-probes/cycler-over-trace-limit.pathogen` (25001 commands; unchanged)
- `project-docs/pan-zoom-performance/grids-and-cycling.pathogen` (1267205 commands; unchanged)
- `project-docs/path-block-boolean-operations-audit/failure-matrix-iter-3-enc.pathogen` (23462 commands; unchanged)
- `project-docs/semi-circle-example/semi-circle-example.pathogen` (480320 commands; unchanged)

## unexplained

- `website/blog/samples/post22/architecture.pathogen`
  - $.logs[0]: undefined → {"line":36,"parts":[{"type":"string","value":"[warn] font-family: Inconsolata names the font inside ../../../../fonts/Inconsolata/Inconsolata-Regular.ttf, wh...

## too-large

- `project-docs/path-block-boolean-operations-audit/failure-matrix-2.pathogen` (no result after 240 s in the size check (one trace-off compile with the baseline), so it was stopped)
- `project-docs/path-block-boolean-operations-audit/failure-matrix-3-dashed.pathogen` (no result after 240 s in the size check (one trace-off compile with the baseline), so it was stopped)
- `project-docs/path-block-boolean-operations-audit/failure-matrix-3-solid.pathogen` (no result after 240 s in the size check (one trace-off compile with the baseline), so it was stopped)
- `project-docs/path-block-boolean-operations-audit/failure-matrix.pathogen` (no result after 240 s in the size check (one trace-off compile with the baseline), so it was stopped)

## skipped

- `docs/syntax.md:84` (the baseline parser rejects it)
- `docs/syntax.md:112` (the baseline parser rejects it)
- `docs/syntax.md:139` (the baseline parser rejects it)
- `docs/syntax.md:151` (the baseline parser rejects it)
- `docs/syntax.md:162` (the baseline parser rejects it)
- `website/blog/broken-lines-what-it-taught.md:134` (the baseline parser rejects it)
- `website/blog/broken-lines-what-it-taught.md:183` (the baseline parser rejects it)
- `website/blog/vscode-developer-experience.md:76` (the baseline parser rejects it)
- `project-docs/bulge-strokes/05-jitter.pathogen` (the baseline parser rejects it)
- `project-docs/bulge-strokes/06-halo-rebuilt.pathogen` (the baseline parser rejects it)
- `project-docs/bulge-strokes/06b-halo-lambdas.pathogen` (the baseline parser rejects it)
- `project-docs/chained-bezier-curves/clipped-quad-spline-demo.pathogen` (the baseline parser rejects it)
- `project-docs/chained-bezier-curves/clipped-quad-spline-schematic.pathogen` (the baseline parser rejects it)
- `project-docs/chained-bezier-curves/clipped-quad-spline.pathogen` (the baseline parser rejects it)
- `project-docs/chained-bezier-curves/control-point-viz.pathogen` (the baseline parser rejects it)
- `project-docs/chained-bezier-curves/cubic-spline-demo.pathogen` (the baseline parser rejects it)
- `project-docs/chained-bezier-curves/cubic-spline-schematic.pathogen` (the baseline parser rejects it)
- `project-docs/chained-bezier-curves/cubic-spline.pathogen` (the baseline parser rejects it)
- `project-docs/chained-bezier-curves/quad-spline-demo.pathogen` (the baseline parser rejects it)
- `project-docs/chained-bezier-curves/quad-spline-schematic.pathogen` (the baseline parser rejects it)
- `project-docs/chained-bezier-curves/quad-spline.pathogen` (the baseline parser rejects it)
- `project-docs/glyph-listing/blog/probes/specimen-bebas-neue.pathogen` (the baseline parser rejects it)
- `project-docs/glyph-listing/blog/probes/specimen-inconsolata.pathogen` (the baseline parser rejects it)
- `project-docs/glyph-listing/blog/probes/specimen-libre-baskerville.pathogen` (the baseline parser rejects it)
- `project-docs/glyph-listing/blog/probes/specimen-playfair-display.pathogen` (the baseline parser rejects it)
- `project-docs/glyph-listing/blog/probes/specimen-raleway.pathogen` (the baseline parser rejects it)
- `project-docs/landing-background/landing-bg.pathogen` (the baseline parser rejects it)
- `project-docs/mini-workspace-chrome-reduction/sample/source.pathogen` (the baseline parser rejects it)
- `project-docs/modules/verify/step3-probes/caller-local-assign.pathogen` (the baseline parser rejects it)
- `project-docs/modules/verify/step3-probes/caller-shadows-builtin.pathogen` (the baseline parser rejects it)
- `project-docs/modules/verify/step4-probes/const-reassigned-in-uncalled-fn.pathogen` (the baseline parser rejects it)
- `project-docs/modules/verify/step4-probes/const-redeclared.pathogen` (the baseline parser rejects it)
- `project-docs/modules/verify/step5-probes/builtin-enum.pathogen` (the baseline parser rejects it)
- `project-docs/modules/verify/step5-probes/builtin-let.pathogen` (the baseline parser rejects it)
- `project-docs/modules/verify/step5-probes/builtin-param-in-uncalled-fn.pathogen` (the baseline parser rejects it)
- `project-docs/modules/verify/step5-probes/builtin-shorthand.pathogen` (the baseline parser rejects it)
- `project-docs/observable-reactive-paths/demo-queries.pathogen` (the baseline parser rejects it)
- `project-docs/observable-reactive-paths/demo-subscriptions.pathogen` (the baseline parser rejects it)
- `project-docs/path-block-boolean-operations-audit/union-partial-overlap-repro.pathogen` (the baseline parser rejects it)
- `project-docs/path-block-boolean-operations-audit/union-speck-repro.pathogen` (the baseline parser rejects it)
- `project-docs/pathblock-intersects/pathblock-intersects-demo.pathogen` (the baseline parser rejects it)
- `project-docs/pattern-conic-gradient/phase3-demo.pathogen` (the baseline parser rejects it)
- `project-docs/radial-bar-chart/xor-arc-tangent-fix-verify.pathogen` (the baseline parser rejects it)
- `project-docs/stdlib-primers/content/noise/02-frequency-knob.pathogen` (the baseline parser rejects it)
- `project-docs/stdlib-primers/content/noise2/03-rows-of-field.pathogen` (the baseline parser rejects it)
- `project-docs/switch-case/demo-expression.pathogen` (the baseline parser rejects it)
- `project-docs/switch-case/demo-ranges.pathogen` (the baseline parser rejects it)
- `project-docs/switch-case/demo-shapes.pathogen` (the baseline parser rejects it)
- `project-docs/textblock-new-methods/to-code-snippet-block-demo.pathogen` (the baseline parser rejects it)
- `project-docs/textblock-new-methods/to-path-block-demo.pathogen` (the baseline parser rejects it)
