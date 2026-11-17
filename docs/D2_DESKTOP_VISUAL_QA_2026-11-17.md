# Nintendo 3DS — D2 desktop full-page visual QA

Date: 2026-11-17 (Tuesday). Branch: feat/figma-local-plugin.
Stage: D2 — planned, no Figma changes authorized.

## Scope and inputs

Review only the 1920px desktop page in Nintendo 3DS — Development (`JhR9nG7WtwFf4X34EdBsQt`).
The original Figma (`or24v6XvbkDh57DH6E1jqi`) is read-only. Mobile and tablet versions are deferred.

Accepted baseline: 1920 × 24483px; four restored sections with 0 structural warnings/errors, all 8 join gaps 0px; game gallery 900px, visually accepted 2026-11-17.

## Evidence collection

Because Figma Starter MCP image capture is rate-limited, obtain screenshots using manual Figma export or screenshots of the canvas.

Prefer **four to six horizontal slices** of the page at original desktop width, sized to keep type legible, with overlap between adjacent slices. For each slice note approximate top-to-bottom region or existing frame name. A single 1920×24483 tall overview may be included for spatial context but cannot be the sole evidence for detailed copy/layout checks.

Review each slice in order. Do not change frames while collecting evidence.

## Visual QA matrix

| Area | What to check | Status |
|---|---|---|
| Header / hero | Logo, title, first screen, navigation, spacing, image cropping | PENDING |
| History / New 3DS | Chronology, consistent typography, continuity with inserted `RESTORE | new-3ds-2014` | PENDING |
| Construction / CTR-001 specs | Original hardware vs New 3DS labeling, table text, legible technical descriptions | PENDING |
| 3D process infographic | Labels, arrows, visual flow, overflow at section boundaries | PENDING |
| Games | Already accepted: 6 covers, gallery 900px | PASS |
| Online services closure | Date cards, ordering, legibility, consistency with neighboring sections | PENDING |
| Heritage / footer | Final summary, ending and balance of final screen | PENDING |
| Whole page | Duplicate content, unexpected empty regions, overlap, color/spacing rhythm, section joins | PENDING |

## Review protocol

1. For each region mark PASS / ISSUE / NOT OBSERVED.
2. For each issue record frame ID/name, screenshot region, observable defect, severity (P0/P1/P2).
3. Distinguish visual evidence from content accuracy: hardware facts and service dates require a separate fact check.
4. Do not change author paragraphs to cure spacing. Proposed edits must preserve exact textual data and accepted gallery covers.
5. D2 closes only after all major page regions are actually observed. Structural audit alone does not close D2.

## Exclusions / next

Interactive navigation and prototype behavior belong to D3. Tilda desktop implementation belongs to D4. Rights for publication of Nintendo box art remain unverified. No mobile screens or responsive behavior are in scope.
