// Windowsill care methodology — a pure, deterministic function of
// (species norms from kb.ts) × (plant conditions) × (care journal) × (date).
// Same inputs → same plan. No randomness, no network, no model calls.
//
// Principle (UMD Extension): plants should not be watered on a schedule.
// So the plan gives a CHECK interval plus the species' dryness rule, not "water every N days".
// Check intervals and multipliers below are HEURISTIC starting points (marked as such
// in the output) and are corrected by the user's own journal.

import { type DryRule, getSpecies, LIGHT_ORDER, type Light, SOURCES, type Species } from "./kb.ts";

export type WindowDir = "N" | "E" | "S" | "W" | "none";
export type SunTime = "morning" | "midday" | "evening" | "rarely" | "no_window";
export type Distance = "sill" | "near" | "far" | "deep";
export type Obstruction = "none" | "sheer" | "tree_or_building";
export type Shadow = "sharp" | "fuzzy" | "faint";
export type PotMaterial = "plastic" | "terracotta" | "glazed" | "other";
export type PotSize = "small" | "medium" | "large";
export type Hemisphere = "north" | "south";
export type Soil = "dry" | "moist" | "wet";

export interface PlantInput {
  id: string;
  nickname: string;
  species_id?: string | null;
  window_dir?: WindowDir | null;
  distance?: Distance | null;
  obstruction?: Obstruction | null;
  shadow?: Shadow | null;
  pot_material?: PotMaterial | null;
  pot_size?: PotSize | null;
  has_drainage?: boolean | null;
}

export type CareKind = "watered" | "checked" | "fertilized" | "repotted" | "moved" | "symptom";
export interface CareEvent {
  kind: CareKind;
  soil?: Soil | null;
  occurred_at: string; // ISO
}

export interface Context {
  today: string; // YYYY-MM-DD
  hemisphere?: Hemisphere;
}

// ---------- Light ----------

/** "When does sun shine into this window?" → compass side (northern hemisphere default). */
export function sunTimeToWindow(t: SunTime, hemisphere: Hemisphere = "north"): WindowDir {
  const m: Record<SunTime, WindowDir> = { morning: "E", midday: "S", evening: "W", rarely: "N", no_window: "none" };
  const d = m[t];
  if (hemisphere === "south" && (d === "S" || d === "N")) return d === "S" ? "N" : "S";
  return d;
}

// Illinois Extension: south window in front ≈ direct; east/west in front and south up to ~1.5 m ≈ bright;
// north window a few feet away ≈ low. Costa Farms distance bands refine the rest.
const LIGHT_TABLE: Record<Exclude<WindowDir, "none">, Record<Distance, Light>> = {
  S: { sill: "direct", near: "bright", far: "medium", deep: "low" },
  E: { sill: "bright", near: "medium", far: "low", deep: "low" },
  W: { sill: "bright", near: "medium", far: "low", deep: "low" },
  N: { sill: "medium", near: "low", far: "low", deep: "low" },
};

const down = (l: Light): Light => LIGHT_ORDER[Math.max(0, LIGHT_ORDER.indexOf(l) - 1)];

export interface LightEstimate {
  level: Light | null;
  method: "shadow_test" | "window_table" | "unknown";
  sources: string[];
  notes: string[];
}

export function estimateLight(p: Pick<PlantInput, "window_dir" | "distance" | "obstruction" | "shadow">, hemisphere: Hemisphere = "north"): LightEstimate {
  const notes: string[] = [];
  if (p.shadow) {
    const lvl: Light = p.shadow === "sharp" ? "bright" : p.shadow === "fuzzy" ? "medium" : "low";
    return { level: lvl, method: "shadow_test", sources: ["costa:distance"], notes: ["Measured by the hand-shadow test at the plant's spot."] };
  }
  if (p.window_dir === "none") return { level: "low", method: "window_table", sources: ["illinois:light"], notes: ["No window in the room."] };
  if (!p.window_dir || !p.distance) return { level: null, method: "unknown", sources: [], notes };
  let dir = p.window_dir;
  if (hemisphere === "south" && (dir === "N" || dir === "S")) dir = dir === "N" ? "S" : "N";
  let lvl = LIGHT_TABLE[dir][p.distance];
  if (p.obstruction && p.obstruction !== "none") {
    lvl = down(lvl);
    notes.push(p.obstruction === "sheer" ? "Sheer curtain lowers light one step." : "Tree or building outside lowers light one step.");
  }
  if (dir === "W" && p.distance === "sill") notes.push("West sill gets hot afternoon sun.");
  return { level: lvl, method: "window_table", sources: ["illinois:light"], notes };
}

