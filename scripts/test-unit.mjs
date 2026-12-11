// Scope discovery to project tests; ignored compiler/toolchain sources may have tests too.
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const files = readdirSync(path.join(root, "test")).filter(file => /\.test\.(?:js|mjs)$/.test(file)).sort();
const result = spawnSync(process.execPath, ["--test", ...process.argv.slice(2), ...files.map(file => path.join("test", file))], { cwd: root, stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
