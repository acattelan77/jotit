---
name: verify
description: Exercise the real unpacked Jot it! extension in disposable Chromium profiles.
---

# Verify Jot it!

Install the pinned Node and npm versions, run `npm ci`, then install Chromium once
with `npx playwright-core install chromium`. From the repository root run
`npm run verify`. Allow a few minutes for eight sequential drivers. To check a
built installer, set `JOTIT_EXTENSION_PATH` to its freshly extracted runtime root.
Never select a personal profile, loaded extension directory, real notes or real folders.

There is one local user and no login or backend. Each driver creates temporary
browser data. Exercise the panel and editor controls with fictional content.
Check recovered text after reload, Library and draft state, exported bytes and
backup conflicts. The interface driver covers 1280 and 390 CSS pixels.
Check screenshots under ignored `artifacts/` for the affected states.

For changes to permissions, repeat in a separate disposable Chrome profile.
Load the extracted extension at chrome://extensions, open a synthetic local HTTP
page, decline Page selections and verify no passive capture. Grant it, select text,
confirm insertion only after Add selection, revoke access and repeat. Check native
file pickers with a temporary folder, including cancel and denied access.

Drivers close Chromium and remove their temporary profiles on completion.
After interruptions check for leftover test processes by their exact temporary
profile paths. Close only those windows and remove only those test fixtures.
Report the build, controls, saved results, substitutions and omissions in the PR.
Headless checks substitute some browser APIs and file dialogs. They cannot certify
native menus, hardware shortcuts, OS permission prompts or a published release.
