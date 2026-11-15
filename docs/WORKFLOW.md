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
