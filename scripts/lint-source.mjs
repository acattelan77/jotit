// Dependency-free source hygiene; scope and exclusions are in ADR-0037.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], {
  cwd: root,
  encoding: "utf8",
}).split("\0").filter(file =>
  /\.(?:js|mjs|css|html|json|ya?ml)$/.test(file) &&
  !file.startsWith("editor/dist/") &&
  (/^[^/]+$/.test(file) || /^(?:editor|panel|lib|scripts|test|\.github)\//.test(file))
);
const errors = [];
for (const file of new Set(files)) {
  const source = readFileSync(path.join(root, file), "utf8");
  if (/\r/.test(source)) errors.push(`${file}: use LF line endings`);
  if (source && !source.endsWith("\n")) errors.push(`${file}: add a final newline`);
  for (const [index, line] of source.split("\n").entries()) {
    if (/[\t ]+$/.test(line)) errors.push(`${file}:${index + 1}: trailing whitespace`);
    if (/^\t/.test(line)) errors.push(`${file}:${index + 1}: indent with spaces`);
  }
  try {
    if (file.endsWith(".json")) JSON.parse(source);
    if (/\.(?:mjs|js)$/.test(file)) {
      const module = file.endsWith(".mjs") || file === "sidepanel.js";
      execFileSync(process.execPath, ["--check", ...(module ? ["--input-type=module"] : [])], {
        cwd: root,
        input: source,
        stdio: ["pipe", "pipe", "pipe"],
      });
    }
  } catch (error) {
    errors.push(`${file}: ${error.stderr?.toString().trim() || error.message}`);
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Source hygiene passed for ${new Set(files).size} files (whitespace, JS syntax and JSON).`);
}
