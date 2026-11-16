# Local workflow: GitHub origin → Figma Development → Tilda

## 1. Clone on Windows (PowerShell)

```powershell
cd C:\dev
git clone https://github.com/Agent7799QA/Nintendo.git
cd Nintendo
git switch feat/figma-local-plugin
node --test tests/*.test.mjs
```

On macOS, use the desired local development directory, with the same Git commands.

## 2. Install the plugin locally

In Figma Desktop (or the supported Figma editor):
1. Open the **Development** Figma document only.
2. **Plugins → Development → Import plugin from manifest…**
3. Choose `figma-plugin/manifest.json` from the cloned repository.
4. Run **Nintendo 3DS · Local Content Integrator**.
5. Load `content/restore-v1.json`.
6. Run **Analyze**. Expected: four sections, zero anchor errors, and proposed increase of 4140 px.
7. Inspect that the editor is showing Development, then check the confirmation box.
8. Run **Integrate**.
9. Inspect the desktop layout in Figma (new sections should appear between existing ones).

If file-key access is not exposed in your Figma editor, the plugin still enforces the expected document layout and requires manual confirmation. **Never open/run against the original.**

## 3. QA after apply

- Existing hero, history, software, online services and heritage are still present.
- Four new `RESTORE | ...` sections are editable and text is readable.
- No text/illustration overlaps, odd gaps or clipping.
- Exact source texts in existing sections remain unchanged.
- Running **Analyze** again reports `inserts: 0`.
- A repeat **Integrate** call does not duplicate content.
- Images for the six games are placeholders to be replaced with approved illustrations.
- Figma prototyping and animation must be reviewed independently.

The original Figma source remains untouched. Figma's version history / Undo provide a separate recovery route from Git source history.

## 4. Git synchronization

Chat-side edits may be pushed directly to GitHub `origin` by the GitHub connector. The local computer receives them using:

```bash
git fetch origin
git switch feat/figma-local-plugin
git pull --ff-only
```

For local work use `git status`, `git add`, `git commit`, and `git push origin feat/figma-local-plugin`. Avoid force-pushing. Always fetch before starting a work session.

## 5. Final product

The Figma mockup is a design specification. It is **not** a published Tilda site. In a later phase, implement sections as Zero Blocks; transfer animations and JavaScript separately, then test desktop/mobile, navigation, accessibility and video.

## Troubleshooting

- `No anchors`: compare the named frames in Development against the expected `anchorName` in JSON. Don't blindly run with modified names.
- `Wrong Figma file`: stop. Don't work in the original.
- `Missing font`: make sure Inter Regular and Bold are available to the plugin.
- Partial changes: use Figma Undo, inspect the document, then re-run Analyze. Don't repeatedly click Integrate after an error.

## 6. Read-only QA Audit (v0.2)

After Analyze or Integrate, click **QA Audit · без изменений**. It checks:

- Development-only identity signature (protects when `figma.fileKey` is hidden by Desktop);
- presence and uniqueness of each restored section;
- adjacency of sections to their anchor frames and section dimensions;
- number of text layers and text crossing a section boundary;
- large gaps and overlaps next to restored sections;
- remaining sample filler text and the six pending game-cover illustration slots.

**PASS** = no geometric/text warnings detected by these checks. **REVIEW** = inspect warnings. **FAIL** = missing/duplicate section or invalid anchor. This is **not** a substitute for screenshots, visual review or manual interaction testing.

To send the report to the chat, select the text in the plugin's report field and copy it.

## 7. Import six local game covers (v0.3)

Only after structural QA and visual review of the text-only gallery:

1. Prepare six **approved** PNG/JPEG files on your Mac, one for each title. Each must be within 4096 × 4096 px and smaller than 6 MiB. Avoid WebP/GIF for this importer.
2. In the current \`Development\` document, run the local plugin and choose \`content/restore-v1.json\`.
3. The **Обложки игр · локальный импорт** panel appears. Select six files, explicitly mapped to the game titles.
4. Click **Проверить обложки**. This only validates the file metadata and existing Figma card slots.
5. Confirm the names/slots, check the separate artwork confirmation checkbox, then click **Загрузить 6 обложек + уплотнить галерею**.
6. Plugin decodes images locally and writes six image fills with \`FIT\`, hides the old placeholder labels, and resizes existing cards without changing title/description strings.
7. The gallery is shortened from 1390 to 1080 px, shifting following content up by 310 px (only if not already compacted).
8. Run **QA Audit**. Expected: \`pendingGameIllustrations: 0\`, no errors, expected overall page height **24,663 px** if starting from 24,973 px.
9. Export the six-game gallery as a PNG and visually inspect that covers are assigned correctly. **This is a user-initiated change**; the plugin never auto-imports.

Safety: a second import will not replace existing picture fills. To intentionally change an image, do so in Figma manually or develop a separate approved replace mode. If anything appears clipped or an error occurs after Apply, use Figma **Undo**, report the error and investigate before retrying.

Image pixels are never stored in Git. The manifest holds only planned artwork slots. No external network calls are made by the plugin.

## 8. Artwork preflight safety (v0.4)

- Before editing the six existing cards, the plugin measures each title and description on temporary text clones; clones are removed immediately after measurement.
- If any description will overflow the compact 400px card, import stops before modifying existing card positions/fills. The original content is not truncated.
- All image dimensions and byte counts must pass Figma decoding before the first existing-card change. New image assets may be loaded into Figma during preflight, but they are not applied as fills until validation passes.
- Figma Undo is still the recovery path for unexpected editor/runtime errors during the final apply phase. Preflight protects expected validation failures; it is not a full database transaction.

## 9. Artwork preview UX (v0.4)

After selecting an image, the local plugin shows its thumbnail directly beside the game title and the file size. The preview uses local blob URLs, which are revoked when files change; it does not fetch or upload cover art. The image file list is tied to the last successful Preview response by a request ID and file-selection fingerprint (name, bytes, MIME, modification time). Changing a file invalidates approval, so the six-image check must be run again before Import.


## 10. Desktop gallery refinement — optional v0.5

**Mobile layout is explicitly out of scope.** The accepted 1080px gallery is a stable checkpoint (see `docs/QA_2026-11-16_GALLERY.md`). A separate, manually approved desktop-only action addresses the remaining excessive blank space without changing the image files or any existing text.

In the Development Figma document, open the local integrator and choose `content/restore-v1.json`. Under **«Десктоп · компактная галерея»**, click **«Предпросмотр компоновки · без изменений»**. This is read-only and reports the expected height change. If desired, check the **separate confirmation checkbox** and click **«Уплотнить десктопную галерею»**.

Expected geometry after a single successful apply (if starting from accepted state):
- 6 card frames: height **400 → 310 px**, 3-column layout preserved, two rows separated by 30px;
- gallery section: height **1080 → 900 px** (−180);
- whole page: **24663 → 24483 px** (−180);
- no change to images, image hashes, text strings, horizontal positions or gallery section order.

Before changing any existing node the plugin checks Development-only file identity, six completed covers, exact expected pre-existing card geometry and *measures all actual Figma text on temporary clones*. If any title/description cannot fit with a 14px bottom inset, it refuses the operation without resizing the original cards. The original art import remains idempotent if run again after this desktop refinement.

After apply, run **QA Audit**, export the gallery as PNG and compare with the accepted 2026-11-16 screenshot. Audit accepts both 1080px (original accepted) and 900px (optional optimized) galleries; neither state is automatically applied or reverted. **Do not apply directly to the original Figma file.** Figma Undo/version history is available for recovery.
