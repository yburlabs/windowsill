#!/bin/sh
# Builds the ChatGPT/Codex plugin ZIP: this folder's manifest + MCP config, skills and icon from ../plugin.
set -e
here=$(cd "$(dirname "$0")" && pwd); out=${1:-$here/windowsill-openai.zip}
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cp -r "$here/.codex-plugin" "$here/.mcp.json" "$tmp/"
cp -r "$here/../plugin/skills" "$here/../plugin/LICENSE" "$tmp/"
mkdir -p "$tmp/assets" && cp "$here/../plugin/.claude-plugin/icon.png" "$tmp/assets/icon.png"
rm -f "$out"; (cd "$tmp" && zip -qr "$out" .)
echo "$out"
