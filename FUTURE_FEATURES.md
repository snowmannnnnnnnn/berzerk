# BERZERK — Future Features Backlog

A running sheet of candidate features and ideas to evaluate or build next, keeping BERZERK a free / minimal-cost personal alternative to Hevy and Trainerize.

| Status | Priority | Feature | Cost Model | Notes |
|---|---|---|---|---|
| Planned / Idea | High | **LLM Program & Previous-Stats Parser** | \$0 (Gemini Free Tier BYOK / Copy-Prompt) | Parse raw workout plans & previous lift numbers into BERZERK format |

---

## Feature Details

### 1. LLM Call for Parsing Workout Programs (and Previous Lift Data)
- **Status:** Idea / Backlog
- **Goal:** Eliminate manual JSON formatting and screenshotting by turning messy workout plans (PDFs, `.docx`, spreadsheets, plain text, or screenshots from Trainerize/Hevy) into a validated BERZERK `.plan.json` directly inside the app.
- **Target Cost:** **\$0 / minimal cost** (no paid backend server).
- **Candidate Approaches:**
  1. **Gemini API Free Tier (BYOK):** User enters a personal Google AI Studio API key in app settings (stored locally on device, never in git). Supports multimodal input (text, PDF, screenshots) + Structured Outputs matching `plan-format/berzerk-plan.schema.json`, automatically stripping warmup sets and inferring rest rules.
  2. **Zero-Key "Copy Schema Prompt" Fallback:** One-tap button in `PlanImportScreen` that copies BERZERK's schema + parsing prompt to the clipboard so the user can paste into any free chat UI and paste the JSON back.
- **Potential Extensions (Same LLM Hook):**
  - **Previous-Stats Seeder:** Parse a text dump or screenshot of current working weights/reps to seed baseline `workout_logs` so the `Previous` column and `Paste Prev` button work from Day 1.
  - **Smart Equipment Swap:** Suggest an equivalent exercise + estimated starting weight when a machine is occupied.
  - **Weekly / Mesocycle Recap:** Summarize volume trends, stalled lifts, and deload recommendations from local SQLite history.
