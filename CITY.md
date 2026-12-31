# Parallax City • V2

[Explore on GitHub Pages](https://tbenitz.github.io/Parallax-Spaces/city.html) · [Baked café](https://tbenitz.github.io/Parallax-Spaces/city.html?scene=1&quality=field) · [Outdoor concert](https://tbenitz.github.io/Parallax-Spaces/city.html?scene=53) · [Credits](CREDITS.md)

## Navigation

Click the location name for a searchable picker. The map opens with **M**. Amber dots are rooms, green dots are outdoor sets and the white arrow shows your camera. Pick a dot to jump to that location. The orange dot tracks the current selection, which follows the nearest location during free travel.

| Key | Action |
| --- | --- |
| 1 | Walk |
| 2 | Fly. From Orbit this starts above the street |
| 3 | Return to an automatic orbit of the selected site |
| WASD or arrows | Move. Moving from Orbit switches to walking |
| E / Q | Ascend or descend in flight |
| Drag / scroll | Turn or orbit / move closer or farther away |
| Shift | Travel faster |
| [ / ] | Previous or next place |
| Space | Pause the world. You can still move the camera |
| P / L | People / lights |
| H / F | Hide controls / fullscreen |

On touchscreens select Walk or Fly, steer with the left thumb and drag to turn. Open **Scene controls** to change the activity, adjust resolution, view performance or compare rendering modes. The lights switch affects the featured sites. The skyline keeps its own lighting.

## Shared photo stack

[Open the café](https://tbenitz.github.io/Parallax-Spaces/city.html?quality=quad&scene=1) and pause with Space. Drag horizontally to see a frozen stride from the front and side. Both window quads address the same room in metres. The side aperture rotates its rays into the front aperture’s coordinate system. Rays can also exit through the opposite opening.

The baker samples textured furniture into a sparse volume of transparent slices at 64 samples per metre. It packs eight 8 × 8 slices per block in RGB565, reserving zero for air. A 3D lookup texture skips empty blocks. The first opaque sample along the viewing ray wins. Both panes use the same floor projection, ceiling and two photographic background planes. Those planes are evaluated in the shader. Near furniture has depth, while objects painted into the background remain flat. Thin parts can alias at close range. The 50 gzip files total about 5.16 MiB on disk. Nearby stacks load within 28 m and are released beyond 34 m or when culled.

There are 100 storefront openings, totaling 200 window triangles before culling. Frames and the city cost extra. A full-body rig is rendered separately to a 256 × 256 image for each nearby active room, with a camera matched to the viewer. Both panes read this same layer. Occlusion uses the actor’s centre plane, which can be approximate at the limbs. The stack uses walking, browsing, shopping and idle poses. Adaptive mode retains the original illustrated activity props.

[Compare](https://tbenitz.github.io/Parallax-Spaces/compare.html) uses linked cameras for the shared stack, a textured mesh reference and a two-panel baseline without loose furniture. Estimates count static texture and buffer payloads per isolated room. They exclude the character pass, runtime overhead, CPU data, shared savings across sites and the rest of the city. [Furniture](https://tbenitz.github.io/Parallax-Spaces/compare.html?tab=furniture) uses the original mesh assets.

The [concert](https://tbenitz.github.io/Parallax-Spaces/city.html?scene=53&stats=1) has 400 instanced 3D spectators sharing two skeletons and 20 animation groups. In Scene controls select 100, 200 or 400, then Economy 3D or Full 3D. Press P to compare against an empty venue. Scene triangle counts describe the main pass.

## Other rendering options



The 35-block district has 50 named corner interiors and 20 outdoor lots. Each is built from the same [layout](city/sets.js) in the offline baker and close-up renderer. Two panes look into one indoor coordinate system. The street-level showcases use baked color and depth for the static objects, with separate walls, actors, shadows and effects. Each of the 50 rooms has two different walls. A matched pair of textures wraps around the back corner inside the glass. Near the camera, both panels switch to full-size textures together. The upper floors and distant stores sample the same pair from a compact atlas. 

* Each indoor sheet has two 5 × 5 grids. Every tile is 336 × 168 pixels. The first half looks through the front aperture. The second looks through the right aperture. The virtual cameras use off-axis projections so the edges of a tile correspond to the edges of the opening.
* An outdoor sheet holds 72 views, each 336 × 240 pixels. Three rings each cover 360° with a camera every 15°. The elevation angles are roughly 5°, 32° and 59°. The shader selects a nearby capture and searches along the current view ray. Where the primary image has a gap it tries a neighboring view at close range.
* The RGB channels contain shaded color. The lossless WebP alpha channel encodes linear axial depth. Value 255 means empty. The shader writes reconstructed depth into the depth buffer to place independently animated characters behind or in front of the scenery. Do not flatten the WebPs or premultiply the color by alpha. The capture layer uses one quad per aperture or outdoor set. The surrounding geometry has its own rendering cost.
* Adaptive mode requests full meshes within 14 m indoors and 26 m outdoors. At middle distance up to five visible sets sample detailed sheets. Very distant outdoor lots use a shared eight-angle atlas. The browser caches decoded model assets for reuse. Pausing stops drawing once the scene is idle.
* Baked views forces the capture path for the featured objects. Show depth visualizes just those objects. Close-up models requests nearby meshes over an extended range. Examples of query parameters are `scene=52`, `quality=field`, `quality=depth`, `mode=fly` and `paused=1`.

This is an interactive approximation. Artwork on both walls, venue panels and some equipment remains flat. The alternate indoor modes and other street performers use jointed textured cutouts with a reserved lane. The outdoor locations are city installations, so the boardwalk and alpine lookout occupy urban lots. Occluded surfaces can have gaps and fine edges can shift as the closest camera changes. The adaptive mode uses meshes for close inspection. You can walk around the buildings and outdoor sets. The glass storefronts are exterior views.

## Rebuilding

The checked-in assets are ready for static HTTPS hosting. Open `city.html` with WebGL 2 in a recent Chrome browser. JavaScript fetches same-origin compressed models and WebPs, so serve the project over HTTP or HTTPS. The original gallery and single-room viewer can still run from a local folder.

The repository includes its packed source models, so you can edit `city/sets.js` and rebake without fetching any GLBs. For development use Node 22+, sharp, @napi-rs/canvas and a C++17 compiler with OpenMP and libwebp. Run these from the repository root on Linux.

```sh
mkdir -p tmp city/stacks
g++ -O3 -std=c++17 tools/slices.cpp -o tmp/slices
STACK=1 node tools/bake.cjs 0 50
node test/people.cjs
g++ -O3 -std=c++17 -fopenmp tools/bake.cpp -lwebp -o tmp/bake
node tools/bake.cjs
node tools/far.cjs
node test/fields.cjs
node test/city.cjs
node test/check.cjs
```

To replace room artwork, use the zero-based room number in `art/N.webp` for the back and `art/side/N.webp` for the return wall. Run `node tools/panels.cjs` to refresh the paired atlas and the single-room viewer’s offline side panels. The back artwork includes a strip of floor that uses the crop defined in `catalog.js`. The side artwork fills the wall from baseboard to ceiling.

To update one zero-based set, use `node tools/bake.cjs 51 52`. Rebuild the far atlas if the set is outdoors. When changing capture dimensions or camera positions, update both the baker and the shader. The optional `tools/pack.cjs` converts a folder of named static GLBs into packed models and replaces the dimensions table. Supply the complete source folder for that operation.

The fields test verifies the dimensions, decodes all 3,940 tiles, checks depth data and measures clearance against ground-level objects. The city smoke test uses real assets and a stub GPU to exercise the layout, camera, model loading and animation selection. Visual inspection in a WebGL browser is also needed after shader changes.
