# Parallax City

[Enter the library district](https://tbenitz.github.io/Parallax-Spaces/?scene=7) · [Walk the street](https://tbenitz.github.io/Parallax-Spaces/?mode=walk&street=1) · [Compare window memory](https://tbenitz.github.io/Parallax-Spaces/compare.html?scene=7) · [Controls and rendering](CITY.md)

Explore 50 furnished interiors in a 35-block city. The first stop is Oak & Ink Books. Drag the view around the corner, zoom toward the reading area, or take a street walk, drone flight or slow window flyby. Open Scene controls to adjust daylight, street wetness, lights, screens and performance reporting.

The main branch serves the photo-stack city and its memory inspector. The former 3D, gallery, panel, outdoor and crowd demonstrations remain in [legacy-demos](https://github.com/tbenitz/Parallax-Spaces/tree/legacy-demos).

## What is loaded

Each featured opening is a flat two-triangle pane. Front and side share a single room coordinate system. The 3D sets and materials are used in the [offline build](art/fields/README.md). The browser uses colour and depth captures, without loading indoor meshes or placing props on top.

One set of 25 cameras per room covers five horizontal and five vertical angles. Each furnished view measures 2048 × 1152. Lighting changes reuse the same views. The 25 full-size cameras are **never all resident at once**.

| Resident window textures | Estimated GPU payload |
| --- | ---: |
| District atlas for all distant windows | 2.75 MiB shared |
| Compact sheet for one nearby room | 1.32 MiB BC1 + R8 or 3.52 MiB RGBA8 |
| One additional 2K view, BC1 colour + R8 depth | 3.375 MiB |
| One additional 2K view, RGBA8 fallback | 9 MiB |
| City cap with three compact sheets and one BC1 view | 10.08 MiB |
| Same cap with RGBA8 fallback | 22.29 MiB |

Estimates cover the steady-state window textures only. Temporary buffers, decoded images, streets, framebuffers and driver overhead are separate. Large captures increase storage. A simple 3D set can require less memory than the high-detail stack. Compare shows both the file sizes and GPU estimates.

[Asset credits](CREDITS.md)
