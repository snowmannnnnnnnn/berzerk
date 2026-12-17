# BERZERK

An offline-first strength training and workout tracking app built with Expo and React Native.

Everything lives locally on the device (SQLite on iOS/Android, AsyncStorage on web). Programs are portable `.plan.json` files rather than locked into a backend.

## What's in it

**Plans & Scheduling**
- Import and export training programs as `.plan.json` files.
- In-app **Visual Plan & Cycle Editor** (`PlanEditorScreen`) to arrange rolling cycles, pin weekday schedules (`mon`–`sun`), edit deload windows, and create or switch active plans.
- **Routine Editor** (`RoutineEditorScreen`) with exercise reordering, inline swapping, card accent color, custom **Workout Logo** selection, and optional auto-append to the active cycle.
- Projects upcoming workouts onto the home week strip and monthly calendar.
- Includes a downloadable starter `.plan.json` template and a markdown format guide inside the Import screen if you want to write or generate your own plan. See [`plan-format/PLAN_FORMAT.md`](plan-format/PLAN_FORMAT.md) and [`plan-format/berzerk-plan.schema.json`](plan-format/berzerk-plan.schema.json) for the spec.

**Live Workout Logging**
- Sets-first header progress (`completed/total SETS`) alongside a live session clock.
- Shows your previous session's weight and reps inline for each set, with one-tap paste-previous support.
- Tap any exercise title mid-workout to peek at its **Past Sessions, PRs & 1RM Chart** without leaving your session.
- **Sticky per-exercise machine/setup notes** that follow each exercise across workouts, plans, and backups.
- Mid-workout exercise swapping filtered by muscle group or search, defaulting to **This Session Only** with an option to update the plan permanently.
- Per-exercise rest timer with haptics, local notifications, and a barbell plate calculator (kg / lb).
- Post-workout summary screen leading with **Working Sets**, **PRs Hit**, top-set comparisons, and **e1RM % deltas**.

**History, Editing & Progress**
- Edit logged sets (weight, reps, add/remove sets) or delete past/today's workouts directly from Home or Calendar; deleting a workout automatically rebuilds PRs and rewinds the cycle pointer if needed.
- Exercise Profiles include a scrollable **Past Sessions** set log below the 1RM progression chart (tappable to open `CalendarDay`).
- PR tracking for estimated 1RM and heaviest weight. The first time you log an exercise sets a baseline; PRs trigger from the second session onward.
- Bodyweight and measurement logging with a 7-day moving average chart, plus per-entry delete.
- Pre-seeded exercise catalog + online wger directory search (with 7-day offline cache & retry) and custom exercise creation with editable muscle/equipment tags.
- Full local JSON backup/restore (`src/backup/`).

**iOS UI, Live Activities & Widgets**
- Dark & Light theme palettes with flat architectural matte cards, dot-grid backdrop, and a floating pill tab bar with thumb scrubbing.
- Lock Screen & Dynamic Island Live Activity (`BerzerkRestLiveActivity`) with Whole Workout, Rest Only, and Off modes plus Always-On Display luminance dimming.
- Home Screen and Lock Screen widgets (`BerzerkNextUpWidget`) via `expo-widgets` showing your next workout and cycle progress (available in native/EAS iOS builds; not loaded in Expo Go).

## Stack

- React Native 0.88 / Expo SDK 58 / React 19 / TypeScript
- React Navigation v7 (Native Stack + custom Bottom Tab Bar)
- `expo-sqlite` (native) and `@react-native-async-storage/async-storage` (web)
- `react-native-gesture-handler`, `react-native-reanimated`, `react-native-svg`
- `expo-glass-effect`, `expo-blur`, `expo-haptics`, `expo-notifications`, `expo-widgets`

## Running locally

Requires Node.js 20+ and Expo Go (or an iOS/Android simulator or dev build).

```bash
git clone https://github.com/snowmannnnnnnnn/berzerk.git
cd berzerk
npm install
npx expo start
```

Other targets:

```bash
npm run ios
npm run android
npm run web
```

For native iOS builds with widgets:

```bash
eas build --platform ios
```

## Project layout

```text
plan-format/     .plan.json spec and JSON schema
src/
  components/    Shared UI (GlassSurface, PillTabBar, RestBar, modals, etc.)
  database/      SQLite/web schema and repositories
  plan/          Plan validator, importer, exporter, starter template
  screens/       Home, Calendar, Workouts, Progress, ActiveWorkout, etc.
  theme/         Colors, spacing, radii
  types/         Shared TypeScript types
  utils/         Schedule projection, PR/1RM math, plate math
  widgets/       expo-widgets definitions and state sync
```

## License

MIT
