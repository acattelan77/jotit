import { test } from "node:test";
import assert from "node:assert/strict";
import { writingTarget, writingMessages, validateWritingResult, acceptedWritingChange, preserveWritingEdges, MAX_WRITING_INPUT } from "../editor/writing-proposals.mjs";
import { createWritingClient } from "../editor/writing-client.mjs";
import { WRITING_MODEL, writingAppConfig, modelDataFile, reviewedModelText } from "../editor/writing-model-config.mjs";

test("writing targets preserve exact selections and never silently truncate", () => {
  const text = "Before\nCaffè e tè.\nAfter";
  const target = writingTarget("a", text, [{ from: 7, to: 18 }]);
  assert.equal(target.source, "Caffè e tè.");
  assert.equal(target.scope, "Selected text");
  assert.equal(writingTarget("a", text, [{ from: 3, to: 3 }]).source, text);
  assert.throws(() => writingTarget("a", text, [{ from: 0, to: 2 }, { from: 4, to: 6 }]), /one passage/);
  assert.throws(() => writingTarget("a", " ", []), /some text/);
  assert.throws(() => writingTarget("a", "x".repeat(MAX_WRITING_INPUT + 1), []), /shorter/);
});
test("each English/Italian action carries preservation instructions and original input", () => {
  for (const action of ["reorganize", "proofread", "shorten"]) for (const language of ["en", "it"]) {
    const messages = writingMessages(action, language, "Maria: €1,500. Non condividere nomi.");
    assert.equal(messages.length, 3);
    assert.equal(messages[0].role, "user");
    assert.match(messages[2].content, /Maria: €1,500\. Non condividere nomi\./);
    assert.match(messages[0].content, language === "it" ? /divieti/ : /negation|negations|meaning/);
    assert.match(messages[0].content, language === "it" ? /soltanto in italiano/ : /in English/);
  }
  assert.throws(() => writingMessages("unknown", "it", "hi"));
  assert.throws(() => writingMessages("proofread", "xx", "hi"));
});
test("unfinished, empty and oversized outputs cannot be accepted", () => {
  for (const reason of ["length", "cancelled", null, undefined]) assert.throws(() => validateWritingResult("partial", reason), /did not finish/);
  for (const text of ["", " ", "x\0y", "x".repeat(12001)]) assert.throws(() => validateWritingResult(text, "stop"));
  assert.equal(validateWritingResult("  Caffè.\r\nTè.  ", "stop"), "Caffè.\nTè.");
});
test("acceptance checks document identity and exact source; only the captured range changes", () => {
  const text = "Start.\nBad grammer.\nEnd.", target = writingTarget("a", text, [{ from: 7, to: 19 }]);
  const change = acceptedWritingChange(target, "a", text, "Good grammar.");
  assert.equal(text.slice(0, change.from) + change.insert + text.slice(change.to), "Start.\nGood grammar.\nEnd.");
  assert.throws(() => acceptedWritingChange(target, "b", text, "new"), /document changed/);
  assert.throws(() => acceptedWritingChange(target, "a", text + "new", "new"), /document changed/);
  assert.equal(target.documentText, text);
});
test("client cancellation rejects pending work and ignores late replies", async () => {
  class Worker extends EventTarget { postMessage(message) { this.last = message; } terminate() { this.terminated = true; } }
  const workers = [], client = createWritingClient({ workerFactory: () => { const w = new Worker(); workers.push(w); return w; } });
  const first = client.request("generate");
  const rejected = assert.rejects(first, /stopped/); client.stop(); await rejected;
  assert.equal(workers[0].terminated, true);
  const second = client.request("status"), current = workers[1];
  workers[0].dispatchEvent(new MessageEvent("message", { data: { id: 1, result: "late" } }));
  current.dispatchEvent(new MessageEvent("message", { data: { id: current.last.id, result: { cached: true } } }));
  assert.deepEqual(await second, { cached: true }); client.stop();
});
test("SmolLM3 uses a pinned model revision and a local executable with integrity checking", () => {
  const config = writingAppConfig("chrome-extension://test/editor/dist/writing-worker.js");
  assert.match(WRITING_MODEL.model, /\/resolve\/[a-f0-9]{40}\/$/);
  assert.equal(config.model_list[0].model_lib, "chrome-extension://test/editor/dist/smollm3-3b.wasm");
  assert.match(config.model_list[0].integrity.model_lib, /^sha256-/);
  assert.equal(config.model_list[0].overrides.context_window_size, 4096);
  assert.equal(WRITING_MODEL.id, "SmolLM3-3B-q4f16_1-MLC");
  const native = config.model_list[0].overrides.conv_config;
  assert.match(native.system_template, /Reasoning Mode: \/no_think/);
  assert.match(native.system_template, /<\|im_end\|>\n$/);
  assert.equal(native.role_templates.assistant, "<think>\n\n</think>\n{assistant_message}");
});

test("SmolLM download gate accepts all pinned shards and refuses unrelated paths", () => {
  for (let i = 0; i <= 56; i++) assert.equal(modelDataFile(`params_shard_${i}.bin`), true);
  for (const file of ["params_shard_57.bin", "../params_shard_0.bin", "params_shard_0.bin?text=note", "worker.js", "config.json", ""]) assert.equal(modelDataFile(file), false);
  assert.equal(modelDataFile("mlc-chat-config.json"), true);
  assert.equal(modelDataFile("tokenizer.json"), true);
});

test("review removes only SmolLM's empty thinking protocol prefix", () => {
  assert.equal(reviewedModelText("<think>\n\n</think>\nCaffè."), "Caffè.");
  for (const raw of ["<think>reasoning</think>Text", "Text <think></think>", "<think>unfinished", undefined]) assert.equal(reviewedModelText(raw), raw);
});

test("reviewed replacements preserve whitespace at selection boundaries", () => {
  assert.equal(preserveWritingEdges("\n  old text \n", "  revised text  "), "\n  revised text \n");
});

test("reorganization keeps every passage exactly once even when model grouping omits IDs", async () => {
  const { reorganizationBlocks, renderGrouping } = await import("../editor/writing-proposals.mjs");
  const blocks = reorganizationBlocks("Maria controlla i dati. Il budget è di 1.500 euro. Non dobbiamo pubblicare nomi.");
  assert.equal(blocks.length, 3);
  const result = renderGrouping(blocks, { assignments: { "0": "tasks" } }, "it");
  for (const block of blocks) assert.equal(result.split(block).length - 1, 1);
  assert.match(result, /Altre note/);
  assert.throws(() => renderGrouping(blocks, { assignments: { "99": "tasks" } }, "it"), /invalid passage/);
  const code = "```js\nconst x = 1;\n\nconsole.log(x);\n```";
  assert.deepEqual(reorganizationBlocks(code + "\n\nNext step."), [code, "Next step."]);
});

test("review flags changed obligation phrasing without claiming semantic certainty", async () => {
  const { writingReviewWarnings } = await import("../editor/writing-proposals.mjs");
  assert.equal(writingReviewWarnings("We must not share names.", "Names should not be shared.", "en").length, 1);
  assert.equal(writingReviewWarnings("Non dobbiamo condividere nomi.", "Non è necessario condividere nomi.", "it").length, 1);
  assert.deepEqual(writingReviewWarnings("Non dobbiamo condividere nomi.", "Non dobbiamo condividere nomi.", "it"), []);
});
