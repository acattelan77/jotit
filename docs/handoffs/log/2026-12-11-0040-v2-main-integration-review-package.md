# 2026-12-11 — Integrate 2.0 into main and refresh the review ZIP

> Historical session record, archived during repository housekeeping. Version,
> artifact and uncommitted-status statements describe that session; current
> release history is in [CHANGELOG.md](../../../CHANGELOG.md).

Agent/session: Codex

## What I did

The user explicitly authorized merging PR #24 into `release/2.0`, rerunning
tests, building a fresh 2.0.0 review ZIP, merging to main and publishing.
They clarified publication means GitHub only. This supersedes their earlier
no-main/no-publication restriction, but not the legally usable assets constraint.

- Merged [PR #24](https://github.com/acattelan77/jotit/pull/24) with expected
  head `5b55f35df16ba5c572512bcdf4185e4b998c1522`; merge `b70ffd7b2e230ef183a308a490e192291b0ddee3`.
- Updated changelog with Projects alignment, roadmap integration status and a
  security-assessment S3 publication recheck. Documentation-only commit
  `6150456ebf82d374bcc95096176aa334c4660a9c` is the release branch head.
- Merged [PR #25](https://github.com/acattelan77/jotit/pull/25) from release
  into main after CI passed. Main is `31951af7af88cc522c18e3365fa7798f0bf2ac2e`;
  its complete tree equals release/2.0. Local main fast-forwarded without reset.
- Rebuilt `artifacts/jot-it-2.0.0.zip` from committed release/2.0 files. The
  ignored receipt/checksum and draft GitHub release notes sit alongside it.

## Why

Complete the authorized integration and artifact preparation while retaining
the existing S3 redistribution evidence gate. The source branch and main already
contain the same model WASM; no model executable was changed in this session.

## Verified

- `npm ci`, build, committed-bundle check and lint passed.
- All 228 unit tests (40 suites) and all nine browser drivers passed on
  `b70ffd7`; subsequent source changes are documentation only.
- [CI on the final release head](https://github.com/acattelan77/jotit/actions/runs/48781278767)
  passed both jobs, including the complete Chromium suite.
- ZIP integrity, exact 56-file allowlist, manifest 2.0.0 and each file's bytes
  checked against both its source commit and the fully tested runtime.
- Extracted-ZIP editor and backup/restore drivers passed, including same-ID
  upgrade retention and cross-ID restore, without touching the live profile.
- ZIP: 4,391,665 bytes; SHA-256
  `2d950dfc56e9882d9910141fe8a4d7f3d3efd44c593c2161331d52ce87487772`.
- Repository auto-delete-on-merge was verified false via GraphQL. Both remote
  `release/2.0` and `codex/project-dialog-spacing` remain; no force-push, remote
  deletion, tag or GitHub/Store release occurred. No stashes were present.

## Docs updated

Committed CHANGELOG.md, docs/plan/roadmap.md and docs/security/v2-assessment.md.
This final handoff stays local/uncommitted alongside earlier local 0036/0037,
so the verified release/main trees remain equal.

## Left for next time

GitHub publication is incomplete. S3 remains an evidence gap, not an assertion
of infringement or a security vulnerability: the exact pinned binary-host tree
still has no root licence/build manifest; upstream issue #166 has no supplier
clarification, including on the pinned commit. A generated Apache notice is
not independent proof of linked inputs and redistribution obligations.

Asked whether to rebuild from identified licensed sources, omit optional
writing tools, or use supplier evidence. User replied "Tell me what the issue
is" rather than selecting a resolution. Explained the distinction and
recommended a licensed-source rebuild that preserves the writing tools.
Do not silently remove features or claim this decision was approved.

Once resolved: update assessment/notices/config/hash/build outputs and relevant
tests/docs as needed, verify the final tree, set the changelog date at actual
tagging, then tag the verified main commit as v2.0.0 and follow the existing
Release workflow through successful GitHub publication and ZIP verification.
No v2.0.0 tag existed at the final check. Original GitHub latest remains 1.17.3.
Never extract this ZIP over the user's loaded folder as a test; use fresh
temporary directories. The loaded installation and note backup were untouched.
