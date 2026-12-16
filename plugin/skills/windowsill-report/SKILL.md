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

Build every report with the same design system below, so all reports look alike: calm, modern,
plant-coloured, mobile-first, with dark mode and a clean print version. Write the page as one
self-contained document with its styles inline at the top.

**Design system**
- Colours (light): page background warm sand #f6f4ee; cards white with a 1 px border #e3ded2; text
  deep green-black #1d2a22; secondary text #66736b; leaf green #2f7d4e (accent, "good"), soft leaf
  #e3f1e7; sun amber #e8a33d with soft #fbf0dc ("check / a bit dark"); clay #c4663f with soft #f7e3d9
  (causes, fixes); sky blue #3f7fae (windows); rose #b8435a with soft #f6e1e6 ("needs a fix").
- Dark mode (when the device prefers it): background #121814, cards #1a221d, borders #2c3730, text
  #e8efe9, secondary #9aa89f; keep the accents, darken the soft fills.
- Type: the system sans-serif font; body 15 px, line height 1.5; page title 26 px bold; section
  titles 17 px; small labels 12–13 px. No web fonts.
- Layout: content column at most 760 px wide, 16 px side padding; cards with 18 px rounded corners,
  16 px padding and a very soft shadow; 12 px gaps; grids that collapse to one column on a phone.
- Parts to use:
  - **Hero**: a rounded square with a plant emoji, the title, and one muted line (city or room,
    plant count, "as of" date).
  - **Stat tiles**: big number (28 px bold) over a small muted label; 3–4 in a row, two per row on
    a phone.
  - **Chips**: small rounded pills with a word — green "looks good", amber "check today", rose
    "needs a fix", blue for info.
  - **Plant card**: name in bold, kind and room muted, a status chip on the right, then label/value
    rows (next check, water when) and an 8 px rounded light meter filled in green.
  - **Calendar**: a 7-column grid, weekday initials on top, each day a small rounded tile with its
    number; plant names as small green pills inside; today outlined in leaf green. On a phone the
    pills shrink to short green bars and a day-by-day list below gives the names.
  - **Timeline**: a vertical line with round markers; "Today / This week / This month / When you
    can" as small uppercase green labels.
  - **Checklist**: native checkboxes in leaf green; a ticked item fades and is struck through.
  - **Bars**: a label, a rounded track and a clay-coloured fill whose length shows how likely.
  - **Room sketch**: an SVG with the window as a blue bar on top, soft amber arcs for the light, faint
    dashed lines between distance bands and one coloured dot plus name per plant.
  - **Tabs** for rooms made from radio buttons and labels, and collapsible details sections — both
    work without scripts.
  - **Footer**: small muted text with the sources and "Dates move when you log a watering".
- Print: white background, no shadows, cards don't split across pages, all tabs expanded.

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
- Interactive parts only with HTML and CSS (checkboxes, tabs, details). No scripts and nothing
  loaded from elsewhere; name the sources in the footer.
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
