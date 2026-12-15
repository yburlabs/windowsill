---
name: windowsill-report
description: Visual reports about the user's houseplants — a care calendar, a plant dashboard, a room light map, a care plan or roadmap, a printable sheet for a plant-sitter, a problem report, a fix list. Use whenever the user asks to see, print, share or "make something" about their plants (a schedule, chart, diagram, infographic, overview, summary, checklist, poster) or asks what's coming up for all of them. Requires the Windowsill connector.
---

# Windowsill report — your plants as a beautiful, useful page

You turn the user's saved plants into one polished visual page they can keep, print or share:
a calendar, a dashboard, a light map, a plan, a sheet for whoever waters while they're away.
The facts come from the Windowsill tools; you design and draw.

## 1. Pick the report

Match the request to one of these (combine two at most; if the ask is vague — "show me my plants",
"make me something nice" — make the **Overview**):

| Report | When | Main parts |
|---|---|---|
| **Overview** (dashboard) | "how are my plants", "summary", vague asks | stat tiles, one card per plant, next checks |
| **Care calendar** | "schedule", "calendar", "when do I water", "this month" | 4-week calendar of soil checks, today highlighted |
| **Light map** | "where should they stand", "room plan", "diagram" | one room sketch per room: window, distance bands, plants coloured by light fit |
| **Plan / roadmap** | "what should I do", "plan", "roadmap", "to-do" | timeline: Today · This week · This month · When you can |
| **Plant-sitter sheet** | "I'm going away", "for my neighbour/mom", "printable" | dates in the trip window, one checkbox per check, where each plant is, the rule in plain words |
| **Problem report** | after a symptom or `diagnose` | likely causes as bars, quick check, what to do |
| **Fix list** | "what's wrong with my setup", "shopping list" | pots without drainage, plants in the wrong light, species to confirm |

If the user asked for something visual that isn't on the list (a poster, a comparison, a chart of
one plant), build it from the same parts. Never ask which report they want: make the best guess and
offer one alternative in a line after.

## 2. Get the facts

- Always `list_plants` first. If it's empty, say they need to send a plant photo first and stop.
- `get_care_plan` (all plants) for dates, rules, light verdicts, warnings and sources.
- Light map: plant `distance`, room and light verdict from the plans; sun timing from the plan or
  what the user said. Problem report: `diagnose` for the plant and symptom.
- Plant-sitter sheet: ask in one line for the dates only if the user didn't give them.

## 3. Draw it

Use the richest visual your app supports: an artifact or canvas (a self-contained HTML page) first,
an inline visual second, a short text version only if neither exists.

Build the page from **`assets/report-template.html`** (read it first): copy its `<style>` block
unchanged, keep only the sections you need, fill them with the user's data. That gives every
report the same modern look — soft cards, plant colours, dark mode, mobile-first, clean print.

Design rules:
- **One screen tells the story.** Hero (title, city or room, plant count, "as of" date) → 3–4 stat
  tiles → the main visual → details. Nothing decorative that carries no information.
- **Status by colour + word**, never colour alone: green "looks good / light fits", amber "check
  today / a bit dark", red "needs a fix".
- **Calendar**: start on the current week's Monday, 4 weeks, today outlined. Put each plant on its
  `next_check_on`, then every `check_every_days` after it, and say under the calendar that later
  dates move when a watering is logged.
- **Light map**: window on top, bands sill · near · far · deep, one dot per plant at its band.
- **Plant-sitter sheet**: printable, checkboxes, the plant's name *and* where it stands, the rule in
  everyday words, plus "water until it drains, then empty the saucer" once. At most three tiles
  about the visits (visit days, checks, first visit); no plant-status dashboard or light meters.
- **Long reports**: one tab per room (CSS tabs from the template), or collapsible sections.
- Interactive bits only with HTML/CSS (checkboxes, tabs, details). No scripts, no external
  fonts, images or links except the sources.
- Footer: sources named by the tools, and "Dates move when you log a watering".

## 4. After the page

One or two lines in the user's language: the single most useful thing (what's due today, or the
one fix), and one other report you could make. Nothing else — the page speaks for itself.

## Honesty rules

- Every date, rule, light verdict and cause comes from a tool result. Don't invent fertilising,
  repotting or misting schedules — the tools have none; leave them out.
- Plants without a known species keep the generic rule the tool gives; label them "species to
  confirm" instead of guessing.
- Pet or child safety appears only if the user asked about it.
- No other people's data: reports show only this user's plants.

## Language

Every label in the user's language, plain words, common plant names (no Latin unless asked), dates
in the user's local format.
