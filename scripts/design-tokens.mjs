// Generates Jot it's colour tokens from Material 3 tonal palettes.
//
// Every colour custom property in theme.css (loaded by both the side panel and
// the editor), its design-system reference copy and the mockups' stylesheet is
// derived here from a few seeds, so nothing can drift from the live palette.
// See docs/decisions/0016-generated-material-color-tokens.md.
//
//   npm run tokens          rewrite the generated blocks
//   npm run tokens -- --check   fail if any generated block is stale
//
// Only the regions between the `@generated-tokens <name>` and
// `@end-generated-tokens` markers are touched; shadows, shape and type stay
// hand-written next to them.

import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Seeds. Jot it! 2.0 brand (ADR-0028): marker yellow with dark ink. The marker
// seed drives primary actions, selection and state fills; ink text stays on the
// neutral palette so yellow is never used as text on a light surface. The
// primary seed is Chrome's Material 3 blue, kept for hue harmonization. HCT keeps one hue per
// palette, but Chrome's light blues sit at a cooler hue than its #0b57d0, so
// tonal containers come from Chrome's own container blue, and neutrals from
// Chrome's divider grey — otherwise both pick up the primary's violet cast.
export const SEEDS = {
  primary: "#0b57d0",
  neutral: "#dadce0",
  container: "#d3e3fd",
  highlight: "#fef08a",
  marker: "#ffd60a",
  success: "#1e8e3e",
  warning: "#b06000",
};

// [light, dark] as `<palette><tone>`, optionally `@<alpha%>`.
// Palettes: P primary, S secondary, N neutral, V neutral variant, E error,
// H highlight, Y marker (brand), G success, W warning. The M3 role each pair corresponds to is
// noted where there is one.
const ROLES = [
  ["Surfaces", [
    ["bg", "N98", "N12"], // surface / surfaceContainer
    ["panel", "N98", "N12"],
    ["surface", "N100", "N17"], // surfaceContainerLowest / High
    ["surface-muted", "V94", "N22"],
    ["surface-ghost", "V94", "N22"],
    ["surface-ghost-hover", "N92", "N25"], // onSurface state layer
    ["surface-ghost-active", "N87", "N30"],
  ]],
  ["Text and icons", [
    ["ink", "N10", "N90"], // onSurface
    ["muted", "V30", "V80"], // onSurfaceVariant
    ["muted-strong", "N20", "N87"],
    ["muted-soft", "V40", "V65"],
    ["icon", "V30", "V65"],
    ["icon-strong", "N10", "N90"],
    ["icon-muted", "V55", "V45"],
    ["placeholder", "V30@62", "V65@65"],
  ]],
  ["Accent", [
    ["accent", "N10", "Y85"], // ink on light, marker on dark: never yellow text on white
    ["accent-strong", "N0", "Y90"],
    ["accent-soft", "Y90", "Y30"], // primaryContainer: marker tint
    ["accent-faint", "Y95", "N25"], // selected rows, active line: neutral in dark, where low marker tones turn olive
  ]],
  ["Editor selection", [
    ["editor-active-line", "N10@4", "N90@4"], // neutral 4% ink tint (ADR-0033); translucent so selections drawn beneath text stay visible
    ["editor-selection", "Y80", "Y35"],
    ["editor-selection-inactive", "Y85", "N30"],
  ]],
  ["Borders and focus", [
    ["border", "V87", "V30"],
    ["border-soft", "N92", "N20"],
    ["border-hover", "V80", "V45"], // outlineVariant
    ["border-focus", "N10", "Y85"],
  ]],
  ["Inverse, content and status", [
    ["tooltip-bg", "N20", "N90"], // inverseSurface
    ["tooltip-ink", "N95", "N20"], // inverseOnSurface
    ["link", "Y35", "Y85"],
    ["code-bg", "N94", "N22"],
    ["code-ink", "N20", "N90"],
    ["pre-bg", "N94", "N22"],
    ["highlight-bg", "H90", "H30"],
  ]],
  ["Status", [
    ["error-bg", "E40", "E80"], // error
    ["error-ink", "E100", "E20"], // onError
    ["error-container", "E95", "E25"], // errorContainer
    ["on-error-container", "E30", "E90"], // onErrorContainer
    ["success", "G40", "G80"],
    ["warning", "W45", "W80"],
  ]],
  ["Primary button", [
    ["primary-bg", "Y85", "Y85"], // marker fill in both themes
    ["primary-ink", "Y10", "Y10"], // dark ink on marker
    ["primary-border", "Y80", "Y80"],
    ["primary-hover", "Y80", "Y90"],
  ]],
];

