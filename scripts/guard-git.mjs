import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const wordsOrSeparators = /(?:'[^']*'|"(?:\\.|[^"\\])*"|\\.|[^\s'";&|\\])+|[;&|\n]/g;
const commitOptionsWithValue = new Set([
  "-m", "-F", "-c", "-C", "-t", "--message", "--file", "--reuse-message",
  "--reedit-message", "--template", "--author", "--date", "--fixup", "--squash",
  "--trailer", "--pathspec-from-file",
]);

function blockedGit(words) {
  const gitIndex = words.findIndex(word => word.split("/").at(-1) === "git");
  if (gitIndex < 0) return false;

  let index = gitIndex + 1;
  while (words[index]?.startsWith("-")) {
    const option = words[index++];
    if (option === "-c") {
      if (/^alias\./i.test(words[index] ?? "")) return true;
      index++;
    } else if (option.startsWith("-c") && /^alias\./i.test(option.slice(2))) {
      return true;
    } else if (option === "--config-env") {
      if (/^alias\./i.test(words[index] ?? "")) return true;
      index++;
    } else if (/^--config-env=alias\./i.test(option)) {
      return true;
    } else if (["-C", "--git-dir", "--work-tree", "--namespace"].includes(option)) {
      index++;
    }
  }

  const subcommand = words[index];
  const args = words.slice(index + 1);
  if (["clean", "rebase"].includes(subcommand)) return true;
  if (subcommand === "reset") return args.includes("--hard");
  if (subcommand === "commit") {
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === "--") break;
      if (commitOptionsWithValue.has(arg)) {
        i++;
      } else if (["--amend", "--no-verify"].includes(arg) || /^-[avqseipo]*n/.test(arg)) {
        return true;
      }
    }
  }
  if (subcommand !== "push") return false;

  // Require one explicit agent ref. A bare push might use a configured main upstream.
  return !/^(?:-u |--set-upstream )?origin (?:HEAD:)?(?:agent|claude)\/[\w./-]+$/.test(args.join(" "));
}

// This hook catches common direct invocations. GitHub enforces main protection.
export function blocked(command) {
  let words = [];
  for (const token of command.match(wordsOrSeparators) ?? []) {
    if (/^[;&|\n]$/.test(token)) {
      if (blockedGit(words)) return true;
      words = [];
    } else {
      words.push(token.replace(/["']/g, ""));
    }
  }
  return blockedGit(words);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { tool_input } = JSON.parse(readFileSync(0, "utf8"));
  if (blocked(tool_input.command)) {
    console.error("Blocked unsafe Git operation. Use an explicit agent branch and a pull request.");
    process.exitCode = 2;
  }
}
