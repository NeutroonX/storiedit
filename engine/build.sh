#!/bin/sh
# Compiles the picture engine to src/lib/engine/engine.wasm, which is kept in the
# project, so only people who change the Rust code need this.
#
# Needs the wasm32-unknown-unknown target: `rustup target add wasm32-unknown-unknown`,
# or `rust-wasm` from the Arch repositories.
set -e
cd "$(dirname "$0")"
export CARGO_TARGET_DIR="${CARGO_TARGET_DIR:-$PWD/target}"
RUSTFLAGS="-C target-feature=+simd128,+bulk-memory -C link-arg=--export-memory" \
  cargo build --release --target wasm32-unknown-unknown
cp "$CARGO_TARGET_DIR/wasm32-unknown-unknown/release/reelroom_engine.wasm" ../src/lib/engine/engine.wasm
