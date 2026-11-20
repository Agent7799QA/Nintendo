# Nintendo 3DS CTR-001 — interactive pristine model v2

Status: **structural QA PASS / offline rendered QA PASS / real browser + Tilda QA PENDING**.

## Changes from v1

| Check | v1 | v2 |
|---|---:|---:|
| Parts | 83 | 127 |
| Triangles | 13,536 | 19,266 |
| GLB size | 159,404 bytes | 240,296 bytes |
| Axis | Original Z-up (not glTF-conventional) | **Y-up, +Z towards the viewer** |
| Lid pivot | Offset from lower lid edge | Lower lid edge aligned with barrel |
| Hinge bridging | Bare hinge sleeves | Lid tabs and chassis mounts with overlapping geometry |
| Headphone socket | On right edge (incorrect) | Front center |
| Stylus & charging | Simplified/wrong edge | Both on rear side |
| Screen/control legends | No button legends | Generated A/B/X/Y and SELECT/HOME/START decals |
| Extra details | Basic | 3D slider guides, speaker perforations, back plate, IR and cradle contacts, screw and status lenses |

## Source of geometric decisions

- Official Nintendo 3DS CTR-001 dimensions when closed: **134 × 74 × 21 mm**.
- Physical photographs and repair documentation used only for control/connector arrangement. **No photos were copied into the GLB textures.**
- The user's damaged 2011 Nintendo 3DS OBJ and associated PBR maps were **not used as mesh or texture inputs**. V2 is an entirely new procedural reconstruction. All labels and display images are generated from clean local code.

## Offline QA

- Binary GLB 2.0 header size and mesh count verified.
- PBR materials and embedded generated texture data present.
- Read-back by `trimesh` confirmed **127 mesh objects** and **19,266 triangles**.
- Measured X extent **134 mm**. Y-up orientation confirmed.
- On both sides, hinge sleeves geometrically overlap lid tabs and base mount components. Nearest-vertex distances < 2 mm.
- Nine offline model views rendered from the GLB via VTK glTF importer (front, obliques, rear, profiles, above, below, hinge side). Screens, shell, controls and hinge have complete visible forms.
- JavaScript syntax for viewer controls checked with `node --check`.

## Remaining non-engineering limitations

- This is an **illustrative model**, not a Nintendo-certified CAD/photogrammetric reconstruction. Some contour radii, rear port cuts and fastener locations are approximated.
- GLB shows the console **open**; hinges are not animated and the lid cannot be closed interactively. The whole assembly rotates freely in the viewer.
- Small details/decals depend on browser support for alpha-blended glTF materials. Verify in Chrome/Safari in the final demo.
- Browser/WebGL/Tilda deployment and click interactions have **not** been run in this environment; must be tested locally.
- Default layout is **desktop**, mobile remains deferred.
- Original Figma design remains untouched. Previous GLB revisions are retained in Git history.

## Test locally

From the model directory:

```bash
python3 -m http.server 8080
```

Open `http://localhost:8080/viewer_v2.html`. The viewer uses version-pinned `<model-viewer>` on jsDelivr CDN and therefore requires network for first load. For Tilda, upload `Nintendo3DS_CleanInteractive.glb` to HTTPS hosting, replace `YOUR-DOMAIN.example` in `TILDA_EMBED_v2.html`, then test rotation, reset, zoom, fullscreen and auto-rotation.

## QA visual references

Files are available in the working archive: `QA_front.png`, `QA_front_3quarter.png`, `QA_rear.png`, `QA_left.png`, `QA_right.png`, `QA_top.png`, `QA_underside.png`, `QA_hinge_rear.png` and `QA_contact_sheet_v2.jpg`.
