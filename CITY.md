# Parallax City

[Explore on GitHub Pages](https://tbenitz.github.io/Parallax-Spaces/city.html) · [Baked café](https://tbenitz.github.io/Parallax-Spaces/city.html?scene=1&quality=field) · [Outdoor concert](https://tbenitz.github.io/Parallax-Spaces/city.html?scene=53) · [Credits](CREDITS.md)

## Navigation

Click the location name for a searchable picker. The map opens with **M**. Amber dots are rooms, green dots are outdoor sets and the white arrow shows your camera. Pick a dot to jump to that location. The orange dot tracks the current selection, which follows the nearest location during free travel.

| Key | Action |
| --- | --- |
| 1 | Walk |
| 2 | Fly. From Orbit this starts above the street |
| 4 / 5 / 6 | Automatic street walk, drone flight or slow-motion flyby |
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

## Camera tours

Select Free roam, Drone or Slow mo on the bottom rail. Tours loop on authored routes. Change travel speed in Scene controls. Space pauses the tour, and dragging or using movement keys takes over from the current position. The slow tour flies at up to 15.7 m/s, eases to 0.66 m/s and slows the simulation to 19 percent of normal speed while looking through a window.

## Shared photo stack

Near the camera, each visible storefront can render a foreground model and a standing or walking rig to a shared color and depth target. Both panes reconstruct the same depth hit. This adds offscreen mesh work and up to about 4.5 MiB per nearby 768 × 768 RGBA8 and 32-bit depth target. More distant targets step down to 384 and 192 pixels, then release at 52 metres. The comparison page still measures the original photo-only stack. Its figures exclude the live model pass. Upper floors share 16 views of each rig captured at startup. They are stationary and can show angle changes at close range.

[Pause the café](https://tbenitz.github.io/Parallax-Spaces/city.html?quality=quad&scene=1&paused=1) and drag from front to side. In **Scene controls → Photo layers**, move from zero to six to reveal each transparent image. The background stays registered as you step through. Both openings address the same positions in metres. The shader keeps the nearest visible texel along each ray. Each storefront opening draws two triangles. The room uses a single panoramic far exposure, projected floor and ceiling, six isolated synthetic images, and an animated layer. There is no rear/side wall swap or camera-dependent refitting of a photo. These are synthetic image assets, not a measured light field. A thin cutout can be seen edge-on. Four shared far exposures recur across the district.

Towers share their photo textures with the stores. Each facade uses one instanced plane. For every opening the shader evaluates the far exposure, furnishings, plants and lights at different depths using the facade dimensions in metres. A narrow window crops the composition. Lit and dark rooms vary by address.

[Compare rooms](https://tbenitz.github.io/Parallax-Spaces/compare.html) links three cameras and reports per-room GPU asset estimates. The new photo stack uses different artwork and props from the mesh and older two-panel references. The original mesh [turntable](https://tbenitz.github.io/Parallax-Spaces/compare.html?tab=furniture) remains available. In the city, choose 3D standing or moving, a photo cutout, or an empty room. The 3D foreground switch controls furniture independently. A specific character activity takes precedence until you change the occupant setting. The global People and Lighting switches affect the whole city. Individual rooms retain settings in memory while you travel. Curtains are restricted to private spaces. TV broadcasts and spinning fans use shader animation. A fan set to Off stays mounted. None removes it.

The outdoor lead shares the source rigs but has independent bones and a world-space heading. Each location keeps one action and one identity. Routes ease through stops and turns. Cyclists have a separate leg solve. Dog companions and passing vehicle overlays still use canvas art. The two desert sites use branching 3D line segments for rolling brush. Distant actors are culled at 52 metres. The simpler animations and previous wall panels remain in the alternate city modes.

## Concert

[Live concert](https://tbenitz.github.io/Parallax-Spaces/city.html?scene=53&stats=1) opens with 400 full-detail 3D people. Pick 100, 200 or 400 and Depth slices, Economy 3D or Full 3D in Scene controls. The same seeded crowd positions and colors are used in all three. People cluster near the stage and around neighbours. Clearance is between body centres, so arms can overlap.

[Compare crowd FPS](https://tbenitz.github.io/Parallax-Spaces/crowd.html) tests the two renderers sequentially on a common stage. Drag to change the angle between runs. FPS includes presentation and is limited by the browser and display. GPU estimates include unique attribute, index, instance and texture data. The two modes share shadows. Neither total includes driver allocations, CPU animation data, render targets, or the rest of the city.

The two rigged characters are sampled offline in five clips with twelve poses each. Each pose contains a sparse 48 × 80 × 32 stack at 30 samples per metre. Empty 4³ blocks take one directory byte. Occupied blocks use one byte per color index. A shared palette holds RGB565 colors. The shader traces a ray in each person's coordinates, skipping empty blocks and writing the first hit to the depth buffer. All bodies use one instanced draw with two triangles per spectator. Separate contact shadows use two more triangles per spectator. Near views can show discrete samples and animation frames. The mesh reference uses 20 shared pose groups.

## Other rendering options



The 35-block district has 50 named corner interiors and 20 outdoor lots. Each is built from the same [layout](city/sets.js) in the offline baker and close-up renderer. Two panes look into one indoor coordinate system. The street-level showcases use baked color and depth for the static objects, with separate walls, actors, shadows and effects. Each of the 50 rooms has two different walls. A matched pair of textures wraps around the back corner inside the glass. Near the camera, both panels switch to full-size textures together. These old panels are used only in alternate modes. The default city photo stack and the tower renderer use art/world-building instead. 

* Each indoor sheet has two 5 × 5 grids. Every tile is 336 × 168 pixels. The first half looks through the front aperture. The second looks through the right aperture. The virtual cameras use off-axis projections so the edges of a tile correspond to the edges of the opening.
* An outdoor sheet holds 72 views, each 336 × 240 pixels. Three rings each cover 360° with a camera every 15°. The elevation angles are roughly 5°, 32° and 59°. The shader selects a nearby capture and searches along the current view ray. Where the primary image has a gap it tries a neighboring view at close range.
* The RGB channels contain shaded color. The lossless WebP alpha channel encodes linear axial depth. Value 255 means empty. The shader writes reconstructed depth into the depth buffer to place independently animated characters behind or in front of the scenery. Do not flatten the WebPs or premultiply the color by alpha. The capture layer uses one quad per aperture or outdoor set. The surrounding geometry has its own rendering cost.
* Adaptive mode requests full meshes within 14 m indoors and 26 m outdoors. At middle distance up to five visible sets sample detailed sheets. Very distant outdoor lots use a shared eight-angle atlas. The browser caches decoded model assets for reuse. Pausing stops drawing once the scene is idle.
* Baked views forces the capture path for the featured objects. Show depth visualizes just those objects. Close-up models requests nearby meshes over an extended range. Examples of query parameters are `scene=52`, `quality=field`, `quality=depth`, `mode=fly` and `paused=1`.

This is an interactive approximation. Artwork on both walls, venue panels and some equipment remains flat. The alternate indoor modes and other street performers use jointed textured cutouts with a reserved lane. The outdoor locations are city installations, so the boardwalk and alpine lookout occupy urban lots. Occluded surfaces can have gaps and fine edges can shift as the closest camera changes. The adaptive mode uses meshes for close inspection. You can walk around the buildings and outdoor sets. The glass storefronts are exterior views.

## Rebuilding

The checked-in assets are ready for static HTTPS hosting. Open `city.html` with WebGL 2 in a recent Chrome browser. JavaScript fetches same-origin compressed models and WebPs, so serve the project over HTTP or HTTPS. The original gallery and single-room viewer can still run from a local folder.

The optional tools/slices.cpp bake rebuilds the previous furniture volume files only. The repository includes its packed source models, so you can edit `city/sets.js` and rebake without fetching any GLBs. For development use Node 22+, sharp, @napi-rs/canvas and a C++17 compiler with OpenMP and libwebp. Run these from the repository root on Linux.

```sh
node tools/crowd.cjs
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
