# Historical 2.0 owner decisions

The [original 2.0 milestones](https://github.com/acattelan77/jotit/blob/b874e9a/docs/plan/v2-plan.md)
are archived. The scope and timing below describe the December 2026 decision,
without implying Store publication. [ADR-0041](../decisions/0041-remove-experimental-ai-writing.md)
superseded the AI portions in 2.1.0.

## Decisions this plan is built on

Alessandro decided these on 2026-12-10:

1. **Brand.** Stay Chrome-native in Jot it!'s own colours. Keep the generated
   Material 3 token system (ADR-0016) and add a marker-yellow accent with dark
   ink text, an openly licensed reading font for note content, and one
   signature shape on the main actions. The current icon stays. Source: the
   doc "Jot it! design system options".
2. **Store timing.** The first Store submission is 2.0. Screenshots are taken
   after the brand refresh.
3. **UX scope.** 2.0 includes UX Batches A, B and C from "Jot it UX
   decisions". Batch A is PR 8.
4. **Writing tools.** Evaluated on real text before launch. If they pass, the
   listing features them; if not, the UI and the listing label them
   experimental.

Alessandro added on 2026-12-10: the writing tools are offered from a context
menu. When he selects text or right-clicks, a Jot it! menu shows writing
commands for what he is doing, in the extension's own surfaces and on web
pages.

Also in scope: full keyboard use (another thread, shortcut map first),
persisting background state across service-worker eviction, testing whether
the `tabs` permission can be dropped, and a neutral "Write or select some text
first." hint.

Decided 2026-12-10: no intermediate releases. All planned features go into a
single 2.0 build, which Alessandro loads unpacked and reviews in one pass.
That one review replaces the separate native checks listed under each
milestone.

## Additional decisions

On 2026-12-10 Alessandro approved the shortcut map so keyboard commands and
menus could share one registry ([ADR-0030](../decisions/0030-command-registry-and-key-test.md)).
On 2026-12-11 he added the writing font choice, retaining serif by default and
monospace for code ([ADR-0034](../decisions/0034-writing-font-choice.md)).

On 2026-12-10 the team chose openly licensed evaluation samples rather than
personal notes, one offscreen model to avoid duplicate runtimes and review
with copying in editable pages because rich editors handle scripted edits
inconsistently. Those historical choices do not authorize new AI work.
