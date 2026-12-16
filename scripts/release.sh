#!/usr/bin/env bash
# One-command release to every place Windowsill is listed.
#   scripts/release.sh 0.4.2
# What happens after the push:
#   main push  -> Supabase deploys the server (GitHub integration)
#              -> Claude plugin directory picks up the plugin, scans it, publishes if policy passes
#              -> Gemini CLI extensions read gemini-extension.json from the repo
#   server.json change on main (or tag vX) -> .github/workflows/publish-mcp.yml publishes server.json to the Official MCP Registry,
#                 which PulseMCP, Glama and other aggregators pull from
# Manual (no API): ChatGPT plugin portal — upload dist/windowsill-openai-X.zip, then review.
set -euo pipefail
V="${1:?usage: scripts/release.sh X.Y.Z}"
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain)" ] || { echo "working tree not clean"; exit 1; }

for f in plugin/.claude-plugin/plugin.json gemini-extension.json openai/.codex-plugin/plugin.json server.json; do
  jq --arg v "$V" '.version = $v' "$f" > "$f.tmp" && mv "$f.tmp" "$f"
done
sed -i -E "s/const VERSION = \"[0-9.]+\"/const VERSION = \"$V\"/" server/supabase/functions/mcp/index.ts

# Gates: the same rules the directories enforce, plus tests.
python3 ../bootstrap/scripts/check_marketplace_rules.py . 2>/dev/null || python3 scripts/check_marketplace_rules.py .
(cd server && deno lint supabase/functions tests && deno test --config supabase/functions/mcp/deno.json -A tests/ \
  && deno check --config supabase/functions/mcp/deno.json supabase/functions/mcp/index.ts)
(cd plugin && claude plugin validate .)

mkdir -p dist && sh openai/build.sh "$PWD/dist/windowsill-openai-$V.zip"

git add -A && git commit -m "release $V" && git push origin main
git tag "v$V" && (git push origin "v$V" 2>/dev/null || echo "tag not pushed; the registry publish runs from the server.json change on main")
echo
echo "Released $V. Automatic: Supabase, Claude directory, Gemini, MCP Registry (+aggregators)."
echo "Manual: upload dist/windowsill-openai-$V.zip in the ChatGPT plugin portal and submit for review."
