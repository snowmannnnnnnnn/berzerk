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
  bgHex?: string;
  cardHex?: string;
  elevHex?: string;
  borderHex?: string;
  buttonTextHex?: string;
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
  weeklySetsCount?: number;
  weeklySetsLabel?: string;
  weeklySetsDeltaLabel?: string;
  weeklySetsDeltaPos?: boolean;
  todayPrCount?: number;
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
  accentHex: '#FF2E43',
  bgHex: '#0A0D13',
  cardHex: '#121722',
  elevHex: '#1B2333',
  borderHex: '#2A354D',
  buttonTextHex: '#FFFFFF',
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
  weeklySetsCount: 0,
  weeklySetsLabel: '0 SETS',
  weeklySetsDeltaLabel: 'THIS WEEK',
  weeklySetsDeltaPos: true,
  todayPrCount: 0,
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
