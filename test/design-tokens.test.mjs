import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { syncTokens, renderTokenBlocks } from "../scripts/design-tokens.mjs";

describe("generated design tokens", () => {
  it("keeps theme.css, the design-system copy and the mockup styles in sync with the generator", async () => {
    assert.deepEqual(await syncTokens({ check: true }), [], "Run npm run tokens");
  });

  it("resolves every role to a colour in both schemes", async () => {
    const blocks = await renderTokenBlocks();
    for (const scheme of ["light", "dark"]) {
      const values = [...blocks[scheme].matchAll(/--[a-z-]+: ([^;]+);/g)].map(match => match[1]);
      assert.ok(values.length > 30);
      for (const value of values) assert.match(value, /^(#[0-9a-f]{6}|rgba\(\d+, \d+, \d+, [\d.]+\))$/);
    }
  });
});
