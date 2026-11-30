#!/usr/bin/env bash
# Publishes an OTA update: builds the Android and iOS bundles, merges manifest.json and creates a GitHub Release.
# Used by .github/workflows/ota-release.yml, and can run on a Mac by hand.
# The token is never hardcoded: pass it in GH_TOKEN, or put it in .ota-token at the repo root (gitignored).
#
# Usage: GH_TOKEN=... bash scripts/ota-release.sh 1.0.0 "fix the lettering crash"
#
# The manifest accumulates: it starts from the latest release's manifest and replaces only this app version,
# so every store version in use finds its own bundle at releases/latest/download/manifest.json.
set -euo pipefail

OTA_REPO="${OTA_REPO:-dactiennguyen/manga-nova-ota}"
ANDROID_ID="com.manganova.manga.reader.org"
IOS_ID="com.manga.nova.manga.reader.org"
APP_VERSION="${1:?Missing app_version, e.g. 1.0.0}"
NOTES="${2:?Missing notes, e.g. \"fix a crash\"}"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

if [ -z "${GH_TOKEN:-}" ] && [ -f "$ROOT_DIR/.ota-token" ]; then
  GH_TOKEN="$(tr -d ' \t\r\n' < "$ROOT_DIR/.ota-token")"
fi
if [ -z "${GH_TOKEN:-}" ]; then
  echo "No token. Set GH_TOKEN or write it to .ota-token." >&2
  exit 1
fi
export GH_TOKEN

bash "$ROOT_DIR/scripts/ota-build-bundle.sh" android
bash "$ROOT_DIR/scripts/ota-build-bundle.sh" ios

OTA_DIR="$ROOT_DIR/build/ota"

echo "== Next tag =="
LATEST=$(gh release view --repo "$OTA_REPO" --json tagName -q .tagName 2>/dev/null || echo "v0")
NUM="${LATEST#v}"; [ -z "$NUM" ] && NUM=0
TAG="v$((NUM + 1))"
echo "tag = $TAG (app_version=$APP_VERSION)"

echo "== Merge manifest.json =="
PREV_MANIFEST="$OTA_DIR/manifest.prev.json"
rm -f "$PREV_MANIFEST"
# If a manifest exists but fails to download, stop: a new one would drop the entries of the other store versions.
HAS_MANIFEST=$(gh release view --repo "$OTA_REPO" --json assets -q '[.assets[].name] | index("manifest.json") != null' 2>/dev/null || echo false)
if [ "$HAS_MANIFEST" = "true" ]; then
  gh release download --repo "$OTA_REPO" --pattern manifest.json --output "$PREV_MANIFEST"
  node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).versions' "$PREV_MANIFEST" >/dev/null
else
  echo "(no manifest.json on the latest release, starting a new one)"
fi
OTA_REPO="$OTA_REPO" TAG="$TAG" APP_VERSION="$APP_VERSION" ANDROID_ID="$ANDROID_ID" IOS_ID="$IOS_ID" NOTES="$NOTES" \
PREV_MANIFEST="$PREV_MANIFEST" OUT_MANIFEST="$OTA_DIR/manifest.json" node -e '
  const fs = require("fs");
  const env = process.env;
  const versions = fs.existsSync(env.PREV_MANIFEST)
    ? JSON.parse(fs.readFileSync(env.PREV_MANIFEST, "utf8")).versions || {}
    : {};
  versions[env.APP_VERSION] = {
    version: Number(env.TAG.slice(1)),
    tag: env.TAG,
    notes: env.NOTES,
    published_at: new Date().toISOString(),
  };
  // Links are rebuilt from each tag, so they follow the repo if it is renamed.
  for (const entry of Object.values(versions)) {
    const base = `https://github.com/${env.OTA_REPO}/releases/download/${entry.tag}`;
    entry.android = `${base}/android-bundle.zip`;
    entry.ios = `${base}/ios-bundle.zip`;
  }
  const manifest = { schema: 1, bundle_ids: { android: env.ANDROID_ID, ios: env.IOS_ID }, versions };
  fs.writeFileSync(env.OUT_MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
  console.log(Object.entries(versions).map(([v, e]) => `  ${v} -> ${e.tag}`).join("\n"));
'

echo "== Create release =="
BODY=$(APP_VERSION="$APP_VERSION" NOTES="$NOTES" node -e "console.log(JSON.stringify({ app_version: process.env.APP_VERSION, notes: process.env.NOTES }))")
gh release create "$TAG" \
  --repo "$OTA_REPO" \
  --title "$TAG ($APP_VERSION)" \
  --notes "$BODY" \
  --latest \
  "$OTA_DIR/android-bundle.zip" \
  "$OTA_DIR/ios-bundle.zip" \
  "$OTA_DIR/manifest.json"

echo "Published OTA release $TAG for app_version $APP_VERSION"
