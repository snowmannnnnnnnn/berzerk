import { Platform, Share } from 'react-native';
import { PlanFileV1 } from './planTypes';

export function getStarterPlanTemplate(): PlanFileV1 {
  return {
    $schema: './berzerk-plan.schema.json',
    formatVersion: 1,
    plan: {
      id: 'ppl-weekly-starter',
      name: 'PPL 6-Day Starter',
      notes: 'Weekday-pinned Pull / Legs / Push split with Sunday rest.',
    },
    cycle: ['pull-a', 'legs-a', 'push-a', 'pull-b', 'legs-b', 'push-b', 'rest'],
    weeklySchedule: {
      mon: 'pull-a',
      tue: 'legs-a',
      wed: 'push-a',
      thu: 'pull-b',
      fri: 'legs-b',
      sat: 'push-b',
      sun: null,
    },
    restRules: {
      byReps: [
        { upToReps: 8, seconds: 180 },
        { upToReps: 12, seconds: 120 },
        { upToReps: 15, seconds: 90 },
        { upToReps: 999, seconds: 60 },
      ],
    },
    exercises: [
      {
        id: 'weighted-pull-up',
        name: 'Weighted Pull-Ups',
        muscle: 'Back',
        equipment: 'Bodyweight',
        movementPattern: 'Vertical Pull',
      },
      {
        id: 'barbell-row',
        name: 'Barbell Bent-Over Row',
        muscle: 'Back',
        equipment: 'Barbell',
        movementPattern: 'Horizontal Pull',
      },
      {
        id: 'back-squat',
        name: 'Barbell Back Squat',
        muscle: 'Quadriceps',
        equipment: 'Barbell',
        movementPattern: 'Squat',
      },
      {
        id: 'romanian-deadlift',
        name: 'Romanian Deadlift',
        muscle: 'Hamstrings',
        equipment: 'Barbell',
        movementPattern: 'Hinge',
      },
      {
        id: 'incline-db-press',
        name: 'Incline Dumbbell Press',
        muscle: 'Chest',
        equipment: 'Dumbbell',
        movementPattern: 'Horizontal Push',
      },
      {
        id: 'overhead-press',
        name: 'Overhead Press',
        muscle: 'Shoulders',
        equipment: 'Barbell',
        movementPattern: 'Vertical Push',
      },
    ],
    days: [
      {
        id: 'pull-a',
        name: 'Pull A',
        description: 'Vertical + horizontal pulling',
        exercises: [
          {
            exerciseId: 'weighted-pull-up',
            model: 'Double Progression',
            restSeconds: 180,
            sets: [{ reps: [5, 7] }, { reps: [5, 7] }, { reps: [5, 7] }],
            notes: 'Add 2.5 kg once all sets hit 7 reps.',
          },
          {
            exerciseId: 'barbell-row',
            model: 'Double Progression',
            restSeconds: 150,
            sets: [{ reps: [8, 10] }, { reps: [8, 10] }, { reps: [8, 10] }],
          },
        ],
      },
      {
        id: 'legs-a',
        name: 'Legs A',
        description: 'Quad-focused squat + hinge',
        exercises: [
          {
            exerciseId: 'back-squat',
            model: 'Top Set + Backoff',
            restSeconds: 180,
            sets: [{ reps: 5 }, { reps: [6, 8] }, { reps: [6, 8] }],
          },
          {
            exerciseId: 'romanian-deadlift',
            model: 'Double Progression',
            restSeconds: 150,
            sets: [{ reps: [8, 10] }, { reps: [8, 10] }, { reps: [8, 10] }],
          },
        ],
      },
      {
        id: 'push-a',
        name: 'Push A',
        description: 'Incline press + overhead strength',
        exercises: [
          {
            exerciseId: 'incline-db-press',
            model: 'Double Progression',
            restSeconds: 150,
            sets: [{ reps: [8, 10] }, { reps: [8, 10] }, { reps: [8, 10] }],
          },
          {
            exerciseId: 'overhead-press',
            model: 'Double Progression',
            restSeconds: 150,
            sets: [{ reps: [6, 8] }, { reps: [6, 8] }, { reps: [6, 8] }],
          },
        ],
      },
      {
        id: 'pull-b',
        name: 'Pull B',
        description: 'Back volume & thickness',
        exercises: [
          {
            exerciseId: 'barbell-row',
            model: 'Double Progression',
            restSeconds: 150,
            sets: [{ reps: [8, 12] }, { reps: [8, 12] }, { reps: [8, 12] }],
          },
          {
            exerciseId: 'weighted-pull-up',
            model: 'Double Progression',
            restSeconds: 150,
            sets: [{ reps: [6, 10] }, { reps: [6, 10] }, { reps: [6, 10] }],
          },
        ],
      },
      {
        id: 'legs-b',
        name: 'Legs B',
        description: 'Posterior chain & hypertrophy',
        exercises: [
          {
            exerciseId: 'romanian-deadlift',
            model: 'Double Progression',
            restSeconds: 180,
            sets: [{ reps: [6, 8] }, { reps: [6, 8] }, { reps: [6, 8] }],
          },
          {
            exerciseId: 'back-squat',
            model: 'Double Progression',
            restSeconds: 150,
            sets: [{ reps: [8, 10] }, { reps: [8, 10] }, { reps: [8, 10] }],
          },
        ],
      },
      {
        id: 'push-b',
        name: 'Push B',
        description: 'Shoulder & upper chest emphasis',
        exercises: [
          {
            exerciseId: 'overhead-press',
            model: 'Double Progression',
            restSeconds: 150,
            sets: [{ reps: [6, 8] }, { reps: [6, 8] }, { reps: [6, 8] }],
          },
          {
            exerciseId: 'incline-db-press',
            model: 'Double Progression',
            restSeconds: 120,
            sets: [{ reps: [10, 12] }, { reps: [10, 12] }, { reps: [10, 12] }],
          },
        ],
      },
    ],
  };
}

