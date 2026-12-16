#!/usr/bin/env python3
"""Check a product repo against the marketplace rules we hit while publishing Windowsill.

Usage: python3 scripts/check_marketplace_rules.py <product-repo> [--strict]

Errors = a directory or review will reject it. Warnings = likely finding or manual step.
Rules and why: see PUBLISHING.md. Run before every submission and every new plugin version.
"""
import json
import pathlib
import re
import shutil
import struct
import subprocess
import sys

OPENAI_CATEGORIES = {
    "Productivity", "Creativity", "Developer Tools", "Business & Operations", "Data & Analytics",
    "Communication", "Education & Research", "Security", "Finance", "Healthcare", "Travel",
    "Entertainment", "Other",
}
SCRIPT_EXT = {".sh", ".bash", ".zsh", ".py", ".js", ".mjs", ".cjs", ".ts", ".ps1", ".bat", ".cmd", ".rb", ".pl", ".php", ".exe"}
OTHER_AI = re.compile(r"\b(claude|anthropic|chatgpt|openai|gpt-?\d|gemini|copilot|grok|llama)\b", re.I)
URL = re.compile(r"(https?://|www\.|mailto:)", re.I)
COMMAND = re.compile(r"(^\s*[/$>]\s*\w|`[^`]*(npx|npm |pip |curl |claude |gemini |/plugin|git )[^`]*`|```)", re.M)
PLACEHOLDER = re.compile(r"__[A-Z][A-Z0-9_]*__")

errors: list[str] = []
warnings: list[str] = []


def err(msg: str) -> None:
    errors.append(msg)


def warn(msg: str) -> None:
    warnings.append(msg)


def png_size(p: pathlib.Path):
    with p.open("rb") as f:
        head = f.read(24)
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        return None
    return struct.unpack(">II", head[16:24])


def load_json(p: pathlib.Path):
    try:
        return json.loads(p.read_text())
    except FileNotFoundError:
        err(f"missing {p}")
    except json.JSONDecodeError as e:
        err(f"{p}: invalid JSON ({e})")
    return None


def check_claude_plugin(repo: pathlib.Path) -> None:
    plugin = repo / "plugin"
    if not plugin.is_dir():
        err("missing plugin/ folder")
        return
    for f in plugin.rglob("*"):
        if f.is_file():
            rel = f.relative_to(repo)
            if f.suffix.lower() in SCRIPT_EXT or (f.stat().st_mode & 0o111):
                err(f"{rel}: scripts/executables are not allowed inside the plugin (directory policy)")
            if "evals" in f.parts:
                err(f"{rel}: evals must live outside plugin/ (they contain scripts)")
            if f.suffix.lower() not in {".md", ".json", ".png", ".txt"} and f.name not in {"LICENSE", "PLACEHOLDER_ICON"}:
                err(f"{rel}: only Markdown, text, JSON and the icon are accepted from unverified authors (Windowsill 0.4.0 was refused for an .html asset)")
            if f.suffix.lower() == ".md":
                txt = f.read_text()
                dom = re.findall(r"\b[a-z0-9_-]+\.(?:com|org|net|io|ai|app|dev|city|html|htm|sh|py|js)\b", txt, re.I)
                if dom:
                    err(f"{rel}: text that looks like a web address or file ({', '.join(sorted(set(dom))[:4])}); the directory treats it as a link (Windowsill 0.3.0 was refused for 'me.city')")
                if "```" in txt:
                    err(f"{rel}: code block in plugin text (directory policy refuses updates with commands)")
            if f.name == "PLACEHOLDER_ICON":
                err(f"{rel}: replace the placeholder icon, then delete this marker")
    readme = plugin / "README.md"
    if not readme.exists():
        err("plugin/README.md missing")
    else:
        t = readme.read_text()
        if len(re.findall(r"\w+", t)) < 40:
            err("plugin/README.md: fewer than 40 words")
        if URL.search(t):
            err("plugin/README.md: contains a web address (directory policy rejected Windowsill v1 for this)")
        if COMMAND.search(t):
            err("plugin/README.md: contains a command or code block (directory policy)")
    if not (plugin / "LICENSE").exists():
        err("plugin/LICENSE missing")
    icon = plugin / ".claude-plugin/icon.png"
    if not icon.exists():
        err("plugin/.claude-plugin/icon.png missing")
    else:
        size = png_size(icon)
        if size is None:
            err("icon.png is not a PNG")
        elif size[0] != size[1] or size[0] < 512:
            err(f"icon.png must be square and at least 512 px, got {size}")
    pj = load_json(plugin / ".claude-plugin/plugin.json")
    if pj:
        for k in ("name", "description", "displayName", "privacyPolicyUrl", "supportUrl", "documentationUrl", "icon", "license"):
            if not pj.get(k):
                err(f"plugin.json: missing {k}")
    for skill in plugin.glob("skills/*/SKILL.md"):
        t = skill.read_text()
        m = re.match(r"---\n(.*?)\n---", t, re.S)
        if not m or "name:" not in m.group(1) or "description:" not in m.group(1):
            err(f"{skill.relative_to(repo)}: frontmatter needs name and description")
        else:
            desc = re.search(r"description:\s*(.*)", m.group(1)).group(1)
            if OTHER_AI.search(desc):
                warn(f"{skill.relative_to(repo)}: skill description names an AI assistant (ChatGPT review flags it)")
            if len(desc) > 1024:
                err(f"{skill.relative_to(repo)}: description over 1024 characters")
        if URL.search(t):
            warn(f"{skill.relative_to(repo)}: contains a web address; keep links in the listing")
    if shutil.which("claude"):
        r = subprocess.run(["claude", "plugin", "validate", str(plugin)], capture_output=True, text=True)
        if r.returncode != 0:
            err("claude plugin validate failed:\n" + r.stdout + r.stderr)


