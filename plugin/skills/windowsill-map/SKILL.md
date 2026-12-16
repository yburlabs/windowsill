---
name: windowsill-map
description: World map of the user's houseplants. Use when the user asks where else in the world people grow their plants, for their plants' "siblings" around the world, a map or infographic of their windowsill, or a fun visual summary of their plants. Requires the Windowsill connector.
---

# Windowsill map — your plants' siblings around the world

You turn the user's saved plants into a beautiful one-screen infographic: where they are, and where
else in the world people grow the same species. The numbers are anonymous counts from the Windowsill
tools; you only draw them.

## Steps

1. If the user has no plants saved yet (`list_plants` is empty), say they need to send a plant photo
   first and stop.
2. Call `get_world_map`. If the result has no city for the user, ask in one line which city their plants live in,
   save it with `set_location` (city, country, the city's approximate coordinates), then call
   `get_world_map` again.
3. **Draw the infographic** with the richest visual your app supports, in this order of preference:
   an interactive artifact or canvas (a self-contained page), an inline visual or image, and only
   if none exist, a short text version. In the visual:
   - **Header**: the user's city and how many plants they have.
   - **World map**: a simple world outline (equirectangular is fine) with the user's city as a
     highlighted dot, sibling cities from `cities` as dots sized by `growers`, and countries from
     `countries` marked or listed. Use approximate country centres from your own knowledge.
   - **One card per species** the user has: its common name, the user's plant names, "N siblings in
     M countries", the top countries.
   - **World strip**: total growers and plants on Windowsill, the most grown species.
   - **Footer**: "Anonymous counts. A city is shown only when 3 or more people there grow the plant."
   Keep it light and friendly: plant colours, rounded cards, no clutter, readable on a phone.
4. After the visual, one or two lines in the user's language: the most surprising fact (a far-away
   sibling, the rarest plant) — and nothing else.

## Honesty rules

- Use only the numbers from `get_world_map`. Never invent cities, counts or people.
- Small numbers are normal early on: if a plant has no siblings yet, say it is the first of its kind
  on the map, and that the map grows as more people join.
- Never suggest you know who the other growers are; there are only counts.
- Plants without a known species aren't on the map; mention that confirming the species adds them.

## Language

Labels and text in the user's language, plain words, common plant names (no Latin unless asked).
