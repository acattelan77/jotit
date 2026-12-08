# 2026-12-08 — Text zoom in the sidebar and workspace

Agent/session: Codex

## What I did

Added shared zoom controls to the note and workspace status bars. The
percentage button resets the editor to 100%. Zoom ranges from 75% to 200%
and applies to CodeMirror's writing area. Open editing surfaces follow the
same local preference, which survives reloads.

## Verified

Rebuilt the editor bundles and ran all 170 unit tests and four Chromium
checks. The browser checks verify the rendered text size, unchanged note
title size, synchronization between both surfaces, reload and reset.

## Docs updated

Documented the storage preference, both editor interfaces and the roadmap.

## Left for next time

The published 1.11.2 ZIP predates this feature.
