# Nintendo 3DS — desktop-only continuation

Date: 2026-11-16, Monday. Branch: feat/figma-local-plugin.

## Scope

**In scope now:** 1920px desktop Figma Development, gallery layout efficiency, cross-section composition, desktop navigation/prototype QA, desktop Tilda preparation.

**Deferred:** all mobile or tablet-responsive layouts, mobile Figma frames, responsive breakpoints, mobile Tilda blocks. They must not be introduced implicitly while completing desktop work.

## Known accepted baseline

- Figma Development: JhR9nG7WtwFf4X34EdBsQt; original or24v6XvbkDh57DH6E1jqi must never be edited.
- Main frame: 1920 × 24663 px.
- Four restored sections: structural PASS, gaps 0, warnings 0, errors 0.
- Gallery 2034:140: 1080 px high, 6 covers, visual PASS with minor spacing notes.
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

**Status 2026-11-16:** Real Figma Development apply completed: six cards changed, gallery 900px, main frame 24483px, shifted −180px. Subsequent **QA Audit: PASS**, no warnings/errors, 8/8 zero-gap section joins, 0 pending illustrations. **New PNG export still needed for final D1 visual acceptance.**

## D2 — full desktop page review

Review hero → history → New 3DS → construction/specifications → 3D infographic → gallery → online closure → heritage. Examine typography, image cropping, empty areas, vertical pacing, seams, and desktop readability. Record visual issues with Figma frame IDs. Do not modify already accepted informational content without documented defects.

## D3 — desktop navigation/prototype QA

Review all navigation link targets, hover/active states, overlays that could intercept clicks, and scroll positions. Figma structural QA does not test these interactions.

## D4 — Tilda desktop readiness

Prepare mapping to Tilda Zero Blocks and an assets inventory. Do not publish Nintendo box art until publication rights are reviewed. Mobile Tilda blocks explicitly excluded.

## Exit criteria

D1: only after Mac QA and a fresh PNG export. D2–D4 remain open pending evidence. Do not merge to main without final review and user approval.
