import { deepStrictEqual as assertEquals, ok as assert } from "node:assert/strict";
import { findSpecies, getSpecies, SOURCES, SPECIES } from "../supabase/functions/_shared/kb.ts";
import {
  applyAnswer,
  carePlan,
  diagnose,
  estimateLight,
  journalInterval,
  type PlantInput,
  rankQuestions,
  season,
  sunTimeToWindow,
} from "../supabase/functions/_shared/methodology.ts";

const summer = { today: "2026-07-01" };
const winter = { today: "2026-12-14" };
const base: PlantInput = { id: "p1", nickname: "Monty", species_id: "monstera-deliciosa" };

Deno.test("every species cites resolvable sources and has consistent light bounds", () => {
  const order = ["low", "medium", "bright", "direct"];
  for (const s of SPECIES) {
    assert(s.sources.length > 0, s.id);
    for (const id of s.sources) assert(SOURCES[id], `${s.id}: missing source ${id}`);
    const [mn, b, mx] = [s.light.min, s.light.best, s.light.max].map((l) => order.indexOf(l));
    assert(mn <= b && b <= mx, `${s.id}: light min<=best<=max`);
    assert(s.ru.length > 0, `${s.id}: needs a Russian name`);
  }
  assertEquals(new Set(SPECIES.map((s) => s.id)).size, SPECIES.length);
});

Deno.test("findSpecies matches Russian, English and latin names", () => {
  assertEquals(findSpecies("сансевиерия")[0].species.id, "dracaena-trifasciata");
  assertEquals(findSpecies("Snake plant")[0].species.id, "dracaena-trifasciata");
  assertEquals(findSpecies("Женское счастье")[0].species.id, "spathiphyllum");
  assertEquals(findSpecies("zz")[0].species.id, "zamioculcas-zamiifolia");
  assertEquals(findSpecies("Монстера")[0].species.id, "monstera-deliciosa");
  assertEquals(findSpecies("").length, 0);
});

Deno.test("sun time maps to compass side, flipped in southern hemisphere", () => {
  assertEquals(sunTimeToWindow("morning"), "E");
  assertEquals(sunTimeToWindow("midday"), "S");
  assertEquals(sunTimeToWindow("midday", "south"), "N");
  assertEquals(sunTimeToWindow("rarely"), "N");
});

Deno.test("light estimate follows the window table, obstruction and shadow test", () => {
  assertEquals(estimateLight({ window_dir: "S", distance: "sill" }).level, "direct");
  assertEquals(estimateLight({ window_dir: "N", distance: "near" }).level, "low");
  assertEquals(estimateLight({ window_dir: "E", distance: "sill", obstruction: "sheer" }).level, "medium");
  assertEquals(estimateLight({ window_dir: "N", distance: "far", shadow: "sharp" }).level, "bright");
  assertEquals(estimateLight({ window_dir: "E" }).level, null);
});

Deno.test("seasons", () => {
  assertEquals(season("2026-12-14"), "winter");
  assertEquals(season("2026-07-01"), "growing");
  assertEquals(season("2026-07-01", "south"), "winter");
  assertEquals(season("2026-10-05"), "shoulder");
});

Deno.test("plan is deterministic", () => {
  const p = { ...base, window_dir: "E", distance: "near", pot_material: "plastic", pot_size: "medium" } as PlantInput;
  assertEquals(carePlan(p, [], summer), carePlan(p, [], summer));
});

Deno.test("unknown species → needs_species and the first question asks for it", () => {
  const p: PlantInput = { id: "x", nickname: "?" };
  const plan = carePlan(p, [], summer);
  assertEquals(plan.status, "needs_species");
  assertEquals(plan.confidence, "low");
  assertEquals(plan.next_check_on, "2026-07-01"); // generic weekly check, still gives a date
  assertEquals(rankQuestions(p, [], summer)[0].field, "species");
});

Deno.test("unknown species after a watering: next check a week later", () => {
  const plan = carePlan({ id: "x", nickname: "?" }, [{ kind: "watered", occurred_at: "2026-06-29T10:00:00Z" }], summer);
  assertEquals(plan.next_check_on, "2026-07-06");
});

Deno.test("snake plant in winter is checked about monthly (source: every 1–2 months)", () => {
  const p: PlantInput = { id: "s", nickname: "Snake", species_id: "dracaena-trifasciata", window_dir: "E", distance: "near", pot_material: "plastic", pot_size: "medium" };
  const plan = carePlan(p, [], winter);
  assert(plan.check_every_days! >= 28 && plan.check_every_days! <= 45, String(plan.check_every_days));
  const summerPlan = carePlan(p, [], summer);
  assert(summerPlan.check_every_days! >= 10 && summerPlan.check_every_days! <= 16, String(summerPlan.check_every_days));
});

