#!/bin/sh
# Renders one clip per isolated speech sound into sounds/, using the Chimera vocal synth.
# Needs git, cargo (Rust) and node. Usage: ./build-sounds.sh [female|male|child]
set -eu
cd "$(dirname "$0")"
COMMIT=56866e80f8f6cf66b80aadcace96309f6d2f9792   # pinned: clips are reproducible
VOICE=${1:-female}
SRC=.chimera

[ -d "$SRC" ] || git clone https://github.com/jamesondh/chimera-vocal-synth "$SRC"
git -C "$SRC" checkout -q "$COMMIT"
cargo build --release -p chimera-cli --manifest-path "$SRC/Cargo.toml"

mkdir -p sounds
# one line per sound: "<file stem> <ipa>"
node -e 'import("./phonics.js").then(m => m.SOUNDS.forEach(p => console.log(m.soundFile(p).replace(/\.wav$/, ""), p)))' |
while read -r stem ipa; do
  "$SRC/target/release/chimera" render speech "$stem" "$ipa" "$VOICE" | head -n 1
done
