# 2026-12-10 — Make page access optional (1.18.0)

Agent/session: Claude Code

## What I did

Implemented ADR-0026 at the owner's choice: `http://*/*`/`https://*/*` moved
to `optional_host_permissions` and the static content script was removed.
The panel has a **Page selections** checkbox next to **Lock title** that
requests or removes the permission. Background registers
`content-selection.js` dynamically for the granted http(s) origins, resyncs on
install, startup and permission changes, and injects into tabs that already
show Jot it! after a grant. Export keeps unreachable web images as links and
the success toast says so. Bumped to 1.18.0 with changelog, README, privacy,
spec, architecture, release checklist and store-submission updates.

## Why

Broad required host access was the likeliest Chrome Web Store review issue
and only served two convenience features.

## Verified

- `npm test`: 232 tests pass (new export-fallback and manifest tests).
- All six `npm run test:browser` suites pass locally (Chromium 1243,
  headless), re-run after the final panel markup and CSS change (interface and editor suites; folder, daily, roadmap and writing ran on the same JavaScript before that markup and CSS change).
- Ad hoc headless check of the panel: checkbox unchecked on a fresh profile,
  no granted origins, no registered scripts, no console errors, no metadata
  overflow at 320px and 380px (toggles wrap together under the date at 320px).

## Not verified

- The grant path: Chrome's permission prompt cannot be accepted headless, so
  registration after a grant, injection into open tabs and revocation need a
  native check (added to `RELEASE_CHECKLIST.md`).
- The SmolLM3 download without host access relies on Hugging Face serving CORS
  headers, as it does for web pages running WebLLM; the sandbox could not reach
  Hugging Face to confirm. Check Download model once on 1.18.0.
- Release tag/publication: not done; the owner tags after merge.

## Left for next time

- Screenshots, promo tile and developer account for the store listing.
- CI's folder check timed out once clicking `#compareDocuments` after a reload
  (menu closed, control never visible); it did not reproduce in four local
  runs. `lib/editor-menus.mjs` closes menus on any outside `focusin`, so late
  focus after reload is the likely cause (inferred, not observed).
  `clickControl`/`selectControl` now reopen the menu and retry on a timeout.