def check_openai(repo: pathlib.Path) -> None:
    pj = load_json(repo / "openai/.codex-plugin/plugin.json")
    mj = load_json(repo / "openai/.mcp.json")
    if pj:
        i = pj.get("interface") or {}
        if not i:
            err("openai plugin.json: 'interface' must be top-level in .codex-plugin/plugin.json")
        for k in ("displayName", "shortDescription", "longDescription", "developerName", "category", "capabilities",
                  "websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL", "logo", "composerIcon"):
            if not i.get(k):
                err(f"openai interface: missing {k}")
        if len(i.get("displayName", "")) > 30:
            err("openai displayName over 30 characters")
        if len(i.get("shortDescription", "")) > 30:
            err("openai shortDescription (subtitle) over 30 characters")
        if len(i.get("longDescription", "")) > 4000:
            err("openai longDescription over 4000 characters")
        if i.get("category") and i["category"] not in OPENAI_CATEGORIES:
            err(f"openai category '{i['category']}' not allowed; use one of {sorted(OPENAI_CATEGORIES)}")
        for k in ("websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL"):
            if i.get(k) and not str(i[k]).startswith("https://"):
                err(f"openai {k} must be an https URL")
        texts = [pj.get("description", ""), i.get("shortDescription", ""), i.get("longDescription", ""), *i.get("defaultPrompt", [])]
        if any(OTHER_AI.search(t or "") for t in texts):
            err("openai name/description/prompts mention another AI assistant (review finding)")
        review = (pj.get("extensions", {}).get("com.openai", {}) or {}).get("review", {})
        tc = review.get("test_cases", {})
        pos, neg = tc.get("positive", []), tc.get("negative", [])
        if len(pos) != 5:
            err(f"openai review: exactly 5 positive test cases required, got {len(pos)}")
        for n, c in enumerate(pos, 1):
            for k in ("description", "prompt", "tools_triggered", "expected_behavior"):
                if not c.get(k):
                    err(f"openai positive case {n}: missing {k}")
        if len(neg) < 3:
            err(f"openai review: 3 negative test cases required, got {len(neg)}")
        if not str(review.get("demo_recording_url", "")).startswith("https://"):
            err("openai review: demo_recording_url (https) required for MCP review")
        for bad in ("test_credentials", "reviewer_instructions"):
            if bad in json.dumps(pj):
                err(f"openai package must not contain {bad}; use the portal form")
    if mj:
        for name, s in (mj.get("mcpServers") or {}).items():
            url = s.get("url", "")
            if ".supabase.co" in url:
                err(f"openai .mcp.json {name}: {url} can't pass domain verification; use your own host (Cloudflare Worker)")
            if s.get("headers"):
                err(f"openai .mcp.json {name}: non-empty headers are not allowed")
            auth = (s.get("extensions", {}).get("com.openai", {}) or {}).get("auth", {})
            if not auth.get("type"):
                err(f"openai .mcp.json {name}: declare extensions.com.openai.auth.type")
            elif auth["type"] in ("oauth", "mixed"):
                for k in ("authorizationUrl", "tokenUrl"):
                    if not auth.get(k):
                        err(f"openai .mcp.json {name}: auth.{k} required")
                if (auth.get("client") or {}).get("mode") == "dcr" and not auth.get("registrationUrl"):
                    err(f"openai .mcp.json {name}: auth.registrationUrl required for dcr")


