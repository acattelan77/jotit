# 2026-12-10 — Preview resizing and new-file controls

Agent/session: Codex

## What I did

- Implemented pointer/keyboard resizing between the source group and Markdown
  preview, with per-workspace preferred widths, bounds and equal-width reset.
- Added File → New file dialog with a name and type, defaulting to Markdown;
  types supply the extension and initial language. Cancellation creates nothing.
- Removed editor navigation New document/Open file buttons. Moved Library to
  File → Open library, retaining linked-note behavior and palette access.
- Rebuilt generated offline bundles and regenerated unchanged license notices.

## Why

The owner explicitly requested these controls and menu simplifications.
[ADR-0023](../../decisions/0023-preview-width-and-new-file-controls.md) records
optional recovery `previewSplit` and amends only the earlier menu-placement
choice. No database migration, new dependency or permission is needed.

## Verified

- `npm ci --offline --cache /private/tmp/jotit-npm-cache --no-audit --no-fund`,
  `npm run build`, `npm test`: **211 tests pass**; `git diff --check` passes.
- All five isolated Chromium extension suites pass: editor, folder, daily,
  interface and roadmap. Tests use disposable profiles, not installed notes.
- Added actual pointer drag, keyboard/Shift/Home/End/Enter, double-click reset,
  reload/per-project width restoration, split-pane bounds and responsive checks.
- Added Markdown/txt/JSON/CSV/Dockerfile creation, extension/language matching,
  invalid-name/cancel preservation, narrow dialog and Save as suggested-name
  checks. Updated command-palette creation to confirm its dialog.
- Reviewed screenshots of the new dialog and resized/split preview. Suites
  report no runtime/CSP errors or unexpected network requests.

## Docs updated

Architecture, glossary, editor interface/workspace/productivity specs, roadmap,
ADR index and relevant prior ADR annotations, README, changelog and release checklist.

## Left for next time

- Changes are local and uncommitted; version remains 1.14.0. No new release or
  installer was requested for this change, and the installed extension was not touched.
- Native macOS/Windows picker and real Chrome side-panel checks remain hardware
  release checks. Automated file tests cover the editor's picker invocation and bytes.
- Screenshots are ignored local artifacts: `artifacts/editor-new-file.png`,
  `artifacts/roadmap-preview.png`, `artifacts/editor-resizable-preview-split.png`.
