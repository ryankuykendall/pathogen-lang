# Arcs under a matrix, against a browser

Written by `browser-check-arcs.ts` (2026-12-04). Each number is the largest distance, in the file's units, between the curve Chrome draws for a shape with `transform="matrix(…)"` and the curve it draws for our transformed commands with no transform, measured command by command. 156 cases; the largest is 0.0917; 0 over their limit (0.1% of the drawn size, or 0.02). The picture beside this file (`step1-arcs-in-a-browser.png`) draws the first in thick red under the second in thin black.

What the numbers are, and are not:

- **They show the transform is right in kind:** a wrong turn, radius, flag or sweep would be off by whole units.
- **They are Chrome's error, not ours.** Chrome draws an arc as a few cubic curves, worked out in single precision, and cuts the arc into those curves at different places before and after a skew or an uneven scale. So the two drawings differ by up to about 0.05% of the radius where an arc is long. The row with no arcs (`curves`) is at or near 0 everywhere, and so are the columns that keep a circle a circle (translate, rotate, an even scale, a mirror), but for one kind of arc.
- **That kind is an exact half of an ellipse** (`radii too short`, `half a circle`, `<ellipse>`). Its centre comes from the square root of a number that should be 0, and in single precision isn't, so Chrome's own two drawings of the same half-ellipse differ by up to 0.03 even under a plain translate. Note 119 has the same effect in our own arithmetic, at about 1e-6.
- **The exact check** is in `tests/svg-file-geometry.test.ts`: to 1e-6, two ways.

| | translate | rotate 37 | rotate about a point | scale 2.5 | scale 2, 1 | mirror | scale 1.5, -0.4 | skewX 30 | skewY -20 | matrix | mirroring matrix | product | product with a mirror |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| quarter circle | 0.0000 | 0.0000 | 0.0000 | 0.0000 | 0.0003 | 0.0000 | 0.0006 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0024 | 0.0002 |
| the long way round | 0.0000 | 0.0000 | 0.0001 | 0.0000 | 0.0024 | 0.0000 | 0.0049 | 0.0012 | 0.0010 | 0.0011 | 0.0008 | 0.0229 | 0.0046 |
| ellipse arc | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0038 | 0.0000 | 0.0095 | 0.0008 | 0.0007 | 0.0005 | 0.0009 | 0.0399 | 0.0033 |
| turned ellipse, long | 0.0001 | 0.0001 | 0.0001 | 0.0002 | 0.0086 | 0.0001 | 0.0185 | 0.0063 | 0.0019 | 0.0021 | 0.0022 | 0.0917 | 0.0342 |
| turned, anticlockwise | 0.0001 | 0.0000 | 0.0001 | 0.0001 | 0.0001 | 0.0000 | 0.0001 | 0.0002 | 0.0001 | 0.0003 | 0.0001 | 0.0001 | 0.0002 |
| radii too short | 0.0117 | 0.0160 | 0.0175 | 0.0291 | 0.0055 | 0.0116 | 0.0129 | 0.0023 | 0.0117 | 0.0037 | 0.0013 | 0.0627 | 0.0358 |
| half a circle | 0.0000 | 0.0033 | 0.0007 | 0.0000 | 0.0009 | 0.0000 | 0.0018 | 0.0094 | 0.0004 | 0.0004 | 0.0060 | 0.0081 | 0.0236 |
| relative arc | 0.0000 | 0.0000 | 0.0001 | 0.0001 | 0.0003 | 0.0000 | 0.0003 | 0.0007 | 0.0002 | 0.0006 | 0.0002 | 0.0016 | 0.0033 |
| &lt;rect rx> | 0.0001 | 0.0001 | 0.0001 | 0.0002 | 0.0003 | 0.0000 | 0.0005 | 0.0001 | 0.0001 | 0.0001 | 0.0001 | 0.0028 | 0.0002 |
| &lt;ellipse> | 0.0001 | 0.0048 | 0.0001 | 0.0002 | 0.0031 | 0.0000 | 0.0068 | 0.0025 | 0.0007 | 0.0114 | 0.0050 | 0.0355 | 0.0151 |
| curves | 0.0001 | 0.0001 | 0.0001 | 0.0002 | 0.0003 | 0.0000 | 0.0002 | 0.0006 | 0.0003 | 0.0007 | 0.0003 | 0.0004 | 0.0020 |
| arcs between lines | 0.0001 | 0.0000 | 0.0035 | 0.0001 | 0.0012 | 0.0000 | 0.0027 | 0.0005 | 0.0017 | 0.0054 | 0.0036 | 0.0136 | 0.0104 |
