# Sources for "A Carton from Three Numbers" (B6)

Pages opened and read on 2026-12-19 by page-reading agents, one page or a few to an agent; this file is written from their reports. The post paraphrases and links these pages and quotes none. Each entry says who publishes the page, since the post weighs a maker's own page, an encyclopedia and a seller's blog differently.

Nothing in the post was cut, creased or folded.

## What the post states, and from where

### The box style and its code

- **Wikipedia, "Corrugated box design"** (encyclopedia). https://en.wikipedia.org/wiki/Corrugated_box_design
  - Says: the regular slotted container (RSC) is the most common box style; all its flaps are the same length from score to edge; the major flaps meet in the middle and the minor flaps do not, unless the width equals the length; box styles in Europe are given by FEFCO's four-digit code, and an RSC is 0201; the manufacturer's joint is most often glued and may be taped or stitched; boxes are usually specified by their internal dimensions; blanks are cut, scored, folded and glued, and shipped flat.
  - The post may say: all of that. It may not say from this page: the order of the three dimensions, a flap's length as a formula, slot widths, any allowance.
- **FEFCO, "FEFCO Code"** (the federation's own page). https://www.fefco.org/technical-information/fefco-code
  - Says: the code is the internationally applied system for corrugated packaging design, with a number for each of the most common box types; FEFCO developed it in the late 1960s; the current edition is the 12th; the International Corrugated Case Association has adopted it. FEFCO's home page calls it a non-profit organisation representing the industry across Europe.
  - The post may say: FEFCO keeps a code of box styles. It may not say from this page what 0201 is: the page doesn't name any style, and the code's own PDF is a scan with no text (below).
- **Fibre Box Association, "What is Corrugated?"** (US trade association). https://www.fibrebox.org/what-is-corrugated/
  - Says: the case code was developed by FEFCO with ESBO; slotted boxes are the 02 series; "0201 Regular Slotted Container (RSC)".
  - The post may say: 0201 is the RSC, and that the name RSC is the American one.
- **Packsize, "7 variants on the regular slotted container box"** (machine maker's blog, 2015). https://www.packsize.com/blog/7-variants-on-the-regular-slotted-container-box
  - Says: 0201 is the RSC; all flaps the same length; the two outer flaps are each half the container's width, so they meet in the centre.
- **THIMM, "FEFCO"** (German corrugated maker). https://www.thimm.com/en/packaging/fefco/
  - Says: FEFCO-ESBO is the internationally recognised classification; four-digit codes; 02 boxes are glued or stitched; dimensions are length by width by height, usually in mm; **dimensions run from flute centre to flute centre.**
  - The post may say: a maker states dimensions from the middle of the board to the middle of the board.

### How a size is stated

- **W H Skinner, "Guide to FEFCO box styles"** (UK box maker). https://www.whskinner.co.uk/guide-to-fefco-box-styles/ : 0201 is supplied flat with a glued manufacturer's joint; dimensions are internal, in mm, length (left to right) by width (front to back) by height (top to bottom).
- **Kite Packaging, box style guide** (UK box seller). https://www.kitepackaging.co.uk/mcp/box-style-guide/ : for group 02 the joint may be glued, stitched or taped; dimensions are internal, in mm, L x B x H, with L the longer dimension of the opening.
  - The post may say: inside, millimetres, length by width by height, length the longer side of the opening. It says "height"; the synopsis said "depth", which no page read uses for this.

### Board and its thickness

- **Wikipedia, "Corrugated fiberboard"** (encyclopedia). https://en.wikipedia.org/wiki/Corrugated_fiberboard
  - Says: a table of standard US flutes (cited to Foster 1997): A 4.8 mm, B 3.2, C 4.0, E 1.6, F 0.8; the letters follow the order of invention, not size; makers' dimensions may vary slightly; board is creased or scored, and most often slots are cut to provide flaps; names flexo folder gluers and rotary die cutters. It does not say whether the thickness is the flute alone or the whole board.
  - The post may say: one table gives B 3.2, C 4.0, E 1.6, and that makers vary. The table's rows in `board.yaml` take these three numbers as example calipers.
- **THIMM, "Corrugated cardboard"** (German maker). https://thimm.com/en/knowledge/corrugated-cardboard : flute heights as ranges: E 1.0 to 1.8, B 2.2 to 3.0, C 3.1 to 3.9; calls them flute height, not board thickness.
- **Packaging Strategies, "Corrugated board and material grades"** (trade publication; article by Saxon Packaging, 2021). https://www.packagingstrategies.com/articles/96269-corrugated-board-and-material-grades : thickness E 1.3 to 1.6 mm, B 2.6 to 3.0, C 3.6 to 4.2. Read, not cited in the post: it agrees that figures differ.
  - **Sources disagree:** B flute is 3.2 (Wikipedia's table), 2.2 to 3.0 (THIMM, the flute alone), 2.6 to 3.0 (Saxon). The post says to measure or ask.

### Allowances

- **AutomatePrint, "Board and allowances"** (print-estimating software's documentation, updated 2026-10-18). https://automateprint.com/docs/estimating/board-and-allowances/
  - Says: a crease folds about the middle of the board, so each 90 degree fold costs half a caliper of inside length on each side; a table of corrugated score allowances by flute "as most plants make it", for length and width, and for depth: E 1/16 in and 1/8 in; B 1/8 and 1/4; C 3/16 and 3/8; EB 3/16 and 3/8; BC 1/4 and 1/2; each board can override the allowances after sampling.
  - The post may say: the middle-of-the-board rule; that in this table the height's allowance is twice the length's and width's; that E and B come to one caliper and two (1/16 in = 1.59 mm against 1.6; 1/8 in = 3.18 against 3.2; 1/4 in = 6.35 against 6.4) and C to more (3/16 in = 4.76, 3/8 in = 9.53, on a board 4.0 thick). The table's C flute row takes 4.8 and 9.5 from here. **Weight:** this is one software maker's documentation, not a standard. The post says "one table" and that a plant's own numbers differ. The page gives no reason for the doubled height; the reason in the post (two flaps lie over each end) is the post's own reading and is marked as such.
- **GoVisually, "RSC box dieline"** (free generator's own page). https://govisually.com/free-tools/dieline/rsc-box-dieline
  - Says: a free generator for the FEFCO 0201-style shipping box; asks for width, depth, height, inside or outside, stock thickness, joint width; writes SVG, PDF, DXF, PNG; score allowances and the joint's construction vary by flute, liner and converting equipment, and the box plant must apply its own.
  - The post may say: generators do the arithmetic; this one's page says the plant applies its own allowances.

### The glue flap

- **IPS Packaging, "Corrugated manufacturer's joint"** (packaging seller's blog). https://ipack.com/blog/corrugated-manufacturers-joint : the joint is where the blank's two ends meet; fastened with tape, staples or glue; a glue tab can be connected to the inside or the outside of the box; Item 222 (a US freight rule) requires a minimum 1 1/4 inch overlap.
- **AICC, "Glue Tab Strength"** (trade association's technical advisor, 2025). https://now.aiccbox.org/glue-tab-strength/ : glue tab dimensions are given in Rule 41 and Item 222; says nobody has measured what a wider tab adds.
  - The post may say: at least 1 1/4 inches, about 32 mm, under a US freight rule; inside or outside. The table's 35 is this post's example.

### Lines on a dieline

- **PakFactory, "What is a dieline"** (packaging maker's blog, 2023, updated 2026). https://pakfactory.com/blog/what-is-a-dieline/ : cut lines solid black, fold lines solid red, perforations dotted or dashed black; each kind of line on a spot colour named cut or crease; colours vary between manufacturers and software, so check the key on the dieline you are given.
- **PakFactory, artwork guide for digital print corrugated boxes.** https://pakfactory.com/artwork-guide-digital-print-corrugated-boxes/ : dieline inks must be spot colours titled "cut" and "crease". Read; the post cites the blog page.
- **Packhelp, "Never designed packaging on a dieline?"** (packaging printer, 2022). https://packhelp.co.uk/packaging-dieline/ : red lines are folds, green lines are cuts.
- **Packwire, artwork guidelines** (box printer). https://packwire.com/guidelines : cut and fold lines are marked differently by box style on its templates. Read, not cited.
  - The post may say: names "cut" and "crease" are one printer's own words; colours are house rules and differ. It may not say any of this is a standard.

### Tools

- **Esko, ArtiosCAD** (the maker's page). https://www.esko.com/en/products/artioscad : structural packaging design software for converters and brands, with a library of folding carton and corrugated styles. The page names no CF2 or DXF.
- **EngView, packaging design library** (the maker's page). https://www.engview.com/en/packaging/packaging-design-library : over 1,500 parametric designs, resizable by editing parameters, with the ECMA and FEFCO standard designs.
- **BoxDielines, FEFCO 0201** (generator's own page). https://boxdielines.com/dielines/fefco-0201-shipping-box : inner L by W by H, board thickness 3.0 B, 4.0 C, 1.5 E; flaps half the inner width; DXF with cut and crease layers; mentions a centre tape seam. Read, not cited.
- **Pacdora, FEFCO 0201 tool.** https://www.pacdora.com/tools/fefco-0201 : outer flaps meet at the centre; free PDF. Read, not cited.
  - The post may say: generators write DXF (GoVisually's page says so); ArtiosCAD is structural design software; EngView's library holds resizable standard styles.

### How a blank is cut and creased

- **Wikipedia, "Die cutting (web)"** https://en.wikipedia.org/wiki/Die_cutting_(web) : steel-rule dies combine cutting and creasing rules, and are widely used on corrugated board.
- **Kongsberg, sample making** (the maker's page). https://www.kongsbergsystems.com/en/markets/sample-making : a cutting table that cuts, creases and marks, for samples and short runs, with crease tools.
  - The post says only that a blade cuts and a blunt rule or a wheel creases.

## Not confirmed (the post doesn't say these)

- **What 0201 is, in FEFCO's own words.** The code's PDF (fefco.org, "FEFCO_Codes_of_Designs.pdf") loaded as a scan with no text layer; the 12th edition's PDF was too large to fetch.
- **A slot's width.** BoxDielines says slots widen with the board; no page gives a number. The table's 6 is the post's own example, and the post says so.
- **Why the height's allowance is double.** No page read gives a reason.
- **CF2 / CFF2 and DDES** as exchange formats. Kodak's page failed to load (certificate error); Esko's page names neither. The post names DXF only.
- **Tolerances and the joint's gap.** AICC's page on tolerance came back unreadable.
- **A community's size, or how common the box is.** BoxDielines claims over 60% of logistics cartons; no source is given, so the post says "commonest" from Wikipedia and no figure.
- **That an RSC is usually made without a die.** No page read says so; BOBST's pages refused.

## Could not be read

Each was fetched and gave no text, or refused: FEFCO's code PDFs (a scan; too large); Fibre Box Association's "Box Styles Basics" PDF at iopp.org and its two B155 technical reports (PDF data with no readable text); Atlantic Packaging's "How to Measure a Corrugated Box" PDF; TAPPI T 827 (timeout); two ASTM samples (404); 3M's two packaging PDFs (403); Ozpak's specification PDF; Packaging Corporation's glossary PDF; AICC's page on the joint's tolerance; GWP's two guides (403); BOBST's pages (401, 404); Kodak's CFF2 page (certificate); BoxShot's dielines page (a redirect to another domain, not followed).
