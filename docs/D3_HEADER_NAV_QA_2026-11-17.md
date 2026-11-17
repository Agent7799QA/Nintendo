# D3 — Nintendo 3DS desktop header navigation QA

**Status:** first real preview failed safely with "Group 11" not matching FRAME-only resolver. The fix accepts named GROUP target (2026-11-17); preview/apply and prototype click-test remain pending.

Checks:
- Development-only target and exact six frame targets resolve uniquely.
- UI has correct six labels, no wrapping, no text clipping, no overlap with Nintendo logo.
- Six clickable hotspots have On click → Scroll to actions with correct destination IDs.
- Click-test target landing in prototype mode. Clicking each item must scroll to the intended section **in the current page**, not replace the whole screen.
- No accidental changes to author content, original artwork, D1 gallery (900px), or page height (24483px).
- Re-run preview: `willChange: false`, all six valid.
- QA Audit: PASS, 0 errors/warnings, 4/4 sections, 0 pending images, 8/8 zero-gap joins.

Any unsupported prototype scrolling behavior is a blocker for interactive QA, but does not invalidate the static header rendering. Do not claim success without user playback evidence.
