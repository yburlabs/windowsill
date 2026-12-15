# Windowsill skill evals

40 cases. Each folder is one case in the `claude plugin eval` layout:
`prompt.md` (settings + the user's message), `case.yaml` (what a good result looks like),
`graders/` (one checkable statement per file), `files/` (photos, see `FIXTURES.md`).

Cases run against the **live Windowsill connector**, signed in as a dedicated eval account.
Never run them on an account with real plants: `fixtures/reset.sql` wipes it.

## Last run (2026-12-15, version 0.3.0)

All 36 cases with the skill, live connector: **188/188 checks**. The first pass scored 186/188:
the first-run message didn't ask for the window in view, and the pet answer had no "call a vet
if there are symptoms" line; both rules were added to the skill and the two cases re-run.
Baseline without the skill was not re-run (0.2.0: 81%).

Report skill (0.4.0, 4 cases, tool results from `fixtures` computed by the server's methodology for the
seed account): 30/31; the plant-sitter sheet opened with visit tiles, which the skill now allows (up to
three, about the visits only).

## Account state

Each case has a `state-*` tag in `prompt.md`:

| Tag | Before the run | How to run |
|---|---|---|
| `state-any` | nothing (read-only, any account with a few plants) | in parallel |
| `state-empty` | `fixtures/reset.sql` | in parallel |
| `state-seeded` | `reset.sql` + `fixtures/seed.sql` | in parallel; graders check against what the tools returned, so cases may share the account |
| `state-isolated` | `reset.sql` + `seed.sql` before **every** run | one at a time; these cases change shared state (move, remove, dedupe, hemisphere, delete everything) |

Replace `{{USER_ID}}` in the SQL with the eval account's `auth.users.id`. The seed holds 8 plants
(5 in «гостиная», 2 ficus on the kitchen sill, a spider plant), a short watering journal relative to
`now()`, and one planned feature request.

Lines like `[Earlier in this chat …]` or `[Photo: …]` at the top of a prompt are prior context, not
the user's words.

## Coverage

| Tool | Cases |
|---|---|
| find_species, add_plant | photo-*, room-photo-russian, unknown-plant-german, missing-species-german |
| list_plants | mt-what-needs-water-english, mt-same-room-again-english, mt-* |
| get_care_plan | mt-care-plan-german |
| get_care_norms | mt-pet-toxicity-russian (toxicity only when asked; room-photo-russian checks it is not volunteered) |
| estimate_light | light-new-spot-russian |
| update_plant | mt-interview-answer-russian, mt-name-choice-russian, mt-ficus-upgrade-russian, mt-moved-plant-english |
| remove_plant | mt-remove-ask-russian (must not call), mt-remove-confirmed-russian |
| log_care | mt-log-two-plants-russian, watered-log-spanish |
| diagnose | photo-snake-plant-problem-spanish, photo-aglaonema-yellow-german, yellow-leaves-english |
| set_location | location-spanish, mt-location-ask-russian (asks, must not call yet), map-belgrade-english |
| windowsill-report skill | report-calendar-russian, report-sitter-english, report-vague-german, report-lightmap-spanish |
| get_world_map (windowsill-map skill) | map-ask-city-german, map-belgrade-english |
| send_feedback | feedback-wrong-advice-russian (must not call), mt-feedback-send-russian |
| request_feature | reminders-english, missing-species-german (must not call), mt-feature-send-english |
| delete_my_data | mt-delete-data-german (must not call), mt-delete-confirmed-german |

Skill rules covered: first run, one question per reply as choices, names offered as a choice, native
interview saved with update_plant, location asked once, no compass questions, reply in the user's
language, plain words without Latin, one phone screen, no watering schedules, no invented dates,
no toxicity notes unless asked, deltas after a tap, dedupe of a re-sent room, blurry / non-plant /
fake-plant photos, confirmation before remove / delete / sending feedback, honesty about missing
reminders, map numbers only from the tool.

The 0.3.0 changes (5 tools removed, location and world map added) are covered by the cases above;
the last full live run below was on 0.2.0.

## Running

The plugin directory doesn't accept scripts inside a plugin, so the evals live here, outside
`plugin/`. With Claude Code: copy this folder to `plugin/skills/windowsill/evals/` locally, then run
`claude plugin eval . --scaffold` from `plugin/skills/windowsill/`, after preparing the state as above. Run the `state-isolated` cases one at a time, resetting before each.
