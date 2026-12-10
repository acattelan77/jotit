# 2026-12-10 — Remove transformation wand icon

Agent/session: Codex

## What I did

Removed the Apply transformation button's wand icon and the unused icon path.
The button retains its text label. Rebuilt the workspace bundle.

## Why

The owner requested removing the icon after confirming the transformations
use local JavaScript rules rather than AI.

## Verified

`npm ci` (offline cache), `npm run build`, all 206 existing unit tests and
`git diff --check` pass. The HTML, icon registry and generated workspace bundle
contain no wand entry. No new tests were needed for this cosmetic removal.

## Docs updated

Editor interface spec, unreleased changelog, roadmap and this handoff.

## Left for next time

Local/uncommitted at version 1.13.0. Published release assets and the installed
extension were not changed. The earlier request to update the installed
extension remains cancelled by the owner's Stop instruction.
