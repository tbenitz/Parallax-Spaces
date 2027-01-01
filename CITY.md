# Exploring the city

[Start at Oak & Ink](https://tbenitz.github.io/Parallax-Spaces/?scene=7) · [Apartment TV](https://tbenitz.github.io/Parallax-Spaces/?scene=13) · [Laptop](https://tbenitz.github.io/Parallax-Spaces/?scene=19) · [Private library](https://tbenitz.github.io/Parallax-Spaces/?scene=47)

Select the location name to search 38 street-level businesses and public spaces and 12 upper-floor homes, studios and offices. The map also lets you jump to a location.

| Key | Action |
| --- | --- |
| 1 / 2 / 3 | Walk / fly / orbit |
| 4 / 5 / 6 | Street tour / drone / slow window flyby |
| WASD, arrows | Move and take control during tours |
| E / Q | Rise / descend |
| Shift | Travel faster |
| [ / ] | Previous / next room |
| Space | Pause activity |
| L | Switch indoor lamps |
| M / F / H | Map / fullscreen / hide controls |
| ? | Controls |

Drag to look around. Scroll to zoom in orbit. On a touchscreen the left thumb control moves while a drag rotates the view. Scene controls contain daylight, room power, screen power where available, diagnostic views and performance statistics.

## Street details

[Walk after rain](https://tbenitz.github.io/Parallax-Spaces/?mode=walk&street=1&wet=.94) or [try a dry afternoon](https://tbenitz.github.io/Parallax-Spaces/?mode=walk&street=1&day=1&wet=0). Use the Street wetness slider to watch water collect along the gutter and in worn tyre tracks. The reflections approximate buildings and lamps from the street grid. Moving vehicles and individual rooms are omitted from reflections to avoid drawing the whole scene twice.

Asphalt repairs, drain grates, oil films, cracks and concrete seams use world coordinates. Small instances add gum, cigarette ends, paper and crushed cans along the sidewalk. Grass blades fade with distance while the soil and tree beds remain visible. These assets are separate from the window memory figures.

## What a window shows

The offline rasterizer produces an orthographic RGB-D field from one furnished source. Both window rays use the same room coordinates. The fragment shader finds a crossing of a captured surface, blends depth-compatible neighbours and consults a clean background if necessary. The 2K pass refines that crossing in a single selected camera. It rejects incompatible depths so another angle can still fill hidden surfaces. Thin objects, grazing angles, and objects behind other objects can lose detail. The lighting is a real-time approximation over baked shading. It does not simulate full global illumination.

The distant skyline and unloaded windows use the district atlas. Visible rooms enter a three-slot pool at about 125 pixels of projected width, clamped to 30–54 metres, with six metres of hysteresis. Distance, selection and alignment determine priority. The highest-priority nearby room streams a 2K camera inside 25 metres. The front and side share that selection. The inspector uses the same camera selection and texture formats.

Fixed drapes and blind slats are part of selected private sets. The daylight control changes sky, street and window lighting without requesting a different capture set. Fourteen rooms have procedural TV or laptop programs. They are projected onto the captured device and cast approximate coloured light on nearby surfaces. Room power is independent of the screen. Distant tower windows use simplified occupancy, coverings and light variation.

## Comparing costs

The [inspector](compare.html) lets you switch between district, compact and 2K. The table lists all 50 rooms. Model sizes come from the offline source inventory. Packed model downloads, unique surface images, expanded attributes, indices, instance buffers and mip levels are accounted for separately. The reference is an estimate of the same source set in a renderer using instancing. No live 3D indoor renderer runs on this branch.
