# Third-party visual assets

All assets below are bundled locally under `public/` so LAN sessions work
without internet access. Attribution is provided for the assets that require
it; the heart model is public domain.

## 3D heart

- File: `public/models/heart.glb` (1,775,804 bytes, 18,534 triangles)
- Title: Anatomical Human Heart
- Author: Mint Modeler / mint.gg
- License: CC0 1.0 Universal (public domain dedication)
- Source: https://mint.gg/free-3d-models/anatomical-human-heart
- Download: https://mint.gg/free-3d-models/download/anatomical-human-heart
- Changes: no geometry changes. The app uniformly scales and centers the
  model at runtime, adjusts material metalness/roughness, and renders it with
  a transparent canvas background.

## 3D brain

- File: `public/models/brain.glb` (5,865,004 bytes, 232,420 triangles)
- Source model: OrganUI Brain, https://github.com/organui/brain-3d
  (`public/models/brain.glb`)
- Underlying data: BodyParts3D 4.0, © The Database Center for Life Science
  (DBCLS), licensed under CC BY 4.0 International.
  https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Attribution and modification notice:
  https://github.com/organui/brain-3d/blob/main/public/models/ATTRIBUTION.md
- Original work: Mitsuhashi et al., “BodyParts3D: 3D structure database for
  anatomical concepts”, Nucleic Acids Research 37 (2009), D782–D785.
  https://doi.org/10.1093/nar/gkn613
- OrganUI changes (per upstream notice): grouped 45 source meshes into 19
  runtime structures, triangulated faces, recentered and uniformly scaled
  coordinates, converted Z-up to Y-up, recomputed smooth normals, assigned
  illustrative colors, and converted OBJ geometry to GLB.
- Changes in this project: no geometry changes. Region materials are
  re-tinted to tissue tones at runtime, and the model is uniformly scaled and
  centered with a transparent canvas background. DBCLS does not endorse this
  project.

## Planet textures

- Files: `public/textures/planets/2k_*.jpg` and
  `public/textures/planets/2k_saturn_ring_alpha.png`
- Title: Solar Textures (2K set)
- Publisher: Solar System Scope / INOVE
- License: CC BY 4.0 International
- Source: https://www.solarsystemscope.com/textures/
- Data basis: NASA elevation and imagery data, color-tuned from MESSENGER,
  Viking, Cassini, and Hubble imagery as described by the publisher.
- Changes: resized/cropped only as delivered by the publisher (2K download),
  used as glTF-compatible texture maps without color alteration.
