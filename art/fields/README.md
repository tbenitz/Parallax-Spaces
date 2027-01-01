# Rebuilding the depth photographs

The source for all 50 sets is in [interiors.js](../../city/interiors.js). Display calibration is shared with the shader through [displays.js](../../city/displays.js). The library is ID 6 internally and scene 7 in URLs. Use Node with sharp and @napi-rs/canvas, and a C++17 compiler with OpenMP, from the repository root.

```sh
mkdir -p tmp
g++ -O3 -ffast-math -std=c++17 -fopenmp tools/bake.cpp -o tmp/field
OMP_NUM_THREADS=5 node tools/field.cjs
node tools/manifest.cjs
node test/lightfield.cjs
node test/city.cjs
node test/budget.cjs
node test/compress.cjs
python3 test/corners.py
```

To update just the library, run `node tools/field.cjs 7 6`, then `node tools/field.cjs --atlas` and `node tools/manifest.cjs`. Update the asset cache version when publishing changes. The optional corner test requires EGL, GLES3 and ImageMagick. The optional `node test/compress.cjs --browser` uses Playwright.

## Storage

The 25 furnished cameras are rendered once per room at 2048 × 1152. Each N-R.pack contains five concatenated WebP images. R is the elevation index, ordered −60°, −26°, 0°, 26°, 60°. Columns use yaw −55°, 0°, 45°, 90°, 145°. Each RIFF header gives the length of the image. The generated city/files.js index supplies byte ranges. Range requests fetch individual cameras on supporting servers. A full response is kept for one row only. RGB is sRGB colour and lossless alpha is axial depth in units of 11/254 metres with 255 reserved for empty space. Never premultiply.

The lower-resolution N.webp contains 25 reduced views plus eight clean backgrounds. It is 1280 × 720 without mipmaps. Rows 0–127, 128–271 and 272–399 store the middle elevations in five columns. Rows 400–479 hold ten steep views. Rows 480–719 hold eight 320 × 120 backgrounds. The district sheet keeps all directions in a 240 × 60 cell per room. Street-level directions receive 48 × 24 pixels each.

The worker produces BC1 sRGB colour and a separate R8 depth texture. A device without the needed compressed sRGB format or worker support uses RGBA8. The sky, local lamps and screen programs use runtime parameters. No camera files are duplicated for time of day.