export type LightVerdict = "ideal" | "ok" | "too_dark" | "too_bright" | "unknown";

export function lightVerdict(sp: Species, lvl: Light | null): LightVerdict {
  if (!lvl) return "unknown";
  const i = LIGHT_ORDER.indexOf(lvl);
  if (i < LIGHT_ORDER.indexOf(sp.light.min)) return "too_dark";
  if (i > LIGHT_ORDER.indexOf(sp.light.max)) return "too_bright";
  return lvl === sp.light.best ? "ideal" : "ok";
}

// ---------- Watering (heuristics) ----------

/** HEURISTIC: days between soil checks at reference conditions (medium light, plastic pot 12–25 cm, growing season). */
export const BASE_CHECK_DAYS: Record<DryRule, number> = {
  keep_moist: 3,
  top_third_dry: 5,
  top_inch_dry: 6,
  dry_between: 7,
  orchid_bark: 7,
  fully_dry: 12,
};
/** HEURISTIC multipliers (>1 = soil dries slower = check less often). */
/** HEURISTIC: check interval for a plant whose species we do not know yet. */
export const GENERIC_CHECK_DAYS = 7;
export const LIGHT_MULT: Record<Light, number> = { low: 1.4, medium: 1, bright: 0.85, direct: 0.7 };
export const POT_MATERIAL_MULT: Record<PotMaterial, number> = { plastic: 1, glazed: 1, other: 1, terracotta: 0.8 };
export const POT_SIZE_MULT: Record<PotSize, number> = { small: 0.8, medium: 1, large: 1.3 };
export const WINTER_MULT = { none: 1, some: 1.5, strong: 2.5 } as const;

export const WATER_WHEN: Record<DryRule, string> = {
  keep_moist: "Keep the soil evenly moist but never soggy; water as soon as the surface starts to feel dry.",
  top_third_dry: "Water when the top quarter to third of the soil is dry.",
  top_inch_dry: "Water when the top 2.5 cm (one finger joint) of soil is dry.",
  dry_between: "Let the soil dry out between waterings (dry about 5 cm down), then water thoroughly.",
  fully_dry: "Water only when the soil is dry all the way through — the pot feels noticeably light.",
  orchid_bark: "In the morning, about weekly, when the bark is nearly dry: soak with tepid water and let it drain completely.",
};
export const HOW_TO_WATER =
  "Water until it drains freely from the bottom, then empty the saucer — never let the pot sit in water.";

export type Season = "winter" | "shoulder" | "growing";
export function season(today: string, hemisphere: Hemisphere = "north"): Season {
  let m = Number(today.slice(5, 7));
  if (hemisphere === "south") m = ((m + 5) % 12) + 1;
  if (m === 11 || m === 12 || m === 1 || m === 2) return "winter";
  if (m === 3 || m === 10) return "shoulder";
  return "growing";
}

export function modelInterval(sp: Species, p: PlantInput, lvl: Light | null, ctx: Context): { days: number; factors: string[] } {
  const factors: string[] = [];
  let d = BASE_CHECK_DAYS[sp.water.rule];
  const lm = LIGHT_MULT[lvl ?? "medium"];
  if (lm !== 1) factors.push(`${lvl} light ×${lm}`);
  d *= lm;
  if (p.pot_material && POT_MATERIAL_MULT[p.pot_material] !== 1) {
    d *= POT_MATERIAL_MULT[p.pot_material];
    factors.push(`${p.pot_material} pot ×${POT_MATERIAL_MULT[p.pot_material]}`);
  }
  if (p.pot_size && POT_SIZE_MULT[p.pot_size] !== 1) {
    d *= POT_SIZE_MULT[p.pot_size];
    factors.push(`${p.pot_size} pot ×${POT_SIZE_MULT[p.pot_size]}`);
  }
  const s = season(ctx.today, ctx.hemisphere);
  const w = WINTER_MULT[sp.water.winter];
  const sm = s === "winter" ? w : s === "shoulder" ? 1 + (w - 1) / 2 : 1;
  if (sm !== 1) {
    d *= sm;
    factors.push(`${s} ×${sm}`);
  }
  return { days: Math.min(45, Math.max(2, Math.round(d))), factors };
}

