# 2026-12-11 — Fix packaged writing checks without moving the release tag

Agent/session: Codex

## What I did

The first v2.0.0 Release run failed in the writing-browser fixture after the
first five packaged browser drivers passed. `fakeWritingExtension(root)` looked
for its fake worker under the extracted runtime root, which correctly has no
`scripts/fixtures/` directory. Load the fixture relative to its own module URL.

Added a regression using a separate minimal runtime tree with no scripts. It
checks the copied manifest, fake worker bytes, unchanged source worker and no
fixture directory added to the simulated package.

The Release workflow's existing tooling overlay now also uses its own writing
fixture and regression for tags that have this helper. A manual rebuild from
main can therefore validate the same tagged runtime with the corrected harness.
The v2.0.0 tag must stay at `4ec4ccfe0cd88c219b306b2ffbdf2c24ab949971`.

## Why

The user explicitly accepted the unresolved WASM licensing uncertainty and
authorized GitHub 2.0.0 publication with the current binary, no Store submission.
That decision is committed via PR #26. This additional fix repairs release
validation tooling; no application code, model, notices or permissions change.

## Verified

- Fixture regression and all 229 unit tests passed; source hygiene passed.
- All packaged runtime files still equal the existing v2.0.0 tag and the
  previously fully tested runtime. The WASM hash is unchanged.
- The complete nine-driver browser suite passed against the same extracted
  tagged ZIP with the corrected fixture. Remote publication results belong in
  the final publication session handoff and release receipt.

## Docs updated

Updated RELEASE_CHECKLIST.md and docs/plan/roadmap.md with the fixture/rebuild
behavior. No runtime architecture or feature specification changes.

## Left for next time

Merge this tooling change to main, then dispatch Release from main with
`tag=v2.0.0`; rerunning the old tag-push attempt alone uses the old workflow.
Do not move/force-push the tag, add fixtures to the runtime ZIP, bypass browser
validation or submit to the Chrome Web Store. Record the successful release
URL and download/hash verification in the final publication handoff.
