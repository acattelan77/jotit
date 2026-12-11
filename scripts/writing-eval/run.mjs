// One command for the real-text evaluation: build the set if it is missing,
// run SmolLM3 on it with browser networking offline, then score.
// Needs WebGPU with shader-f16, network access to Wikipedia/Wikivoyage (first
// build only) and Hugging Face (first model download, about 1.75 GB).
import { execFileSync } from "node:child_process";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "../..");
const run = (script, env = {}) => execFileSync(process.execPath, [path.join(root, script)], { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });
run("scripts/writing-eval/build-set.mjs");
run("scripts/benchmark-writing-models.mjs", { BENCH_MODEL: "smol", BENCH_SET: "real", BENCH_REPEATS: process.env.BENCH_REPEATS || "1" });
run("scripts/writing-eval/score.mjs");
