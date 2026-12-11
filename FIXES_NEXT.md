# BERZERK — Immediate Bugs & Fixes (Next Pass)

High-priority bugs spotted during live TestFlight testing on Dec 11 — to be fixed immediately in the next build (separate from long-term roadmap items in `FUTURE_FEATURES.md`).

---

## 1. Duplicate Workout Logged Twice (High Priority)
- [x] **Prevent duplicate saves in `handleFinishWorkout`:** Doing a workout once saved two identical `Pull B` logs (`186 min · 14,846 kg · 20 sets`, double checkmarks on `FRI 11`, double-counted `THIS WEEK VOLUME`, and duplicate entries on `HomeScreen` and `CalendarDayScreen`).
  - **Root cause:** [ActiveWorkoutScreen.tsx](src/screens/ActiveWorkoutScreen.tsx#L805-L966) has no `isFinishing` state / synchronous ref lock at the start of `handleFinishWorkout`. Because it awaits `getLastLogForRoutine` and `PRRepository.evaluateExerciseSessionPRs` in a loop before setting `finishedOrDiscardedRef.current = true` at line 951 — and the `FINISH` button isn't disabled/loading — a double-tap or retry triggers two concurrent `WorkoutLogRepository.save()` calls with different `wlog_${Date.now()}` IDs.
  - **Fix:**
    - Add a synchronous `finishingRef` guard at the very top of `handleFinishWorkout` + `isFinishing` loading/disabled state on the Finish button.
    - Use a deterministic per-session `workoutLogId` (generated once when the session starts and stored in the draft) or deduplicate on `(routineId, startTime)` in `WorkoutLogRepository.save()` so even an edge-case retry updates in place instead of creating a second row.
    - *(Note: user can safely delete one of the two duplicate `Pull B` cards via the red trash icon on Home to clean up today's volume immediately.)*

---

## 2. Battery Drain During Workouts (High Priority — 20% drain in ~19m onscreen)
- [x] **Eliminate full-screen 1–2 Hz re-renders in `ActiveWorkoutScreen`:** [ActiveWorkoutScreen.tsx](src/screens/ActiveWorkoutScreen.tsx#L246-L261) calls `setNowMs(Date.now())` every `500ms` (resting) / `1000ms` (active) on the root 2,052-line screen, forcing React + GPU to re-render `<AmbientBackdrop />` (full-screen SVG dot pattern), `GlassSurface` / `BlurView`, and every exercise card & Reanimated `SwipeableSetRow` 1–2×/sec for the entire session.
  - Isolate the elapsed header clock and active `RestBar` countdown into tiny `React.memo` leaf components so the main workout screen renders `0` times/sec while timers tick.
  - Wrap `<AmbientBackdrop />` ([AmbientBackdrop.tsx](src/components/AmbientBackdrop.tsx)) in `React.memo` and evaluate lighter backdrop rendering if SVG `<Pattern>` still spikes GPU.
  - Pause JS `setInterval` completely whenever `AppState.currentState !== 'active'`, syncing once on return to `'active'`.
- [x] **Stop lingering Live Activity / Dynamic Island drain:** `BZ` stayed active in the Dynamic Island long after the workout finished (`staleDate` defaults to 4 hours in [liveActivityManager.ts](src/widgets/liveActivityManager.ts#L105), and `dateStyle="timer"` ticks every second on Dynamic Island / Lock Screen / Always-On Display).
  - `await endRestLiveActivity()` cleanly on workout finish/discard and audit why instances survive.
  - Consider defaulting Live Activity mode to `'rest'` (only active during rest intervals) and tightening `staleDate`.
- [x] **Reduce rest-timer notification churn:** iOS flagged *"BERZERK sent notifications frequently"* — avoid unnecessary OS notification scheduling/churn while foregrounded and ensure clean cancellation.

---

## 3. Dynamic Island & Lock Screen Banner Bugs
- [x] **Timer counts up instead of down & looks wonky:** Check `Text` `timerInterval` / `countsDown` props in `@expo/ui/swift-ui` ([BerzerkRestLiveActivity.tsx](src/widgets/BerzerkRestLiveActivity.tsx#L58-L70), lines 104–116, 205–214) and `ProgressView` `countsDown={false}` (lines 72–76, 123–127, 217–221).
- [x] **Tapping Dynamic Island OR Lock Screen Live Activity banner goes to Home instead of the active workout:** [liveActivityManager.ts](src/widgets/liveActivityManager.ts#L117) hardcodes `'berzerk://home'` for the whole Live Activity (both Dynamic Island and Lock Screen banner), which [App.tsx](App.tsx#L202) routes to `MainTabs → Home`. Switch to a dedicated deep link (e.g. `berzerk://active-workout`) that opens/focuses the ongoing `ActiveWorkout` instead of navigating back to Home. Also verify rest-complete notification taps don't redirect to Home.
- [x] **Timer stays on Dynamic Island after finishing:** Audit `endRestLiveActivity()` / `syncWorkoutLiveActivity()` when rest hits `0` (including background completion / `staleDate`) and when a workout is finished or discarded (`ActiveWorkoutScreen.tsx:972` doesn't `await` it before `navigation.replace`).
- [x] **Numbers overlap the circle:** Fix the Dynamic Island circular progress / compact layout overlap (SwiftUI `ProgressView(timerInterval:)` draws a default timer text label inside/over the circular ring + check `compactTrailing` `frame({ maxWidth: 42 })` in [BerzerkRestLiveActivity.tsx](src/widgets/BerzerkRestLiveActivity.tsx#L58-L77)).
