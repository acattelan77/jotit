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

  // WCAG 2.1 AA: 4.5:1 for text, 3:1 for focus indicators and large UI marks.
  it("keeps brand text and focus pairs at WCAG AA contrast in both schemes", async () => {
    const blocks = await renderTokenBlocks();
    const luminance = hex => {
      const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const pairs = [
      ["ink", "surface", 4.5], ["ink", "bg", 4.5], ["muted", "surface", 4.5], ["muted-soft", "surface", 4.5],
      ["accent", "surface", 4.5], ["accent", "accent-faint", 4.5], ["accent", "accent-soft", 4.5],
      ["link", "surface", 4.5], ["code-ink", "code-bg", 4.5], ["primary-ink", "primary-bg", 4.5],
      ["primary-ink", "primary-hover", 4.5], ["ink", "highlight-bg", 4.5], ["border-focus", "surface", 3],
    ];
    for (const scheme of ["light", "dark"]) {
      const tokens = Object.fromEntries([...blocks[scheme].matchAll(/--([a-z-]+): (#[0-9a-f]{6});/g)].map(m => [m[1], m[2]]));
      for (const [fg, bg, min] of pairs) {
        const value = ratio(tokens[fg], tokens[bg]);
        assert.ok(value >= min, `${scheme} ${fg} on ${bg} is ${value.toFixed(2)}:1, needs ${min}:1`);
      }
    }
  });
});
