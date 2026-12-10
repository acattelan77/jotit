import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { markdownPreviewModel, previewLink, previewImage, MAX_PREVIEW_CHARS } from "../editor/markdown-preview.mjs";
const nodes = model => typeof model === "string" ? [] : [model, ...model.children.flatMap(nodes)];
const text = model => typeof model === "string" ? model : model.children.map(text).join("");
describe("offline Markdown preview", () => {
  it("renders headings, nested formatting, lists, tables, tasks and code as a bounded model", () => {
    const model = markdownPreviewModel('# Heading\n\n- [x] **bold** and *italic*\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```js\n<script>\n```\n\n==highlight==');
    const tags = nodes(model).map(node => node.tag);
    for (const tag of ["h1", "ul", "li", "input", "strong", "em", "table", "th", "td", "pre", "code", "mark"]) assert.ok(tags.includes(tag), tag);
    assert.ok(text(model).includes("<script>"));
  });
  it("never turns raw HTML into executable elements", () => {
    const model = markdownPreviewModel('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>');
    assert.ok(!nodes(model).some(node => ["script", "iframe", "img"].includes(node.tag)));
    assert.match(text(model), /onerror/);
  });
  it("blocks active schemes including entity-encoded variants", () => {
    for (const url of ["javascript:alert(1)", "javascript&#58;alert(1)", "data:text/html,test", "file:///x", "https://exam\nple.com"]) assert.equal(previewLink(url), null);
    assert.equal(previewLink("https://example.com?a=1&amp;b=2"), "https://example.com?a=1&b=2");
    assert.equal(previewLink("mailto:a@example.com"), "mailto:a@example.com");
  });
  it("does not load remote or SVG images but permits local raster attachments", () => {
    const remote = markdownPreviewModel('![private](https://example.com/tracker.png)');
    assert.ok(!nodes(remote).some(node => node.tag === "img"));
    assert.equal(previewImage("data:image/svg+xml;base64,AAAA"), null);
    assert.ok(nodes(markdownPreviewModel('![local](data:image/png;base64,AAAA)')).some(node => node.tag === "img"));
  });
  it("supports reference links and preserves code whitespace", () => {
    const model = markdownPreviewModel('[safe][ref]\n\n[ref]: https://example.com\n\n```\n  padded  \n\nlast\n```');
    assert.equal(nodes(model).find(node => node.tag === "a").attrs.href, "https://example.com");
    assert.equal(text(nodes(model).find(node => node.tag === "code")), "  padded  \n\nlast");
  });
  it("disambiguates heading anchors and rejects excessive preview input", () => {
    assert.deepEqual(nodes(markdownPreviewModel('# Same\n\n# Same')).filter(node => node.tag === "h1").map(node => node.attrs.id), ["same", "same-1"]);
    assert.throws(() => markdownPreviewModel("x".repeat(MAX_PREVIEW_CHARS + 1)), /limited/);
  });
});
