#!/usr/bin/env node
// Builds the Chrome Web Store upload ZIP from committed runtime files only.
//
//   npm run package            -> artifacts/jot-it-<version>.zip
//   npm run package -- --list  -> print the packaged files, write nothing
//
// The ZIP comes from `git archive HEAD`, so it holds exactly what is
// committed: run `npm run build` (and commit editor/dist) first. The script
// refuses to run if a runtime path has uncommitted changes, so the package
// never silently differs from the working tree you tested.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// The single source of truth for what ships. Directories end with "/".
// RELEASE_CHECKLIST.md points here; test/package-release.test.mjs checks that
// every file the manifest, HTML pages and modules reference is covered.
export const RUNTIME_PATHS = [
  "manifest.json",
  "background.js",
  "content-selection.js",
  "theme.css",
  "sidepanel.html",
  "sidepanel.css",
  "sidepanel.js",
  "note-library.js",
  "offscreen.html",
  "offscreen.js",
  "panel/",
  "editor.html",
  "editor/editor.css",
  "editor/launch.mjs",
  "editor/navigation.mjs",
  "editor/palette.mjs",
  "editor/storage.mjs",
  "editor/dist/",
  "lib/",
  "icons/",
  "fonts/",
];

function git(args, options = {}) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", ...options });
}

export function readVersion(root = ROOT) {
  const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  if (manifest.version !== pkg.version) {
    throw new Error(
      `manifest.json (${manifest.version}) and package.json (${pkg.version}) disagree`,
    );
  }
  return manifest.version;
}

/** Committed files under RUNTIME_PATHS at HEAD, sorted. */
export function listPackagedFiles() {
  const out = git(["ls-tree", "-r", "--name-only", "HEAD", "--", ...RUNTIME_PATHS]);
  return out.split("\n").filter(Boolean).sort();
}

function main() {
  const listOnly = process.argv.includes("--list");
  const version = readVersion();

  const missing = RUNTIME_PATHS.filter((p) => !existsSync(join(ROOT, p)));
  if (missing.length) {
    throw new Error(`Runtime paths not found: ${missing.join(", ")}`);
  }

  const dirty = git(["status", "--porcelain", "--", ...RUNTIME_PATHS]).trim();
  if (dirty && !listOnly) {
    throw new Error(
      `Runtime files have uncommitted changes; commit or stash them first:\n${dirty}`,
    );
  }

  const files = listPackagedFiles();
  if (listOnly) {
    console.log(files.join("\n"));
    console.log(`\n${files.length} files, version ${version}`);
    return;
  }

  const name = `jot-it-${version}`;
  const outDir = join(ROOT, "artifacts");
  const outFile = join(outDir, `${name}.zip`);
  mkdirSync(outDir, { recursive: true });
  git([
    "archive",
    "--format=zip",
    `--prefix=${name}/`,
    "-o",
    outFile,
    "HEAD",
    "--",
    ...RUNTIME_PATHS,
  ]);

  const commit = git(["rev-parse", "--short", "HEAD"]).trim();
  console.log(`Wrote artifacts/${name}.zip (${files.length} files, ${commit})`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main();
  } catch (error) {
    console.error(`package-release: ${error.message}`);
    process.exit(1);
  }
}
