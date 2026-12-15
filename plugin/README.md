# Windowsill — houseplant care for Claude

Send Claude one photo of your room or a plant. Claude names each plant, checks whether its spot has
enough light, tells you when to check the soil (a date, not a watering schedule), and explains what
is wrong when leaves turn yellow, brown or droop. Care advice comes from Windowsill's knowledge base
of 120+ houseplants, built on university extension-service sources, and a deterministic, tested
care methodology. Replies are short, in your language, with one tap-to-answer question at a time.

## Install

- **Claude (web, desktop, mobile):** add Windowsill from the directory, sign in with Google or Apple.
- **Claude Code:** `/plugin install windowsill --marketplace yburlabs/windowsill`

## What's inside

- **Skill `windowsill`** (`skills/windowsill/SKILL.md`): tells Claude how to run the conversation —
  check what is already saved, recognise plants, save them, give a compact plan, ask one question,
  log watering, diagnose problems, and always ask before removing a plant, deleting data or sending
  feedback. Evals for the skill live in the repository's `evals/` folder.
- **Connector reference** (`.mcp.json`): the remote Windowsill MCP server at
  `https://alsgrrjdyvaeizrqvxkk.supabase.co/functions/v1/mcp` (OAuth sign-in with Google or Apple).

## What it sends and stores

The plugin runs no local code, hooks or scripts. Claude calls the Windowsill MCP server only. The
server stores your plants (name, room, spot, pot), your care journal, your hemisphere setting and
any feedback you choose to send. Photos are never sent to Windowsill. You can delete everything
with one request ("delete my data"). Privacy policy: https://yburlabs.github.io/windowsill/privacy.html

## Links

Docs: https://yburlabs.github.io/windowsill/ · Source: https://github.com/yburlabs/windowsill ·
Support: hello@yburlabs.com · License: MIT