def check_pages(repo: pathlib.Path) -> None:
    for page in ("privacy.html", "terms.html", "support.html", "index.html"):
        if not (repo / "docs" / page).exists():
            err(f"docs/{page} missing (all four are required by the directories)")
    priv = repo / "docs/privacy.html"
    if priv.exists():
        t = priv.read_text().lower()
        if "how long we keep" not in t and "retention" not in t:
            err("privacy.html: add how long data is kept (ChatGPT finding)")
        if "delete" not in t:
            err("privacy.html: explain how to delete data")
        if "children" not in t and "under 13" not in t:
            warn("privacy.html: say whether the service is directed at children")


def check_consistency(repo: pathlib.Path) -> None:
    hosts = set()
    for f in ("plugin/.mcp.json", "openai/.mcp.json"):
        j = load_json(repo / f) if (repo / f).exists() else None
        for s in ((j or {}).get("mcpServers") or {}).values():
            hosts.add(s.get("url"))
    sj = load_json(repo / "server.json") if (repo / "server.json").exists() else None
    for r in (sj or {}).get("remotes", []):
        hosts.add(r.get("url"))
    if len(hosts) > 1:
        warn(f"MCP URL differs between plugin, openai and server.json: {sorted(map(str, hosts))}")
    tests = list((repo / "server/tests").glob("*.ts")) if (repo / "server/tests").exists() else []
    if not any("destructiveHint" in t.read_text() for t in tests):
        warn("no test checks tool annotations (title, readOnlyHint, destructiveHint)")


def check_registry(repo: pathlib.Path) -> None:
    sj = load_json(repo / "server.json")
    if sj and len(sj.get("description", "")) > 100:
        err("server.json: description must be at most 100 characters (MCP Registry rejects longer)")


def check_placeholders(repo: pathlib.Path) -> None:
    skip = {".git", "node_modules", "vendor"}
    for f in repo.rglob("*"):
        if f.is_file() and not (set(f.parts) & skip) and f.suffix in {".md", ".json", ".ts", ".sql", ".toml", ".html", ".js", ".yml", ".yaml", ".css", ".svg"}:
            t = f.read_text(errors="ignore")
            ph = sorted(set(PLACEHOLDER.findall(t)) - {"__init__"})
            if ph:
                err(f"{f.relative_to(repo)}: unfilled {', '.join(ph)}")
            if "DOMAIN:" in t and f.suffix != ".ts":
                warn(f"{f.relative_to(repo)}: still has DOMAIN: notes to rewrite")


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 2
    repo = pathlib.Path(sys.argv[1]).resolve()
    check_claude_plugin(repo)
    check_openai(repo)
    check_pages(repo)
    check_consistency(repo)
    check_registry(repo)
    check_placeholders(repo)
    for w in warnings:
        print(f"WARN  {w}")
    for e in errors:
        print(f"ERROR {e}")
    print(f"\n{len(errors)} errors, {len(warnings)} warnings")
    return 1 if errors or ("--strict" in sys.argv and warnings) else 0


if __name__ == "__main__":
    sys.exit(main())