const DAY = 86_400_000;
const toDay = (iso: string) => Math.floor(Date.parse(iso.length === 10 ? iso + "T00:00:00Z" : iso) / DAY);
const fromDay = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Journal correction: intervals between waterings where the soil was reported dry. */
export function journalInterval(events: CareEvent[]): { days: number | null; observations: number } {
  const ws = events.filter((e) => e.kind === "watered").map((e) => ({ day: toDay(e.occurred_at), soil: e.soil }))
    .sort((a, b) => a.day - b.day);
  const gaps: number[] = [];
  for (let i = 1; i < ws.length; i++) {
    if (ws[i].soil === "dry") {
      const g = ws[i].day - ws[i - 1].day;
      if (g >= 1 && g <= 90) gaps.push(g);
    }
  }
  return gaps.length >= 2 ? { days: median(gaps), observations: gaps.length } : { days: null, observations: gaps.length };
}

// ---------- Plan ----------

export type Confidence = "high" | "medium" | "low";

export interface CarePlan {
  plant_id: string;
  nickname: string;
  species: { id: string; latin: string } | null;
  status: "ok" | "needs_species";
  check_every_days: number | null;
  next_check_on: string | null;
  water_when: string | null;
  how_to_water: string;
  light: { estimated: Light | null; needs: { best: Light; min: Light; max: Light } | null; verdict: LightVerdict; advice: string | null };
  warnings: string[];
  confidence: Confidence;
  assumptions: string[];
  heuristic: string[];
  sources: { id: string; title: string; url: string }[];
}

function lightAdvice(v: LightVerdict, sp: Species): string | null {
  if (v === "too_dark") return `Too dark for ${sp.latin}: move it closer to the window or to a brighter window (needs at least ${sp.light.min}).`;
  if (v === "too_bright") return `Too much sun for ${sp.latin}: move it 1–2 m back from the window or behind a sheer curtain.`;
  if (v === "unknown") return null;
  return null;
}

