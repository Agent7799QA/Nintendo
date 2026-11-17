# Nintendo 3DS — sync designer's Group 11

Date 2026-11-17 (Tuesday). Target only: Development Figma. Source/original is strictly read-only.

## Confirmed original reference

The current original file (file key `or24v6XvbkDh57DH6E1jqi`) contains `Group 11` (node `249:62`), **GROUP** size **1920 × 4364 px**. It has precisely four direct child frames:
- Desktop - 15 (813px), text header "Онлайн-сервисы и сетевые функции" and introduction;
- Desktop - 16 (1175px), includes the native component instance "onlik";
- Desktop - 17 (1296px);
- Desktop - 18 (1080px).

Development had Group 11 height 2848px at the last accepted QA baseline. The intended section height change is **+1516px**; expected frame height **24483 → 25999px** if no other changes were made. These are predicted values until the plugin's live preview confirms them.

## Lossless transfer using native Figma copy/paste

To preserve editable layers, source images, fills and component instances, use **Figma clipboard** rather than a reconstructed screenshot or partial JSON export. This is the only required manual transfer of bytes between two separate Figma files.

1. In the original Figma (read-only), select the **entire Group 11** in Layers. Press Cmd+C. Do **not** edit the original.
2. Switch to **Nintendo 3DS — Development**. Click empty page canvas outside Frame 1, then press Cmd+V. Do **not** paste inside the old Group 11.
3. Select the newly pasted layer and rename it exactly **`IMPORT | Group 11`**. Leave the existing `Group 11` unchanged.
4. Open the local Content Integrator, load `content/restore-v1.json`. In **«Group 11 · перенос изменений дизайнера»**, click the read-only preview. It checks **both** original-style source signature and existing target joins, and reports source/target height, delta, page height, and whether the header online anchor needs retargeting.
5. After reviewing the preview, explicitly approve and click **«Перенести Group 11 в лендинг»**.
6. The plugin moves the copied native group into the old section position, changes its name to Group 11, shifts following frame siblings by the actual delta, adjusts Frame 1 height, retargets the "Онлайн сервисы" menu Scroll to action, runs structural QA, and deletes the old Group 11 **only after structural QA passes**. If any validation fails, the plugin attempts to roll back. Figma Undo is available.
7. Run **QA Audit** and click-test "Онлайн сервисы" in Prototype. Export the new Group 11 for visual review.

## Guards / excluded scope

- Never start this in the original Figma; the imported copy must reside in Development.
- Safe target signature still requires unique Development-only restored frames.
- Pasted node must be at Page 1 level or a direct child of Frame 1, named IMPORT | Group 11, at 1920×4364, with the 4 original Desktop frames and original intro heading/component.
- If pasted node is nested inside another frame or has a mismatching size/content, no changes are applied.
- No other author sections, the accepted gallery, text or image assets are modified.
- The transfer is not a live link to the designer's source: it is one snapshot of Group 11. If the original changes again, it needs a new reviewed sync.
- The copy may carry nested component instance references; verify their appearance after paste and after transfer. Figma's cross-file clipboard behavior may depend on component/library permissions.
- Mobile remains outside scope.


## Regression notes

A pasted source Group 11 is not considered integrated until a real-editor sync report confirms `changed:true` and a subsequent QA Audit returns PASS. The 10 new native-copy transfer tests passed in the isolated mocked Figma runtime; the full local `npm run check` suite is still required on Mac (expected 51 tests total). The user has stated the existing six header transitions work before source synchronization; the online anchor must be retested after its destination node changes.
