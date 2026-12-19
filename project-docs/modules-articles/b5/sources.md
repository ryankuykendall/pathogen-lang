# Sources read for the box post (B5)

Read 2026-12-18 by a research agent with web search and page fetch. Every page listed
was opened. The fetch tool returns text picked out by a small model, so the wording
below is close to the page's but was not copied by hand: **the post paraphrases and
links; it does not quote.** Anything marked "not confirmed" is not in the post.

## What the post says, and the page behind it

| The post says | Page | What the page says |
|---|---|---|
| A box generator already allows for kerf, and for the sheet's thickness. | Boxes.py user manual, https://florianfesti.github.io/boxes/html/usermanual.html | "The burn correction aka kerf is the distance the laser has to keep from the edge of the parts." Thickness: "It is very important to get the value right - especially if there are fingers that need to fit into some holes." |
| Boxes.py's number is half the cut's width, so the same sheet has two "kerf" numbers depending on who is asking. | same page | "So the burn value is basically the radius of the laser - or half the width of the laser cut." "Bigger burn values make a tighter fit." |
| Measure the sheet; don't trust its label. | same page; LaserFlair, https://laserflair.co.uk/plywood-pitfalls/ | Boxes.py: "Be aware that many materials may differ from their nominal value." LaserFlair: "With plywood, thicknesses are nominal, not actual." "3mm usually has 3 layers, and the result is an actual thickness of 3.2-3.3mm." |
| Boxes.py's manual says to measure each sheet. | Boxes.py user manual | "You should always measure the thickness for every sheet unless you have a very reliable supply that is known…" (the fetch cut the sentence's end). "For (ply) wood even a 100th of a millimeter makes a notable difference in how stiff the fit is." |
| Boxes.py is open source. | https://github.com/florianfesti/boxes | "Boxes.py is free software licensed under GPL v3+". Name as written: "Boxes.py". Its fingers are "scaled up with the material thickness". Settings `finger` and `space` default to 2.0, "multiples of thickness" (https://florianfesti.github.io/boxes/html/api_edges.html). |
| Kerf is the strip the beam burns away, and it lies half on each side of the line. | Ponoko, https://help.ponoko.com/en/articles/4442594-how-much-material-does-the-laser-burn-away | "the amount of material that the laser burns away is known as kerf." "The dimension of the kerf starts at about 0.2mm and varies depending on both your material and your design." "The average kerf for our 3mm clear acrylic is 0.2mm and kerf is centered on cutting lines." Worked example: a 40 mm part is submitted as 40.2 mm. |
| The same, a second witness. | Carnegie Mellon course notes, https://courses.ideate.cmu.edu/16-223/f2022/text/reference/joinery.html | "The laser cuts with a kerf approximately 0.2 mm wide." Without compensation "all holes are approximately 0.2 mm" over size and outside sizes 0.2 mm under. |
| How to find your kerf: cut a rectangle and measure it. | Boxes.py user manual | "To find the right burn value cut out a rectangle and then measure how much smaller it is than its nominal size." (The burn is half that difference; the kerf, as this post uses the word, is the whole difference.) |
| Woodworkers call this joint a box joint. | Wikipedia, https://en.wikipedia.org/wiki/Box_joint and https://en.wikipedia.org/wiki/Finger_joint | "Box joints are used for corners of boxes or box-like constructions, hence the name." "Finger joints are regularly confused with box joints". Laser tools (Boxes.py, Cuttle) say "finger joint". |
| Finger joints alone don't hold a box together: it is glued. | Carnegie Mellon course notes, https://courses.ideate.cmu.edu/16-223/f2017/text/flatpack/boxes.html | "Boxes based only on finger joints have a clean rectilinear form but need additional glue or hardware to fully constrain the parts." |
| Laser software sorts a drawing by colour. | LightBurn docs, https://docs.lightburnsoftware.com/latest/GetStarted/ColorsAndLayers/ | "In LightBurn, different colors indicate each layer." "Each layer defines a process and a collection of settings that are assigned to objects within the project." |
| On import, LightBurn matches a file's colours to its own palette. | LightBurn docs, https://docs.lightburnsoftware.com/latest/Reference/UI/ColorPalette/ | "When importing graphics, LightBurn will attempt to match the colors used in that file to the default LightBurn Color Palette." |
| A cutting service asks for particular colours. | Ponoko, https://help.ponoko.com/en/articles/2688732-how-should-i-specify-laser-actions | "When you upload a design to Ponoko, you assign laser functions to each line and fill color present." Recommended: "Blue stroke = cutting", "Red stroke = line engraving", "Gray fill = area engraving". |
| Glowforge: a line is cut, a filled shape is engraved, and each colour is a step. | Glowforge support, https://support.glowforge.com/hc/en-us/articles/360033633394-make-a-gift-tag-from-scratch-using-inkscape | "Each color is a different step in the printing process." "When you upload your file, strokes become cuts and fills become engraves." |
| Cutting through and marking the surface can be the same kind of line at different power. | LightBurn docs, https://docs.lightburnsoftware.com/latest/Reference/CutSettingsEditor/LineMode/ | "The only difference between surface marking and cutting with Line Mode is the Power and Speed you set." |
| Boxes.py has a setting for the play in a joint, and its fingers start at twice the thickness. | Boxes.py API docs, https://florianfesti.github.io/boxes/html/api_edges.html | "play : 0.0 : extra space to allow finger move in and out (multiples of thickness)"; "finger : 2.0 : width of the fingers (multiples of thickness)". |
| Box generators also write DXF. | MakerCase, https://www.makercase.com/ (its page description; the app itself can't be read by a fetch) | "Design finger-joint, hinged, slip-on lid, divider and curved boxes as SVG, DXF or 3MF." |
| LightBurn can allow for kerf itself. | same page | "Kerf Offset compensates for the extra material removed by offsetting the path of the laser to the outside of closed shapes (for positive values) or the inside (for negative values)." "This feature only works with shapes that are closed." |

## Looked for and not confirmed (so not in the post)

- Anything MakerCase says about kerf in its own words: the site is an app, and a fetch
  reads only its title and menu. A university wiki says it compensates
  (https://sandbox.umd.edu/wiki/index.php/Laser_Box_Generator_Programs); the post names
  Boxes.py only.
- Whether LightBurn reads an SVG's group names, layer names or ids. Its docs speak only
  of colours. Forum posts say names and ids are not used; they are users' posts, not the
  maker's.
- A required line width for cut lines. Epilog's driver goes by line weight
  (https://support.epiloglaser.com/?p=21468); Glowforge ignores it; LightBurn's docs are
  silent. The post says only that the width is in the kit's style.
- Typical kerf "ranges": pages disagree and some use "kerf" for half the width
  (Make:, UPenn). The post gives Ponoko's "about 0.2 mm" as one maker's figure and says
  to measure.

## What the post does not claim

It has not been cut on a machine. The fit is checked by arithmetic
(`check-box.ts`): the pieces, at their true size, fill the box's shell with nothing
shared and nothing missing. Whether a joint cut to exact size is too tight, too loose
or right in a given plywood is a matter for a test cut, and the post says so.