async function loadColorUtilities() {
  // The package's ESM build uses extensionless imports that Node can't
  // resolve, so bundle it in memory with the esbuild we already ship.
  const result = await build({
    stdin: { contents: 'export * from "@material/material-color-utilities";', resolveDir: root },
    bundle: true, format: "esm", platform: "neutral", write: false, logLevel: "silent",
  });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString("base64")}`);
}

export async function createPalettes() {
  const { argbFromHex, hexFromArgb, Hct, TonalPalette, Blend } = await loadColorUtilities();
  const primary = Hct.fromInt(argbFromHex(SEEDS.primary));
  const neutral = Hct.fromInt(argbFromHex(SEEDS.neutral));
  const container = Hct.fromInt(argbFromHex(SEEDS.container));
  const harmonized = hex => TonalPalette.fromInt(Blend.harmonize(argbFromHex(hex), primary.toInt()));
  const palettes = {
    P: TonalPalette.fromHct(primary),
    S: TonalPalette.fromHueAndChroma(container.hue, container.chroma),
    N: TonalPalette.fromHueAndChroma(neutral.hue, neutral.chroma),
    V: TonalPalette.fromHueAndChroma(neutral.hue, neutral.chroma * 1.5),
    E: TonalPalette.fromHueAndChroma(25, 84), // M3's standard error palette
    H: TonalPalette.fromInt(argbFromHex(SEEDS.highlight)), // content colour: not harmonized
    Y: TonalPalette.fromInt(argbFromHex(SEEDS.marker)), // brand colour: not harmonized
    G: harmonized(SEEDS.success),
    W: harmonized(SEEDS.warning),
  };
  return spec => {
    const match = /^([A-Z])(\d+)(?:@(\d+))?$/.exec(spec);
    if (!match || !palettes[match[1]]) throw new Error(`Bad tone spec ${spec}`);
    const hex = hexFromArgb(palettes[match[1]].tone(Number(match[2])));
    if (!match[3]) return hex;
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return `rgba(${r}, ${g}, ${b}, ${Number(match[3]) / 100})`;
  };
}

function renderBlock(groups, mode, color, indent) {
  const column = mode === "light" ? 1 : 2;
  return groups.map(([title, rows]) => [
    `${indent}/* ${title} */`,
    ...rows.map(row => `${indent}--${row[0]}: ${color(row[column])};`),
  ].join("\n")).join("\n\n");
}

export async function renderTokenBlocks() {
  const color = await createPalettes();
  return {
    light: renderBlock(ROLES, "light", color, "  "),
    dark: renderBlock(ROLES, "dark", color, "    "),
  };
}

export const TARGETS = [
  ["theme.css", ["light", "dark"]],
  ["design-system/design-system/tokens.css", ["light", "dark"]],
  ["design-system/mockups.css", ["light", "dark"]],
];

export function applyBlocks(source, blocks, names, file) {
  let output = source;
  for (const name of names) {
    const pattern = new RegExp(`(/\\* @generated-tokens ${name} [^\\n]*\\*/)(?:(?!@generated-tokens)[\\s\\S])*?(\\n[ \\t]*/\\* @end-generated-tokens \\*/)`);
    if (!pattern.test(output)) throw new Error(`${file}: missing @generated-tokens ${name} markers`);
    output = output.replace(pattern, (_, start, end) => `${start}\n${blocks[name]}${end}`);
  }
  return output;
}

export async function syncTokens({ check = false } = {}) {
  const blocks = await renderTokenBlocks();
  const stale = [];
  for (const [file, names] of TARGETS) {
    const filename = path.join(root, file);
    const source = await readFile(filename, "utf8");
    const output = applyBlocks(source, blocks, names, file);
    if (output === source) continue;
    stale.push(file);
    if (!check) await writeFile(filename, output);
  }
  return stale;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  const stale = await syncTokens({ check });
  if (check && stale.length) {
    console.error(`Stale generated tokens in: ${stale.join(", ")}. Run npm run tokens.`);
    process.exit(1);
  }
  console.log(stale.length ? `${check ? "Stale" : "Updated"}: ${stale.join(", ")}` : "Tokens up to date.");
}