export function carePlan(p: PlantInput, events: CareEvent[], ctx: Context): CarePlan {
  const sp = p.species_id ? getSpecies(p.species_id) : undefined;
  const light = estimateLight(p, ctx.hemisphere);
  const assumptions: string[] = [];
  const warnings: string[] = [];
  if (!sp) {
    // Unknown species: a safe generic weekly check, so the user still gets a date.
    const lastW = events.filter((e) => e.kind === "watered").map((e) => toDay(e.occurred_at)).sort((x, y) => y - x)[0];
    const t = toDay(ctx.today);
    const nextGeneric = lastW === undefined ? t : Math.max(t, lastW + GENERIC_CHECK_DAYS);
    return {
      plant_id: p.id,
      nickname: p.nickname,
      species: null,
      status: "needs_species",
      check_every_days: GENERIC_CHECK_DAYS,
      next_check_on: fromDay(nextGeneric),
      water_when: "the top 2.5 cm of soil is dry",
      how_to_water: HOW_TO_WATER,
      light: { estimated: light.level, needs: null, verdict: "unknown", advice: null },
      warnings: ["Species unknown — no species-specific plan yet. Until then: check soil weekly and water only when the top 2.5 cm is dry."],
      confidence: "low",
      assumptions,
      heuristic: [`Generic weekly check until the species is known: ${GENERIC_CHECK_DAYS} d`],
      sources: [SOURCES["umd:watering"]].map(({ id, title, url }) => ({ id, title, url })),
    };
  }
  if (!light.level) assumptions.push("Light unknown — assumed medium.");
  if (sp.inferred?.includes("water")) assumptions.push("Our source gives no specific watering advice for this plant — the rule is the usual one for its type.");
  if (!p.pot_material) assumptions.push("Pot material unknown — assumed plastic.");
  if (!p.pot_size) assumptions.push("Pot size unknown — assumed medium (12–25 cm).");

  const model = modelInterval(sp, p, light.level, ctx);
  const j = journalInterval(events);
  let days = model.days;
  const heuristic = [`Base check interval for rule "${sp.water.rule}": ${BASE_CHECK_DAYS[sp.water.rule]} d`, ...model.factors];
  if (j.days !== null) {
    days = Math.round((model.days + j.days) / 2);
    heuristic.push(`Blended 50/50 with your journal (${j.observations} dry-soil waterings, median ${j.days} d)`);
  }

  // Next check date
  const lastWater = events.filter((e) => e.kind === "watered").map((e) => toDay(e.occurred_at)).sort((a, b) => b - a)[0];
  const lastWetCheck = events.filter((e) => e.kind === "checked" && (e.soil === "wet" || e.soil === "moist"))
    .map((e) => toDay(e.occurred_at)).sort((a, b) => b - a)[0];
  const today = toDay(ctx.today);
  let next: number;
  if (lastWater === undefined) {
    // No watering logged. A recent "still wet/moist" check pushes the next check out.
    next = lastWetCheck !== undefined ? Math.max(today, lastWetCheck + Math.ceil(days / 3)) : today;
    if (lastWetCheck === undefined) assumptions.push("No watering logged yet — check the soil today.");
  } else {
    next = lastWater + days;
    if (lastWetCheck !== undefined && lastWetCheck > lastWater) next = Math.max(next, lastWetCheck + Math.ceil(days / 3));
    if (next < today) next = today;
  }

  const verdict = lightVerdict(sp, light.level);
  if (p.has_drainage === false) warnings.push("Pot has no drainage hole — water collects at the bottom and rots roots. Repot or use it as a cover pot over a draining one.");
  // Pet toxicity is not a plan warning: it is shown only when the user asks (get_care_norms).
  warnings.push(...light.notes.filter((n) => n.startsWith("West") && sp.light.max !== "direct"));
  if (sp.tags.includes("draft_sensitive")) warnings.push("Keep away from heating vents, radiators and cold drafts.");

  const complete = [light.level, p.pot_material, p.pot_size].filter(Boolean).length;
  const confidence: Confidence = light.level && complete === 3 ? "high" : light.level ? "medium" : "low";

  const srcIds = [...new Set([...sp.sources, "umd:watering", ...light.sources])];
  return {
    plant_id: p.id,
    nickname: p.nickname,
    species: { id: sp.id, latin: sp.latin },
    status: "ok",
    check_every_days: days,
    next_check_on: fromDay(next),
    water_when: WATER_WHEN[sp.water.rule],
    how_to_water: HOW_TO_WATER,
    light: { estimated: light.level, needs: { best: sp.light.best, min: sp.light.min, max: sp.light.max }, verdict, advice: lightAdvice(verdict, sp) },
    warnings,
    confidence,
    assumptions,
    heuristic,
    sources: srcIds.map((id) => SOURCES[id]).filter(Boolean).map(({ id, title, url }) => ({ id, title, url })),
  };
}

// ---------- Next question: ask only what changes the plan ----------

export type QuestionField = "species" | "sun_time" | "distance" | "pot_material" | "pot_size" | "has_drainage" | "last_watered";

export interface Question {
  plant_id: string;
  nickname: string;
  field: QuestionField;
  question: string;
  options: { value: string; label: string }[];
  why: string;
  impact: number;
}

const Q: Record<QuestionField, { question: string; options: { value: string; label: string }[] }> = {
  species: {
    question: "I can't tell the species for sure. Can you send a close-up of one leaf and the stem, or tell me the name from the label?",
    options: [{ value: "photo", label: "I'll send a close-up" }, { value: "name", label: "I know the name" }, { value: "skip", label: "Skip for now" }],
  },
  sun_time: {
    question: "When does the sun shine into the window nearest this plant?",
    options: [
      { value: "morning", label: "In the morning" },
      { value: "midday", label: "Around midday" },
      { value: "evening", label: "In the evening" },
      { value: "rarely", label: "Almost never" },
      { value: "no_window", label: "No window here" },
    ],
  },
  distance: {
    question: "How far is the plant from that window?",
    options: [
      { value: "sill", label: "On the sill / within 60 cm" },
      { value: "near", label: "1–2 m" },
      { value: "far", label: "2–3 m" },
      { value: "deep", label: "Further / another room" },
    ],
  },
  pot_material: {
    question: "What is the pot made of?",
    options: [
      { value: "plastic", label: "Plastic" },
      { value: "terracotta", label: "Unglazed clay" },
      { value: "glazed", label: "Glazed ceramic" },
      { value: "other", label: "Something else" },
    ],
  },
  pot_size: {
    question: "Roughly how wide is the pot?",
    options: [
      { value: "small", label: "Small, under 12 cm" },
      { value: "medium", label: "Medium, 12–25 cm" },
      { value: "large", label: "Large, over 25 cm" },
    ],
  },
  has_drainage: {
    question: "Does the pot have a drainage hole at the bottom?",
    options: [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }, { value: "unsure", label: "Not sure" }],
  },
  last_watered: {
    question: "When did you last water it?",
    options: [
      { value: "today", label: "Today" },
      { value: "few_days", label: "A few days ago" },
      { value: "week_plus", label: "A week or more ago" },
      { value: "unknown", label: "Don't remember" },
    ],
  },
};

