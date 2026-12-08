# BERZERK Plan Format Guide (for AI Preprocessing)

Paste this guide—along with your workout plan (PDF, text, spreadsheet, or screenshots)—into any AI assistant and ask it to output **only valid JSON** matching `berzerk-plan.schema.json`. Save the result as `<plan-id>.plan.json` and import it into BERZERK.

---

## Prompt to Copy & Paste to Your AI

> Convert the attached workout program into a single valid JSON file conforming strictly to BERZERK Plan Format v1 (detailed below). Output **only** raw JSON (no markdown fences, no commentary).
>
> Rules:
> 1. Every `id` (`plan.id`, `exercises[].id`, `days[].id`) must be lowercase-with-dashes (`^[a-z0-9]+(?:-[a-z0-9]+)*$`).
> 2. Preserve existing `id`s if updating an exported `.plan.json` so workout history and PRs stay attached.
> 3. **Working sets only — DO NOT include warm-up sets or feel sets.** Each set only needs `{ "reps": 6 }` or `{ "reps": [8, 12] }` (`type` is not needed; any `"W"` warm-up sets are stripped on import).
> 4. Put progression rules, pauses, tempo, AMRAPs, max-rep tests, density targets, and superset/pairing cues in `notes`.
> 5. Omit `weightKg` unless the user specifically asks to seed starting weights.
> 6. Set `restSeconds` using the plan's own rest times, or if absent, from `restRules.byReps` based on the lowest target rep count among working sets.
> 7. If the program runs on fixed weekdays (e.g. Pull on Mondays, Legs on Tuesdays), include `weeklySchedule` mapping `"mon"`–`"sun"` to `days[].id` (or `null` for rest days).

---

## Schema Reference (`formatVersion: 1`)

### Top-Level Object
- `"$schema"`: `"./berzerk-plan.schema.json"` (optional)
- `"formatVersion"`: `1` (required, exact integer `1`)
- `"plan"`: metadata object:
  - `"id"` (required): stable slug, e.g. `"ppl-hypertrophy"`
  - `"name"` (required): display name, e.g. `"PPL Hypertrophy"`
  - `"startDate"` (optional): `"YYYY-MM-DD"` when the plan begins
  - `"endDate"` (optional): `"YYYY-MM-DD"` when the plan ends (omit to run indefinitely)
  - `"durationWeeks"` (optional): positive integer weeks if preferred over `endDate`
  - `"notes"` (optional): general program notes
- `"cycle"` (required, non-empty array): ordered list of `days[].id` and `"rest"` entries. Repeats continuously regardless of weekday when `weeklySchedule` is omitted.
  - Example (6 on, 1 off): `["pull-a", "legs-a", "push-a", "pull-b", "legs-b", "push-b", "rest"]`
- `"weeklySchedule"` (optional object): pins workouts to specific days of the week (`"mon"`, `"tue"`, `"wed"`, `"thu"`, `"fri"`, `"sat"`, `"sun"`). Use a `days[].id` string for training days or `null` for rest days. When present, importing on any weekday immediately starts on that weekday's workout and populates the calendar by day of week:
  ```json
  {
    "mon": "pull-a",
    "tue": "legs-a",
    "wed": "push-a",
    "thu": "pull-b",
    "fri": "legs-b",
    "sat": "push-b",
    "sun": null
  }
  ```
- `"restRules"` (optional): fallback chart when an exercise omits `restSeconds`:
  ```json
  {
    "byReps": [
      { "upToReps": 8, "seconds": 180 },
      { "upToReps": 12, "seconds": 120 },
      { "upToReps": 15, "seconds": 90 },
      { "upToReps": 999, "seconds": 60 }
    ]
  }
  ```
- `"deloads"` (optional array): date windows where BERZERK reduces working set count and scales pre-filled weights:
  ```json
  [
    {
      "from": "2027-01-04",
      "to": "2027-01-10",
      "setsMultiplier": 0.5,
      "weightMultiplier": 0.9,
      "note": "Recovery week"
    }
  ]
  ```
- `"exercises"` (required array): catalog entries referenced by `days`:
  - `"id"` (required): slug, e.g. `"barbell-bench-press"`
  - `"name"` (required): display name
  - `"muscle"` (required): one of `Chest`, `Back`, `Shoulders`, `Biceps`, `Triceps`, `Forearms`, `Quadriceps`, `Hamstrings`, `Glutes`, `Calves`, `Abs`, `Cardio`, `Full Body`
  - `"equipment"` (required): one of `Barbell`, `Dumbbell`, `Cable`, `Machine`, `Bodyweight`, `EZ Bar`, `Kettlebell`, `Smith Machine`, `Bands`, `Other`
  - `"movementPattern"` (optional): `Horizontal Push`, `Vertical Push`, `Horizontal Pull`, `Vertical Pull`, `Squat`, `Hinge`, `Lunge`, `Isolation`, `Carry`, `Core`
  - `"secondaryMuscles"` (optional): comma-separated string
  - `"instructions"` (optional): brief form cue
- `"days"` (required array): workout templates:
  - `"id"` (required): slug, cannot be `"rest"`
  - `"name"` (required): free-text title; the **first word** becomes the filter chip on Home (e.g. `"Push B"` → `Push`, `"Pull A"` → `Pull`)
  - `"description"` (optional)
  - `"exercises"` (required array):
    - `"exerciseId"` (required): must exist in `"exercises"`
    - `"model"` (optional): progression label shown in the workout header, e.g. `"Modified RPT"`, `"RPE Model"`, `"Double Progression"`
    - `"restSeconds"` (optional): integer >= 10 (e.g. `180` for 3m, `90` for 90s). If omitted, calculated from `restRules` using the lowest rep number across sets.
    - `"sets"` (required non-empty array of **working sets only**):
      - `"reps"`: single integer (e.g. `6`) or `[min, max]` range (e.g. `[8, 12]`, `min <= max`)
      - `"weightKg"` (optional): omit unless explicitly needed
    - `"notes"` (optional): coaching cues, pause durations, progression rules, AMRAP/density instructions, or paired-exercise labels

---

## Self-Check List Before Importing
1. Valid JSON (no trailing commas, no comments).
2. `formatVersion` is `1`.
3. Only working sets are listed in `sets` (no warm-up sets).
4. Every ID in `cycle` is either `"rest"` or matches a `days[].id`.
5. Every `exerciseId` in `days[].exercises` matches an `exercises[].id`.
6. No duplicate IDs inside `exercises` or `days`.
7. Every `[min, max]` rep range satisfies `1 <= min <= max`.
8. If `deloads` are present, each `from` and `to` is `YYYY-MM-DD` with `from <= to`.
9. If `weeklySchedule` is present, only use keys `mon`–`sun` mapped to a valid `days[].id` or `null`.
