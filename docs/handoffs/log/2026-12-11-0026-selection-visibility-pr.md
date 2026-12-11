# 2026-12-11 — Prepare selection visibility PR for 2.0

Agent/session: Codex

## What I did

Moved the original active-line selection fix into an isolated worktree on
`codex/fix-active-line-selection`, based on `release/2.0` at `688d9c7`.
The current v2 plan requires workstream PRs to target that integration branch.
Resolved overlap with the newer brand/UX work and regenerated the theme copies
and editor bundles from the combined sources. The other agent's Literata,
shortcut registry, permission and UI work is preserved.

Selection tokens use the marker palette from ADR-0028; the dark active line and
inactive selection remain neutral. The active-line fill is translucent and the
focused selector matches CodeMirror specificity. No version bump, release or
merge is part of this PR. The owner asked for another agent to merge it later.

## Verified

- Fresh offline npm ci, token generation, build and all 253 unit tests passed.
- The complete core editor/browser suite passed, including all eight selection
  states (sidebar/workspace, light/dark, focused/inactive). Computed background
  contrast is 1.45-1.75, versus 1 in the original reproduction. This is a
  regression check, not an accessibility certification.
- Whitespace checked and generated bundles included. Historical selection-fix
  handoff is kept under 2026-12-10-0025 to avoid the other agent's entry number.

## Docs updated

Unreleased changelog, interface/note specs, resolved roadmap entry, original
fix handoff and this PR handoff. No new structural decision or dependency.

## Left for next time

Draft [PR #15](https://github.com/acattelan77/jotit/pull/15) targets `release/2.0`
and is mergeable. The other agent can mark it ready and merge when appropriate.
Keep the regenerated theme copies and both bundles.
If the integration branch advances in shared theme/editor files, rebase or merge
it and regenerate outputs instead of manually resolving minified bundles.

The shared checkout was checked against the exact saved hashes and base HEAD,
then only our unchanged patch was removed. It is clean on its original `main`
branch at `fa73b39`; no checkout/pull was performed there. Worktree location:
`/Users/alessandrocattelan/.codex/worktrees/selection-visibility/jotit`.
No installed browser extension, notes or published release is changed here.
