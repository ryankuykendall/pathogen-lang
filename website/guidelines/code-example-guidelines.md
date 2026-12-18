# Code Example Guidelines

Standards for code examples embedded in blog posts, documentation, and tutorials.

---

## 1. Rich Labeling and Text

- All key elements in a code example should be labeled where appropriate.
- Use descriptive text annotations to explain what the example demonstrates.
- Labels should be concise, readable, and positioned to avoid obstructing the geometry they describe.

---

## 2. Schematic Overlays

- Rendered SVGs should include relevant and rich schematic overlays that explain functionality and clarify intent.
- Schematic drawing and labeling is challenging — maintain precise, thoughtful composition to ensure overlays do not obfuscate (or get obfuscated by) the geometry, drawing, or imagery they annotate.
- Use geometry and text bounding boxes to assess and avoid collisions and obfuscation.
- See the full review checklist and anti-patterns list: [schematic-and-diagram-checklist-plus-antipatterns.md](./schematic-and-diagram-checklist-plus-antipatterns.md)

---

## 3. Interactive Code Examples

- Be liberal in identifying and adding interactive code examples (mini-workspaces).
- Interactive examples get users up to speed with the Pathogen language faster than static code blocks.
- Prefer `<mini-workspace>` embeds over static screenshots whenever the example benefits from live editing.

---

## 4. Visual Quality and Brand

- Code examples should be visually rich, elegantly crafted, beautiful, and sophisticated.
- Examples elevate the brand, identity, and perceived value of the Pathogen language.
- Avoid generic, minimal, or throwaway examples — every example is an opportunity to showcase capability and craft.

---

## 5. Toolchain Usage

- Use the existing toolchain for generating `.bbwp.html` and `.mw.html` files.
- Compile samples via the `/bbwp` skill or `npm run compile:bbwp`.
- Blog samples go through the mini-workspace pipeline (see `website/blog/CLAUDE.md` for details).

---

## 6. Code Snippet Formatting

- When including Pathogen Language code snippets in generated SVG files, pre-pad lines to preserve indentation for readability.
- Indentation is critical for conveying code structure — never flatten or strip leading whitespace from code rendered as SVG text.
- **Path blocks with more than one command are written multiline — one command per line:**

  ```pathogen
  let knife = @{
    m 90 -15
    l 0 130
  };
  ```

  not `let knife = @{ m 90 -15 l 0 130 };`. A block containing a single statement (e.g. `@{ circle(0, 0, 40); }`) may stay on one line.

- **Published samples use descriptive variable names.** Code in blog posts and docs is teaching material: `piece`, `seamNormal`, `tabStart` — never `p`, `n`, `a`. Allowed short names: loop indices (`i`, `j`, `k`) in numeric ranges, coordinate members (`.x`/`.y`), and the parametric fraction `t` (a documented API concept). This is doubly important because ten single letters — `m l h v c s q t a z` (and uppercase) — are path commands, and a variable with one of those names breaks in path-argument position with an unhelpful parse error (`let a = ...; M a.x a.y` fails because `a` is the arc command). Descriptive names sidestep the trap and read better.
- **Keep each layer in a variable, and draw through the variable.** Make the layer with its constructor, give it a name that says what is on it, and write `name.apply { … }`:

  ```pathogen
  let outline = PathLayer('outline') #{
    fill: none;
    stroke: #2b2a33;
  };
  let labels = TextLayer('labels') << kit.labelStyle;
  let panel = GroupLayer('panel') #{};
  panel.append(outline, labels);

  outline.apply {
    rect(20, 20, 160, 90);
  }
  labels.apply {
    text(100, 70)`panel`;
  }
  ```

  not `define PathLayer('outline') #{ … }` followed by `layer('outline').apply { … }`. Looking a layer up by a string works, but the variable reads better: the reader sees one name, not a name and a string that must match.
  - A style that is already a value (from a module, or built with `<<`) goes on with `<<`: `PathLayer('lines') << kit.lineStyle`. The constructor itself takes only a `#{ … }` written in place.
  - Two cases still need the older forms. The **default layer**, where bare path commands go, is `define default PathLayer(…)`: a constructor can't make one. A layer chosen by a **computed name** is `layer(name)`, as in `` layer(`shard${i % 3}`) ``.
  - This is for new samples (decided 2026-12-16). Published posts that use `define` and `layer('…')` stay as they are.
