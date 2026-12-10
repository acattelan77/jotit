import { test } from "node:test";
import assert from "node:assert/strict";
import { writingPreservationIssues } from "../editor/writing-preservation.mjs";
import { writingTarget, acceptedWritingChange, renderGrouping, reorganizationBlocks } from "../editor/writing-proposals.mjs";

const target = source => writingTarget("a", source, []);
const issues = (source, proposed) => writingPreservationIssues(target(source), proposed);
const block = "```json\n{\"enabled\": false}\n\n```";

test("lost, replaced and duplicate Markdown links block acceptance", () => {
  const source = "Read [the spec](https://example.org/a?x=1&y=2) and [again](https://example.org/a?x=1&y=2).";
  for (const proposed of ["Read the spec.", "Read [the spec](https://example.org/b).", "Read [the spec](https://example.org/a?x=1&y=2).", "```text\n" + source + "\n```"]) {
    assert.match(issues(source, proposed).join(" "), /links/);
    assert.throws(() => acceptedWritingChange(target(source), "a", source, proposed), /Cannot accept/);
  }
  assert.deepEqual(issues("Read [the spec](<https://example.org/a>).", "See [specification](https://example.org/a)."), []);
  assert.deepEqual(issues("<https://example.org/a>", "[spec](https://example.org/a)"), []);
  assert.deepEqual(issues("<a@example.org>", "[email](mailto:a@example.org)"), []);
  assert.match(issues("[current page]()", "current page").join(" "), /links/);
  assert.match(issues("![diagram](data:image/png;base64,abc)", "diagram").join(" "), /images/);
});

test("reference links resolve outside a selection, including collapsed and shortcut forms", () => {
  const source = "Read [the spec][s], [Guide][] and [s].\n\n[s]: https://example.org/a\n[Guide]: /guide";
  const from = 0, to = source.indexOf("\n\n"), captured = writingTarget("a", source, [{ from, to }]);
  assert.deepEqual(writingPreservationIssues(captured, "See [spec][s], [Guide][] and [s]."), []);
  assert.match(writingPreservationIssues(captured, "See spec, Guide and s.").join(" "), /links/);
  const offset = source.indexOf("https://");
  const definition = writingTarget("a", source, [{ from: offset, to: offset + "https://example.org/a".length }]);
  assert.match(writingPreservationIssues(definition, "https://example.org/b").join(" "), /links/);
  assert.deepEqual(issues("[Text][Some Label]\n\n[some label]: /a", "[Text][SOME   LABEL]\n\n[some label]: /a"), []);
});

test("partial selections cannot break surrounding links or fenced code", () => {
  const source = "[spec](https://example.org/a)", from = source.indexOf("example");
  const selection = writingTarget("a", source, [{ from, to: from + 7 }]);
  assert.match(writingPreservationIssues(selection, "changed").join(" "), /links/);
  const codeSelection = writingTarget("a", block, [{ from: block.indexOf("false"), to: block.indexOf("false") + 5 }]);
  assert.match(writingPreservationIssues(codeSelection, "true").join(" "), /Code blocks/);
});

test("code payloads, blank lines, language and complete fences must survive", () => {
  for (const proposed of ["No code.", block.replace("false", "true"), block.replace("json", "js"), block.replace("\n\n", "\n"), block.slice(0, -3), block.slice(8, -4)]) assert.match(issues(block, proposed).join(" "), /Code blocks/);
  assert.match(issues(block + "\n\n" + block, block).join(" "), /Code blocks/);
  assert.match(issues("    first\n\n    second", "    first\n\n    changed").join(" "), /Code blocks/);
  assert.deepEqual(issues(block, block.replaceAll("```", "~~~~")), []);
  assert.deepEqual(issues("- Setup:\n\n  ```js\n  x();\n\n  y();\n  ```", "Setup:\n\n```js\nx();\n\ny();\n```"), []);
  assert.deepEqual(issues(block.replaceAll("\n", "\r\n"), block), []);
});

test("Markdown-like text inside code is not treated as actual links", () => {
  const code = "```md\n[x](/a)\n```";
  assert.deepEqual(issues(code, code + "\n\nPlain prose."), []);
  assert.match(issues("Use `enabled: false`.", "Use `enabled: true`.").join(" "), /Inline code/);
  assert.deepEqual(issues("Escape \\[label](/a).", "Plain text."), []);
});

test("source-preserving grouping and reordered intact structures remain acceptable", () => {
  const source = "Read [spec](/a).\n\n" + block + "\n\nCheck the results.";
  const blocks = reorganizationBlocks(source);
  const proposed = renderGrouping(blocks, { assignments: { 0: "tasks", 1: "other", 2: "tasks" } }, "en");
  assert.deepEqual(issues(source, proposed), []);
  assert.doesNotThrow(() => acceptedWritingChange(target(source), "a", source, proposed));
});
