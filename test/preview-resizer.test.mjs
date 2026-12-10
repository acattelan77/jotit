import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePreviewSplit, previewSplitBounds } from "../editor/interface.mjs";

test("older or corrupt split preferences fall back safely", () => {
  for (const value of [undefined, null, "0.6", NaN, Infinity, {}]) assert.equal(normalizePreviewSplit(value), .5);
  assert.equal(normalizePreviewSplit(.64), .64);
  assert.equal(normalizePreviewSplit(-1), .2);
  assert.equal(normalizePreviewSplit(2), .8);
});
test("divider bounds reserve space for the preview and each source pane", () => {
  assert.deepEqual(previewSplitBounds(1280), { min: .2, max: .8 });
  const split = previewSplitBounds(810, 2);
  assert.ok(split.min * 802 >= 280);
  assert.ok((1 - split.max) * 802 >= 179.99);
  const tiny = previewSplitBounds(200, 2);
  assert.equal(tiny.min, tiny.max);
  assert.ok(tiny.min >= .2 && tiny.max <= .8);
});
