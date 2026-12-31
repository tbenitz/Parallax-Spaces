# Parallax Spaces

**[Explore Parallax City](https://tbenitz.github.io/Parallax-Spaces/)** · [Controls, rendering and baking guide](CITY.md)

Choose a camera tour from the bottom bar. [Free roam](https://tbenitz.github.io/Parallax-Spaces/?mode=roam) follows sidewalks, [Drone](https://tbenitz.github.io/Parallax-Spaces/?mode=drone) banks through the district and [Slow mo](https://tbenitz.github.io/Parallax-Spaces/?mode=swing) descends to four storefronts. Drag or press WASD for manual control. Open **Modes** to explore the older demos and benchmarks.

[Photo stack](https://tbenitz.github.io/Parallax-Spaces/?scene=1) is the only indoor renderer in Explorer, even at close range. Each of 50 furnished rooms has [25 furnished views and eight unobstructed background views](art/fields). Both storefront openings share one 3.52 MiB sheet. The skyline and distant rooms share a 2.75 MiB district atlas. The combined window texture budget is 13.29 MiB. [Orbit the library](https://tbenitz.github.io/Parallax-Spaces/compare.html?scene=7) and expand **Inspect the 25 source cameras and 8 background views** to see the capture grid.

[Compare rooms](https://tbenitz.github.io/Parallax-Spaces/compare.html) with linked cameras and estimated GPU asset memory, inspect [furniture](https://tbenitz.github.io/Parallax-Spaces/compare.html?tab=furniture), or visit the [400-person outdoor concert](https://tbenitz.github.io/Parallax-Spaces/city.html?scene=53&stats=1). [Compare the crowd](https://tbenitz.github.io/Parallax-Spaces/crowd.html) with a sequential FPS test and estimated GPU memory. The [previous object cutouts](art/world-building) and [fixed backdrops](art/scene-building) remain available for other projects.

Walk or fly around 35 blocks. Click the map or search for any of the 70 featured locations. Outdoor detail settings affect only the 20 outdoor locations. Use Compare to inspect live 3D room geometry.

The [source layouts](city/interiors.js) use modeled furniture, shelving and stock. The baker uses surface textures for the walls and floor. Try a [TV](https://tbenitz.github.io/Parallax-Spaces/?scene=13) or a [laptop](https://tbenitz.github.io/Parallax-Spaces/?scene=19) and toggle its display in Scene controls. Fourteen storefronts have animated screen programs.

## Legacy demos

**[Open the earlier 3D rooms](https://tbenitz.github.io/Parallax-Spaces/room.html)** · [Asset credits](CREDITS.md)

Choose a room in the top menu, then try **Front**, **Corner**, **Side** or **Inside**. Drag to orbit around two connected panes and scroll to zoom. Both panes look into the same Three.js scene. The floor, walls, ceiling, furniture, lights, fan and pedestrian have 3D positions. Each interior pairs its own back wall with a different full-height side panel. For example, [the dry cleaner](https://tbenitz.github.io/Parallax-Spaces/city.html?scene=3) has bagged clothing along the side, and [the bank](https://tbenitz.github.io/Parallax-Spaces/city.html?scene=49) has a vault. The activity menu offers walking, shopping with a bag, browsing, waving, pointing, cheering and waiting. Only the selected room loads its models. Paused scenes stop drawing once the camera settles. Slower devices automatically scale down the drawing resolution. The separate gallery retains the wider activity collection and outdoor spaces.

A browser gallery of 50 interiors and 20 outdoor locations. The [gallery](https://tbenitz.github.io/Parallax-Spaces/gallery.html) shows one animated scene at a time. The [façade](https://tbenitz.github.io/Parallax-Spaces/wall.html) puts nine interiors on one building and runs them from a shared clock. Two windows have people and two are dark. On narrow screens, it shows eight windows.

## Open it

Open `gallery.html` from the extracted folder or serve the repository root as a static site. Keep the art directory beside the HTML files. The gallery runs locally with no build step, web fonts, model downloads or external runtime dependencies.

Search by location, category or activity. Try **spin cycle**, **TV broadcast**, **ceiling fan**, **concert**, **basketball** or **dog walk**. **Scene mix** rotates through compatible performances. The atmosphere options isolate one ambient effect and still allow people. Turning **People** off keeps equipment, weather and road traffic. **Empty space** clears moving actors, vehicles and ambient effects. Use **Lights** to switch between full lighting and a darkened scene. The camera can move even when the room is empty.

Drag across the view to pan. Auto pan resumes after a short hold. Use the arrows for adjacent spaces, Space for playback, F for fullscreen, R to shuffle and ? for shortcuts. When reduced motion is requested by the device, playback and auto pan start paused.

## Use a space in a game or website

**Share** copies a link or iframe for the current settings. Add a distinct numeric seed to offset the timing of repeated spaces. Scene numbers are 1–50 indoors and 51–70 outdoors.

```html
<iframe title="Coffee shop" width="480" height="300" loading="lazy"
  src="gallery.html?scene=1&embed=1&activity=sip&auto=0&seed=12"></iframe>
```

The parent can send `{ type: 'parallax-spaces', x: 0.4, y: 0, people: true, lights: true, playing: true }` with postMessage. Camera values range from −1 to 1. Supplying a camera offset hands camera control to the parent. Send `auto: true` to resume automatic motion. Hidden or offscreen previews suspend updates and very small embeds hold a still frame.

For several windows, use one page with the three renderer scripts and the art folder. See [wall.html](wall.html) for the complete example. Use a separate canvas for each window. The drawing API also works with a canvas used as a texture by a 3D engine. Give each window a different seed and a stable clock. Keep the aspect ratio near 1.6 for the full composition.

```html
<canvas id="room" width="480" height="300"></canvas>
<script src="catalog.js"></script>
<script src="cast.js"></script>
<script src="scene.js"></script>
<script>
const cafe = ParallaxSpaces.create(document.querySelector('#room'), 1, {
  activity: 'mix', people: true, lights: true, seed: 5
})
function render(ms) {
  cafe.draw(ms / 1000, { x: Math.sin(ms / 4500), y: 0, visible: true, distant: false })
  requestAnimationFrame(render)
}
requestAnimationFrame(render)
</script>
```

`ParallaxSpaces.list` includes each scene's available activity keys. Pass `visible: false` to skip a draw or `distant: true` to cache a static view. For a large city, allocate canvases only for nearby visible windows. Use the atlas in `art/index.webp` for small distant windows. It has seven columns and ten rows in catalog order.

## Gallery art and motion

The renderer uses original AI-generated location artwork, costume and portrait textures, vehicle cutouts and foreground props. It layers those assets with a procedural jointed cast, localized effects, glass and stationary frames. The rooms are 2.5D views with limited camera travel. Lighting changes use color grading and effects. Some light and shadow detail is baked into the artwork.

Each location in [catalog.js](catalog.js) defines the clear floor boundary, compatible actions, effects and foreground dressing. Walking follows a reserved horizontal aisle in front of the fixed furniture. A near plant or frame can hide a passerby. The camp uses fixed spots, the alpine trail follows a short diagonal path, and the guitarist has a separate stage position. The system does not infer obstacles from arbitrary new images. Calibrate the floor and any fixed positions when adding a scene.

Run `node test/check.cjs` to verify catalog coverage, WebP files and route clearances. This checks the configured boundaries, so visually review new artwork and both camera extremes as well.

The 3D viewer uses WebGL. Run `node test/rooms.cjs` with `@napi-rs/canvas` installed to sample the animated skeletons and bag against each furnishing group. This test checks the authored routes and floor height without a GPU. It does not guarantee clearance on different routes or with other models. The viewer has a shared room layout with two glass walls, a fixed aisle and four furnishing zones. Details printed into either wall, such as built-in shelving, remain flat when viewed from the side.
