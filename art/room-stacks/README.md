# Archived single-image experiment

The current city uses [multi-view fields](../fields). The sources folder here still supplies 12 background images.

The former single-image renderer used one format. Each numbered sheet stores three 600 × 396 RGBA exposures of one generated interior in a single horizontal strip. Left to right they are the opaque background, middle mask and foreground mask. Each pixel keeps its original photograph coordinates. The masks approximate depth, with nearby texture extended behind cutouts. There are no additional indoor actors, floor meshes or freestanding props.

The former renderer intersected the ray from the glass with the nearest plane first. A fixed reference lens aligns all three planes at a head-on viewpoint. Out-of-range hits are rejected and half-texel margins keep linear samples in their own cells. The side opening uses the same photograph in its local coordinates. It cannot show an unseen face of the furniture. Extreme angles can reveal filled pixels or dark glass.

| Upload | Dimensions | RGBA8 bytes without mips |
| --- | --- | ---: |
| One close sheet shared by two panes | 1800 × 396 | 2,851,200 |
| All 50 distant rooms together | 2400 × 265 | 2,544,000 |
| District plus three close sheets | | 11,097,600 |

The district sheet has 10 columns and 5 rows in zero-based catalog order, starting at top left. Each cell has three 80 × 53 slices. Its texture is shared across the skyline and all distant storefronts.

Run `node tools/rooms.cjs` with sharp installed to rebuild all sheets from 38 parent-folder images and 12 window-free replacements in `sources`. Run `node test/stacks.cjs` for alpha and packing checks.
