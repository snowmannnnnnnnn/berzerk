# Plan: BERZERK — Offline-First Strength & Mesocycle Planner App

## Top-Level Overview
Build **BERZERK**, a personal offline-first strength tracking and workout planning mobile application using React Native (Expo) and local SQLite storage. The application merges the structured monthly programming and periodization features of **Trainerize** with the streamlined live set tracking, on-the-fly exercise swapping, PR calculations, and progressive overload mechanics of **Hevy**.

- **App Name**: `BERZERK`
- **GitHub Repository**: `https://github.com/snowmannnnnnnnn/berzerk.git`

---

## Sub-Tasks

### Sub-Task 1: Project Scaffolding & Local Database Architecture
- **Intent**: Initialize the Expo TypeScript project and construct the offline-first SQLite database schema supporting exercises, routines, calendar schedules, workout logs, and PRs.
- **Expected Outcomes**:
  - Functional Expo app running with TypeScript and navigation structure (Tabs: Today/Workout, Calendar/Plan, History/PRs, Profile/Metrics).
  - SQLite database initialized with migrations and pre-seeded with a comprehensive library of standard exercises (categorized by muscle group, movement pattern, and equipment).
- **Todo List**:
  - [ ] Initialize Expo app with TypeScript and navigation stack.
  - [ ] Define database schema for `exercises`, `routines`, `routine_exercises`, `calendar_schedules`, `workout_logs`, `set_logs`, `personal_records`, and `body_metrics`.
  - [ ] Implement database client and repository services for CRUD operations.
  - [ ] Create seed migration for default exercise catalog with muscle groups and equipment tags.
- **Relevant Context**: Root directory project setup, SQLite configuration, schema definition.
- **Status**: [x] done

---

### Sub-Task 2: Workout Template Library, Routine Builder & Monthly Calendar Planner
- **Intent**: Allow lifters to view all saved workout templates, construct custom workout routines (splits, exercises, target sets, rep ranges), and assign them across a dynamic monthly calendar.
- **Expected Outcomes**:
  - Comprehensive Workout Library view listing all saved workout templates and past completed workout logs.
  - Lifter can create and edit custom workout templates (e.g., Push, Pull, Legs, Upper, Lower).
  - Monthly calendar view that maps routines to specific days and displays upcoming scheduled workouts.
  - Daily suggestion view showing "Today's Lift" based on the monthly schedule.
- **Todo List**:
  - [x] Build Workout Library / Templates list screen with quick-start and edit actions.
  - [x] Build routine creation interface with exercise picker and target parameters (sets, rep ranges, target RPE).
  - [x] Build monthly and weekly calendar planner interface to assign/reassign workouts to specific dates.
  - [x] Implement routine rotation/frequency generator (e.g., auto-populate PPL or 4-day split across the month).
  - [x] Connect home dashboard to automatically detect and display the scheduled workout for the current date.
- **Relevant Context**: Sub-Task 1 schema (`routines`, `routine_exercises`, `calendar_schedules`).
- **Status**: [x] done

---

### Sub-Task 3: Live Workout Tracking & On-the-Fly Exercise Swapping
- **Intent**: Provide a fast, frictionless in-gym logging experience with previous performance references, set types, live exercise substitution (Trainerize style), and rest timer.
- **Expected Outcomes**:
  - Interactive workout logging screen loaded from the scheduled routine or an empty session.
  - On-the-fly exercise swap feature allowing lifters to replace an exercise mid-workout (with muscle-group filtered suggestions or search).
  - Set-by-set input (Weight, Reps, RPE) with support for Warm-up, Normal, Drop, and Failure set types.
  - Automatic display of previous session's performance for each exercise.
  - Integrated customizable rest timer and barbell plate calculator helper.
- **Todo List**:
  - [x] Build live workout execution screen with dynamic set rows and completion checkboxes.
  - [x] Implement "Swap Exercise" action sheet/modal to replace an exercise on the fly during a session.
  - [x] Implement previous workout query to render ghost/placeholder values for progressive overload.
  - [x] Implement set type tagging (`W` for Warm-up, `N` for Normal, `D` for Drop set, `F` for Failure).
  - [x] Implement active rest countdown timer with vibration/sound cues upon completion.
  - [x] Implement quick plate calculator modal (calculating required plates for target weight).
  - [x] Save completed workout session into `workout_logs` and `set_logs`.
- **Relevant Context**: Sub-Task 1 & 2 entities (`workout_logs`, `set_logs`).
- **Status**: [x] done

---

### Sub-Task 4: Personal Record (PR) & Progression Engine
- **Intent**: Automatically detect, calculate, and store PR milestones (1RM, Rep Maxes, Volume records) upon set completion.
- **Expected Outcomes**:
  - Real-time calculation of estimated 1-Rep Max (1RM) using standard formulas (Epley / Brzycki).
  - Automated PR recognition (Heaviest Weight, Best Estimated 1RM, Max Volume, Rep-specific PRs).
  - In-workout PR visual badge notification.
  - Exercise details screen displaying historical PRs and progression graphs over time.
- **Todo List**:
  - [x] Build 1RM and rep max calculation utilities.
  - [x] Implement PR evaluator triggered upon set completion to compare against `personal_records` table.
  - [x] Add visual PR celebration modal/badge inside the live workout logger.
  - [x] Build exercise history and analytics screen featuring strength progression charts and PR timeline.
- **Relevant Context**: Calculation utilities, `personal_records` repository.
- **Status**: [x] done

---

### Sub-Task 5: Body Metrics & Weight Tracking Module
- **Intent**: Allow users to track daily bodyweight, calculate rolling moving averages, and record body measurements.
- **Expected Outcomes**:
  - Quick-log screen for daily bodyweight and body measurements (waist, arms, chest, legs).
  - Visual charts showing bodyweight trends alongside rolling 7-day average.
- **Todo List**:
  - [x] Build bodyweight and measurement logging interface.
  - [x] Implement rolling 7-day average calculation for weight tracking to smooth out fluid fluctuations.
  - [x] Build chart visualization for bodyweight over 30d/90d/All-time intervals.
- **Relevant Context**: `body_metrics` table and chart component.
- **Status**: [x] done

---

### Sub-Task 6: Verification, Testing & End-to-End Flow Validation
- **Intent**: Perform end-to-end verification of all integrated features, database persistence, and user workflows.
- **Expected Outcomes**:
  - Verified end-to-end flow: Creating a template -> Scheduling across a month -> Launching today's workout -> Logging sets -> Breaking a PR -> Viewing updated metrics in history.
- **Todo List**:
  - [x] Test template creation and calendar schedule generation across multiple months.
  - [x] Test live workout completion, rest timer, and offline persistence in SQLite.
  - [x] Verify PR calculation edge cases (e.g. ties, lower reps with higher weights, bodyweight exercises).
  - [x] Run application build and verify smooth mobile performance.
- **Relevant Context**: All modules across the app.
- **Status**: [x] done
