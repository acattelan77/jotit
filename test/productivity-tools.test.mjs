import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EditorState, Transaction } from "@codemirror/state";
import { transactionStep, replayMacro, validateMacro } from "../editor/macros.mjs";
import { transformText, parseDelimited } from "../editor/text-tools.mjs";
describe("richer text tools", () => {
  it("converts Unicode and identifier case without joining lines", () => {
    assert.equal(transformText("XMLHttpRequest\ncafé au lait\n", "snake"), "xml_http_request\ncafé_au_lait\n");
    assert.equal(transformText("hello_world", "camel"), "helloWorld");
    assert.equal(transformText("hello-world", "pascal"), "HelloWorld");
    assert.equal(transformText("héLLo WORLD!", "title"), "Héllo World!");
  });
  it("numbers, reverses and joins lines while retaining final-newline choice", () => {
    assert.equal(transformText("a\nb\n", "number"), "1. a\n2. b\n");
    assert.equal(transformText("1. a\n2. b", "unnumber"), "a\nb");
    assert.equal(transformText("a\nb\n", "reverse"), "b\na\n");
    assert.equal(transformText("a\nb", "join"), "a b");
  });
  it("round-trips Unicode and newlines through URL/Base64/HTML encoding", () => {
    const text = '<café & "日本語">\n';
    for (const [encode, decode] of [["url-encode", "url-decode"], ["base64-encode", "base64-decode"], ["html-escape", "html-unescape"]]) assert.equal(transformText(transformText(text, encode), decode), text);
    for (const [text, action] of [["%ZZ", "url-decode"], ["////", "base64-decode"], ["&#999999999;", "html-unescape"]]) assert.throws(() => transformText(text, action));
  });
  it("preserves quoted delimiters, newlines and quotes in CSV/TSV conversion", () => {
    const csv = 'Name,Value\n"A,B","line 1\nline 2"\n"a""b",9007199254740993\n';
    assert.deepEqual(parseDelimited(transformText(transformText(csv, "csv-tsv"), "tsv-csv"), ","), parseDelimited(csv, ","));
    assert.throws(() => parseDelimited('"unfinished', ","), /not closed/);
    assert.throws(() => parseDelimited('"a"oops,b', ","), /Malformed/);
  });
  it("builds Markdown tables and rejects ambiguous column counts", () => {
    assert.equal(transformText("A,B\n1,2", "csv-markdown"), "| A | B |\n| --- | --- |\n| 1 | 2 |");
    assert.throws(() => transformText("A,B\n1", "csv-markdown"), /same number/);
    assert.equal(transformText(' { "n":9007199254740993, "n":1e100 }\n', "json-minify"), '{"n":9007199254740993,"n":1e100}\n');
  });
});
describe("editing macro playback", () => {
  function recorded() {
    const start = EditorState.create({ doc: "word", selection: { anchor: 4 } });
    const first = start.update({ changes: { from: 4, insert: "!" }, selection: { anchor: 5 }, annotations: Transaction.userEvent.of("input.type") });
    const second = first.state.update({ changes: { from: 5, insert: "?" }, selection: { anchor: 6 }, annotations: Transaction.userEvent.of("input.type") });
    return { id: "macro", name: "Punctuation", steps: [transactionStep(first), transactionStep(second)] };
  }
  it("replays relative edits at another caret as one composed change", () => {
    const start = EditorState.create({ doc: "other", selection: { anchor: 5 } }), result = replayMacro(start, recorded());
    assert.equal(start.update(result).state.doc.toString(), "other!?");
    assert.equal(result.selection.main.head, 7);
    assert.equal(start.doc.toString(), "other");
  });
  it("rejects an invalid later step before applying any changes", () => {
    const start = EditorState.create({ doc: "a", selection: { anchor: 1 } }), macro = recorded();
    macro.steps.push({ changes: [{ from: -100, to: -99, insert: "" }], ranges: [{ anchor: 0, head: 0 }], main: 0 });
    assert.throws(() => replayMacro(start, macro), /does not fit/);
    assert.equal(start.doc.toString(), "a");
  });
  it("ignores non-user updates and rejects executable or excessive macro data", () => {
    const state = EditorState.create({ doc: "a" });
    assert.equal(transactionStep(state.update({ changes: { from: 0, insert: "remote" } })), null);
    assert.throws(() => validateMacro({ id: "bad", name: "bad", steps: [{ command: "writeFile" }] }));
    assert.throws(() => validateMacro({ ...recorded(), steps: Array(501).fill(recorded().steps[0]) }));
  });
});
