# Multi-view room captures

The default city, skyline and comparison use 25 photographs rendered offline from a single furnished set per room. The live storefront has one quad per opening. It has no separate room geometry, actor layer, furniture pass, or wall samplers. The comparison loads the reference meshes separately.

Each 1280 × 720 WebP contains 25 furnished and eight unobstructed orthographic views. RGB holds sRGB color. Lossless alpha stores camera-axis depth in units of 11/254 metres. Value 255 marks empty space. Preserve unpremultiplied RGB.

| Sheet rows from top | Cameras | Resolution per view | Elevation |
| --- | ---: | ---: | --- |
| 0–127 | 5 | 256 × 128 | −26° |
| 128–271 | 5 | 256 × 144 | 0° |
| 272–399 | 5 | 256 × 128 | +26° |
| 400–479 | 10 | 128 × 80 | −60° then +60° |
| 480–719 | 8 | 320 × 120 | −32° then +32° |

Each furnished group uses yaw angles of −55°, 0°, 45°, 90° and 145°. The two background groups use 45°, 135°, 225° and 315°. The offline rasterizer takes nine samples per pixel and filters color near the median depth. Contact shadows use the furniture vertices.

The shader rotates both window rays into common coordinates. Close views blend neighboring cameras near angular boundaries, giving priority to nearer surfaces when the depths disagree. When the cameras miss, a binary search finds the point in the matching background view. Very fine furniture can still shimmer or lose coverage. Walls use tinted surface materials. The cabinets, shelving and contents are modeled in the [authoring module](../../city/interiors.js).

The 2400 × 300 district texture keeps all 33 directions in a 240 × 60 cell. Each level view has 48 × 24 pixels, tilted views have 24 × 12, steep views have 24 × 10 and clean backgrounds have 30 × 14. Rooms are packed ten across in catalog order. Filtering preserves a measured depth at each thumbnail pixel. The two levels use 3,686,400 bytes per close room and 2,880,000 bytes shared, without mipmaps. The city caps close and pending rooms together at three.

## Rebuilding

Run from the project root with Node, sharp, @napi-rs/canvas and a C++17 compiler with OpenMP. The build uses the same packed models and positions as the mesh comparison. The two alternate-mode capture formats remain separate.

```sh
mkdir -p tmp
g++ -O3 -ffast-math -std=c++17 -fopenmp -DFIELD tools/bake.cpp -o tmp/field
OMP_NUM_THREADS=4 node tools/field.cjs
node test/lightfield.cjs
node test/budget.cjs
```

Use `node tools/field.cjs --atlas` to rebuild only the district sheet. The budget and city tests also require @napi-rs/canvas.

The optional Linux test `python3 test/corners.py` uses EGL, GLES 3 and ImageMagick. It renders both panes at 19 angles for three rooms at both levels of detail. The test checks for unresolved depth samples. It cannot determine whether every foreground detail matches the original mesh.