Deno.test("ZZ plant: ~twice a month in summer, ~monthly in winter (NC State)", () => {
  const p: PlantInput = { id: "z", nickname: "ZZ", species_id: "zamioculcas-zamiifolia", window_dir: "E", distance: "near", pot_material: "plastic", pot_size: "medium" };
  assert(Math.abs(carePlan(p, [], summer).check_every_days! - 14) <= 3);
  assert(Math.abs(carePlan(p, [], winter).check_every_days! - 30) <= 5);
});

Deno.test("terracotta and small pots shorten the interval; low light lengthens it", () => {
  const ref = carePlan({ ...base, window_dir: "E", distance: "near", pot_material: "plastic", pot_size: "medium" }, [], summer).check_every_days!;
  const clay = carePlan({ ...base, window_dir: "E", distance: "near", pot_material: "terracotta", pot_size: "small" }, [], summer).check_every_days!;
  const dark = carePlan({ ...base, window_dir: "N", distance: "far", pot_material: "plastic", pot_size: "medium" }, [], summer).check_every_days!;
  assert(clay < ref && ref < dark, `${clay} < ${ref} < ${dark}`);
});

Deno.test("light verdict: monstera far from a north window is too dark", () => {
  const plan = carePlan({ ...base, window_dir: "N", distance: "far" }, [], summer);
  assertEquals(plan.light.verdict, "too_dark");
  assert(plan.light.advice);
});

Deno.test("light verdict: peace lily on a south sill is too bright", () => {
  const plan = carePlan({ id: "l", nickname: "Lily", species_id: "spathiphyllum", window_dir: "S", distance: "sill" }, [], summer);
  assertEquals(plan.light.verdict, "too_bright");
});

Deno.test("journal: two dry-soil waterings 10 days apart blend with the model", () => {
  const p = { ...base, window_dir: "E", distance: "near", pot_material: "plastic", pot_size: "medium" } as PlantInput;
  const events = [
    { kind: "watered" as const, occurred_at: "2026-06-01T09:00:00Z" },
    { kind: "watered" as const, soil: "dry" as const, occurred_at: "2026-06-11T09:00:00Z" },
    { kind: "watered" as const, soil: "dry" as const, occurred_at: "2026-06-21T09:00:00Z" },
  ];
  assertEquals(journalInterval(events), { days: 10, observations: 2 });
  const model = carePlan(p, [], summer).check_every_days!;
  const plan = carePlan(p, events, summer);
  assertEquals(plan.check_every_days, Math.round((model + 10) / 2));
  assert(plan.heuristic.some((h) => h.includes("journal")));
});

Deno.test("next check: after last watering; a later wet check pushes it out; never in the past", () => {
  const p = { ...base, window_dir: "E", distance: "near", pot_material: "plastic", pot_size: "medium" } as PlantInput;
  const days = carePlan(p, [], summer).check_every_days!;
  const plan = carePlan(p, [{ kind: "watered", occurred_at: "2026-06-30T09:00:00Z" }], summer);
  assertEquals(plan.next_check_on, new Date(Date.parse("2026-06-30") + days * 864e5).toISOString().slice(0, 10));
  const old = carePlan(p, [{ kind: "watered", occurred_at: "2026-01-01T09:00:00Z" }], summer);
  assertEquals(old.next_check_on, "2026-07-01");
  const none = carePlan(p, [], summer);
  assertEquals(none.next_check_on, "2026-07-01");
});

Deno.test("no drainage is a plan warning; pet toxicity is not (shown only when asked)", () => {
  const plan = carePlan({ id: "d", nickname: "Dief", species_id: "dieffenbachia-seguine", has_drainage: false }, [], summer);
  assert(plan.warnings.some((w) => w.includes("drainage")));
  assert(!plan.warnings.some((w) => /toxic|fatal|pet/i.test(w)), JSON.stringify(plan.warnings));
});

Deno.test("confidence grows with known inputs", () => {
  assertEquals(carePlan(base, [], summer).confidence, "low");
  assertEquals(carePlan({ ...base, window_dir: "E", distance: "near" }, [], summer).confidence, "medium");
  assertEquals(carePlan({ ...base, window_dir: "E", distance: "near", pot_material: "plastic", pot_size: "small" }, [], summer).confidence, "high");
});

Deno.test("questions: light first when unknown; nothing left when the plan is complete", () => {
  const qs = rankQuestions(base, [], summer);
  assert(["sun_time", "distance"].includes(qs[0].field), qs[0].field);
  assert(qs.every((q) => q.options.length >= 2));
  const full: PlantInput = { ...base, window_dir: "E", distance: "near", pot_material: "plastic", pot_size: "medium", has_drainage: true };
  assertEquals(rankQuestions(full, [{ kind: "watered", occurred_at: "2026-06-28T09:00:00Z" }], summer), []);
});

Deno.test("applyAnswer maps buttons to fields and events", () => {
  assertEquals(applyAnswer("sun_time", "evening", summer).plant, { window_dir: "W" });
  assertEquals(applyAnswer("has_drainage", "no", summer).plant, { has_drainage: false });
  assertEquals(applyAnswer("last_watered", "few_days", summer).event?.occurred_at, "2026-06-28T09:00:00Z");
  assertEquals(applyAnswer("last_watered", "unknown", summer), {});
});

