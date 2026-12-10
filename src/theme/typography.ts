import { TextStyle } from 'react-native';

/**
 * BERZERK Cockpit Typography System
 * - Wordmark: Unbounded Black (wide motorsport authority)
 * - Display / Headers / Buttons: Oxanium (45° chamfered cockpit HUD)
 * - Body / Notes / Descriptions: Barlow (squared-shoulder industrial legibility)
 * - Telemetry / Timers / KG / Reps / Dates: JetBrains Mono (tabular-nums)
 */
export const FontFamily = {
  wordmark: 'Unbounded_900Black',

  displayMedium: 'Oxanium_500Medium',
  displaySemiBold: 'Oxanium_600SemiBold',
  displayBold: 'Oxanium_700Bold',
  displayExtraBold: 'Oxanium_800ExtraBold',

  bodyRegular: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodySemiBold: 'Barlow_600SemiBold',
  bodyBold: 'Barlow_700Bold',

  monoRegular: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const Typography: Record<string, TextStyle> = {
  wordmark: {
    fontFamily: FontFamily.wordmark,
    fontSize: 22,
    letterSpacing: 1.2,
  },
  heroTitle: {
    fontFamily: FontFamily.displayExtraBold,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: 0.6,
  },
  screenTitle: {
    fontFamily: FontFamily.displayBold,
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: 0.8,
  },
  sectionTitle: {
    fontFamily: FontFamily.displayBold,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 1.2,
  },
  cardTitle: {
    fontFamily: FontFamily.displayBold,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.4,
  },
  button: {
    fontFamily: FontFamily.displayBold,
    fontSize: 14,
    letterSpacing: 1.0,
  },
  body: {
    fontFamily: FontFamily.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
  },
  bodySmall: {
    fontFamily: FontFamily.bodyRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  telemetryHero: {
    fontFamily: FontFamily.monoBold,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  telemetryValue: {
    fontFamily: FontFamily.monoBold,
    fontSize: 15,
    lineHeight: 19,
    fontVariant: ['tabular-nums'],
  },
  telemetryInput: {
    fontFamily: FontFamily.monoBold,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  microLabel: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 1.1,
    fontVariant: ['tabular-nums'],
  },
};
