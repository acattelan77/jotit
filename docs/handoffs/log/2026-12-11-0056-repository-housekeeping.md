# 2026-12-11 — Repository housekeeping and origin alignment

Agent/session: Codex

## What I did

Completed the owner's repository-cleanup/alignment request on main. Origin/main
already matched local main at the start; no application change or new release
was required.

- Preserved five previously local project review/release handoffs in the repository
  with explicit historical-session notices: 0036, 0040, 0042, 0045 and 0047.
- Moved three machine-specific installation handoffs (0037, 0048, 0055) to ignored
  `artifacts/local-handoffs/`, corrected their relative documentation links and
  added a private index/installation registry. Personal notes/settings snapshots
  and backup receipts remain local, never staged.
- Removed 13 redundant artifact entries totaling 19,940,276 bytes: superseded
  downloaded-release copies, a duplicate old ZIP, temporary tracked-source copies,
  a review diff, retired probe launchers, one failed-run log and OS metadata.
  Current installer/comparison ZIPs, measured results, selected captures, every
  unpacked runtime directory and all installation/note backups are preserved.
- Removed 15 local and 14 origin `codex/` branches whose exact heads are ancestors
  of main. No open PRs existed. Remote deletion was atomic and guarded by expected
  head leases; all commits remain reachable from main. Branch heads are retained
  in the ignored cleanup receipt for restoration if needed.
- Retained main, release/2.0, the version-specific publication recovery branch,
  both checked-out worktree branches, other contributors' branches and the
  separate fork remote. Worktrees were clean and were not moved or modified.

## Why

Separate public project history from personal installation evidence, remove safe
reproducible leftovers and merged branch clutter, and leave the checkout clean
and synchronized without risking installed software or user data.

## Verified

- Fetched origin/pruned stale tracking refs and checked main ancestry before
  deleting branches. Every removed head was fully merged; no force-reset or
  commit-history rewrite was used. Expected-head leases prevent deleting a
  branch advanced after inspection.
- SHA-256 snapshots cover 310 protected installation/backup files, including the
  currently loaded runtime. All protected bytes remain unchanged after cleanup.
- `npm run lint` passed for 97 files; `npm test` passed 216 tests in 41 suites.
  Local Markdown targets and whitespace checks passed. All 49 source and installed
  runtime files still match the published 2.1.1 installer. The final main/origin
  equality check is recorded in the local receipt after pushing.
- Ignored receipts: `artifacts/housekeeping-branch-plan.json`, branch/artifact
  receipts, protected-file hashes and validation log. The current published
  installer and release tags are unchanged.

## Docs updated

Development artifact/privacy guidance, handoff placement guidance, roadmap,
the five historical project records and this handoff. Runtime/architecture/specs
are unchanged; no new dependency, permission or version is introduced.

## Left for next time

Use the ignored machine-record index/registry before installation cleanup, then
recheck live Chrome when an unpacked folder might be removed. Keep note/data
backups private. The two retained worktree branches may still lag their remote
branches; reconcile them only when resuming their work, without resetting files.
