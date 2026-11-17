# Nintendo 3DS — desktop header anchor navigation (v0.6)

Scope: **Figma Development only**, 1920px desktop. Original Figma and main branch remain untouched. Mobile version is deferred.

## Navigation labels and destinations

| Header label (exact request) | Figma destination | Tilda anchor (future) |
|---|---|---|
| что за консоль? | `что за консоль` (top-level frame) | `#console` |
| история | `история 1` | `#history` |
| техническое составляющее | `тех строение` | `#technical` |
| Программные обеспечения | `ПО` (inside Group 15) | `#software` |
| Онлайн сервисы | `Group 11` (online-services group) | `#online` |
| наследие | `Наследие и влияние — интегрированная секция` | `#legacy` |

### Style

- One 1680 × 84 px translucent white bar in the original `интро` frame at x=120,y=34, radius 19.
- Inter Regular 18px, dark ink, cyan accent and subtle border/shadow.
- Six independent clickable frame hotspots each with an On click → Scroll to prototype action targeting the existing frame ID.
- Intro artwork, logo, source text, page height, restored sections and game images are not modified.

### Apply through the local plugin

1. Update the branch on Mac, launch the Development Figma file.
2. Load `content/restore-v1.json` as usual.
3. Open **«Шапка · якорное меню (десктоп)»**, click **«Предпросмотр 6 якорей · без изменений»**.
4. Verify all six unique destinations, `readOnly: true` and `willChange: true`. If missing/ambiguous, stop: do not blindly connect to another section.
5. Tick the separate header confirmation and click **«Добавить меню с якорными переходами»**.
6. Read-back should show 6 actions. Run normal QA Audit, export the header screenshot and click-test all 6 links **in Figma Prototype**. The plugin's structural report is not a real click test.

### Safety

- `assertSafeTarget` and the two Development-only signature frames protect against editing the original when fileKey isn't exposed.
- The six anchor names and parent frames must match exactly and uniquely before creating a menu.
- Duplicate runs return `changed: false`. An already present but altered menu is **not** silently overwritten.
- Creation uses a single named subtree; an error during layout or reactions removes the incomplete menu subtree while leaving original hero layers intact.
- This implements **Figma prototype Scroll to** interactions, not live Tilda website anchors. In Tilda, assign the documented six IDs to Zero Blocks and use corresponding `href="#..."` links during D4.
- Figma prototype scroll behavior still requires a real desktop prototype playback check. Scroll to targets inside nested frames or a long root frame must be verified in the viewing mode used for presentation; the plugin does not change the page's scrolling settings.

Status: **implementation in feature branch; real-editor preview, apply, interactive and visual QA PENDING**.


## Fix 2026-11-17 — Group 11 is not necessarily a Frame

The first real-preview run returned `Header target is missing or ambiguous: Group 11`.
The historical online services section can be a Figma **GROUP** node, while the first
implementation only accepted **FRAME** targets. The resolver now matches by exact name
first and allows a **GROUP** specifically for the online-services destination.
Preview exposes `nodeType` to make the distinction visible. Duplicate or missing names
remain hard failures. After pulling the fix, restart the plugin and re-run the preview;
no edits occurred during the failed read-only preview.

The user must still perform a real prototype click test to confirm Figma scrolls
to the Group target in its intended viewing mode.
