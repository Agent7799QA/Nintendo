# 3D model in Technical Construction — Figma / Tilda

Date: 2026-11-20 (Friday), branch feat/figma-local-plugin, desktop only.

Figma Development: section тех строение (node 64:155, 1920×975), central raster slot Nintendo 3DS — реальные органы управления (2008:70, x566/y162, 780×700). Four information cards stay unchanged.

Local plugin opt-in panel imports poster_tech_780x700.png as an IMAGE fill, after a read-only preview and explicit confirmation. PNG and GLB files are distributed in Nintendo3DS_Technical_Section_Figma_Tilda.zip in the conversation. Github contains only text integration source; binary assets remain separate until locally added.

On Tilda the same 780×700 area runs a real WebGL viewer via model-viewer 4.1.0. Paste TILDA_ZERO_BLOCK_TECH.html into an HTML element of the Technical Zero Block or T123 as appropriate. Host the GLB and PNG at public HTTPS paths and replace both placeholders in the code. Site interaction cannot be demonstrated inside Figma canvas.

Swapping the newer GLB at the same HTTPS URL is enough for site data if dimensions, origin and camera match. Browser/CDN caching may require versioning; Figma static poster needs updating separately. Do not change original Figma, mobile, author text or accepted four cards.

QA: model glb approx 197KB / 79 geometries / 15,916 triangles, imported poster 780×700. Backend/UI syntax checked in code mode. Full Mac npm run check and real-editor QA / live Tilda QA remain pending.