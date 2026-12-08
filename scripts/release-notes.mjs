#!/usr/bin/env node
// Prints the CHANGELOG.md section for a version, for use as GitHub release
// notes. Fails if the section is missing, so a release can't ship without a
// changelog entry.
//
//   node scripts/release-notes.mjs            -> section for manifest.json's version
//   node scripts/release-notes.mjs 1.10.0     -> section for 1.10.0

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/** The body of `## [version]` up to the next `## ` heading, without link references. */
export function changelogSection(changelog, version) {
  const lines = changelog.split("\n");
  const escaped = version.replace(/\./g, "\\.");
  const start = lines.findIndex((l) => new RegExp(`^## \\[${escaped}\\]`).test(l));
  if (start === -1) throw new Error(`CHANGELOG.md has no "## [${version}]" section`);
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end === -1) end = lines.length;
  const body = lines
    .slice(start + 1, end)
    .filter((l) => !/^\[[^\]]+\]: /.test(l))
    .join("\n")
    .trim();
  if (!body) throw new Error(`CHANGELOG.md section for ${version} is empty`);
  return body;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const version =
      process.argv[2] ??
      JSON.parse(readFileSync(join(ROOT, "manifest.json"), "utf8")).version;
    console.log(changelogSection(readFileSync(join(ROOT, "CHANGELOG.md"), "utf8"), version));
  } catch (error) {
    console.error(`release-notes: ${error.message}`);
    process.exit(1);
  }
}
