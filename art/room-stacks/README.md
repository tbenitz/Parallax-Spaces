# Room photo stacks

The default city uses one complete generated interior per location. Each numbered WebP holds six aligned RGBA images, three columns by two rows. Read from top left to bottom right, far to near. The first slice is opaque. The remaining five preserve transparency. There are no separate people, furniture, wall panels or floor meshes in this renderer.

The 50 stacks use 38 original full-room images in the parent folder and 12 replacement images in sources. The new images remove mismatched exterior views and lighting. Run `node tools/rooms.cjs` with sharp installed to regenerate the sheets and the smaller district atlas.

The masks use approximate depths authored for the image, with background pixels extended behind occluders. The side window uses the same sheet with a narrower crop. It cannot reveal an unseen side of the furniture. The bounded viewing offset keeps the image inside the frame at shallow angles. The photo layers slider reveals the masks and their filled edges.