const WHY: Record<QuestionField, string> = {
  species: "The whole plan depends on the species.",
  sun_time: "Light changes both placement advice and how fast the soil dries.",
  distance: "Distance from the window changes light by a full level.",
  pot_material: "Clay pots dry noticeably faster.",
  pot_size: "Small pots dry faster than large ones.",
  has_drainage: "A pot without drainage is the most common cause of root rot.",
  last_watered: "Needed to date the next soil check.",
};

/** Minimum impact worth a question; below this the plan is considered stable. */
export const QUESTION_THRESHOLD = 0.15;

function spread(sp: Species, base: PlantInput, variants: Partial<PlantInput>[], ctx: Context): number {
  const results = variants.map((v) => {
    const p = { ...base, ...v };
    const l = estimateLight(p, ctx.hemisphere).level;
    return { days: modelInterval(sp, p, l, ctx).days, verdict: lightVerdict(sp, l) };
  });
  const ds = results.map((r) => r.days);
  const cur = Math.max(1, modelInterval(sp, base, estimateLight(base, ctx.hemisphere).level, ctx).days);
  const verdicts = new Set(results.map((r) => r.verdict));
  return (Math.max(...ds) - Math.min(...ds)) / cur + (verdicts.size - 1) * 0.5;
}

export function rankQuestions(p: PlantInput, events: CareEvent[], ctx: Context): Question[] {
  const mk = (field: QuestionField, impact: number): Question => ({ plant_id: p.id, nickname: p.nickname, field, ...Q[field], why: WHY[field], impact: Math.round(impact * 100) / 100 });
  const sp = p.species_id ? getSpecies(p.species_id) : undefined;
  if (!sp) return [mk("species", 10)];
  const out: Question[] = [];
  const lightKnown = !!p.shadow || p.window_dir === "none" || (!!p.window_dir && !!p.distance);
  if (!lightKnown) {
    if (!p.window_dir) {
      const dists: Distance[] = p.distance ? [p.distance] : ["sill", "near", "far"];
      out.push(mk("sun_time", spread(sp, p, (["N", "E", "S", "W"] as WindowDir[]).flatMap((w) => dists.map((d) => ({ window_dir: w, distance: d }))), ctx)));
    }
    if (!p.distance) {
      const dirs: WindowDir[] = p.window_dir ? [p.window_dir] : ["E"];
      out.push(mk("distance", spread(sp, p, dirs.flatMap((w) => (["sill", "near", "far", "deep"] as Distance[]).map((d) => ({ window_dir: w, distance: d }))), ctx) * (p.window_dir ? 1 : 0.9)));
    }
  }
  if (!p.pot_material) out.push(mk("pot_material", spread(sp, p, [{ pot_material: "plastic" }, { pot_material: "terracotta" }], ctx)));
  if (!p.pot_size) out.push(mk("pot_size", spread(sp, p, [{ pot_size: "small" }, { pot_size: "medium" }, { pot_size: "large" }], ctx)));
  if (p.has_drainage == null) out.push(mk("has_drainage", 0.5)); // safety-critical, fixed weight
  if (!events.some((e) => e.kind === "watered")) out.push(mk("last_watered", 0.3));
  return out.filter((q) => q.impact >= QUESTION_THRESHOLD).sort((a, b) => b.impact - a.impact || a.field.localeCompare(b.field));
}