Deno.test("diagnose: yellow leaves + wet soil + no drainage → root rot first", () => {
  const d = diagnose({ ...base, has_drainage: false }, [], { symptoms: ["yellow_many_leaves", "wilting"], soil_now: "wet" }, summer);
  assertEquals(d.causes[0].cause, "overwatering_root_rot");
  assert(!d.causes.some((c) => c.cause === "underwatering"));
});

Deno.test("diagnose: wilting + dry soil → underwatering", () => {
  const d = diagnose({ id: "l", nickname: "Lily", species_id: "spathiphyllum" }, [], { symptoms: ["wilting"], soil_now: "dry" }, summer);
  assertEquals(d.causes[0].cause, "underwatering");
});

Deno.test("diagnose: spider plant brown tips → tap water salts ranks high", () => {
  const d = diagnose({ id: "c", nickname: "Spidey", species_id: "chlorophytum-comosum" }, [], { symptoms: ["brown_tips"] }, summer);
  assertEquals(d.causes[0].cause, "tap_water_salts");
});

Deno.test("diagnose: rubber plant lower yellow leaf → normal ageing considered", () => {
  const d = diagnose({ id: "f", nickname: "Rubber", species_id: "ficus-elastica" }, [], { symptoms: ["yellow_lower_leaves"], soil_now: "dry" }, summer);
  assertEquals(d.causes[0].cause, "normal_aging");
});

Deno.test("diagnose: pests are unambiguous", () => {
  assertEquals(diagnose(base, [], { symptoms: ["fine_webbing"] }, summer).causes[0].cause, "spider_mites");
  assertEquals(diagnose(base, [], { symptoms: ["sticky_or_cottony"] }, summer).causes[0].cause, "mealybugs_or_scale");
});

Deno.test("new species are findable by Russian and English names", () => {
  assertEquals(findSpecies("декабрист")[0].species.id, "schlumbergera-truncata");
  assertEquals(findSpecies("калатея")[0].species.id, "goeppertia-makoyana");
  assertEquals(findSpecies("фикус бенджамина")[0].species.id, "ficus-benjamina");
  assertEquals(findSpecies("weeping fig")[0].species.id, "ficus-benjamina");
  assertEquals(findSpecies("мужское счастье")[0].species.id, "anthurium-andraeanum");
  assertEquals(findSpecies("areca palm")[0].species.id, "dypsis-lutescens");
  assert(SPECIES.length >= 32);
});

Deno.test("diagnose: weeping fig dropping leaves after a move → change first", () => {
  const d = diagnose({ id: "b", nickname: "Benji", species_id: "ficus-benjamina" }, [{ kind: "moved", occurred_at: "2026-06-25T09:00:00Z" }], { symptoms: ["leaf_drop"] }, summer);
  assertEquals(d.causes[0].cause, "environment_change");
});

Deno.test("a wet soil check with no watering logged pushes the next check out", () => {
  const p: PlantInput = { id: "s", nickname: "Snake", species_id: "dracaena-trifasciata", window_dir: "E", distance: "near", pot_material: "plastic", pot_size: "medium" };
  const plan = carePlan(p, [{ kind: "checked", soil: "wet", occurred_at: "2026-12-14T09:00:00Z" }], winter);
  assert(plan.next_check_on! > "2026-12-14", String(plan.next_check_on));
});

Deno.test("extended knowledge base (NC State) loads with valid enums and no duplicate ids", () => {
  assert(SPECIES.length >= 120, `expected 120+ species, got ${SPECIES.length}`);
  const ids = new Set<string>();
  const rules = ["keep_moist", "top_third_dry", "top_inch_dry", "dry_between", "fully_dry", "orchid_bark"];
  for (const s of SPECIES) {
    assert(!ids.has(s.id), `duplicate id ${s.id}`);
    ids.add(s.id);
    assert(rules.includes(s.water.rule), `${s.id} rule`);
    assert(["none", "some", "strong"].includes(s.water.winter), `${s.id} winter`);
    assert(["none", "low", "medium", "high", "unknown"].includes(s.toxicity.pets), `${s.id} tox`);
    assert(s.ru.length > 0 && s.common.length > 0, `${s.id} names`);
    // every species must produce a plan without throwing
    carePlan({ id: "x", nickname: "x", species_id: s.id }, [], summer);
  }
});

Deno.test("Russian everyday names find the extended species", () => {
  for (const [q, id] of [["маранта", "maranta-leuconeura"], ["литопс", "lithops"], ["венерина мухоловка", "dionaea-muscipula"], ["кротон", "codiaeum-variegatum"], ["плющ", "hedera-helix"]]) {
    assertEquals(findSpecies(q)[0]?.species.id, id, q);
  }
});

Deno.test("unknown pet toxicity is never presented as safe in the norms", () => {
  const s = getSpecies("adiantum-raddianum")!;
  assertEquals(s.toxicity.pets, "unknown");
});
