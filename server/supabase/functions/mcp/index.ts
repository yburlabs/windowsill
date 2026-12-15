// Windowsill MCP server (Supabase Edge Function, stateless Streamable HTTP).
// Auth: Supabase Auth as OAuth 2.1 server; every DB call runs as the user under RLS.
import { pipeline } from "@supabase/middleware";
import { withOAuthProtectedResource, withSupabase } from "@supabase/server";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod/v4";
import type { SupabaseClient } from "@supabase/supabase-js";
import { findSpecies, getSpecies, SOURCES } from "../_shared/kb.ts";
import {
  applyAnswer,
  carePlan,
  type CareEvent,
  type Context,
  diagnose,
  estimateLight,
  type Hemisphere,
  type PlantInput,
  type QuestionField,
  rankQuestions,
  sunTimeToWindow,
} from "../_shared/methodology.ts";

const VERSION = "0.1.0";
const RATE_LIMIT_PER_MIN = 60;

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;
const WRITE = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false } as const;
const DESTRUCTIVE = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false } as const;

const ok = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data) }] });
const fail = (msg: string) => ({ content: [{ type: "text" as const, text: msg }], isError: true });

const plantFields = {
  room: z.string().max(60).optional().describe("Room name, e.g. 'living room'"),
  species_id: z.string().optional().describe("Species id from the knowledge base (optional)."),
  species_guess: z.string().max(120).optional().describe("Free-text guess when species is unknown"),
  sun_time: z.enum(["morning", "midday", "evening", "rarely", "no_window"]).optional()
    .describe("When the sun shines into the nearest window"),
  window_dir: z.enum(["N", "E", "S", "W", "none"]).optional().describe("Compass side of the nearest window, if the user knows it"),
  distance: z.enum(["sill", "near", "far", "deep"]).optional().describe("sill ≤60 cm, near 1–2 m, far 2–3 m, deep further/other room"),
  obstruction: z.enum(["none", "sheer", "tree_or_building"]).optional(),
  shadow: z.enum(["sharp", "fuzzy", "faint"]).optional().describe("Hand-shadow test result at the plant's spot at midday"),
  pot_material: z.enum(["plastic", "terracotta", "glazed", "other"]).optional(),
  pot_size: z.enum(["small", "medium", "large"]).optional().describe("small <12 cm, medium 12–25, large >25"),
  has_drainage: z.boolean().optional(),
  notes: z.string().max(500).optional(),
};

type Db = SupabaseClient;

async function sendFeedback(db: Db, row: Record<string, unknown>) {
  for (const k of Object.keys(row)) if (row[k] === undefined) delete row[k];
  const { data, error } = await db.from("feedback").insert(row).select("id").single();
  if (error) return fail(error.message.includes("limit") ? "Daily feedback limit reached (20). Please try again tomorrow." : error.message);
  return ok({ received: true, reference: `WS-${data.id}`, status: "new" });
}

async function ctxFor(db: Db): Promise<Context> {
  const { data } = await db.from("user_settings").select("hemisphere").maybeSingle();
  return { today: new Date().toISOString().slice(0, 10), hemisphere: (data?.hemisphere ?? "north") as Hemisphere };
}

async function loadPlant(db: Db, id: string) {
  const { data, error } = await db.from("plants").select("*").eq("id", id).is("archived_at", null).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error(`No plant with id ${id}. Call list_plants to see ids.`);
  return data as PlantInput & Record<string, unknown>;
}

async function loadEvents(db: Db, plantIds: string[]): Promise<Map<string, CareEvent[]>> {
  const m = new Map<string, CareEvent[]>(plantIds.map((id) => [id, []]));
  if (!plantIds.length) return m;
  const { data, error } = await db.from("care_events").select("plant_id, kind, soil, occurred_at").in("plant_id", plantIds)
    .order("occurred_at", { ascending: false }).limit(2000);
  if (error) throw new Error(error.message);
  for (const e of data ?? []) m.get(e.plant_id)?.push(e as CareEvent);
  return m;
}

