#!/usr/bin/env python3
"""Explicit maintainer build; never invoked by the normal offline editor build."""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import re
import subprocess
import sys
import urllib.request
from urllib.parse import unquote, urlparse

ROOT = Path(__file__).resolve().parents[2]
INPUTS = ROOT / "scripts/wasm/inputs.json"


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run(args, **kwargs):
    print("+", " ".join(map(str, args)), flush=True)
    return subprocess.check_output(list(map(str, args)), text=True, **kwargs).strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--directory", type=Path, default=ROOT / "artifacts/wasm-build")
    parser.add_argument("--install", action="store_true", help="Copy output and update runtime integrity pin")
    args = parser.parse_args()
    directory = args.directory.resolve()
    sources = directory / "sources"
    inputs = json.loads(INPUTS.read_text())
    if sha256(ROOT / "scripts/wasm/THIRD_PARTY_NOTICES.txt") != inputs["notices_sha256"]:
        raise RuntimeError("Committed licence bundle checksum mismatch")
    for source in inputs["sources"]:
        checkout = sources / source["path"]
        if run(["git", "rev-parse", "HEAD"], cwd=checkout) != source["revision"]:
            raise RuntimeError(f"Wrong source revision: {source['name']}")
        subprocess.run(["git", "diff", "--quiet", "HEAD", "--"], cwd=checkout, check=True)
    mlc = sources / "mlc-llm"
    submodules = run(["git", "submodule", "status", "--recursive"], cwd=mlc)
    if any(line.startswith(("+", "-", "U")) for line in submodules.splitlines()):
        raise RuntimeError("Initialize all submodules at their recorded revisions")
    for license_input in inputs["license_inputs"]:
        if sha256(sources / license_input["source"]) != license_input["source_sha256"]:
            raise RuntimeError(f"Licence input changed: {license_input['name']}")
    packages = {"mlc-llm": sources / "mlc-llm", "apache-tvm": sources / "mlc-llm/3rdparty/tvm",
                "apache-tvm-tirx": sources / "mlc-llm/3rdparty/tvm/3rdparty/tvm-tirx",
                "apache-tvm-ffi": sources / "mlc-llm/3rdparty/tvm/3rdparty/tvm-tirx/3rdparty/tvm-ffi"}
    for name, source in packages.items():
        direct = json.loads(importlib.metadata.distribution(name).read_text("direct_url.json") or "{}")
        url = urlparse(direct.get("url", ""))
        if url.scheme != "file" or Path(unquote(url.path)).resolve() != source:
            raise RuntimeError(f"Install {name} from the verified source checkout; do not use a wheel")
    emcc_version = run(["emcc", "--version"])
    if not re.search(r"\b" + re.escape(inputs["tools"]["emscripten"]) + r"\b", emcc_version):
        raise RuntimeError("Use the pinned Emscripten version")
    config = directory / "model/mlc-chat-config.json"
    config.parent.mkdir(parents=True, exist_ok=True)
    if not config.exists():
        with urllib.request.urlopen(inputs["model"]["config_url"]) as response:
            config.write_bytes(response.read())
    if sha256(config) != inputs["model"]["config_sha256"]:
        raise RuntimeError("Model configuration checksum mismatch")
    tvm = mlc / "3rdparty/tvm"
    env = dict(os.environ, MLC_LLM_SOURCE_DIR=str(mlc), TVM_SOURCE_DIR=str(tvm), TVM_HOME=str(tvm))
    # The upstream Makefiles own their include flags. Append a prefix map using
    # make's += syntax rather than replacing those flags or patching upstream.
    extra_flags = f"-ffile-prefix-map={sources}=sources"
    targets = [(mlc / "web", ["mlc_wasm_runtime.bc"]),
               (tvm / "web", ["wasm_runtime.bc", "tvmjs_support.bc", "webgpu_runtime.bc"])]
    bitcode = []
    for web, names in targets:
        for name in names:
            # Always recompile: make does not track changes to compiler flags.
            (web / "dist/wasm" / name).unlink(missing_ok=True)
        makefile = directory / "prefix-map.mk"
        makefile.write_text(f"EMCC_CFLAGS += {extra_flags}\n")
        run(["make", "-C", web, "-f", "Makefile", "-f", makefile,
             *["dist/wasm/" + name for name in names]], env=env)
        bitcode.extend(web / "dist/wasm" / name for name in names)
    output = directory / "smollm3-3b.wasm"
    link_map = directory / "smollm3-3b.map"
    env["EMCC_CFLAGS"] = f"{extra_flags} -Wl,-Map={link_map}"
    command = [sys.executable, "-m", "mlc_llm", "compile", config,
               "--device", inputs["model"]["device"], "--overrides", inputs["model"]["overrides"],
               "--output", output]
    subprocess.run(list(map(str, command)), env=env, check=True)
    if output.read_bytes()[:8] != b"\x00asm\x01\x00\x00\x00":
        raise RuntimeError("Compiler did not produce a WebAssembly module")
    receipt = {
        "schemaVersion": 1,
        "inputs_sha256": sha256(INPUTS),
        "notices_sha256": sha256(ROOT / "scripts/wasm/THIRD_PARTY_NOTICES.txt"),
        "host": {"system": platform.system(), "release": platform.release(), "machine": platform.machine()},
        "python": platform.python_version(),
        "emscripten": emcc_version,
        "submodules": submodules.splitlines(),
        "bitcode": [{"path": str(p.relative_to(sources)), "sha256": sha256(p)} for p in bitcode],
        "output": {"path": "editor/dist/smollm3-3b.wasm", "bytes": output.stat().st_size, "sha256": sha256(output)},
        "link_map_sha256": sha256(link_map),
        "linked_system_archives": sorted(set(re.findall(r"([^ /]+\.a)\(", link_map.read_text()))),
        "command": [str(p).replace(str(directory), "$BUILD").replace(sys.executable, "$PYTHON") for p in command],
    }
    (directory / "receipt.json").write_text(json.dumps(receipt, indent=2) + "\n")
    if args.install:
        (ROOT / receipt["output"]["path"]).write_bytes(output.read_bytes())
        config_path = ROOT / "editor/writing-model-config.mjs"
        text = config_path.read_text()
        text, count = re.subn(r'librarySHA256: "[a-f0-9]{64}"', f'librarySHA256: "{sha256(output)}"', text)
        if count != 1:
            raise RuntimeError("Expected one runtime integrity pin")
        config_path.write_text(text)
    print(json.dumps(receipt["output"], indent=2))


if __name__ == "__main__":
    main()
