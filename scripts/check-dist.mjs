import { execFileSync } from "node:child_process";

// Compare with the index so a staged rebuild can be checked before commit.
const changes = execFileSync("git", ["ls-files", "--modified", "--others", "--exclude-standard", "--", "editor/dist/"], { encoding: "utf8" });
if (changes) {
  console.error("Review and stage regenerated editor assets and notices before pushing:\n" + changes);
  process.exitCode = 1;
}
