// Protocol smoke test: tools/list + a read-only tool call through the real MCP handler, no database.
import { deepStrictEqual as assertEquals, ok as assert } from "node:assert/strict";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { buildServer } from "../supabase/functions/mcp/index.ts";

const fakeDb = { from: () => ({ select: () => ({ maybeSingle: () => Promise.resolve({ data: null }) }) }) } as never;
const handler = createMcpHandler(() => buildServer(fakeDb));

async function rpc(method: string, params: unknown, id = 1) {
  const res = await handler.fetch(new Request("http://localhost/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" },
    body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
  }));
  const text = await res.text();
  const line = text.split("\n").find((l) => l.startsWith("data:"));
  return JSON.parse(line ? line.slice(5) : text);
}

Deno.test("every tool has a title and read-only/destructive annotations", async () => {
  const r = await rpc("tools/list", {});
  const tools = r.result.tools as { name: string; title?: string; annotations?: Record<string, boolean | string> }[];
  assert(tools.length >= 18, `tools: ${tools.length}`);
  for (const t of tools) {
    assert(t.title, `${t.name} title`);
    assertEquals(t.annotations?.title, t.title, `${t.name} annotations.title`);
    assert(typeof t.annotations?.readOnlyHint === "boolean", `${t.name} readOnlyHint`);
    assert(typeof t.annotations?.destructiveHint === "boolean", `${t.name} destructiveHint`);
  }
  const destructive = tools.filter((t) => t.annotations?.destructiveHint).map((t) => t.name).sort();
  assertEquals(destructive, ["delete_my_data", "remove_plant"]);
});

Deno.test("find_species works end-to-end", async () => {
  const r = await rpc("tools/call", { name: "find_species", arguments: { query: "монстера" } }, 2);
  const hits = JSON.parse(r.result.content[0].text);
  assertEquals(hits[0].id, "monstera-deliciosa");
});

Deno.test("estimate_light works end-to-end", async () => {
  const r = await rpc("tools/call", { name: "estimate_light", arguments: { sun_time: "midday", distance: "sill" } }, 3);
  assertEquals(JSON.parse(r.result.content[0].text).level, "direct");
});
