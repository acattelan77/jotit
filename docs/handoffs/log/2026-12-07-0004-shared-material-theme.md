# 2026-12-07 — Shared, generated Material 3 theme for panel and editor

Agent/session: Claude Code (Opus 5.5)

## What I did

- Added `theme.css` (root), loaded first by `sidepanel.html` and `editor.html`:
  generated colour tokens, shadows, shape scale, Roboto `@font-face`,
  `--font-sans`/`--font-mono`. Moved the panel's `:root` blocks there.
- Added `scripts/design-tokens.mjs` (`npm run tokens`, `-- --check`) using
  `@material/material-color-utilities` 0.4.0 (devDependency). It rewrites the
  `@generated-tokens` regions in `theme.css` and the design-system copy.
  `test/design-tokens.test.mjs` fails when they are stale.
- Editor: switched to the panel's token names and Roboto; circular icon
  buttons, pill buttons and search field, panel-matching menus, brand lockup,
  11px status bar, M3 dialog radius; icon stroke 1.8 (rebuilt `editor/dist/`).
- Panel: header is New note / Library / Editor / More (Save .md, Save as…,
  Copy note to editor, Detach/Reattach); removed the chip row; brand lockup
  "Jot it! | Notes"; title/date styled as the note heading; onboarding hint
  rewritten and restyled; status-bar footer; error toast uses M3 error tokens.
- Panel no longer takes its own extension pages (editor tab, detached panel)
  as the context title (`isOwnExtensionPage`).

## Why

User found the panel and editor looked like two products and asked to refine
the Material 3 direction. See
[ADR-0016](../../decisions/0016-shared-generated-material-theme.md).

## Verified

`npm test` (165 pass, incl. new token tests). All four browser checks pass;
`check-editor-browser.mjs` now opens the More menu before Copy note to editor.
Screenshots of both surfaces in light/dark and with menus open checked;
Escape closes the panel menu.

## Docs updated

ADR-0016 (new), ADR-0014 (amended note), decisions index, DESIGN_SYSTEM.md,
architecture.md, AGENTS.md map, RELEASE_CHECKLIST (package `theme.css`),
specs (editor-workspace, export-and-save, panel-detach-reattach,
context-title-suggestion), README, roadmap.

## Left for next time

- Library view and date picker weren't restyled beyond token changes; give
  them a pass against the shared components.
- `fonts/Inter.woff2` is unused by runtime CSS now; drop it from packaging.
- The design-system `.dc.html` mockups still show v3 values.
- Not checked in a real docked side panel or detached window, only in
  headless page screenshots.
