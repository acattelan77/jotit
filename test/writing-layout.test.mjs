import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeWritingWidth, widthFromPointer } from "../editor/writing-layout.mjs";

test("writing width defaults safely, snaps to steps and retains full width", () => {
  for (const value of [undefined, null, "816", {}, NaN, Infinity]) assert.equal(normalizeWritingWidth(value), 816);
  assert.equal(normalizeWritingWidth("full"), "full");
  assert.equal(normalizeWritingWidth(819), 816);
  assert.equal(normalizeWritingWidth(-20), 480);
  assert.equal(normalizeWritingWidth(5000), 1200);
});
test("both ruler edges resize symmetrically within the available pane", () => {
  assert.equal(widthFromPointer(1080, 600, "right", 1400), 960);
  assert.equal(widthFromPointer(120, 600, "left", 1400), 960);
  assert.equal(widthFromPointer(1400, 600, "right", 700), 696);
  assert.equal(widthFromPointer(650, 600, "left", 1400), 480);
});
