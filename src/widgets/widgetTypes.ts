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
  isCompletedToday: boolean;
  completedSummary: string;
  completedDurationLabel: string;
  tomorrowLabel: string;
  tomorrowShortLabel: string;
  sessionMetaLabel: string;
  weeklyVolumeLabel: string;
  weeklyVolumeDeltaLabel: string;
  weeklyVolumeDeltaPos: boolean;
  streakLabel: string;
  latestPrTitle: string;
  latestPrValue: string;
  fourthTileLabel: string;
  fourthTileValue: string;
  fourthTileSub: string;
  weekSplitLabels: string[];
  exerciseCount: number;
  totalWorkingSets: number;
  exercises: WidgetExercisePreview[];
  routineId: string;
  deepLinkUrl: string;
}

export const FALLBACK_WIDGET_SNAPSHOT: BerzerkWidgetSnapshot = {
  dayLabel: 'DAY 1',
  title: 'BERZERK',
  badge: 'LIFT',
  accentHex: '#91A8C0',
  weekLabel: 'Wk 1',
  cycleCompleted: 0,
  cycleTotal: 6,
  cycleDots: [false, false, false, false, false, false, false],
  isRestDay: false,
  isDeload: false,
  isCompletedToday: false,
  completedSummary: '',
  completedDurationLabel: '',
  tomorrowLabel: '',
  tomorrowShortLabel: '',
  sessionMetaLabel: 'Open BERZERK to load your plan',
  weeklyVolumeLabel: '0 kg',
  weeklyVolumeDeltaLabel: 'This week',
  weeklyVolumeDeltaPos: true,
  streakLabel: 'Start cycle',
  latestPrTitle: 'Log a lift to track PRs',
  latestPrValue: '—',
  fourthTileLabel: 'WEEKLY SETS',
  fourthTileValue: '0 sets',
  fourthTileSub: 'Mon–Sun',
  weekSplitLabels: ['—', '—', '—', '—', '—', '—', '—'],
  exerciseCount: 0,
  totalWorkingSets: 0,
  exercises: [
    {
      name: 'Open BERZERK to load your plan',
      detail: 'Working sets only · Cycle synced',
      restLabel: 'Open',
    },
  ],
  routineId: '',
  deepLinkUrl: 'berzerk://home',
};
