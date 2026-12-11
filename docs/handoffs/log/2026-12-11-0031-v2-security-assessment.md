# 2026-12-11 — 2.0 security assessment

Agent/session: Codex

## What I did

Assessed release/2.0 at 4585d05; evidence and dispositions are in
[the assessment](../../security/v2-assessment.md). Added the official Roboto
Classic OFL matching the bundled fonts and a CSS-font licence regression.

## Why

The owner requested security, permission and dependency/asset licence checks.
No critical/high vulnerability was confirmed. Retained existing permissions
because each has a current feature use; tabs' product trade-off stays in ADR-0032.

## Verified

npm audit: zero findings. Inventoried all 86 lockfile dependency entries and
61 installed packages. npm run build regenerated identical bundles/notices and
verified the WASM checksum offline. All 268 unit tests passed. The baseline
all-eight-driver browser suite passed in this session; no application logic
changed in this PR. No real model download/inference or native OS checks.

## Docs updated

Added docs/security/v2-assessment.md. No architectural or feature behaviour
changed; existing architecture/specs/ADRs remain intact.

## Left for next time

S1/S4/S5 are hardening recommendations. S3 requires evidence for the exact
compiled WASM's redistribution/build provenance; a generated Apache assertion
is not independent proof. S6 requires logo/inline-icon rights/source evidence.
Keep these distribution gates distinct from the npm audit result. Root project
licensing remains the owner's decision. Bug fixes are independent draft PR #19.

## Approved backup/restore addendum

Reviewed PR #23 at c2cdc62 after the owner's explicit feature approval and
added commit-scoped evidence for bounded JSON parsing, atomic additive merge,
plain local backup files, draft guards and tests. No new high/critical finding;
existing distribution provenance gates remain open.
