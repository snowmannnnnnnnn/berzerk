export interface WidgetExercisePreview {
  name: string;
  detail: string;
  restLabel: string;
}

export interface BerzerkWidgetSnapshot {
  dayLabel: string;
  title: string;
  badge: string;
  accentHex: string;
  weekLabel: string;
  cycleCompleted: number;
  cycleTotal: number;
  cycleDots: boolean[];
  isRestDay: boolean;
  isDeload: boolean;
  exerciseCount: number;
  totalWorkingSets: number;
  exercises: WidgetExercisePreview[];
  routineId: string | null;
  deepLinkUrl: string;
}

export const FALLBACK_WIDGET_SNAPSHOT: BerzerkWidgetSnapshot = {
  dayLabel: 'DAY 1',
  title: 'BERZERK',
  badge: 'LIFT',
  accentHex: '#D7F36B',
  weekLabel: 'Wk 1',
  cycleCompleted: 0,
  cycleTotal: 6,
  cycleDots: [false, false, false, false, false, false, false],
  isRestDay: false,
  isDeload: false,
  exerciseCount: 0,
  totalWorkingSets: 0,
  exercises: [
    {
      name: 'Open BERZERK to load your plan',
      detail: 'Working sets only · Cycle synced',
      restLabel: 'Start',
    },
  ],
  routineId: null,
  deepLinkUrl: 'berzerk://home',
};
