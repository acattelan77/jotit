# 2026-12-11 — Product review, positioning and public README

Agent/session: Codex

## What I did

Completed the requested five-phase documentation review against 2.0.2 at
`21f740d`, without changing application code, dependencies, permissions, installed
extension files or personal browser data.

- Added `docs/review/feature-inventory.md`: 42 feature groups with Working/Partial
  classifications, file/line evidence, absent capabilities, data/permissions/limits,
  verification scope and README claim mapping.
- Added `docs/review/user-review.md`: three simulated user scenarios and twelve
  ranked retention issues, distinguishing confirmed behavior from hypotheses.
- Added `docs/positioning-and-mvp.md`: three positioning options, dated primary
  competitive sources, recommended local research scratchpad focus, five-part MVP,
  deferrals and proposed privacy-compatible pilot success signals.
- Rewrote `README.md` for users, with exact media/Store placeholders, scoped
  Working features, privacy/network exceptions, install/update/backup instructions,
  keys, known gaps, development and honest missing-project-license status.
- Updated the roadmap with review completion and confirmed correctness gaps.

## Why

The requested public README needed implementation evidence and a focused use case.
The product supports more than quick notes, but editor breadth and experimental
writing quality should not become the main launch promise. Strategic recommendations
are explicitly proposals, not authorization to remove functionality or publish.

## Verified

- `npm ci --offline`, `npm run build`, `npm run lint` passed; all 233 unit tests
  in 40 suites passed. Generated tracked runtime files did not change.
- All ten existing `npm run test:browser` drivers passed with unpacked runtime
  in isolated Chrome for Testing profiles. Sandbox launch failed initially; the
  authorized rerun outside that boundary passed.
- Focused synthetic-only probes confirmed: deleting the active note blocks New
  note with a deleted-note conflict; Save As does not persist its selected folder;
  repeated image exports create different Markdown filenames referencing the same
  attachment, whose bytes are overwritten. Real browser-private handles were used,
  substituting only the native directory picker. Image bytes were MIME-tagged
  synthetic fixtures to test naming/writing, not image decoding.
- Inspected a generated narrow/dark panel screenshot with synthetic content.
- Public vendor documentation and Chrome Web Store listings checked on December 11;
  links and their claim limitations are in the positioning document. No competitor
  installation, privacy audit, pricing or adoption claims.
- Local-link targets and source-line bounds checked; `git diff --check` passed.

Ignored receipts/probes: `artifacts/product-review-browser.log`,
`artifacts/product-review-probes.mjs`, `artifacts/product-review-probes.json`,
`artifacts/product-review-panel.png`. Do not mistake unrelated historical artifacts
or private installation backups in that directory for public review assets.

## Docs updated

README, the three requested review/positioning documents, roadmap and this handoff.
Architecture/specs were not rewritten: no application behavior changed. The inventory
and roadmap explicitly flag the remembered-folder implementation/documentation drift.
No new ADR was needed for documentation and proposed product focus.

## Left for next time

- Fix active-note deletion and define export revision collision behavior. No code
  fixes were authorized by this review task. Default-folder management is a separate
  product decision; do not silently restore or remove its documented architecture.
- Manually verify native panel/context-menu opening, real permission/file dialogs,
  physical shortcuts, detach/reattach and supported OS/version combinations. Automated
  checks use synthetic key delivery and some native API substitutions.
- All AI actions remain experimental. The browser suite uses a worker double;
  no model download/inference or real-text evaluation was performed here.
- Owner input remains needed for Store URL/public screenshots, project license,
  remaining release asset rights and pilot recruitment/threshold approval. README
  placeholders are deliberate; no Store publication or new telemetry was added.
- Existing untracked handoffs were preserved. Do not stage them with this work
  unless separately intended. No commit, push or release was made.
