# 0029. Keep the tabs permission for 2.0

Status: Accepted (provisional, to confirm in the 2.0 build review)
Date: 2026-12-11

## Context

`tabs` adds the install warning "Read your browsing history". The 2.0 plan
(M1) asked whether it can be dropped. It is used to read the active tab's
title and URL for the note title, `pages_visited` and the library's "This
site" filter, and to find the extension's own editor tab.

A spike on 2026-12-11 loaded the extension in Chromium with modified
manifests and read `chrome.tabs.query({})` from the panel page, with a local
web page, the editor tab and the panel open:

- With `tabs`: every tab has `url` and `title`.
- Without `tabs`, no host access: web tabs have no `url` or `title`. The
  extension's own tabs (editor, standalone panel) still have both, and
  `chrome.runtime.getContexts` also lists them.
- Without `tabs`, host access granted (what Page selections grants): web tabs
  have `url` and `title` again.
- `activeTab` only grants access after a user gesture on that tab (toolbar
  click, command, context menu). The headless run cannot produce one, and a
  tab switch while the panel is open is not such a gesture.

## Decision

Keep `tabs` in 2.0. Without it, title autofill, `pages_visited` and "This
site" would work only for users who turn on Page selections, plus at most
the tab where the panel was opened through `activeTab`. Those are the
features that make a note about the pages being read, and the replacement
path cannot be verified until a native run.

The alternative stays documented for the build review: drop `tabs`, add
`activeTab`, and turn Page selections into a broader "Page access" setting
that also supplies titles and links. That removes the "Read your browsing
history" warning at install at the cost of making page context opt-in.
Finding the editor tab does not need `tabs` in either option.

## Consequences

The install prompt keeps "Read your browsing history" (and "Manage your
downloads" for `downloads`). The Store justification in
`docs/plan/store-submission.md` says what the permission reads and that no
history leaves the device. If Alessandro chooses the alternative in the
review, it needs a new ADR, UI copy for the setting, a `pages_visited`
fallback and updated listing text.
