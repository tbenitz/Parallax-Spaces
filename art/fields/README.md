# Multi-view room captures

The default city, skyline and comparison use 25 photographs rendered offline from a single furnished set per room. The live storefront has one quad per opening. It has no separate room geometry, actor layer, furniture pass, or wall samplers. The comparison loads the reference meshes separately.

Each 1280 × 720 WebP contains a five-by-five grid of orthographic views at 256 × 144. Columns use yaw angles of −55°, 0°, 45°, 90° and 145°. Rows run from −60° to +60° via −26°, 0° and +26°. RGB holds sRGB color. Lossless alpha gives camera-axis depth in units of 11/254 metres. The value 255 marks empty space. Preserve unpremultiplied RGB.

The shader rotates both window rays into common coordinates, picks a camera from the ray direction, and searches the projected line for a depth crossing. If a closer object hides the sample in that camera, the shader checks other cameras. The views are finite. Small details can shimmer, and disocclusions can leave holes. Any detail painted into the original wall material stays on that surface.

The 1600 × 450 district texture keeps the same 25 directions per room at 32 × 18 each. Rooms are packed ten across in catalog order. Filtering preserves a measured depth at each thumbnail pixel. The two levels use 3,686,400 bytes per close room and 2,880,000 bytes shared, without mipmaps. The city caps close and pending rooms together at three.

## Rebuilding

Run from the project root with Node, sharp and a C++17 compiler with OpenMP. The build uses the same packed models and positions as the mesh comparison. The two alternate-mode capture formats remain separate.

```sh
mkdir -p tmp
g++ -O3 -std=c++17 -fopenmp -DFIELD tools/bake.cpp -o tmp/field
OMP_NUM_THREADS=4 node tools/field.cjs
node test/lightfield.cjs
node test/budget.cjs
```

Use `node tools/field.cjs --atlas` to rebuild only the district sheet. The budget and city tests also require @napi-rs/canvas.