- **Run the formatter before publication** — `npm run format:samples -- <dir>`; enforced by validate-samples check #6. A list of plain values (numbers, strings, `true`, `false`, `null`) stays on one line when it is short, so write data lists across: `let tuning = [4, 9, 2, 7, 11, 4];`.
- **`// format-ignore` is for layout that carries meaning** ([docs](../../docs/syntax.md), "Keeping code as you wrote it"). A published sample may use it in two cases, and no others:
  - **a picture:** a list whose rows draw the thing, such as a cross-stitch letter written as rows of text;
  - **a table:** a list of objects with the same keys, each read across as one row, such as two rows that stand in for a data file's:

    ```pathogen
    // format-ignore
    let yarns = [
      { part: 'warp', count: 1, colour: '#27364f', name: 'indigo' },
      { part: 'weft', count: 1, colour: '#d9c8a0', name: 'flax' },
    ];
    ```

  It is never the way round a wrap you don't like. A long call, a chain, or a plain list of values that the formatter spreads over lines stays as the formatter writes it; name a part with a `let`, or take fewer arguments.
  - **Check that it is needed.** Take the comment out and run `format:samples`. If nothing moves, leave it out: the cross-stitch post's heart, eleven squares wide, keeps its rows one to a line without it.
  - **Prefer the one-statement comment** to the `-start` and `-end` pair. Use the pair only for a run of statements that must stay together, such as path commands lined up in columns.
  - **Kept code is still held to the rest of this page:** two-space indentation, a kept line no longer than its neighbours (about 64 characters, or the code panel wraps it), and one path command to a line unless the columns are the point.
  - **The first use in a post is explained** in the post's body, in a sentence, with a link to the docs. A reader who copies the sample copies the comment.
  - `validate:samples`' formatter check passes a file that uses it, since formatting changes nothing. Whether the use is one of the two cases is for the review.
  - Decided 2026-12-17, after the cross-stitch post widened a heart to eleven squares only to keep its rows one to a line.

---

## 7. Margins and Spacing

- Ensure samples have sufficient margins around their boundaries.
- Text blocks must not encroach on margins.
- Verify at the intended viewing scale that all content has breathing room.

---

## 8. Avoid Hard-Coding

- Avoid hard-coding or approximating values when a suitable Pathogen language method or coding convention provides the correct information and geometry.
- These examples guide users toward idiomatic usage — always bias toward approaches that improve their understanding and efficacy with the language.

---

## 9. GroupLayer-Based Diagrams

- Build diagrams from GroupLayers that represent logical components.
- Position components using transforms (`translate`, `scale`, `rotate`).
- Avoid constructing diagrams entirely in absolute canvas coordinates — use the composability that GroupLayer provides.

---

## 10. Label-to-Geometry Association

Every annotation label in a schematic must have a clear, unambiguous association with the geometric element it describes. A reader should never have to guess which geometry a label refers to.

### Rules

1. **Leader lines required for non-adjacent labels.** If a label cannot be placed immediately adjacent to its geometry (within ~5 units), draw a thin leader line connecting the label to the exact point, edge, or arc it annotates. No floating labels.

2. **Proximity first, leaders second.** Place labels as close as possible to their geometry without overlapping other content. Use leader lines only when proximity alone is insufficient due to crowding.

3. **Consistent offset direction.** Labels for radius measurements should sit along or parallel to the radius line they measure. Angle labels should sit near the arc endpoint they reference. Avoid placing labels perpendicular to the association direction.

4. **Clear anchor points.** Each label type has a natural anchor:
   - **Point labels** (e.g., "center"): immediately adjacent to the point, offset in a direction that avoids other geometry.
   - **Radius/distance labels** (e.g., "innerR", "outerR"): along the measurement line, between the two endpoints that define the span. Use dimension-style dots or ticks at both ends of the span.
   - **Angle labels** (e.g., "fromAngle", "toAngle"): near the arc endpoint they reference, with a leader to the arc tip if not immediately adjacent.
   - **Function/code labels**: positioned in clear space with no geometric association needed — they describe the code, not the shape.

5. **No ambiguous labels.** If you cover up the label text and look at only the leader line and anchor point, you should be able to tell exactly which geometric element the label describes.

6. **Avoid label clustering.** If multiple labels would crowd the same area, spread them outward along leader lines rather than stacking them. Each label should have clear breathing room from its neighbors.

---

## 11. Schematic Review

- Before publishing, review all diagrams and schematics against the checklist and anti-patterns list.
- See: [schematic-and-diagram-checklist-plus-antipatterns.md](./schematic-and-diagram-checklist-plus-antipatterns.md)

---

## 12. Design System

- For the token-level design system (colors, typography, spacing, labeling patterns) that governs every example, see [example-design-system.md](./example-design-system.md).
- That doc defines core tokens (MUST) and extended tokens (MAY), the canvas-width convention, and the hex-literal `CSSVar` default rule required for mini-workspace picker auto-detection.
