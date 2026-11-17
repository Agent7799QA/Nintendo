# Nintendo 3DS — desktop-only continuation

Date: 2026-11-16, Monday. Branch: feat/figma-local-plugin.

## Scope

**In scope now:** 1920px desktop Figma Development, gallery layout efficiency, cross-section composition, desktop navigation/prototype QA, desktop Tilda preparation.

**Deferred:** all mobile or tablet-responsive layouts, mobile Figma frames, responsive breakpoints, mobile Tilda blocks. They must not be introduced implicitly while completing desktop work.

## Known accepted baseline

- Figma Development: JhR9nG7WtwFf4X34EdBsQt; original or24v6XvbkDh57DH6E1jqi must never be edited.
- Main frame: 1920 × 24483 px (current accepted desktop state; 24663 px was pre-D1).
- Four restored sections: structural PASS, gaps 0, warnings 0, errors 0.
- Gallery 2034:140: 900 px high, 6 covers, visual PASS (2026-11-17); 1080 px was pre-D1 baseline.
- Local plugin automated tests: 26/26 PASS on Mac before desktop refinement commit.

## D1 — optional density refinement

Goal: remove unnecessary vertical empty space in the six game cards **without changing their text or images**.

- Separate desktop preview and apply action with checkbox; does not run during image import.
- Target 6 × 310px cards and gallery height 900px; expected main height 24483px if current main height is 24663px.
- Preflight all six actual Figma text blocks; abort before editing if any cannot fit.
- Shift direct following frame siblings upward by 180px.
- Repeat apply and repeat image import must be idempotent.
- On Mac: run npm run check, then a read-only preview.
- Acceptance: QA Audit PASS, pendingGameIllustrations 0, warnings/errors 0, all 8 joins 0px; export new screenshot and inspect.
- If result looks worse than the accepted 1080px variant, use Figma Undo.

**Status 2026-11-17 (Tuesday): D1 CLOSED — PASS.** Real-editor apply confirmed, six cards changed, gallery 900px, main frame 24483px, shifted −180px. Subsequent QA Audit PASS with 0 warnings/errors, 8/8 zero-gap joins and no pending illustrations. User-supplied post-compaction PNG visually reviewed: all 6 correct covers, both Pokémon X/Y covers, intact titles/descriptions, no visible clipping, improved spacing. No further work on gallery required.

## D2 — full desktop page review

Review hero → history → New 3DS → construction/specifications → 3D infographic → gallery → online closure → heritage. Examine typography, image cropping, empty areas, vertical pacing, seams, and desktop readability. Record visual issues with Figma frame IDs. Do not modify already accepted informational content without documented defects.

## Designer sync — Group 11 (current work)

Source original Group 11 node 249:62 has four native Desktop frames at 1920 × 4364px; existing Development Group 11 was 2848px. Transfer with the opt-in v0.7 local plugin after a manual native Figma copy/paste of the original group (no rasterization). Expected desktop page change from 24483px to 25999px if no other layout changes. The existing header Online services Scroll to route must be retargeted. **Status: code/tests ready; user-side paste/apply and real-editor QA pending.** See docs/GROUP11_TRANSFER_2026-11-17.md.

## D3 — desktop navigation/prototype QA

Header menu code is prepared in the local plugin, with six exact labels and On click → Scroll to actions; user-side preview, explicit apply, screenshot QA and prototype interaction checks are required before acceptance. See `docs/HEADER_NAVIGATION_2026-11-17.md` and `docs/D3_HEADER_NAV_QA_2026-11-17.md`.

Other page navigation, hover/active states, overlays intercepting clicks and scroll positions remain to be checked. Figma structural QA alone cannot prove interactive scrolling.

## D4 — Tilda desktop readiness

Prepare mapping to Tilda Zero Blocks and an assets inventory. Do not publish Nintendo box art until publication rights are reviewed. Mobile Tilda blocks explicitly excluded.

## Exit criteria

D1: CLOSED after real-editor QA Audit PASS and new PNG screenshot visual PASS (2026-11-17). D2–D4 remain open pending evidence. Do not merge to main without final review and user approval.
