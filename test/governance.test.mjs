import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { blocked } from "../scripts/guard-git.mjs";

const read = file => readFileSync(file, "utf8");
const policy = JSON.parse(read(".claude/settings.json"));

test("deny sensitive reads and unsafe commands without executing them", () => {
  const examples = [".env.local", "secrets/token", "artifacts/local-handoffs/index.md", "artifacts/local-installation.json"];
  const commands = ["git push --force origin topic", "git push -f", "git push --no-verify",
    "git commit --no-verify", "git commit --amend", "git reset --hard", "git clean -df"];
  const rules = policy.permissions.deny;
  for (const sample of [...examples.map(file => "Read(./" + file + ")"), ...commands.map(cmd => "Bash(" + cmd + ")")]) {
    assert.ok(rules.some(rule => new RegExp("^" + rule.split("*").map(piece => RegExp.escape(piece)).join(".*") + "$").test(sample)), sample);
  }
  for (const command of [...commands, "git push origin main", "git push", "git push origin HEAD:main",
    "git push origin --force-with-lease agent/foo", "git rebase main", "git commit -an", "git commit -nm fix", "git commit -nq",
    "git -c alias.p=push p origin main", "git --config-env=alias.p=GIT_ALIAS p origin main",
    "git status && git push origin +HEAD:main"]) {
    assert.ok(blocked(command), command);
  }
  for (const command of ["git status", "git commit -m fix", "git commit -mnotes",
    'git commit -m "mention -n; git push example"', "git push -u origin agent/test", "git push origin HEAD:claude/test"]) {
    assert.equal(blocked(command), false, command);
  }
  assert.match(policy.hooks.PreToolUse[0].hooks[0].command, /scripts\/guard-git\.mjs/);
});

test("keep private and machine-specific files out of Git", () => {
  const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0");
  for (const file of tracked) {
    if (file === ".env.example") continue;
    assert.doesNotMatch(file, /^(?:artifacts|output|secrets)\/|^\.claude\/(?!settings\.json$|skills\/)|(?:^|\/)\.env(?:\.|$)|\.(?:p12|pfx|pem|key|zip)$|(?:^|\/)jot-it-notes-.*\.json$/i, "Untrack private or generated file " + file);
  }
});

test("guard extension privileges and release checks", () => {
  assert.deepEqual(JSON.parse(read("manifest.json")).permissions.sort(),
    ["contextMenus", "downloads", "scripting", "sidePanel", "storage", "tabs"], "Review permission changes with the owner");
  const pkg = JSON.parse(read("package.json"));
  const npm = pkg.packageManager;
  assert.match(npm, /^npm@\d+\.\d+\.\d+$/);
  assert.match(read(".npmrc"), /^min-release-age=1$/m);
  assert.match(read(".github/workflows/ci.yml"), /run: npm run check$/m);
  for (const file of readdirSync(".github/workflows").filter(name => /\.ya?ml$/.test(name))) {
    const source = read(".github/workflows/" + file);
    assert.match(source, /^permissions:\n  contents: read$/m);
    assert.doesNotMatch(source, /pull_request_target/);
    for (const line of source.split("\n").filter(line => /^\s*(?:- )?uses:/.test(line))) {
      assert.match(line, /@[0-9a-f]{40} # v[\d.]+$/, "Pin " + line);
    }
    if (source.includes("actions/setup-node@")) assert.ok(source.includes("npm install --global " + npm));
    if (file !== "release.yml") assert.doesNotMatch(source, /contents: write/);
  }
});
