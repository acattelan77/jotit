import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// A local prompt-time safety net. GitHub enforces main protection for every client.
export function blocked(command) {
  return command.split(/[;&|\n]/).some(part => {
    const line = part.replace(/["']/g, "").trim();
    const invocation = line.match(/\bgit\s+(?:(?:-C|-c|--git-dir|--work-tree)\s+\S+\s+|--\S+\s+)*(\S+)/);
    if (!invocation) return false;
    const subcommand = invocation[1];
    if (["clean", "rebase"].includes(subcommand)) return true;
    if (subcommand === "reset" && /\s--hard\b/.test(line)) return true;
    if (subcommand === "commit" && /\s(?:--amend|--no-verify|-n)\b/.test(line)) return true;
    if (subcommand !== "push") return false;
    // Require one explicit agent ref. A bare push might use a configured main upstream.
    return !/\bgit push (?:-u |--set-upstream )?origin (?:HEAD:)?(?:agent|claude)\/[\w./-]+$/.test(line);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { tool_input } = JSON.parse(readFileSync(0, "utf8"));
  if (blocked(tool_input.command)) {
    console.error("Blocked unsafe Git operation. Use an explicit agent branch and a pull request.");
    process.exitCode = 2;
  }
}
