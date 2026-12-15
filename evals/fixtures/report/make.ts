import { carePlan, type CareEvent, type PlantInput } from "../../../server/supabase/functions/_shared/methodology.ts";
const today = "2026-12-15";
const ago = (d: number) => new Date(Date.parse(today + "T12:00:00Z") - d * 864e5).toISOString();
const P = (id: string, nickname: string, room: string, species_id: string | null, species_guess: string | null, distance: string, window_dir: string | null, pot_material: string, pot_size: string, has_drainage: boolean | null) =>
  ({ id, nickname, room, species_id, species_guess, distance, window_dir, obstruction: null, shadow: null, pot_material, pot_size, has_drainage });
const plants = [
  P("11111111-0000-4000-8000-000000000001", "Монстера на опоре", "гостиная", "monstera-deliciosa", null, "near", "W", "plastic", "large", true),
  P("11111111-0000-4000-8000-000000000002", "Сансевиерия у телевизора", "гостиная", "dracaena-trifasciata", null, "far", "W", "glazed", "medium", true),
  P("11111111-0000-4000-8000-000000000003", "Драцена в ведре", "гостиная", "dracaena-marginata", null, "near", "W", "other", "large", false),
  P("11111111-0000-4000-8000-000000000004", "Пальма в корзинке", "гостиная", null, "пальма", "deep", "W", "other", "medium", null),
  P("11111111-0000-4000-8000-000000000005", "Маленький кактус", "гостиная", null, "кактус", "sill", "W", "terracotta", "small", true),
  P("11111111-0000-4000-8000-000000000006", "Фикус слева", "кухня", "ficus-benjamina", null, "sill", "E", "plastic", "medium", true),
  P("11111111-0000-4000-8000-000000000007", "Фикус справа", "кухня", "ficus-benjamina", null, "sill", "E", "plastic", "medium", true),
  P("11111111-0000-4000-8000-000000000008", "Хлорофитум на полке", "спальня", "chlorophytum-comosum", null, "far", null, "plastic", "small", true),
] as unknown as (PlantInput & { id: string; nickname: string; room: string; species_guess: string | null; distance: string; window_dir: string | null; pot_material: string; pot_size: string; has_drainage: boolean | null })[];
const ev: Record<string, CareEvent[]> = {
  "11111111-0000-4000-8000-000000000001": [{ kind: "watered", soil: "dry", occurred_at: ago(8) }, { kind: "watered", soil: "dry", occurred_at: ago(18) }] as CareEvent[],
  "11111111-0000-4000-8000-000000000005": [{ kind: "watered", soil: "dry", occurred_at: ago(3) }] as CareEvent[],
  "11111111-0000-4000-8000-000000000006": [{ kind: "watered", soil: "dry", occurred_at: ago(5) }] as CareEvent[],
  "11111111-0000-4000-8000-000000000008": [{ kind: "watered", soil: "dry", occurred_at: ago(1) }] as CareEvent[],
};
const ctx = { today, hemisphere: "north" as const };
const plans = plants.map((p) => carePlan(p, ev[p.id] ?? [], ctx));
const list = plants.map((p, i) => ({
  id: p.id, nickname: p.nickname, room: p.room, species: plans[i].species?.latin ?? p.species_guess ?? null, species_known: !!plans[i].species,
  distance: p.distance, window_dir: p.window_dir, pot: { material: p.pot_material, size: p.pot_size, has_drainage: p.has_drainage },
  next_check_on: plans[i].next_check_on, check_every_days: plans[i].check_every_days, light: plans[i].light.verdict, confidence: plans[i].confidence,
}));
await Deno.writeTextFile("./list_plants.json", JSON.stringify(list, null, 1));
await Deno.writeTextFile("./get_care_plan.json", JSON.stringify(plans, null, 1));
console.log(list.map((l) => `${l.nickname} ${l.distance} ${l.next_check_on} /${l.check_every_days} ${l.light}`).join("\n"));