/** Map a button answer back onto plant fields / journal events. */
export function applyAnswer(field: QuestionField, value: string, ctx: Context): { plant?: Partial<PlantInput>; event?: CareEvent } {
  const daysAgo = (n: number) => fromDay(toDay(ctx.today) - n) + "T09:00:00Z";
  switch (field) {
    case "sun_time":
      return { plant: { window_dir: sunTimeToWindow(value as SunTime, ctx.hemisphere) } };
    case "distance":
      return { plant: { distance: value as Distance } };
    case "pot_material":
      return { plant: { pot_material: value as PotMaterial } };
    case "pot_size":
      return { plant: { pot_size: value as PotSize } };
    case "has_drainage":
      return { plant: { has_drainage: value === "yes" ? true : value === "no" ? false : null } };
    case "last_watered":
      if (value === "today") return { event: { kind: "watered", occurred_at: daysAgo(0) } };
      if (value === "few_days") return { event: { kind: "watered", occurred_at: daysAgo(3) } };
      if (value === "week_plus") return { event: { kind: "watered", occurred_at: daysAgo(8) } };
      return {};
    default:
      return {};
  }
}

// ---------- Diagnose ----------

export type Symptom =
  | "yellow_lower_leaves"
  | "yellow_many_leaves"
  | "brown_tips"
  | "brown_spots"
  | "black_soft_base"
  | "wilting"
  | "leaf_drop"
  | "scorched_patches"
  | "leggy_pale"
  | "variegation_loss"
  | "wrinkled_leaves"
  | "sticky_or_cottony"
  | "fine_webbing"
  | "bud_drop";

export type Cause =
  | "overwatering_root_rot"
  | "underwatering"
  | "low_humidity"
  | "tap_water_salts"
  | "too_much_sun"
  | "too_little_light"
  | "cold_or_draft"
  | "environment_change"
  | "mealybugs_or_scale"
  | "spider_mites"
  | "normal_aging";

const BASE_RULES: Record<Symptom, Partial<Record<Cause, number>>> = {
  yellow_lower_leaves: { overwatering_root_rot: 2, normal_aging: 1, too_little_light: 1 },
  yellow_many_leaves: { overwatering_root_rot: 3, too_little_light: 1 },
  brown_tips: { low_humidity: 2, underwatering: 1.5, tap_water_salts: 1, too_much_sun: 1 },
  brown_spots: { too_much_sun: 1, cold_or_draft: 1, overwatering_root_rot: 1 },
  black_soft_base: { overwatering_root_rot: 4 },
  wilting: { underwatering: 2, overwatering_root_rot: 1.5 },
  leaf_drop: { overwatering_root_rot: 1.5, underwatering: 1.5, cold_or_draft: 1, environment_change: 1 },
  scorched_patches: { too_much_sun: 3 },
  leggy_pale: { too_little_light: 3 },
  variegation_loss: { too_little_light: 3 },
  wrinkled_leaves: { underwatering: 3 },
  sticky_or_cottony: { mealybugs_or_scale: 4 },
  fine_webbing: { spider_mites: 4 },
  bud_drop: { environment_change: 3 },
};

export const CAUSE_INFO: Record<Cause, { title: string; check: string; action: string; sources: string[] }> = {
  overwatering_root_rot: {
    title: "Too much water / root rot",
    check: "Push a finger 5 cm into the soil. Wet and cold, or a sour smell → this is it.",
    action: "Stop watering until the soil dries as the species rule says; empty the saucer; if the base is soft or roots are brown and mushy, unpot, cut rotten roots, repot in fresh well-draining mix in a pot with a hole.",
    sources: ["umd:watering"],
  },
  underwatering: {
    title: "Not enough water",
    check: "Soil dry deep down, pot feels light, leaves limp or grey-green.",
    action: "Water thoroughly until it drains, then follow the plan's check interval.",
    sources: ["umd:watering"],
  },
  low_humidity: {
    title: "Dry air",
    check: "Is it heating season, or is the plant near a radiator?",
    action: "Move away from radiators, group plants together, or use a humidifier.",
    sources: [],
  },
  tap_water_salts: {
    title: "Chlorine, fluoride or salts in tap water",
    check: "Brown tips on a fluoride-sensitive species, white crust on soil or pot rim.",
    action: "Use rainwater or tap water left standing overnight; avoid softened water; flush the pot with plenty of water now and then.",
    sources: ["umd:watering"],
  },
  too_much_sun: {
    title: "Too much direct sun",
    check: "Pale or brown patches on the side facing the window.",
    action: "Move 1–2 m back or behind a sheer curtain.",
    sources: [],
  },
  too_little_light: {
    title: "Not enough light",
    check: "Long stretched stems, small new leaves leaning to the window.",
    action: "Move closer to a window or to a brighter one.",
    sources: [],
  },
  cold_or_draft: {
    title: "Cold or drafts",
    check: "Near a door, air conditioner, heater vent, or a cold window at night?",
    action: "Move to a spot with steady temperature.",
    sources: [],
  },
  environment_change: {
    title: "Recent move or change",
    check: "Was it moved, repotted or brought home in the last few weeks?",
    action: "Keep it in one spot and wait; avoid further changes.",
    sources: [],
  },
  mealybugs_or_scale: {
    title: "Mealybugs or scale insects",
    check: "White cottony tufts or brown bumps on stems and leaf undersides; sticky leaves.",
    action: "Isolate the plant; wipe pests off with a cotton swab and soapy water; repeat weekly.",
    sources: [],
  },
  spider_mites: {
    title: "Spider mites",
    check: "Fine webbing and tiny speckles on leaf undersides.",
    action: "Isolate; rinse leaves in the shower; raise humidity; repeat weekly.",
    sources: [],
  },
  normal_aging: {
    title: "Normal ageing of old leaves",
    check: "Only the oldest one or two lower leaves, new growth looks healthy.",
    action: "Nothing to fix — remove the old leaf once it yellows fully.",
    sources: [],
  },
};

