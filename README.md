# Windowsill 🪴

Houseplant care from a photo, inside Claude. Send one photo of your room — Claude names each plant,
checks whether the spot has enough light, and tells you when to check the soil and what's wrong
when leaves turn yellow. Advice comes from a fact-checked knowledge base built on university
extension-service sources, through a deterministic, tested methodology.

**Docs:** https://yburlabs.github.io/windowsill/ · **Privacy:** https://yburlabs.github.io/windowsill/privacy.html · **Support:** hello@yburlabs.com

## Install
- **Claude (web/desktop/mobile):** add Windowsill from the directory (claude.ai/directory/connectors/windowsill), sign in with Google or Apple, then send a room photo.
- **Claude Code:** `/plugin marketplace add yburlabs/windowsill` → `/plugin install windowsill@yburlabs`.
- **Gemini CLI:** `gemini extensions install https://github.com/yburlabs/windowsill`.
- **Any MCP client:** remote server `https://alsgrrjdyvaeizrqvxkk.supabase.co/functions/v1/mcp` (streamable HTTP, OAuth).

## Repo layout
| Path | What |
|---|---|
| `evals/` | 35 eval cases for the skill (live connector, see `evals/README.md`) |
| `plugin/` | Plugin: skill (`plugin/skills/windowsill/`) + `.mcp.json` reference to the remote MCP server |
| `.claude-plugin/marketplace.json` | Claude Code marketplace pointing at `plugin/` |
| `docs/` | GitHub Pages: docs, privacy policy, OAuth sign-in/consent page |
| `server/supabase/functions/_shared/kb.ts` | Species knowledge base with citations (120+ species) |
| `server/supabase/functions/_shared/methodology.ts` | Deterministic care methodology: light, check interval, questions, diagnosis |
| `server/supabase/functions/mcp/` | MCP server (Supabase Edge Function, OAuth 2.1 via Supabase Auth) |
| `server/supabase/migrations/` | Postgres schema, RLS, caps, rate limit |
| `server/tests/` | Methodology tests + MCP protocol smoke test |

## Develop
```bash
cd server
deno test --config supabase/functions/mcp/deno.json -A tests/
deno check --config supabase/functions/mcp/deno.json supabase/functions/mcp/index.ts
```

## Deploy
Automatic: the Supabase GitHub integration deploys migrations and the `mcp` Edge Function on every push to `main` (working directory `server`). CI runs the tests.

### First-time setup (already done)
1. Create the Supabase project; enable an asymmetric JWT signing key (Auth → Signing keys → ES256).
2. `supabase link --project-ref <ref>` (from `server/`), then `supabase db push`, `supabase config push`, `supabase functions deploy mcp`.
3. Put the project URL and publishable key into `docs/config.js`; replace `PROJECT_REF` in `plugin/.mcp.json`.
4. Turn on GitHub Pages: branch `main`, folder `/docs`.
5. Set custom SMTP in Supabase Auth (built-in email is limited to a few emails per hour).
6. Smoke test: `npx @modelcontextprotocol/inspector` → `https://<ref>.supabase.co/functions/v1/mcp`.

## Cost guard
Free tier: hard limits, no overage. On Pro keep the spend cap ON. Per-user caps: 60 calls/min,
100 plants, 20k journal entries. No paid third-party APIs; photos never leave Claude.

MIT © Ybur AI Labs
