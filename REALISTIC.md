# Realistic photo stacks

The previous interior path rasterized low-resolution furniture meshes into RGB-D fields. That produces cutout silhouettes and soft reconstruction, not realistic windows.

## What this branch is for

A clean photo-stack path that samples **high-resolution photographic plates** on a flat window quad (2 triangles).

- No mesh baking for interiors.
- Layers are depth-ordered photos with alpha occupancy.
- Target resolution: 2K+ per plate for close views.

## Asset layout

```
art/photos/{roomId}/
  layers.webp     # vertical strip of N near-to-far RGBA slices
  # or
  front.jpg       # single high-res plate
  depth.png       # optional depth for stronger parallax
```

## Shader

`city/photo-stack.js` provides `PhotoStack.makePane()` and `PhotoStack.loadLayers()`. It does simple multi-plane parallax: near layers shift more under view angle. It does not walk a full ray through depth-encoded mesh captures.

## Why the old fields looked bad

`art/fields/*.webp` are generated from the furniture meshes at low effective resolution. The silhouettes are mesh cutouts, not photographs. Scaling those sheets does not make them realistic.

## Next steps

1. Supply photographic (or high-quality rendered-as-photo) plates for hero rooms.
2. Wire `PhotoStack` into the window path for those rooms.
3. Keep the mesh path only for outdoor lots or the 3D compare panel.

The Clay-style result comes from the **source imagery**, not from a higher-res mesh bake.
