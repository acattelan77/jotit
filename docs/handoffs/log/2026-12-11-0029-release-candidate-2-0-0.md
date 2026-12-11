# 2026-12-11 — 2.0.0 release candidate (M6)

Agent/session: Claude Code

## What I did

Bumped the version to 2.0.0 (manifest, package.json, lockfile) and folded
[Unreleased] into a `[2.0.0]` CHANGELOG section, adding the keyboard,
right-click writing tools, offscreen model, worker-sleep fix and the Batch C
lines. Rechecked `store-submission.md` and the `GO_LIVE_PLAN.md` permission
list for 2.0. Wrote [v2-review-guide.md](../../plan/v2-review-guide.md), the
single build review: load, key test, native right-click checks, Gate 1
pointers, the writing-tools evaluation on a WebGPU Mac, provisional choices.

## Verified

`npm test` and `npm run test:browser` on release/2.0 with Batch C merged;
`npm run package` and the editor check on the unpacked ZIP.

## Left for next time

Owner review of the build. Before tagging `v2.0.0`: set the CHANGELOG date
and drop the "review build" note (the release workflow uses that section as
the GitHub release notes). Then the PR from release/2.0 to main, screenshots
and Store submission (M7). The real-text writing evaluation has not run.
