# 2026-12-10 — Chrome Web Store readiness audit

Agent/session: Claude Code

## What I did

Reviewed version 1.17.3 against the `GO_LIVE_PLAN.md` gates. Mapped each
manifest permission, host pattern and CSP source to the code that uses it.
Drafted the dashboard text (listing, single-purpose statement, permission
justifications, remote-code answer, privacy-form answers, policy and support
URLs) in `docs/plan/store-submission.md`. Added the model download and the
selection helper to the Network Use section of `PRIVACY.md`. Corrected the
Phase 1 permission list (it omitted `contextMenus` and the image-export use of
host access) and ticked the items this audit verified.

## Why

The owner chose the Web Store readiness pass as the next task. Every release
gate was unchecked and broad host access is the likeliest review issue.

## Verified

- `npm test`: 228 tests pass.
- `npm run package -- --list`: 39 runtime files; no docs, tests,
  design-system or scripts are packaged.
- CSP has no remote script, `unsafe-eval` or `unsafe-inline`; the WASM is
  packaged and the writing worker only fetches the pinned model files.
- Listing copy was checked against UI labels in source, not in a running
  browser.

## Docs updated

`PRIVACY.md`, `GO_LIVE_PLAN.md`, `docs/plan/store-submission.md` (new),
`docs/README.md`, `docs/plan/roadmap.md`.

## Left for next time

- Owner decision: keep all-sites host access with justification, or make
  passive selection capture and remote-image export opt-in through
  `optional_host_permissions` (needs an ADR and browser checks).
- Whether `tabs` is still required alongside all-sites host access was not
  tested by removing it.
- Screenshots, promo tile, developer account and native Gate 1 QA.
