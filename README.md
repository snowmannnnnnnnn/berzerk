# 🐺 BERZERK

> **Offline-First Strength Tracking & Mesocycle Periodization Engine**  
> Merging the structured monthly programming and periodization features of **Trainerize** with the live set logging, on-the-fly exercise swapping, and PR mechanics of **Hevy**.

---

## ⚡ Features

### 📅 1. Mesocycle & Monthly Calendar Planner (Trainerize-Style)
- **Monthly Schedule Grid**: Interactive calendar mapping workout splits to specific days of the month.
- **Auto-Generate Mesocycle**: Choose your split rotation (e.g. *Push → Pull → Legs* or *Upper → Lower*) and training days of the week to automatically populate the entire month.
- **Daily Lift Recognition**: The Home / Today dashboard immediately displays today's assigned workout and upcoming training sessions.

### 🏋️ 2. In-Gym Live Workout Tracker & Set Logger (Hevy-Style)
- **Ghost Values for Progressive Overload**: Automatically renders your exact weights and reps from the previous session for every exercise.
- **Set Categorization**: Track **Normal (`N`)**, **Warm-up (`W`)**, **Drop sets (`D`)**, and **Failure sets (`F`)**.
- **On-the-Fly Exercise Swapping**: Swap any exercise mid-workout (Trainerize style) with instant muscle-group filtered substitutes or free search.
- **Floating Rest Timer**: Automatic & customizable countdown timer with haptic cues.
- **Barbell Plate Calculator**: Instant visual breakdown of barbell plates to load per side (in KG or LBS).

### 🏆 3. Personal Record (PR) & 1RM Progression Engine
- **Automated PR Detection**: Calculates estimated 1-Rep Max (Epley & Brzycki equations), all-time heaviest weight, and max volume.
- **In-Session PR Celebrations**: Visual badge celebration modal whenever a milestone or all-time PR is broken.
- **Exercise Strength Curves**: Interactive progression graphs displaying estimated 1RM over time and rep max calculations (1RM, 3RM, 5RM, 8RM, 10RM).

### 📈 4. Body Metrics & 7-Day Rolling Trendlines
- **Daily Bodyweight Logger**: Log daily weight and body measurements (waist, chest, arms, thighs).
- **7-Day Moving Average Graph**: Smooths out daily fluid and hydration fluctuations with interactive dual-line trend charts.

### 📚 5. 120+ Exercise Catalog
- Pre-seeded database categorized by primary muscle group, secondary muscles, equipment type, and movement patterns (Squat, Hinge, Push, Pull, Lunge, Core).
- Custom exercise creator.

---

## 🛠️ Tech Stack & Architecture

- **Framework**: [React Native](https://reactnative.dev/) with [Expo](https://expo.dev/) (SDK 52) & TypeScript
- **Navigation**: React Navigation (Bottom Tabs + Native Stack)
- **Persistence**: Offline-First Local SQLite (`expo-sqlite` with WAL mode & AsyncStorage fallback for web)
- **UI & Icons**: Custom Dark Theme, Lucide Icons (`lucide-react-native`), and `react-native-svg` Charts

---

## 🚀 Getting Started

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (LTS v20+ recommended)
- [Expo Go App](https://expo.dev/go) on your iOS or Android device (optional for mobile testing)

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/snowmannnnnnnnn/berzerk.git
cd berzerk

# Install dependencies
npm install
```

### 3. Run the App
```bash
# Start the Expo development server
npx expo start

# Or directly run in web browser:
npx expo start --web
```

---

## 📜 License
MIT License. Free to use and build upon.
