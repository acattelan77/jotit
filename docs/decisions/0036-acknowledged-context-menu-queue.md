# 0036. One acknowledged context-menu queue in the service worker

Status: Accepted (amends 0031)
Date: 2026-12-11

## Context

Regression tests against the 2.0 candidate showed that a click after worker
restart overwrote the previous worker's queued selections. Both background
and panel read and removed the session key; flushing removed every item even
when a panel ignored it. A listener's presence did not establish delivery.

## Decision

Background alone owns `pendingContextMenuSelections`. Serialize its
read/deliver/write operations, preserving the existing array shape. An
initialized panel answers `{ok:true}` only after handling or deduplicating a
payload. Keep unacknowledged items and retry on `PANEL_OPEN*`; expire items
after 15 minutes. A new optional `windowId` field scopes docked deliveries to
the originating browser window. Detached ownership still uses the source tab.
Remove the panel's independent storage consumer. Passive capture is unchanged.

## Consequences

Worker restart and overlapping clicks no longer overwrite queued items, and
one panel cannot consume another panel's pending click. Existing session items
without a window id use legacy routing. No permission or dependency is added.
The existing short dedupe window handles immediate retries; this is not an
exactly-once transaction with note storage. A crash after insertion but before
persisting the queue can replay a selection later. Durable insertion ids would
require a separate storage decision rather than claiming atomicity here.
