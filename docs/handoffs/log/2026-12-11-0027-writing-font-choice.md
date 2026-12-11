# 2026-12-11 — Writing font choice

Agent/session: Claude Code

## What I did

Added Alessandro's 2026-12-11 request as
[ADR-0034](../../decisions/0034-writing-font-choice.md), provisional: one
writing font (`editorFont`: serif, sans, mono; default serif) shared by the
panel and the workspace through `lib/editor-font.mjs` and the `--font-note`
token. Panel: Font select in the Text size and font menu. Workspace: Font
select in the status bar. Three "Writing font" commands in the registry and
both palettes. Code files stay monospace.

## Verified

`npm test` and `npm run test:browser`; the editor check switches the font in
the panel and the workspace and confirms both follow.

## Left for next time

Batch C (ADR first). If the owner wants a per-note font, it needs a stored
field on each note.
