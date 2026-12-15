# Task: add houseplant species to Windowsill's knowledge base, from NC State Extension only

For EACH slug in your batch file, WebFetch `https://plants.ces.ncsu.edu/plants/<slug>/` with a prompt that
asks for (quoting short phrases): common names; the "Light" field; any indoor/houseplant light advice;
watering advice (how dry between waterings, winter); humidity; temperature (indoor minimum);
"Poison Severity", "Poison Toxic Principle", tags like "toxic/non-toxic for cats/dogs";
"Insects/Diseases" problems. If a fetch fails, retry once; if it still fails, skip the slug (list it in "skipped").

Write ONE JSON file: `/home/claude/windowsill/server/kb-staging/batch-N.json` (N = your batch number):

```json
{ "species": [ <entry>, ... ], "skipped": [ {"slug": "...", "reason": "..."} ] }
```

Each <entry> (TypeScript `Species` shape, plus evidence):

```json
{
  "id": "<slug>",
  "latin": "Scientific name as on the page",
  "common": ["english common name", "..."],
  "ru": ["русское бытовое название", "..."],
  "light": { "best": "low|medium|bright|direct", "min": "...", "max": "...", "note": "short plain English" },
  "water": { "rule": "keep_moist|top_third_dry|top_inch_dry|dry_between|fully_dry|orchid_bark", "winter": "none|some|strong", "note": "short plain English" },
  "humidity": "low|medium|high",            // omit if not stated
  "coldLimitC": 10,                          // omit if not stated (convert °F)
  "temperature": "18–24 °C",                 // omit if not stated
  "toxicity": { "pets": "none|low|medium|high|unknown", "note": "short" },
  "pests": ["mealybugs", "..."],
  "tags": [],                                // only: fluoride_sensitive, lower_leaves_age, draft_sensitive, wilts_when_dry, variegation_needs_light, afternoon_sun_burns, change_sensitive — and only if the page says so
  "watchFor": ["short plain-English warning from the page", "..."],
  "inferred": ["water"],                     // list fields NOT stated on the page that you filled by plant type (e.g. "water", "light"); [] if none
  "sources": ["ncsu:<slug>"],
  "evidence": { "light": "<quote>", "water": "<quote or 'not stated'>", "toxicity": "<quote>" }
}
```

Mapping rules (be strict, never invent):
- Light: "Full sun"/"sunny window" → direct; "bright indirect"/"filtered"/"dappled" → bright; "Partial shade" → medium; "Deep shade"/"tolerates low light" → low. best = what the page prefers; min/max = what it tolerates; min ≤ best ≤ max in the order low<medium<bright<direct.
- Water: "keep evenly moist" → keep_moist; "top quarter/third dry" → top_third_dry; "top inch dry" → top_inch_dry; "let dry between waterings" → dry_between; "dry completely"/"needs little water"/succulent/cactus → fully_dry; epiphytic orchid in bark → orchid_bark. If the page gives NO watering guidance, choose by plant type and add "water" to "inferred".
- winter: "reduce/less in winter" → some; "keep dry/very little in winter, dormant" → strong; otherwise "some" and add "winter" to inferred only if no statement at all.
- Toxicity: Poison Severity Low/Medium/High → low/medium/high; "non-toxic"/"pet friendly" → none; nothing stated → "unknown".
- ru: common Russian names a Russian speaker would type (e.g. "фикус микрокарпа", "адиантум", "фиалка"). This is naming only, not a care fact.
- Keep notes short, plain English, no Latin in notes.

Validate your file with: `python3 -c "import json;d=json.load(open('<file>'));print(len(d['species']))"`. Report back only: "batch N: X species, Y skipped".
