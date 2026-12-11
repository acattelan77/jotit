# 2026-12-11 — Writing tools in the right-click menu (M5)

Agent/session: Claude Code

## What I did

- Moved the writing model from the editor page's worker to one offscreen
  document (`offscreen.html`, `offscreen.js`), created by the service worker
  on demand. `editor/writing-client.mjs` now talks to it over a
  `jotit-writing` port with the same `{id, command, payload}` protocol.
- Added the Jot it! right-click submenu, generated from
  `lib/writing-commands.js` (registry-shaped entries, featured/experimental
  status). Web pages: Send selection plus the three tools on the selection,
  reviewed in the side panel with Copy and Add to note. Panel and editor: the
  tools on the selection or the whole note.
- New compact review in the side panel (`panel/writing-review.mjs`) with a
  word diff (`lib/word-diff.mjs`), language detection, download-on-first-use,
  accept as one undo step.
- Three unassigned Chrome commands (`writing-*`) forwarded to the panel; the
  editor palette lists the tools.
- Real-text evaluation: set definition, builder, runner (`npm run
  eval:writing`), scorer and thresholds in `docs/evaluations/writing-real-text/`.
- ADR-0031, architecture, local-writing-tools spec, PRIVACY, store
  justifications.

## Verified

`npm test` and `npm run test:browser` pass, including the new
`scripts/check-writing-menu-browser.mjs`. The browser checks replace the
worker inside the real offscreen host with `scripts/fixtures/fake-writing-worker.js`.

## Not done / open

- The real-text evaluation has not run: this cloud session could not reach
  Wikipedia or Hugging Face (a proposed environment was declined) and has no
  GPU. All three tools stay experimental until it runs and passes.
- Native right-click menu not checked: headless Chrome cannot open it. Check
  in the 2.0 build review that the items appear on web pages, in the side
  panel note and over the editor's CodeMirror, and that web-page commands
  open the side panel.
- Once ADR-0030's `lib/shortcuts.mjs` is in `release/2.0`, spread
  `WRITING_COMMANDS` into its `COMMANDS` so the registry test covers the
  manifest commands added here.
- Add the provisional choices to `docs/plan/v2-review-choices.md` once that
  file is in `release/2.0`.
