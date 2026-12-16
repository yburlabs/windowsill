# Where Windowsill is listed

| Directory | Status (2026-12-15) |
|---|---|
| Claude connectors directory | live (community connector) |
| Claude plugins directory | live (skill + connector) |
| ChatGPT plugin directory | 0.4.2 in review (submitted 2026-12-16; 0.2.0 and 0.4.0 withdrawn) |
| Official MCP Registry (`io.github.yburlabs/windowsill`) | active |
| Glama | listed automatically from the registry |
| Gemini CLI extensions | `gemini-extension.json` in the repo root |
| Docker MCP Catalog | pull request open |
| awesome-remote-mcp-servers | pull request open |
| ClaudePluginHub | submitted |
| grok-build.directory | submitted, security scan |

The ChatGPT package lives in `openai/` (built with `openai/build.sh`); the ChatGPT endpoint
`https://mcp.yburlabs.com/mcp` is a Cloudflare Worker in front of the same Supabase function
(`server/proxy/worker.js`).
