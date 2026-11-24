# Nintendo 3DS — landing and local Figma tools

The desktop GitHub Pages build uses the existing Nintendo 3DS — Development
design. See [website/README.md](website/README.md) for local preview and
release preparation. The Tilda instructions below cover the earlier integration.

An educational Nintendo 3DS landing page for presentation to the instructor. The Figma design remains the editable source of truth; Tilda will be the final delivery platform.

## Project links

- [Figma — Development](https://www.figma.com/design/JhR9nG7WtwFf4X34EdBsQt/Nintendo-3DS-Development?node-id=0-1) — **only editable design target**
- [Original Figma](https://www.figma.com/design/or24v6XvbkDh57DH6E1jqi/3DS?node-id=0-1) — **DO NOT EDIT**
- Git remote: `https://github.com/Agent7799QA/Nintendo.git`

## Local setup

```bash
git clone https://github.com/Agent7799QA/Nintendo.git
cd Nintendo
git switch feat/figma-local-plugin
node --test tests/*.test.mjs
```

No dependencies are required for the first plugin version. Node.js 20+ is recommended for its built-in test runner.

## Figma plugin

1. Open **Nintendo 3DS — Development** (not the original).
2. In Figma, select **Plugins → Development → Import plugin from manifest…**.
3. Select `figma-plugin/manifest.json` in the cloned repository.
4. Launch **Nintendo 3DS · Local Content Integrator** via **Plugins → Development**.
5. Choose `content/restore-v1.json` in the plugin dialog.
6. Click **Analyze — no changes** and inspect the report.
7. Click **Integrate** only after checking the correct Figma file and the dry run.
8. Inspect the four new sections, edit in Figma as needed, then commit your source changes to Git.

The plugin reads the local JSON through its UI. It makes **no network requests**, does **not** require Figma MCP, and **does not** edit the original Figma file.

### Safety

- Only the Development file key is allowed (when the editor exposes a file key).
- Requires the expected existing section anchors.
- Existing text nodes are **never edited or deleted**.
- New sections are tagged `RESTORE | <id>` and repeat runs skip them.
- Existing sections below an insertion point are shifted downward; do a screenshot review afterward.
- Normal Figma **Undo** can reverse the plugin operation.

See [docs/WORKFLOW.md](docs/WORKFLOW.md), [docs/CONTENT_AUDIT.md](docs/CONTENT_AUDIT.md), and [AGENTS.md](AGENTS.md).

## What this first version does

Creates editable native Figma sections for four groups of missing content:
- The 2014–2015 **New Nintendo 3DS** milestone.
- Original **CTR-001 specifications**, including **Nintendo DS backward compatibility**.
- A six-item **game gallery** with headings and descriptions.
- **Online-services closure** timeline.

No photo assets are invented or pulled from the network. Existing design photos stay intact. Cover art and advanced interactions are separate follow-up tasks.

## Current checkpoint: desktop Figma (2026-11-16)

- Four restored sections: structural **PASS** (`QA Audit` status PASS, 0 errors/warnings).
- Six game covers: structural **PASS**, visual **PASS with minor spacing notes**.
- Optional **desktop-only** gallery refinement in the plugin: separate preview and explicit confirmation, then re-run QA Audit and review a fresh export. Nothing runs automatically.
- **Mobile version deferred** at the user's request. Do not create or modify mobile artboards, responsive views, or mobile Tilda blocks at this stage.
- Next desktop-only tasks after gallery refinement: check the full landing page transitions, navigation/prototype interactions, and desktop Tilda fidelity.
- Third-party game-cover publication rights remain unverified. Do not treat a successful visual review as publication clearance.

## New v0.6 — desktop header navigation

A separate, opt-in local plugin panel **«Шапка · якорное меню (десктоп)»** creates six native editable menu items in the intro with real **On click → Scroll to** prototype actions. Before applying, run the read-only anchor preview and review six exact target frame names. After explicit approval, apply only to the Development design, then click-test all six links in Figma Prototype. The same IDs are documented for future desktop Tilda Zero Blocks. See [Header navigation](docs/HEADER_NAVIGATION_2026-11-17.md).

Mobile layout remains deferred. Existing author text and the 900px accepted gallery are unaffected.

## New v0.7 — transfer designer's updated Group 11

The original Figma's latest **Group 11** is a native 1920 × 4364px group with four Desktop frames. The Development Group 11 is 2848px in the accepted checkpoint.

Use Figma's own clipboard to copy the entire Group 11 **from original to Development**, paste it on the page outside Frame 1, and rename the new layer `IMPORT | Group 11`. Leave the existing Development Group 11 unchanged.

Then launch the local integrator, select `content/restore-v1.json`, run **«Проверить копию Group 11 · без изменений»**, and, after reviewing the exact source/target section height and six-menu state, explicitly approve **«Перенести Group 11 в лендинг»**. The plugin replaces that one section, shifts following sections, runs QA and updates the existing Online services header Scroll to link. See [Group 11 transfer](docs/GROUP11_TRANSFER_2026-11-17.md).

This feature is **not yet applied to Figma**; the source designer file is never modified by the plugin. Mobile design remains deferred.

## Модель Nintendo 3DS и встраивание на сайт

Актуальная модель разрабатывается параллельно в
[`assets/models/nintendo-3ds/`](assets/models/nintendo-3ds/README.md):
`Nintendo3DS_CleanInteractive.glb`. **Не использовать старую модель**
`Nintendo3DS_Pristine_Interactive.glb` как источник для текущей интеграции.

Figma Development показывает только статичный постер в секции «Техническое строение»,
в Tilda тот же блок содержит вращаемый WebGL-просмотрщик.
См. [инструкцию и проверку](docs/TECH_3D_INTEGRATION_2026-11-20.md)
и [HTML для Tilda](tilda/technical-3d-embed.html).
GLB должен быть опубликован по публичному HTTPS-адресу; путь в репозитории — не веб-хостинг.

## Workflow policy

The main branch is stable. Work on a feature branch, run `node --test`, visually verify in **Development**, and merge to main only after QA. The local Git checkout and GitHub `origin` are the synchronization boundary.
