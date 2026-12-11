# Source-built writing runtime

This explicit maintainer operation replaces a model library; it is unrelated to
ordinary editor builds or extension startup. The verified build uses macOS arm64,
Python 3.13.14, LLVM 18.1.8, Rust 1.89.0 and Emscripten 3.1.56. Reserve several GB
of disk and about 20 minutes for a fresh native compiler build. All tools and
sources belong in ignored `artifacts/wasm-build/`, not global installation paths.

[`inputs.json`](inputs.json) owns immutable source/configuration pins and licence
file hashes. [`THIRD_PARTY_NOTICES.txt`](THIRD_PARTY_NOTICES.txt) retains the full
upstream licence/NOTICE files and the fp16/dlmalloc source notices. The generated
runtime notice includes this bundle. See [ADR-0040](../../docs/decisions/0040-source-built-writing-wasm.md).

## Prepare the isolated build

Use `uv` and micromamba to create task-local tools. `python-osx-arm64.lock` pins
host Python dependencies, excluding the four packages built from source below.
`llvm-osx-arm64.lock` pins the native LLVM/Rust environment. These are build-only
inputs, not extension dependencies. No credentials or cloud inference are used.

From the repository root (commands require network for tool/source installation):

```sh
export BUILD="$PWD/artifacts/wasm-build"
export UV_CACHE_DIR="$BUILD/cache/uv"
export UV_PYTHON_INSTALL_DIR="$BUILD/tools/python"
export MAMBA_ROOT_PREFIX="$BUILD/mamba"
mkdir -p "$BUILD/sources" "$BUILD/tools/micromamba"
uv python install 3.13.14
uv venv --python 3.13.14 "$BUILD/venv"
uv pip install --python "$BUILD/venv/bin/python" -r scripts/wasm/python-osx-arm64.lock
curl -fL https://micro.mamba.pm/api/micromamba/osx-arm64/2.3.2 |
  tar -xj -C "$BUILD/tools/micromamba" bin/micromamba
"$BUILD/tools/micromamba/bin/micromamba" --no-rc create -y -p "$BUILD/tools/llvm18" \
  --file scripts/wasm/llvm-osx-arm64.lock
export PATH="$BUILD/venv/bin:$BUILD/tools/llvm18/bin:$PATH"
export DYLD_LIBRARY_PATH="$BUILD/tools/llvm18/lib"
export CARGO_HOME="$BUILD/cache/cargo"
export CMAKE_BUILD_PARALLEL_LEVEL=6
# macOS 27 rejects some stripped procedural macro libraries. Host build only.
export CARGO_PROFILE_RELEASE_STRIP=none

git clone https://github.com/mlc-ai/mlc-llm.git "$BUILD/sources/mlc-llm"
git -C "$BUILD/sources/mlc-llm" checkout 87a90ce0028901e17ab50ff3ee3caea33c204a5f
git -C "$BUILD/sources/mlc-llm" submodule update --init --recursive
git clone https://github.com/emscripten-core/emsdk.git "$BUILD/sources/emsdk"
git -C "$BUILD/sources/emsdk" checkout e10826f9196bb0e704014af2252ef58fb4ba261b
"$BUILD/sources/emsdk/emsdk" install 3.1.56
"$BUILD/sources/emsdk/emsdk" activate 3.1.56
```

Build a matched compiler stack. Do not mix the independent nightly wheels:
versions available during this work were API-incompatible with each other.
LLVM must not be newer than Emscripten's bitcode reader; LLVM 20 failed at link.

```sh
export TVM="$BUILD/sources/mlc-llm/3rdparty/tvm"
export TIRX="$TVM/3rdparty/tvm-tirx"
export FFI="$TIRX/3rdparty/tvm-ffi"
uv pip install --python "$BUILD/venv/bin/python" --no-deps --no-build-isolation "$FFI"
uv pip install --python "$BUILD/venv/bin/python" --no-deps --no-build-isolation \
  --config-setting="cmake.define.TVM_TIRX_USE_LLVM=$BUILD/tools/llvm18/bin/llvm-config" \
  --config-setting=cmake.define.TVM_TIRX_USE_Z3=OFF \
  --config-setting=cmake.define.TVM_TIRX_USE_CUDA=OFF \
  --config-setting=cmake.define.TVM_TIRX_USE_METAL=OFF \
  --config-setting=cmake.define.TVM_TIRX_USE_VULKAN=OFF "$TIRX"
uv pip install --python "$BUILD/venv/bin/python" --no-deps --no-build-isolation \
  --config-setting=cmake.define.USE_CUDA=OFF --config-setting=cmake.define.USE_METAL=OFF \
  --config-setting=cmake.define.USE_VULKAN=OFF "$TVM"
uv pip install --python "$BUILD/venv/bin/python" --no-deps --no-build-isolation \
  --config-setting=cmake.define.USE_CUDA=OFF --config-setting=cmake.define.USE_METAL=OFF \
  --config-setting=cmake.define.USE_VULKAN=OFF "$BUILD/sources/mlc-llm"
```

## Compile, inspect and verify

```sh
source "$BUILD/sources/emsdk/emsdk_env.sh"
"$BUILD/venv/bin/python" scripts/wasm/build.py
# Inspect artifacts/wasm-build/{receipt.json,smollm3-3b.map,smollm3-3b.wasm}.
# Once satisfied, repeat with --install to copy it and update the integrity pin.
"$BUILD/venv/bin/python" scripts/wasm/build.py --install
npm ci
npm run build
npm test
npm run lint
npm run test:browser
npm run test:writing-model
```

Set `CHROMIUM_PATH` to an installed Playwright Chromium when required. Real-model
testing downloads approximately 1.75 GB into an isolated test profile, then disables
networking for inference and cache reload. It never uses the installed extension's
notes or browser profile. Retain the small evaluation/receipt in `docs/evaluations/`;
do not commit model weights, compiler sources, profiles, logs or linker maps.

The builder checks source commits, tracked changes, submodule pins, configuration
and licence hashes. It recompiles runtime bitcode and records the output hash and
linker map hash. This is a verified host recipe, not a cross-platform bit-for-bit
reproducibility guarantee. Re-run real inference after any compiler/input change.

## Licence scope

The WASM contains generated model code/WGSL, MLC/TVM/FFI runtime code, DLPack
interfaces, fp16 conversion helpers and Emscripten system libraries. The linker map
records the actual system archive members; LLVM libc++, libc++abi and compiler-rt,
musl and dlmalloc notices are preserved, including LLVM exceptions and legacy
notices. Libbacktrace is a host compiler dependency; the WASM source explicitly
disables it. Native tokenizer/Rust packages and CUDA/Metal backends are build-only;
they are not linked to this WASM. The MLC source pin recursively fixes their source
submodules; the receipt records that complete tree.

Model weights and the tokenizer download remain the existing pinned MLC conversion
of SmolLM3; they are not rebuilt or bundled here. Replacing the standalone WASM
addresses its build-provenance gap, not unrelated asset provenance or Store gates.