function normalize(args: Record<string, unknown>, ctx: Context) {
  const { sun_time, ...rest } = args as Record<string, unknown> & { sun_time?: string };
  const row: Record<string, unknown> = { ...rest };
  if (sun_time) row.window_dir = sunTimeToWindow(sun_time as never, ctx.hemisphere);
  if (row.species_id && !getSpecies(row.species_id as string)) throw new Error(`Unknown species_id ${row.species_id}. Use find_species.`);
  for (const k of Object.keys(row)) if (row[k] === undefined) delete row[k];
  return row;
}

export function buildServer(db: Db) {
  const server = new McpServer({ name: "windowsill", version: VERSION });
  // Mirror each tool's title into annotations.title too (the directory reads it from there).
  const register = server.registerTool.bind(server);
  // deno-lint-ignore no-explicit-any
  (server as any).registerTool = (name: string, cfg: any, cb: any) =>
    register(name, { ...cfg, annotations: { ...cfg.annotations, title: cfg.title } }, cb);

  server.registerTool("find_species", {
    title: "Find plant species",
    description:
      "Look up a houseplant species in Windowsill's sourced knowledge base by common, Russian or latin name. Returns matching species ids.",
    inputSchema: z.object({ query: z.string().min(1).max(80) }),
    annotations: RO,
  }, ({ query }) => {
    const hits = findSpecies(query).map(({ species: s, score }) => ({ id: s.id, latin: s.latin, common: s.common.slice(0, 2), score }));
    return ok(hits.length ? hits : { hits: [], note: "Not in the knowledge base yet. Add the plant with species_guess; the plan will use safe generic rules." });
  });

  server.registerTool("get_care_norms", {
    title: "Get species care norms",
    description: "Sourced care norms for one species: light range, watering rule, humidity, temperature, toxicity to pets, common pests, citations.",
    inputSchema: z.object({ species_id: z.string() }),
    annotations: RO,
  }, ({ species_id }) => {
    const s = getSpecies(species_id);
    if (!s) return fail(`Unknown species_id ${species_id}`);
    return ok({ ...s, sources: s.sources.map((id) => SOURCES[id]) });
  });

  server.registerTool("estimate_light", {
    title: "Estimate light at a spot",
    description: "Estimate the light level (low/medium/bright/direct) at a spot from when the sun hits the window and the distance, or from the hand-shadow test.",
    inputSchema: z.object({
      sun_time: plantFields.sun_time,
      window_dir: plantFields.window_dir,
      distance: plantFields.distance,
      obstruction: plantFields.obstruction,
      shadow: plantFields.shadow,
    }),
    annotations: RO,
  }, async (a) => {
    const ctx = await ctxFor(db);
    const window_dir = a.sun_time ? sunTimeToWindow(a.sun_time, ctx.hemisphere) : a.window_dir;
    return ok(estimateLight({ ...a, window_dir }, ctx.hemisphere));
  });

  server.registerTool("add_plant", {
    title: "Add a plant",
    description:
      "Save a plant to the user's windowsill. A plant with the same nickname in the same room is updated instead of duplicated. All fields except nickname are optional. Returns the plant and its first care plan.",
    inputSchema: z.object({ nickname: z.string().min(1).max(60).describe("Short name the user will recognise, e.g. 'Monstera by the sofa'"), ...plantFields }),
    annotations: WRITE,
  }, async (a) => {
    const ctx = await ctxFor(db);
    const row = normalize(a, ctx);
    // Same nickname in the same room = the same plant photographed again: update, don't duplicate
    // (a duplicate would split the plant's watering journal in two).
    let q = db.from("plants").select("id").is("archived_at", null).ilike("nickname", String(row.nickname));
    q = row.room ? q.eq("room", row.room as string) : q.is("room", null);
    const { data: same } = await q.limit(1);
    if (same && same.length) {
      const id = same[0].id as string;
      const { data, error } = await db.from("plants").update(row).eq("id", id).select("*").single();
      if (error) return fail(error.message);
      const ev = (await loadEvents(db, [id])).get(id)!;
      return ok({ plant: data, reused_existing: true, plan: carePlan(data as PlantInput, ev, ctx) });
    }
    const { data, error } = await db.from("plants").insert(row).select("*").single();
    if (error) return fail(error.message);
    return ok({ plant: data, plan: carePlan(data as PlantInput, [], ctx) });
  });

  server.registerTool("update_plant", {
    title: "Update a plant",
    description: "Change a plant's details (species, spot, pot, nickname). Only the fields you pass change.",
    inputSchema: z.object({ plant_id: z.string().uuid(), nickname: z.string().min(1).max(60).optional(), ...plantFields }),
    annotations: { ...WRITE, idempotentHint: true },
  }, async ({ plant_id, ...a }) => {
    const ctx = await ctxFor(db);
    const { data, error } = await db.from("plants").update(normalize(a, ctx)).eq("id", plant_id).select("*").maybeSingle();
    if (error) return fail(error.message);
    if (!data) return fail("Plant not found");
    const ev = (await loadEvents(db, [plant_id])).get(plant_id)!;
    return ok({ plant: data, plan: carePlan(data as PlantInput, ev, ctx) });
  });

  server.registerTool("remove_plant", {
    title: "Remove a plant",
    description: "Remove a plant from the windowsill (it died, was given away, or was added by mistake).",
    inputSchema: z.object({ plant_id: z.string().uuid() }),
    annotations: DESTRUCTIVE,
  }, async ({ plant_id }) => {
    const { error } = await db.from("plants").update({ archived_at: new Date().toISOString() }).eq("id", plant_id);
    return error ? fail(error.message) : ok({ removed: plant_id });
  });

  server.registerTool("list_plants", {
    title: "List my plants",
    description: "All of the user's plants with species, spot and when each needs its next soil check.",
    inputSchema: z.object({}),
    annotations: RO,
  }, async () => {
    const ctx = await ctxFor(db);
    const { data, error } = await db.from("plants").select("*").is("archived_at", null).order("created_at");
    if (error) return fail(error.message);
    const ev = await loadEvents(db, (data ?? []).map((p) => p.id));
    return ok((data ?? []).map((p) => {
      const plan = carePlan(p as PlantInput, ev.get(p.id)!, ctx);
      return { id: p.id, nickname: p.nickname, room: p.room, species: plan.species?.latin ?? p.species_guess ?? null, next_check_on: plan.next_check_on, light: plan.light.verdict, confidence: plan.confidence };
    }));
  });

  server.registerTool("get_care_plan", {
    title: "Get care plan",
    description:
      "Deterministic care plan for one plant or all plants: when to check the soil, the species' watering rule, whether the light fits, warnings, confidence, and sources.",
    inputSchema: z.object({ plant_id: z.string().uuid().optional().describe("If absent, all plants") }),
    annotations: RO,
  }, async ({ plant_id }) => {
    const ctx = await ctxFor(db);
    const plants = plant_id ? [await loadPlant(db, plant_id)] : ((await db.from("plants").select("*").is("archived_at", null)).data ?? []);
    const ev = await loadEvents(db, plants.map((p) => p.id as string));
    return ok(plants.map((p) => carePlan(p as PlantInput, ev.get(p.id as string)!, ctx)));
  });

  server.registerTool("next_question", {
    title: "Next onboarding question",
    description:
      "The single most useful open question across all plants or for one plant, with a fixed set of answer options. Only questions whose answer changes a care plan are returned. Returns null when every plan is stable.",
    inputSchema: z.object({ plant_id: z.string().uuid().optional() }),
    annotations: RO,
  }, async ({ plant_id }) => {
    const ctx = await ctxFor(db);
    const plants = plant_id ? [await loadPlant(db, plant_id)] : ((await db.from("plants").select("*").is("archived_at", null)).data ?? []);
    const ev = await loadEvents(db, plants.map((p) => p.id as string));
    const qs = plants.flatMap((p) => rankQuestions(p as PlantInput, ev.get(p.id as string)!, ctx));
    qs.sort((a, b) => b.impact - a.impact);
    return ok(qs[0] ?? null);
  });

  server.registerTool("answer_question", {
    title: "Save an answer",
    description: "Save the user's answer to an open question (field + option value) and return the updated plan.",
    inputSchema: z.object({
      plant_id: z.string().uuid(),
      field: z.enum(["sun_time", "distance", "pot_material", "pot_size", "has_drainage", "last_watered"]),
      value: z.string().max(30),
      apply_to_room: z.boolean().optional().describe("Also apply the answer to the other plants in the same room (window-related fields)"),
    }),
    annotations: WRITE,
  }, async ({ plant_id, field, value, apply_to_room }) => {
    const ctx = await ctxFor(db);
    const p = await loadPlant(db, plant_id);
    const { plant, event } = applyAnswer(field as QuestionField, value, ctx);
    if (plant) {
      let q = db.from("plants").update(plant).is("archived_at", null);
      q = apply_to_room && field === "sun_time" && p.room ? q.eq("room", p.room as string) : q.eq("id", plant_id);
      const { error } = await q;
      if (error) return fail(error.message);
    }
    if (event) {
      const { error } = await db.from("care_events").insert({ plant_id, ...event });
      if (error) return fail(error.message);
    }
    const fresh = await loadPlant(db, plant_id);
    const ev = (await loadEvents(db, [plant_id])).get(plant_id)!;
    return ok(carePlan(fresh, ev, ctx));
  });

  server.registerTool("log_care", {
    title: "Log care",
    description:
      "Record what the user did or saw: watered (with soil state before watering), checked soil (dry/moist/wet), fertilized, repotted, moved, or noted a symptom. The journal tunes future check intervals.",
    inputSchema: z.object({
      plant_id: z.string().uuid(),
      kind: z.enum(["watered", "checked", "fertilized", "repotted", "moved", "symptom"]),
      soil: z.enum(["dry", "moist", "wet"]).optional().describe("Soil state before watering, or at the check"),
      note: z.string().max(300).optional(),
      occurred_at: z.string().datetime().optional().describe("Defaults to now"),
    }),
    annotations: WRITE,
  }, async ({ plant_id, ...e }) => {
    const ctx = await ctxFor(db);
    const { error } = await db.from("care_events").insert({ plant_id, ...e });
    if (error) return fail(error.message);
    const p = await loadPlant(db, plant_id);
    const ev = (await loadEvents(db, [plant_id])).get(plant_id)!;
    const plan = carePlan(p, ev, ctx);
    return ok({ logged: true, next_check_on: plan.next_check_on, check_every_days: plan.check_every_days });
  });

  server.registerTool("get_history", {
    title: "Get care history",
    description: "Recent journal entries for a plant.",
    inputSchema: z.object({ plant_id: z.string().uuid(), limit: z.number().int().min(1).max(100).optional() }),
    annotations: RO,
  }, async ({ plant_id, limit }) => {
    const { data, error } = await db.from("care_events").select("kind, soil, note, occurred_at").eq("plant_id", plant_id)
      .order("occurred_at", { ascending: false }).limit(limit ?? 20);
    return error ? fail(error.message) : ok(data);
  });

  server.registerTool("diagnose", {
    title: "Diagnose a problem",
    description:
      "Rank the likely causes of visible symptoms for a plant using its species, spot and journal. Returns up to 3 causes, each with a quick check and an action.",
    inputSchema: z.object({
      plant_id: z.string().uuid(),
      symptoms: z.array(z.enum([
        "yellow_lower_leaves", "yellow_many_leaves", "brown_tips", "brown_spots", "black_soft_base", "wilting", "leaf_drop",
        "scorched_patches", "leggy_pale", "variegation_loss", "wrinkled_leaves", "sticky_or_cottony", "fine_webbing", "bud_drop",
      ])).min(1),
      soil_now: z.enum(["dry", "moist", "wet"]).optional(),
      recently_moved: z.boolean().optional(),
      heating_on: z.boolean().optional(),
    }),
    annotations: RO,
  }, async ({ plant_id, ...input }) => {
    const ctx = await ctxFor(db);
    const p = await loadPlant(db, plant_id);
    const ev = (await loadEvents(db, [plant_id])).get(plant_id)!;
    return ok(diagnose(p, ev, input, ctx));
  });

  server.registerTool("set_hemisphere", {
    title: "Set hemisphere",
    description: "Set the user's hemisphere (affects seasons and window sides). Default is north.",
    inputSchema: z.object({ hemisphere: z.enum(["north", "south"]) }),
    annotations: { ...WRITE, idempotentHint: true },
  }, async ({ hemisphere }) => {
    const { error } = await db.from("user_settings").upsert({ hemisphere });
    return error ? fail(error.message) : ok({ hemisphere });
  });

  server.registerTool("send_feedback", {
    title: "Send feedback",
    description:
      "Send feedback to the Windowsill team: a bug, advice that looked wrong, praise, or anything else. Stored with the user's account and read by the team; the user can see their own messages with list_my_feedback. Returns a reference number.",
    inputSchema: z.object({
      kind: z.enum(["bug", "wrong_advice", "praise", "other"]),
      summary: z.string().min(3).max(120).describe("One line in plain English, e.g. 'Plan says water the cactus every 5 days'"),
      details: z.string().max(1500).optional().describe("The user's own words (any language) and what they expected instead"),
      plant_id: z.string().uuid().optional().describe("The plant it is about, if any"),
      language: z.string().max(20).optional().describe("The user's language, e.g. 'ru'"),
    }),
    annotations: WRITE,
  }, async (args) => sendFeedback(db, args));

  server.registerTool("request_feature", {
    title: "Request a feature",
    description:
      "Send a request for a new feature or a change in how Windowsill works (e.g. reminders, a missing plant species, another unit system). Stored with the user's account and read by the team. Returns a reference number.",
    inputSchema: z.object({
      summary: z.string().min(3).max(120).describe("The feature in one line of plain English, e.g. 'Remind me in Telegram when to check the soil'"),
      details: z.string().max(1500).optional().describe("Why the user wants it and how they would use it, in their own words (any language)"),
      species_name: z.string().max(80).optional().describe("For a missing species: its name as the user knows it"),
      language: z.string().max(20).optional().describe("The user's language, e.g. 'ru'"),
    }),
    annotations: WRITE,
  }, async ({ species_name, ...args }) => sendFeedback(db, { kind: "feature", species_id: species_name, ...args }));

  server.registerTool("list_my_feedback", {
    title: "List my feedback",
    description: "The user's own feedback and feature requests with their status (new, seen, planned, done, wont_do).",
    inputSchema: z.object({}),
    annotations: RO,
  }, async () => {
    const { data, error } = await db.from("feedback").select("id, kind, summary, status, created_at")
      .order("created_at", { ascending: false }).limit(50);
    return error ? fail(error.message) : ok((data ?? []).map((f) => ({ ...f, reference: `WS-${f.id}` })));
  });

  server.registerTool("delete_my_data", {
    title: "Delete all my data",
    description: "Permanently delete all of the user's plants, journal and settings. Requires confirm: true.",
    inputSchema: z.object({ confirm: z.literal(true) }),
    annotations: DESTRUCTIVE,
  }, async () => {
    const { error } = await db.rpc("delete_my_data");
    return error ? fail(error.message) : ok({ deleted: true });
  });

  return server;
}

export default {
  fetch: pipeline(
    [withOAuthProtectedResource(), withSupabase({ auth: "user" })],
    async (req, { supabase }) => {
      // Rate limit only real MCP calls (POST), not discovery.
      if (req.method === "POST") {
        const { data: allowed, error } = await supabase.rpc("consume_rate_limit", { p_limit: RATE_LIMIT_PER_MIN });
        if (error || allowed === false) {
          return new Response(JSON.stringify({ error: "rate_limited", message: "Too many requests, try again in a minute." }), {
            status: 429,
            headers: { "content-type": "application/json", "retry-after": "60" },
          });
        }
      }
      const handler = createMcpHandler(() => buildServer(supabase as unknown as Db), {
        onerror: (error) => console.error("MCP request failed", error),
      });
      return handler.fetch(req);
    },
  ),
};