export interface DiagnoseInput {
  symptoms: Symptom[];
  soil_now?: Soil | null;
  recently_moved?: boolean;
  heating_on?: boolean;
}

export interface Diagnosis {
  causes: { cause: Cause; score: number; title: string; check: string; action: string; sources: { id: string; title: string; url: string }[] }[];
  species_notes: string[];
}

export function diagnose(p: PlantInput, events: CareEvent[], input: DiagnoseInput, ctx: Context): Diagnosis {
  const sp = p.species_id ? getSpecies(p.species_id) : undefined;
  const score: Partial<Record<Cause, number>> = {};
  const add = (c: Cause, w: number) => (score[c] = (score[c] ?? 0) + w);
  for (const s of input.symptoms) for (const [c, w] of Object.entries(BASE_RULES[s] ?? {})) add(c as Cause, w as number);

  const touched = (c: Cause) => score[c] !== undefined;
  if (input.soil_now === "wet") {
    if (touched("overwatering_root_rot")) add("overwatering_root_rot", 2);
    if (touched("underwatering")) score.underwatering = 0;
  }
  if (input.soil_now === "dry") {
    if (touched("underwatering")) add("underwatering", 2);
    if (touched("overwatering_root_rot")) add("overwatering_root_rot", -1);
  }
  if (p.has_drainage === false && touched("overwatering_root_rot")) add("overwatering_root_rot", 1);
  if ((input.recently_moved || events.some((e) => e.kind === "moved" || e.kind === "repotted")) && touched("environment_change")) add("environment_change", 1.5);
  if ((input.heating_on || season(ctx.today, ctx.hemisphere) === "winter") && touched("low_humidity")) add("low_humidity", 0.5);

  const light = estimateLight(p, ctx.hemisphere).level;
  const notes: string[] = [];
  if (sp) {
    const v = lightVerdict(sp, light);
    if (v === "too_dark" && touched("too_little_light")) add("too_little_light", 2);
    if (v === "too_bright" && touched("too_much_sun")) add("too_much_sun", 2);
    if (sp.tags.includes("fluoride_sensitive") && touched("tap_water_salts")) add("tap_water_salts", 2);
    if (sp.tags.includes("lower_leaves_age") && input.symptoms.includes("yellow_lower_leaves")) add("normal_aging", 1.5);
    if (sp.tags.includes("draft_sensitive") && touched("cold_or_draft")) add("cold_or_draft", 1);
    if (sp.tags.includes("change_sensitive") && touched("environment_change")) add("environment_change", 1.5);
    if (sp.tags.includes("variegation_needs_light") && input.symptoms.includes("variegation_loss")) add("too_little_light", 1);
    notes.push(...sp.watchFor);
  }

  const causes = (Object.entries(score) as [Cause, number][])
    .filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 3)
    .map(([cause, s]) => {
      const info = CAUSE_INFO[cause];
      const ids = [...new Set([...info.sources, ...(sp ? sp.sources : [])])];
      return { cause, score: Math.round(s * 10) / 10, title: info.title, check: info.check, action: info.action, sources: ids.map((id) => SOURCES[id]).filter(Boolean).map(({ id, title, url }) => ({ id, title, url })) };
    });
  return { causes, species_notes: notes };
}
