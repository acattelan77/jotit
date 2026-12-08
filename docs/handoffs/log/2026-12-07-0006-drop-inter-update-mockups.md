# 2026-12-07 — Drop Inter, update the design-system mockups

Agent/session: Claude Code (Opus 5.5)

## What I did

- Deleted `fonts/Inter.woff2`; Roboto is the only packaged font. Updated
  architecture.md and ADR-0016.
- Rewrote `design-system/Jot it - New Design System.dc.html` as v3.1
  (generated colour roles in light/dark, type and shape, shared components in
  both schemes) and `design-system/Current - Jot it Sidepanel.dc.html` as the
  current screens (panel note, More menu, library; editor light and dark with
  the File menu open). Both are now styled by `design-system/mockups.css`,
  whose colour blocks `scripts/design-tokens.mjs` writes (`.ds-light` /
  `.ds-dark`), so they can't drift from the live palette; the token test
  covers it. Fonts load from `../fonts/`; no Google Fonts link.
- The v2 (warm) mockup is untouched (history).

## Why

Follow-ups left by handoffs 0004/0005.

## Verified

`npm test` passes; `npm run tokens -- --check` is clean. Rendered both
mockups over a local HTTP server (the canvas runtime fetches its own file, so
`file://` fails) and checked the screenshots; the runtime loads React from
unpkg, as before.

## Docs updated

DESIGN_SYSTEM.md (mockups step), architecture.md, ADR-0016, handoffs 0004/0005
follow-up lists.

## Left for next time

- `mockups.css` component rules mirror the product CSS by hand; update them
  when a shared component changes.
- Not checked in a real docked side panel.
