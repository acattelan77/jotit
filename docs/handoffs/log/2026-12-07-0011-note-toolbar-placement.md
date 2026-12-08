# 2026-12-07 — Place the formatting bar at the top of the note editor

Agent/session: Codex

## What I did

Moved the sidebar formatting bar into the editor frame, directly above the
writing area. The title, date and pending capture precede the frame. The
library view hides the toolbar with the rest of the note section.

## Verified

All 170 unit tests and the Chromium editor suite passed. The browser check
asserts the toolbar's position relative to the metadata and editor at 320 px.

## Docs updated

Updated the Markdown note editor spec and roadmap.

## Left for next time

The published 1.11.0 ZIP predates this change.
