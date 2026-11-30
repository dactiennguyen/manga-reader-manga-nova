#!/usr/bin/env bash
# Builds the OTA bundle for one platform into build/ota/<platform>-bundle.zip.
#
# It must match the store build: Metro without minify, then hermesc -O, as Gradle and Xcode do with Hermes on,
# so the phone runs Hermes bytecode just like the bundled one.
#
# Usage: bash scripts/ota-build-bundle.sh android|ios
set -euo pipefail

PLATFORM="${1:?Missing platform: android | ios}"
case "$PLATFORM" in
  android) BUNDLE_NAME="index.android.bundle" ;;
  ios) BUNDLE_NAME="main.jsbundle" ;;
  *) echo "platform must be android or ios" >&2; exit 1 ;;
esac

case "$(uname -s)" in
  Darwin) HERMES_BIN="osx-bin/hermesc" ;;
  Linux) HERMES_BIN="linux64-bin/hermesc" ;;
  MINGW*|MSYS*|CYGWIN*) HERMES_BIN="win64-bin/hermesc.exe" ;;
  *) echo "Unsupported OS $(uname -s)" >&2; exit 1 ;;
esac

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

# hermesc ships with react-native (the hermes-compiler package), so its bytecode matches the Hermes in the app.
HERMESC="$(node -p "
  const path = require('path');
  const rnDir = path.dirname(require.resolve('react-native/package.json'));
  path.join(path.dirname(require.resolve('hermes-compiler/package.json', { paths: [rnDir] })), 'hermesc', '$HERMES_BIN');
")"
if [ ! -f "$HERMESC" ]; then
  echo "hermesc not found at $HERMESC" >&2
  exit 1
fi

OTA_DIR="$ROOT_DIR/build/ota"
OUT_DIR="$OTA_DIR/$PLATFORM"
JS_FILE="$OTA_DIR/$PLATFORM.js"
ZIP_FILE="$OTA_DIR/$PLATFORM-bundle.zip"
rm -rf "$OUT_DIR" "$JS_FILE" "$ZIP_FILE"
mkdir -p "$OUT_DIR"

echo "== Metro bundle ($PLATFORM) =="
npx react-native bundle \
  --platform "$PLATFORM" \
  --dev false \
  --minify false \
  --entry-file index.js \
  --bundle-output "$JS_FILE" \
  --assets-dest "$OUT_DIR"

echo "== hermesc ($PLATFORM) =="
"$HERMESC" -emit-binary -max-diagnostic-width=80 -O -w -out "$OUT_DIR/$BUNDLE_NAME" "$JS_FILE"
rm -f "$JS_FILE"

echo "== Zip ($PLATFORM) =="
( cd "$OUT_DIR" && zip -qr "$ZIP_FILE" . -x "*.DS_Store" )

echo "Built $ZIP_FILE"
