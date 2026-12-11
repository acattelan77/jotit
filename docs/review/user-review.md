# Jot it! user review

December 11, 2026. Scope: version 2.0.2 at `21f740d`.
Read this alongside the [feature inventory](feature-inventory.md), which owns
implementation evidence and verification status. Issue IDs below are used by
the [positioning and MVP recommendation](../positioning-and-mvp.md).

## Follow-up status

U03 and U04 were fixed in the same-day working-tree follow-up. Active deletion now
clears the matching draft/live note state after pending saves drain; failures keep
the note. Exports keep existing Markdown/images and rewrite links to the filenames
actually allocated. See [Library deletion](../specs/note-library.md#deleting),
[export collisions](../specs/export-and-save.md#repeated-exports-and-collisions) and
[regression browser coverage](../../scripts/note-library-export-checks.mjs).
The scenarios and ranked findings below describe the original 2.0.2 review;
source links are pinned to that baseline. In 2.1.0, experimental AI tools were
removed under [ADR-0041](../decisions/0041-remove-experimental-ai-writing.md).
U10's experimental-AI portion is resolved by removal; its broader editor-breadth
hypothesis remains. Projects, macros and folder replacement remain secondary;
the full-tab editor and other non-AI features remain available. The AI-related
walkthrough observations below describe only the historical baseline.

## What this review can establish

These are three realistic scenario walkthroughs by one reviewer, not three
recruited users. The unpacked extension ran in isolated Chrome for Testing
profiles, all ten existing browser drivers passed, and focused probes exercised
the failures below. I inspected the generated narrow/dark panel capture. I did
not observe a real customer's first minute, operate native Chrome installation
dialogs, or run the real AI model. Statements about confusion and preference are
hypotheses to validate; functional observations are labeled separately.

## First-time installer: understand it in 60 seconds

**Situation:** An analyst installs a notes extension to keep a few thoughts
beside a report. They have not chosen a note system or a folder.

| Attempt | What works today | Friction / likely expectation |
|---|---|---|
| Find where to write | The toolbar opens a side panel. New note and Library are labeled; the editor has a Write a note placeholder. No login or folder setup is required (F01/F05). | The title may already be the page title. An installer may assume this is a per-page notebook. The single cross-tab draft is not explained on the main surface. |
| Type a sentence and leave | Local draft/library autosave is implemented and reload persistence passed (F08). | The prominent yellow Save file action can suggest saving is required to keep the note. Successful autosave is intentionally silent. The empty Library explains autosave, but the main writing view does not. This is a communication gap, not evidence that normal autosave fails. |
| Bring in one sentence from the page | Right-click Send selection uses Chrome's selected-text payload without the optional page grant. Page selections offers an explicit Add selection route (F10/F11). | Selecting text alone does nothing on a fresh install. Enabling Page selections requests broad HTTP(S) access. Its role and the permission-free right-click alternative need a short explanation. |
| Decide whether it is safe to keep using | Notes are local and exportable; JSON backup/restore exists (F22). | Local storage is not a permanent external backup. A new user is unlikely to discover this before uninstalling, clearing data, or changing the unpacked folder. |

**Likely 60-second outcome:** Writing is easy to start. Understanding where the
note went, what Save file means, and whether a second tab creates another note
requires more explanation than the interface gives. This is a hypothesis, not a
measured completion rate.

**Alternative:** Browser bookmarks already retain a page address; a sticky-note
app already accepts a sentence. Jot it!'s useful extra step is combining the
person's commentary and selected text with source links in one locally retained
note. That benefit should appear before the full editor and writing-model story.

## Daily browser user: collect and revisit research

**Situation:** A project manager compares vendors across several tabs, takes
meeting follow-ups, and later wants to find the reasons behind a choice.

| Attempt | What works today | Friction / likely expectation |
|---|---|---|
| Keep one research note while switching tabs | Note body persists; started notes keep their title. Page context accumulates with the note (F01/F03/F08). | The panel can include pages visited while the note was open even when no excerpt was added. Title lock does not stop that context recording. Users should know what an export will contain. |
| Capture a quote and add a conclusion | Add selection or the context menu inserts text and a source link. The user can type around it and undo (F05/F10/F11). | Captured prose becomes a fenced code block rather than a quotation. Long selections are silently clipped to 4,000 code units. A context-menu click may queue until the user opens the panel manually. |
| Find yesterday's notes | Library searches note titles, body and visited-page titles; pins, sort and This site narrow the list (F13/F14). | Searching a source domain/URL in the sidebar does not match URL metadata. This site is exact hostname matching, so subdomains may not behave like one company/site. |
| Clear out an old note | Deleting a nonactive entry removes its library record; confirmation explains exported files are separate. | Deleting the **active** entry leaves its live body and stale draft. New note then fails with a deleted-note conflict. Confirmed in a fresh test profile (U03). |
| Save the result to disk | Text Markdown export works, with title/date/time and source metadata. Save As writes to a selected directory (F16/F17). | Save As does not establish a new default folder. Repeated direct-folder exports can overwrite files. Image revisions can change older exports' attachments (U04/U07). |

**Alternative:** For people already keeping all their notes in Google Keep or
Apple Notes, familiarity and cross-device expectations may outweigh a browser
panel. The Apple Notes/sticky-note preference is an unverified adoption hypothesis,
not an audited comparison of their features. The verified Google Keep listing
advertises synced URL/text/image capture and labels; it is a real overlap, not
an empty market. See the [competitive sources](../positioning-and-mvp.md#competitive-landscape).

## Power user: retrieve, organize, and take files elsewhere

**Situation:** A Markdown user wants keyboard capture, search and export, with
occasional longer editing in a full window.

| Attempt | What works today | Friction / likely expectation |
|---|---|---|
| Work from the keyboard | Four Chrome commands have suggested defaults. Help, key test, palette, formatting keys and library navigation exist; browser checks passed (F39). | Suggested bindings may be intercepted by the OS/browser. Native key delivery still needs hardware testing. Contextual commands require the appropriate surface to be open. |
| Search a growing collection | Flat Library, pins, sort and site filter cover personal-note retrieval (F13/F14). | No tags, notebooks, backlinks, fuzzy sidebar search or version history. These are deliberate scope boundaries; adding them is not automatically a retention fix for the chosen audience. Large-library latency is unmeasured. |
| Continue a longer note | Open editor continues the same note, with guarded body synchronization. Notes returns after persistence acknowledgment. Preview, width, split and find/replace work (F23/F26/F31/F33/F34). | Workspace projects/folders organize local editor sessions, not Library notes. Two organization models are easy to conflate. |
| Back up or move machines | JSON backup/restore carries notes, pins, inline images and active draft without replacing existing conflicting notes (F22). | Export all plus Markdown Import is not equivalent: new identities/timestamps, trimmed body whitespace, and no attachment rehydration. Workspace recovery/projects are outside note backup. |
| Use local text files and folders | Multi-document editing, disk conflict checks, folder search/replacement recovery, snippets, macros and projects ran successfully (F25–F38). | These features add discovery cost to a quick-capture product. A browser file editor does not become an IDE or a vault sync tool merely by supporting many syntax modes. |
| Try writing suggestions | Review controls, cancellation, stale-source guards and undo passed with a worker double. | All three tools are experimental. A roughly 1.75 GB opt-in download and WebGPU requirement precede real use; real-world meaning preservation was not verified here. |

**Alternative:** For full-article capture into a vault, Obsidian Web Clipper's
documented extraction/templates/highlights are a closer fit. For pages organized
inside a team workspace, Notion Web Clipper documents saving pages to that
workspace. Jot it! fits a narrower task: author a note across sources, retain it
locally, then export a file. No direct integration with either product was found.
Sources and exact comparative limits live in the [positioning review](../positioning-and-mvp.md#competitive-landscape).

## Ranked retention issues

Rank is an estimate of first-week impact, not measured incidence. **Confirmed**
means reproduced or directly determined from the complete implementation;
**hypothesis** needs user observation; **validation gap** needs a native check.
No application code was changed during the original review; the follow-up fixes are noted above.

| Rank / ID | Finding and evidence | Likely retention impact | Recommended response |
|---|---|---|---|
| 1 — U01 | **Hypothesis: autosave/export and the one-note-across-tabs model are unclear.** Main surface has Save file and no autosave explanation: [sidepanel.html:118–168](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.html#L118-L168). Autosave is [sidepanel.js:572–600](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L572-L600); explanation appears in empty Library at [873–877](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L873-L877). | Users fear loss, export repeatedly, or expect a fresh note on each tab; weakens the first success. | Explain local autosave vs file export and cross-tab behavior in the README and first-run guidance. Observe a timed first-use session before adding more UI. |
| 2 — U02 | **Confirmed storage boundary; discoverability hypothesis.** Profile/identity-local storage, no sync, best-effort persistence; backup is in Library ([note-library.js:1–70](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/note-library.js#L1-L70); [sidepanel.html:239–248](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.html#L239-L248)). An allowed 8 MiB paste becomes larger as base64 and can exceed the 10 MiB shared draft quota ([sidepanel.js:97–98](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L97-L98), [501–519](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L501-L519); inventory quota source). | Unexpected empty libraries after profile/path changes, or failed draft writes, damage trust more than missing advanced features. | Make backup/migration instructions visible. Validate image/quota recovery before advertising image-heavy use. Do not promise unlimited storage or automatic backup. |
| 3 — U03 (resolved in follow-up) | **Confirmed baseline bug: deleting the active note blocks New note.** Delete clears `currentEntryId` but not live text, baseline or persisted draft ([sidepanel.js:738–749](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L738-L749); bulk [827–829](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L827-L829)). Next flush allocates another ID with the old baseline ([633–644](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L633-L644)); [lib/note-link.mjs:19–20](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/lib/note-link.mjs#L19-L20) rejects it; [sidepanel.js:1584–1587](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L1584-L1587) aborts switching. | Core cleanup leaves the user stuck with a note they explicitly removed. | Define and implement coherent delete-active behavior. The probe confirmed the message “This note was deleted from the library” and unchanged body after New note. Reload retained a stale draft; this was **not** verified as successful deletion recovery. |
| 4 — U04 (resolved in follow-up) | **Confirmed baseline bug: export revision collisions.** Attachment names use the original note filename plus ordinal ([panel/export-service.mjs:149–154](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/panel/export-service.mjs#L149-L154)); Markdown is uniquified but attachments overwrite ([263–275](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/panel/export-service.mjs#L263-L275), [323–357](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/panel/export-service.mjs#L323-L357)). Save As writes an existing directory filename directly ([sidepanel.js:1537–1548](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L1537-L1548)); Export all does too ([1404–1420](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L1404-L1420)). | Older exported notes may change their displayed image or be overwritten. Undermines the Markdown ownership promise. | Establish a collision policy for the whole note package. Probe: export bytes `a`, then `b` under the same title/date; two Markdown files referenced the same attachment, whose final bytes were `b`. Synthetic MIME-tagged bytes test naming/writes, not image decoding. Use separate export destinations for revisions until fixed. |
| 5 — U05 | **Hypothesis plus platform constraint: first selection may feel broken.** Optional grant starts off; [sidepanel.js:2081–2112](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L2081-L2112). Context-menu panel opening is best effort, queue has a 15-minute TTL ([background.js:575–626](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/background.js#L575-L626)). | First attempted capture may produce no visible result. Broad permission prompt can cause abandonment. | Lead with the permission-free right-click route, explain manually opening the panel, and test the actual native flow. Do not promise “works on every page.” |
| 6 — U06 | **Confirmed limit, UX hypothesis: silent capture clipping / fenced prose.** [content-selection.js:58–63](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/content-selection.js#L58-L63); [background.js:655–664](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/background.js#L655-L664); [sidepanel.js:1797–1803](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L1797-L1803). | A saved excerpt can omit the sentence that mattered; code-block formatting surprises nontechnical users. | Disclose the cap now; show clipping feedback before broad launch. Evaluate prose quotation formatting separately; do not silently undo the existing documented choice. |
| 7 — U07 | **Confirmed gap: Save As does not remember/change the default folder.** The adapter exposes `set/clear` ([panel/save-folder.mjs:46–50](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/panel/save-folder.mjs#L46-L50)) but no runtime caller was found. [sidepanel.js:1505–1554](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L1505-L1554) only writes files; focused probe reads back `null`. Existing remembered handles can still influence Save. | A daily exporter cannot predict the next destination from Save As. Existing docs overstate behavior. | Omit new-default-folder promises. Decide later whether to restore a visible destination control; Downloads plus explicit Save As is sufficient for the small MVP. |
| 8 — U08 | **Confirmed interchange limit: Markdown import is not restore.** [sidepanel.js:1252–1343](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L1252-L1343) requires frontmatter, trims content and assigns new metadata; it never loads attachment files. | Users move a collection and think images/metadata were lost. | Present JSON backup as the migration path. Keep “Import a Jot it! export” narrowly worded. |
| 9 — U09 | **Confirmed retrieval mismatch.** Sidebar haystack omits page URLs ([sidepanel.js:850–860](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/sidepanel.js#L850-L860)); editor Library includes them ([editor/workspace.mjs:504–515](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/editor/workspace.mjs#L504-L515)). | A user searching a domain sees different results on two surfaces. | Align search behavior or describe supported fields; do not claim URL search in the README. |
| 10 — U10 | **Hypothesis: feature breadth obscures the main job.** Workspace exposes projects, macros, folder replacement and experimental writing actions ([editor/workspace.mjs:651–685](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/editor/workspace.mjs#L651-L685); [lib/writing-commands.js:11–15](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/lib/writing-commands.js#L11-L15)). | A simple browser scratchpad starts to look like a file editor or AI tool needing setup. | Keep these secondary. Defer expansion and exclude experimental writing from available README features. |
| 11 — U11 | **Validation gap: native keys and browser chrome.** [scripts/check-shortcuts-browser.mjs:7–9](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/scripts/check-shortcuts-browser.mjs#L7-L9) explicitly limits synthetic key evidence. | A promised shortcut or native menu fails on a user's machine despite a green suite. | Check physical keys, native context menus, permission prompts and panel opening on supported OS/browser versions. Buttons remain documented entry points. |
| 12 — U12 | **Release/documentation gap:** no top-level project license was found; Store link and fresh public screenshots still need owner input. [package.json:1–20](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/package.json#L1-L20) supplies no project license. Third-party notices do not answer that decision. | Contributors and installers cannot assess reuse/distribution or the real UI from the repository alone. | State the missing project license honestly; complete license/asset review and replace Store/media placeholders before public promotion. |

## What is missing but should stay out of this MVP

Cloud/mobile sync, shared workspaces, rich article archiving, tags/backlinks, and
meeting recording are absent. They are expectations some users bring from other
tools, not necessary additions to make a local browser research scratchpad useful.
Workspace projects are already implemented; they should not be sold as a solution
to note-library organization. A preview also intentionally does not load relative
or remote images ([editor/markdown-preview.mjs:18–19](https://github.com/acattelan77/jotit/blob/21f740d58d901cdec773f5e9f3dda17ddcc3eafd/editor/markdown-preview.mjs#L18-L19)).

## Open questions

- Can five target users create, find and export a note without assistance in their
  first session? Time-to-first-note and confusion have not been measured.
- Which retention barrier is more common: unclear saving, capture permission,
  or switching away from an existing notes app? Ranking above is provisional.
- Does the target audience want prose quotes instead of fenced captured text?
  Would visible clipping feedback suffice for the 4,000-unit cap?
- The follow-up clears a matching active draft and retains a linked workspace
  recovery copy; native acceptance of the updated flow remains part of launch QA.
- The follow-up uses collision-suffixed filenames across export destinations;
  unrelated applications writing those destinations are outside its locking scope.
- Native dialogs and physical shortcuts remain unverified here;
  real-model quality was not verified at baseline and is irrelevant after AI removal;
  successful automated UI checks are not a substitute for those checks.