export function getPlanFormatLlmGuide(): string {
  return `# BERZERK Plan Format v1 (AI Conversion Guide)

Paste this prompt along with your training program (notes, spreadsheet, or PDF) into ChatGPT / Claude / Gemini to generate a valid \`.plan.json\` file:

---

## Prompt to Copy
> Convert my workout program into a single valid JSON file conforming strictly to BERZERK Plan Format v1 below. Output **only** raw JSON (no markdown fences, no commentary).
>
> Rules:
> 1. All \`id\` fields (\`plan.id\`, \`exercises[].id\`, \`days[].id\`) must be lowercase-with-dashes (\`^[a-z0-9]+(?:-[a-z0-9]+)*$\`). \`days[].id\` cannot be \`"rest"\`.
> 2. **Working sets only** (no warm-up sets). Each set only needs \`{ "reps": 6 }\` or \`{ "reps": [8, 12] }\`.
> 3. Omit \`weightKg\` unless explicitly seeding weights.
> 4. If workouts happen on fixed days of the week (e.g. Pull on Monday, Legs on Tuesday), include \`weeklySchedule\` mapping \`"mon"\`–\`"sun"\` to a \`days[].id\` or \`null\` for rest days.
> 5. Every \`days[].exercises[].exerciseId\` must exist in top-level \`exercises[]\`, and every entry in \`cycle[]\` / \`weeklySchedule\` must match a \`days[].id\` or \`"rest"\` / \`null\`.

## Top-Level Structure (\`formatVersion: 1\`)
- \`"formatVersion"\`: \`1\` (required)
- \`"plan"\`: \`{ "id": "slug", "name": "Display Name", "startDate"?: "YYYY-MM-DD", "endDate"?: "YYYY-MM-DD", "durationWeeks"?: number, "notes"?: string }\`
- \`"cycle"\`: non-empty array of \`days[].id\` strings and/or \`"rest"\`
- \`"weeklySchedule"\` (optional): \`{ "mon": "pull-a", "tue": "legs-a", "wed": "push-a", "thu": "pull-b", "fri": "legs-b", "sat": "push-b", "sun": null }\`
- \`"restRules"\` (optional): \`{ "byReps": [{ "upToReps": 8, "seconds": 180 }, { "upToReps": 12, "seconds": 120 }] }\`
- \`"deloads"\` (optional): \`[{ "from": "YYYY-MM-DD", "to": "YYYY-MM-DD", "setsMultiplier": 0.5, "weightMultiplier": 0.9 }]\`
- \`"exercises"\`: \`[{ "id", "name", "muscle", "equipment", "movementPattern"?, "secondaryMuscles"?, "instructions"? }]\` (all optional text fields like \`secondaryMuscles\`, \`instructions\`, \`description\`, and \`notes\` must be plain strings, not arrays — use comma-separated text for \`secondaryMuscles\`)
  - Valid \`muscle\`: \`Chest\`, \`Back\`, \`Shoulders\`, \`Biceps\`, \`Triceps\`, \`Forearms\`, \`Quadriceps\`, \`Hamstrings\`, \`Glutes\`, \`Calves\`, \`Abs\`, \`Cardio\`, \`Full Body\`
  - Valid \`equipment\`: \`Barbell\`, \`Dumbbell\`, \`Cable\`, \`Machine\`, \`Bodyweight\`, \`EZ Bar\`, \`Kettlebell\`, \`Smith Machine\`, \`Bands\`, \`Other\`
- \`"days"\`: \`[{ "id", "name", "description"?, "exercises": [{ "exerciseId", "model"?, "restSeconds"?, "sets": [{ "reps": number | [min, max] }], "notes"? }] }]\`
`;
}

async function shareTextDocument(params: {
  filename: string;
  content: string;
  mimeType: string;
  uti: string;
  dialogTitle: string;
}): Promise<{ ok: boolean; message: string }> {
  const { filename, content, mimeType, uti, dialogTitle } = params;

  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    return { ok: true, message: `Downloaded ${filename}` };
  }

  const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');

  const file = new File(Paths.cache, filename);
  await file.write(content);
  const fileUri = file.uri;

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    await Share.share({ message: content, title: dialogTitle });
    return { ok: true, message: `Shared ${filename}` };
  }

  await Sharing.shareAsync(fileUri, {
    mimeType,
    dialogTitle,
    UTI: uti,
  });
  return { ok: true, message: `Ready to save ${filename}` };
}

export async function exportStarterTemplateJson(): Promise<{ ok: boolean; message: string }> {
  const template = getStarterPlanTemplate();
  return shareTextDocument({
    filename: 'berzerk-template.plan.json',
    content: JSON.stringify(template, null, 2),
    mimeType: 'application/json',
    uti: 'public.json',
    dialogTitle: 'Save BERZERK Starter Template',
  });
}

export async function exportLlmGuideMarkdown(): Promise<{ ok: boolean; message: string }> {
  return shareTextDocument({
    filename: 'berzerk-plan-format-guide.md',
    content: getPlanFormatLlmGuide(),
    mimeType: 'text/markdown',
    uti: 'public.plain-text',
    dialogTitle: 'Save BERZERK AI Format Guide',
  });
}
