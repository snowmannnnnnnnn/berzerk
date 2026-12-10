export type PaletteId =
  | 'auric'
  | 'triax'
  | 'fesar'
  | 'agsys'
  | 'asega'
  | 'gotek';

export type AppearanceMode = 'auto' | 'dark' | 'light';

export type SplitColorRamp = [string, string, string, string, string, string, string];

export interface ThemeColors {
  background: string;
  backgroundSecondary: string;
  card: string;
  cardElevated: string;
  cardBorder: string;
  borderLight: string;
  gridLine: string;

  primary: string;
  primarySoft: string;
  primaryBorder: string;
  primaryGlow: string;

  accent: string;
  accentSoft: string;

  // Functional cockpit telemetry roles
  telemetry: string;
  hazard: string;

  // Legacy aliases mapped to telemetry/hazard for backward compatibility
  peach: string;
  sky: string;

  gold: string;
  goldGlow: string;
  success: string;
  successGlow: string;
  warning: string;
  danger: string;
  dangerText: string;
  info: string;

  warmupBadge: string;
  normalBadge: string;
  dropBadge: string;
  failureBadge: string;

  text: string;
  textSecondary: string;
  textMuted: string;
  textDisabled: string;

  buttonBg: string;
  buttonText: string;
  inputBg: string;
  inputBorder: string;

  // Adaptive nav & overlay tokens
  navGlassTint: string;
  navUnselectedIcon: string;
  navUnselectedLabel: string;
  glassFallbackBg: string;
  glassFallbackBorder: string;
  heroCardBg: string;
  heroCardText: string;
  heroCtaBg: string;
  heroCtaText: string;
  ambientOpacity: number;

  // Curated 7-color harmonic split ramp (zero collisions up to 7 unique splits)
  splitColors: SplitColorRamp;
}

export interface PaletteMeta {
  id: PaletteId;
  code: string;
  name: string;
  tagline: string;
  tier: string;
  swatches: SplitColorRamp;
  dark: ThemeColors;
  light: ThemeColors;
}

export function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luma = r * 0.299 + g * 0.587 + b * 0.114;
  return luma > 152 ? '#0A0D13' : '#F4F6FA';
}

export const THEME_PALETTES: PaletteMeta[] = [
  // 01. AURIC GP — Default Flagship (Carbon, Racing Crimson & Aerospace Cobalt)
  {
    id: 'auric',
    code: '01',
    name: 'Auric GP',
    tagline: 'Carbon, Crimson & Cobalt',
    tier: 'FLAGSHIP',
    swatches: ['#0A0D13', '#121722', '#FF2E43', '#3B82FF', '#FFC400', '#22D97A', '#E8ECEF'],
    dark: {
      background: '#0A0D13',
      backgroundSecondary: '#0E121B',
      card: '#121722',
      cardElevated: '#1B2333',
      cardBorder: '#2A354D',
      borderLight: '#3A4969',
      gridLine: 'rgba(153, 166, 191, 0.20)',
      primary: '#FF2E43',
      primarySoft: 'rgba(255, 46, 67, 0.16)',
      primaryBorder: 'rgba(255, 46, 67, 0.42)',
      primaryGlow: 'rgba(255, 46, 67, 0.24)',
      accent: '#3B82FF',
      accentSoft: 'rgba(59, 130, 255, 0.16)',
      telemetry: '#3B82FF',
      hazard: '#FFC400',
      peach: '#FFC400',
      sky: '#3B82FF',
      gold: '#FFC400',
      goldGlow: 'rgba(255, 196, 0, 0.18)',
      success: '#22D97A',
      successGlow: 'rgba(34, 217, 122, 0.16)',
      warning: '#FF9500',
      danger: '#FF2E43',
      dangerText: '#FFFFFF',
      info: '#3B82FF',
      warmupBadge: '#FF9500',
      normalBadge: '#FF2E43',
      dropBadge: '#9D6BFF',
      failureBadge: '#FF2E43',
      text: '#F2F5FA',
      textSecondary: '#99A6BF',
      textMuted: '#7685A3',
      textDisabled: '#465169',
      buttonBg: '#FF2E43',
      buttonText: '#FFFFFF',
      inputBg: '#0C1018',
      inputBorder: '#2D3A54',
      navGlassTint: 'rgba(18, 23, 34, 0.94)',
      navUnselectedIcon: '#8D9BB5',
      navUnselectedLabel: '#8D9BB5',
      glassFallbackBg: 'rgba(18, 23, 34, 0.96)',
      glassFallbackBorder: '#2A354D',
      heroCardBg: '#121722',
      heroCardText: '#F2F5FA',
      heroCtaBg: '#FF2E43',
      heroCtaText: '#FFFFFF',
      ambientOpacity: 0.20,
      splitColors: ['#FF2E43', '#3B82FF', '#FFC400', '#22D97A', '#A8B8D8', '#FF7A2F', '#9D6BFF'],
    },
    light: {
      background: '#E8ECEF',
      backgroundSecondary: '#DFE5EA',
      card: '#F7F9FA',
      cardElevated: '#DCE2E8',
      cardBorder: '#C2CBD4',
      borderLight: '#A8B4C0',
      gridLine: 'rgba(14, 20, 32, 0.15)',
      primary: '#D61C2F',
      primarySoft: 'rgba(214, 28, 47, 0.11)',
      primaryBorder: 'rgba(214, 28, 47, 0.34)',
      primaryGlow: 'rgba(214, 28, 47, 0.18)',
      accent: '#1A4FD6',
      accentSoft: 'rgba(26, 79, 214, 0.12)',
      telemetry: '#1A4FD6',
      hazard: '#B88200',
      peach: '#B88200',
      sky: '#1A4FD6',
      gold: '#B88200',
      goldGlow: 'rgba(184, 130, 0, 0.14)',
      success: '#147D47',
      successGlow: 'rgba(20, 125, 71, 0.14)',
      warning: '#B86200',
      danger: '#D61C2F',
      dangerText: '#FFFFFF',
      info: '#1A4FD6',
      warmupBadge: '#B86200',
      normalBadge: '#D61C2F',
      dropBadge: '#6B3FD6',
      failureBadge: '#D61C2F',
      text: '#0E1420',
      textSecondary: '#465369',
      textMuted: '#5F6E85',
      textDisabled: '#94A1B5',
      buttonBg: '#D61C2F',
      buttonText: '#FFFFFF',
      inputBg: '#EDF1F5',
      inputBorder: '#B9C4D0',
      navGlassTint: 'rgba(247, 249, 250, 0.94)',
      navUnselectedIcon: '#526075',
      navUnselectedLabel: '#526075',
      glassFallbackBg: 'rgba(247, 249, 250, 0.96)',
      glassFallbackBorder: '#C2CBD4',
      heroCardBg: '#F7F9FA',
      heroCardText: '#0E1420',
      heroCtaBg: '#D61C2F',
      heroCtaText: '#FFFFFF',
      ambientOpacity: 0.16,
      splitColors: ['#D61C2F', '#1A4FD6', '#B88200', '#147D47', '#3E4C63', '#C9560E', '#6B3FD6'],
    },
  },

  // 02. TRIAX SPEC — Definitely Muted (Stealth Carbon, Olive Armor & Sand-Bronze)
  {
    id: 'triax',
    code: '02',
    name: 'Triax Spec',
    tagline: 'Carbon, Olive & Titanium',
    tier: 'MUTED',
    swatches: ['#0B0D0F', '#14181B', '#283136', '#7E9478', '#B8A689', '#8394A6', '#D8E0E8'],
    dark: {
      background: '#0B0D0F',
      backgroundSecondary: '#0F1316',
      card: '#13181B',
      cardElevated: '#1B2226',
      cardBorder: '#283238',
      borderLight: '#39474F',
      gridLine: 'rgba(136, 154, 146, 0.18)',
      primary: '#D8E0E8',
      primarySoft: 'rgba(216, 224, 232, 0.13)',
      primaryBorder: 'rgba(216, 224, 232, 0.34)',
      primaryGlow: 'rgba(216, 224, 232, 0.18)',
      accent: '#7E9478',
      accentSoft: 'rgba(126, 148, 120, 0.16)',
      telemetry: '#7E9478',
      hazard: '#B8A689',
      peach: '#B8A689',
      sky: '#7E9478',
      gold: '#C7B48B',
      goldGlow: 'rgba(199, 180, 139, 0.16)',
      success: '#6FA87C',
      successGlow: 'rgba(111, 168, 124, 0.16)',
      warning: '#C99D5A',
      danger: '#C45A5A',
      dangerText: '#FFFFFF',
      info: '#8394A6',
      warmupBadge: '#C99D5A',
      normalBadge: '#D8E0E8',
      dropBadge: '#9890A6',
      failureBadge: '#C45A5A',
      text: '#EDF1F5',
      textSecondary: '#9CA8A3',
      textMuted: '#75827E',
      textDisabled: '#45504D',
      buttonBg: '#D8E0E8',
      buttonText: '#0B0D0F',
      inputBg: '#0E1215',
      inputBorder: '#2B363C',
      navGlassTint: 'rgba(19, 24, 27, 0.95)',
      navUnselectedIcon: '#8A9692',
      navUnselectedLabel: '#8A9692',
      glassFallbackBg: 'rgba(19, 24, 27, 0.96)',
      glassFallbackBorder: '#283238',
      heroCardBg: '#13181B',
      heroCardText: '#EDF1F5',
      heroCtaBg: '#D8E0E8',
      heroCtaText: '#0B0D0F',
      ambientOpacity: 0.18,
      splitColors: ['#D8E0E8', '#7E9478', '#B8A689', '#8394A6', '#A68888', '#70948E', '#9890A6'],
    },
    light: {
      background: '#E5E8E7',
      backgroundSecondary: '#DBE0DE',
      card: '#F3F5F4',
      cardElevated: '#DCE1DF',
      cardBorder: '#C1C9C6',
      borderLight: '#A8B3AF',
      gridLine: 'rgba(22, 30, 27, 0.14)',
      primary: '#181F1D',
      primarySoft: 'rgba(24, 31, 29, 0.10)',
      primaryBorder: 'rgba(24, 31, 29, 0.30)',
      primaryGlow: 'rgba(24, 31, 29, 0.14)',
      accent: '#4F6649',
      accentSoft: 'rgba(79, 102, 73, 0.14)',
      telemetry: '#4F6649',
      hazard: '#7D6C50',
      peach: '#7D6C50',
      sky: '#4F6649',
      gold: '#877242',
      goldGlow: 'rgba(135, 114, 66, 0.14)',
      success: '#3D754A',
      successGlow: 'rgba(61, 117, 74, 0.14)',
      warning: '#996B29',
      danger: '#A83838',
      dangerText: '#FFFFFF',
      info: '#4B5E73',
      warmupBadge: '#996B29',
      normalBadge: '#181F1D',
      dropBadge: '#615670',
      failureBadge: '#A83838',
      text: '#121716',
      textSecondary: '#4A5753',
      textMuted: '#63706C',
      textDisabled: '#939F9B',
      buttonBg: '#181F1D',
      buttonText: '#F3F5F4',
      inputBg: '#EAECEB',
      inputBorder: '#B8C2BF',
      navGlassTint: 'rgba(243, 245, 244, 0.95)',
      navUnselectedIcon: '#55615E',
      navUnselectedLabel: '#55615E',
      glassFallbackBg: 'rgba(243, 245, 244, 0.96)',
      glassFallbackBorder: '#C1C9C6',
      heroCardBg: '#F3F5F4',
      heroCardText: '#121716',
      heroCtaBg: '#181F1D',
      heroCtaText: '#F3F5F4',
      ambientOpacity: 0.14,
      splitColors: ['#181F1D', '#4F6649', '#7D6C50', '#4B5E73', '#7A5656', '#466B66', '#615670'],
    },
  },

  // 03. FESAR AERO — Balanced Classic (Marine Slate, Aero Blue & Canary Yellow)
  {
    id: 'fesar',
    code: '03',
    name: 'Fesar Aero',
    tagline: 'Aero Blue & Canary Gold',
    tier: 'AERO',
    swatches: ['#071017', '#0F1C26', '#2188E6', '#F5CE1A', '#5CE1E6', '#2EE58B', '#EAF4FA'],
    dark: {
      background: '#071017',
      backgroundSecondary: '#0B1620',
      card: '#0F1C26',
      cardElevated: '#162735',
      cardBorder: '#243D52',
      borderLight: '#335470',
      gridLine: 'rgba(92, 180, 230, 0.18)',
      primary: '#2188E6',
      primarySoft: 'rgba(33, 136, 230, 0.16)',
      primaryBorder: 'rgba(33, 136, 230, 0.44)',
      primaryGlow: 'rgba(33, 136, 230, 0.24)',
      accent: '#F5CE1A',
      accentSoft: 'rgba(245, 206, 26, 0.16)',
      telemetry: '#5CE1E6',
      hazard: '#F5CE1A',
      peach: '#F5CE1A',
      sky: '#5CE1E6',
      gold: '#F5CE1A',
      goldGlow: 'rgba(245, 206, 26, 0.18)',
      success: '#2EE58B',
      successGlow: 'rgba(46, 229, 139, 0.16)',
      warning: '#FF9F2E',
      danger: '#FF4557',
      dangerText: '#FFFFFF',
      info: '#5CE1E6',
      warmupBadge: '#FF9F2E',
      normalBadge: '#2188E6',
      dropBadge: '#9B7EFF',
      failureBadge: '#FF4557',
      text: '#EEF6FC',
      textSecondary: '#90AFC7',
      textMuted: '#6D8EA8',
      textDisabled: '#3E576B',
      buttonBg: '#2188E6',
      buttonText: '#FFFFFF',
      inputBg: '#0A141C',
      inputBorder: '#274259',
      navGlassTint: 'rgba(15, 28, 38, 0.95)',
      navUnselectedIcon: '#84A3BC',
      navUnselectedLabel: '#84A3BC',
      glassFallbackBg: 'rgba(15, 28, 38, 0.96)',
      glassFallbackBorder: '#243D52',
      heroCardBg: '#0F1C26',
      heroCardText: '#EEF6FC',
      heroCtaBg: '#2188E6',
      heroCtaText: '#FFFFFF',
      ambientOpacity: 0.20,
      splitColors: ['#2188E6', '#F5CE1A', '#5CE1E6', '#2EE58B', '#8FAAC4', '#FF8C42', '#9B7EFF'],
    },
    light: {
      background: '#E4EFF5',
      backgroundSecondary: '#D8E7F0',
      card: '#F5FAFC',
      cardElevated: '#D4E4EE',
      cardBorder: '#B4CCE0',
      borderLight: '#97B7D1',
      gridLine: 'rgba(12, 32, 52, 0.15)',
      primary: '#1469B8',
      primarySoft: 'rgba(20, 105, 184, 0.12)',
      primaryBorder: 'rgba(20, 105, 184, 0.36)',
      primaryGlow: 'rgba(20, 105, 184, 0.18)',
      accent: '#C49A00',
      accentSoft: 'rgba(196, 154, 0, 0.15)',
      telemetry: '#0E7887',
      hazard: '#C49A00',
      peach: '#C49A00',
      sky: '#0E7887',
      gold: '#B88D00',
      goldGlow: 'rgba(184, 141, 0, 0.14)',
      success: '#137A4B',
      successGlow: 'rgba(19, 122, 75, 0.14)',
      warning: '#C26700',
      danger: '#CC2538',
      dangerText: '#FFFFFF',
      info: '#1469B8',
      warmupBadge: '#C26700',
      normalBadge: '#1469B8',
      dropBadge: '#6746CC',
      failureBadge: '#CC2538',
      text: '#0C1A26',
      textSecondary: '#415A70',
      textMuted: '#5B748A',
      textDisabled: '#8EA5B8',
      buttonBg: '#1469B8',
      buttonText: '#FFFFFF',
      inputBg: '#E9F2F7',
      inputBorder: '#AEC6D9',
      navGlassTint: 'rgba(245, 250, 252, 0.95)',
      navUnselectedIcon: '#4E677D',
      navUnselectedLabel: '#4E677D',
      glassFallbackBg: 'rgba(245, 250, 252, 0.96)',
      glassFallbackBorder: '#B4CCE0',
      heroCardBg: '#F5FAFC',
      heroCardText: '#0C1A26',
      heroCtaBg: '#1469B8',
      heroCtaText: '#FFFFFF',
      ambientOpacity: 0.16,
      splitColors: ['#1469B8', '#B88D00', '#0E7887', '#137A4B', '#3E556B', '#C95A12', '#6746CC'],
    },
  },

  // 04. AG-SYS 97 — Japanese GT (Warm Graphite, Vermilion Red & Canopy Teal)
  {
    id: 'agsys',
    code: '04',
    name: 'AG-Sys 97',
    tagline: 'Vermilion, White & Teal',
    tier: 'GT SPEC',
    swatches: ['#0C0A0C', '#161316', '#F23827', '#34C7BD', '#EEF2F5', '#FFB020', '#5B8DEF'],
    dark: {
      background: '#0C0A0C',
      backgroundSecondary: '#110E11',
      card: '#161316',
      cardElevated: '#211C21',
      cardBorder: '#332C33',
      borderLight: '#473E47',
      gridLine: 'rgba(180, 170, 178, 0.18)',
      primary: '#F23827',
      primarySoft: 'rgba(242, 56, 39, 0.16)',
      primaryBorder: 'rgba(242, 56, 39, 0.44)',
      primaryGlow: 'rgba(242, 56, 39, 0.24)',
      accent: '#34C7BD',
      accentSoft: 'rgba(52, 199, 189, 0.16)',
      telemetry: '#34C7BD',
      hazard: '#FFB020',
      peach: '#FFB020',
      sky: '#34C7BD',
      gold: '#FFB020',
      goldGlow: 'rgba(255, 176, 32, 0.18)',
      success: '#30D17B',
      successGlow: 'rgba(48, 209, 123, 0.16)',
      warning: '#FFB020',
      danger: '#F23827',
      dangerText: '#FFFFFF',
      info: '#34C7BD',
      warmupBadge: '#FFB020',
      normalBadge: '#F23827',
      dropBadge: '#E06088',
      failureBadge: '#F23827',
      text: '#F5F6F7',
      textSecondary: '#B0A8B0',
      textMuted: '#867E86',
      textDisabled: '#544D54',
      buttonBg: '#F23827',
      buttonText: '#FFFFFF',
      inputBg: '#100D10',
      inputBorder: '#383038',
      navGlassTint: 'rgba(22, 19, 22, 0.95)',
      navUnselectedIcon: '#9C949C',
      navUnselectedLabel: '#9C949C',
      glassFallbackBg: 'rgba(22, 19, 22, 0.96)',
      glassFallbackBorder: '#332C33',
      heroCardBg: '#161316',
      heroCardText: '#F5F6F7',
      heroCtaBg: '#F23827',
      heroCtaText: '#FFFFFF',
      ambientOpacity: 0.20,
      splitColors: ['#F23827', '#34C7BD', '#EEF2F5', '#FFB020', '#5B8DEF', '#30D17B', '#E06088'],
    },
    light: {
      background: '#EFECEB',
      backgroundSecondary: '#E5E1DF',
      card: '#FAF9F8',
      cardElevated: '#E3DFDD',
      cardBorder: '#CCC6C3',
      borderLight: '#B5ADA9',
      gridLine: 'rgba(24, 18, 20, 0.14)',
      primary: '#D42819',
      primarySoft: 'rgba(212, 40, 25, 0.11)',
      primaryBorder: 'rgba(212, 40, 25, 0.35)',
      primaryGlow: 'rgba(212, 40, 25, 0.18)',
      accent: '#0E857D',
      accentSoft: 'rgba(14, 133, 125, 0.13)',
      telemetry: '#0E857D',
      hazard: '#BA7600',
      peach: '#BA7600',
      sky: '#0E857D',
      gold: '#B57300',
      goldGlow: 'rgba(181, 115, 0, 0.14)',
      success: '#177F49',
      successGlow: 'rgba(23, 127, 73, 0.14)',
      warning: '#BA7600',
      danger: '#D42819',
      dangerText: '#FFFFFF',
      info: '#0E857D',
      warmupBadge: '#BA7600',
      normalBadge: '#D42819',
      dropBadge: '#B53864',
      failureBadge: '#D42819',
      text: '#171315',
      textSecondary: '#574E52',
      textMuted: '#756B6F',
      textDisabled: '#A69CA0',
      buttonBg: '#D42819',
      buttonText: '#FFFFFF',
      inputBg: '#F2EFEE',
      inputBorder: '#C2BBB8',
      navGlassTint: 'rgba(250, 249, 248, 0.95)',
      navUnselectedIcon: '#61585C',
      navUnselectedLabel: '#61585C',
      glassFallbackBg: 'rgba(250, 249, 248, 0.96)',
      glassFallbackBorder: '#CCC6C3',
      heroCardBg: '#FAF9F8',
      heroCardText: '#171315',
      heroCtaBg: '#D42819',
      heroCtaText: '#FFFFFF',
      ambientOpacity: 0.15,
      splitColors: ['#D42819', '#0E857D', '#2D2729', '#BA7600', '#2E5EC4', '#177F49', '#B53864'],
    },
  },

  // 05. ASEGA GT — Cool Precision (Titanium Slate, Steel Cobalt & Signal Lime)
  {
    id: 'asega',
    code: '05',
    name: 'Asega GT',
    tagline: 'Steel Cobalt & Signal Lime',
    tier: 'PRECISION',
    swatches: ['#0A0F17', '#111926', '#4385E0', '#C4E840', '#38C6B8', '#DCE6F2', '#A682FF'],
    dark: {
      background: '#0A0F17',
      backgroundSecondary: '#0E1520',
      card: '#111926',
      cardElevated: '#192436',
      cardBorder: '#273752',
      borderLight: '#374D70',
      gridLine: 'rgba(130, 165, 214, 0.18)',
      primary: '#4385E0',
      primarySoft: 'rgba(67, 133, 224, 0.16)',
      primaryBorder: 'rgba(67, 133, 224, 0.44)',
      primaryGlow: 'rgba(67, 133, 224, 0.24)',
      accent: '#C4E840',
      accentSoft: 'rgba(196, 232, 64, 0.15)',
      telemetry: '#38C6B8',
      hazard: '#C4E840',
      peach: '#C4E840',
      sky: '#38C6B8',
      gold: '#C4E840',
      goldGlow: 'rgba(196, 232, 64, 0.16)',
      success: '#C4E840',
      successGlow: 'rgba(196, 232, 64, 0.16)',
      warning: '#FF9F43',
      danger: '#F25C78',
      dangerText: '#FFFFFF',
      info: '#38C6B8',
      warmupBadge: '#FF9F43',
      normalBadge: '#4385E0',
      dropBadge: '#A682FF',
      failureBadge: '#F25C78',
      text: '#EEF4FC',
      textSecondary: '#94A8C4',
      textMuted: '#7086A6',
      textDisabled: '#41526B',
      buttonBg: '#4385E0',
      buttonText: '#FFFFFF',
      inputBg: '#0C131D',
      inputBorder: '#2B3D59',
      navGlassTint: 'rgba(17, 25, 38, 0.95)',
      navUnselectedIcon: '#889DBA',
      navUnselectedLabel: '#889DBA',
      glassFallbackBg: 'rgba(17, 25, 38, 0.96)',
      glassFallbackBorder: '#273752',
      heroCardBg: '#111926',
      heroCardText: '#EEF4FC',
      heroCtaBg: '#4385E0',
      heroCtaText: '#FFFFFF',
      ambientOpacity: 0.20,
      splitColors: ['#4385E0', '#C4E840', '#DCE6F2', '#38C6B8', '#FF9F43', '#A682FF', '#F25C78'],
    },
    light: {
      background: '#E7EEF5',
      backgroundSecondary: '#DCE5F0',
      card: '#F7FAFC',
      cardElevated: '#D8E3EE',
      cardBorder: '#BAC9DB',
      borderLight: '#9FB3CC',
      gridLine: 'rgba(16, 30, 52, 0.14)',
      primary: '#2662BA',
      primarySoft: 'rgba(38, 98, 186, 0.12)',
      primaryBorder: 'rgba(38, 98, 186, 0.35)',
      primaryGlow: 'rgba(38, 98, 186, 0.18)',
      accent: '#638000',
      accentSoft: 'rgba(99, 128, 0, 0.14)',
      telemetry: '#127D73',
      hazard: '#638000',
      peach: '#638000',
      sky: '#127D73',
      gold: '#7A8C00',
      goldGlow: 'rgba(122, 140, 0, 0.14)',
      success: '#3F7D18',
      successGlow: 'rgba(63, 125, 24, 0.14)',
      warning: '#C26700',
      danger: '#CC2E4D',
      dangerText: '#FFFFFF',
      info: '#2662BA',
      warmupBadge: '#C26700',
      normalBadge: '#2662BA',
      dropBadge: '#6D47CC',
      failureBadge: '#CC2E4D',
      text: '#0F1929',
      textSecondary: '#475A75',
      textMuted: '#617591',
      textDisabled: '#93A5BD',
      buttonBg: '#2662BA',
      buttonText: '#FFFFFF',
      inputBg: '#ECF2F7',
      inputBorder: '#B3C3D6',
      navGlassTint: 'rgba(247, 250, 252, 0.95)',
      navUnselectedIcon: '#536782',
      navUnselectedLabel: '#536782',
      glassFallbackBg: 'rgba(247, 250, 252, 0.96)',
      glassFallbackBorder: '#BAC9DB',
      heroCardBg: '#F7FAFC',
      heroCardText: '#0F1929',
      heroCtaBg: '#2662BA',
      heroCtaText: '#FFFFFF',
      ambientOpacity: 0.15,
      splitColors: ['#2662BA', '#638000', '#384B66', '#127D73', '#C26700', '#6D47CC', '#CC2E4D'],
    },
  },

  // 06. GOTEK 45 — Very Colorful (Pitch Obsidian, Solar Yellow, Hyper Magenta & Canopy Teal)
  {
    id: 'gotek',
    code: '06',
    name: 'Gotek 45',
    tagline: 'Solar Yellow & Magenta',
    tier: 'HYPER',
    swatches: ['#0A090F', '#14121E', '#FFC814', '#F02E7D', '#2EE6D6', '#FF6B2B', '#9D5CFF'],
    dark: {
      background: '#0A090F',
      backgroundSecondary: '#0F0E17',
      card: '#14121E',
      cardElevated: '#1D1A2B',
      cardBorder: '#2E2A42',
      borderLight: '#433D5E',
      gridLine: 'rgba(176, 162, 214, 0.19)',
      primary: '#FFC814',
      primarySoft: 'rgba(255, 200, 20, 0.16)',
      primaryBorder: 'rgba(255, 200, 20, 0.44)',
      primaryGlow: 'rgba(255, 200, 20, 0.24)',
      accent: '#F02E7D',
      accentSoft: 'rgba(240, 46, 125, 0.17)',
      telemetry: '#2EE6D6',
      hazard: '#F02E7D',
      peach: '#F02E7D',
      sky: '#2EE6D6',
      gold: '#FFC814',
      goldGlow: 'rgba(255, 200, 20, 0.20)',
      success: '#32E875',
      successGlow: 'rgba(50, 232, 117, 0.16)',
      warning: '#FF6B2B',
      danger: '#F02E7D',
      dangerText: '#FFFFFF',
      info: '#2EE6D6',
      warmupBadge: '#FF6B2B',
      normalBadge: '#FFC814',
      dropBadge: '#9D5CFF',
      failureBadge: '#F02E7D',
      text: '#F7F5FC',
      textSecondary: '#ACA6C2',
      textMuted: '#847D9C',
      textDisabled: '#514B66',
      buttonBg: '#FFC814',
      buttonText: '#0A090F',
      inputBg: '#0E0C15',
      inputBorder: '#342F4A',
      navGlassTint: 'rgba(20, 18, 30, 0.95)',
      navUnselectedIcon: '#9B94B3',
      navUnselectedLabel: '#9B94B3',
      glassFallbackBg: 'rgba(20, 18, 30, 0.96)',
      glassFallbackBorder: '#2E2A42',
      heroCardBg: '#14121E',
      heroCardText: '#F7F5FC',
      heroCtaBg: '#FFC814',
      heroCtaText: '#0A090F',
      ambientOpacity: 0.22,
      splitColors: ['#FFC814', '#F02E7D', '#2EE6D6', '#FF6B2B', '#9D5CFF', '#32E875', '#E8ECF5'],
    },
    light: {
      background: '#EFEDF5',
      backgroundSecondary: '#E4E0EE',
      card: '#FAF9FC',
      cardElevated: '#E2DDEB',
      cardBorder: '#C8C1D9',
      borderLight: '#B0A6C7',
      gridLine: 'rgba(24, 18, 42, 0.14)',
      primary: '#D41E6A',
      primarySoft: 'rgba(212, 30, 106, 0.11)',
      primaryBorder: 'rgba(212, 30, 106, 0.35)',
      primaryGlow: 'rgba(212, 30, 106, 0.18)',
      accent: '#C48F00',
      accentSoft: 'rgba(196, 143, 0, 0.16)',
      telemetry: '#0D857B',
      hazard: '#D41E6A',
      peach: '#D41E6A',
      sky: '#0D857B',
      gold: '#B88400',
      goldGlow: 'rgba(184, 132, 0, 0.15)',
      success: '#168545',
      successGlow: 'rgba(22, 133, 69, 0.14)',
      warning: '#D45215',
      danger: '#D41E6A',
      dangerText: '#FFFFFF',
      info: '#0D857B',
      warmupBadge: '#D45215',
      normalBadge: '#D41E6A',
      dropBadge: '#6D35DB',
      failureBadge: '#D41E6A',
      text: '#141121',
      textSecondary: '#544E6B',
      textMuted: '#726B8A',
      textDisabled: '#A29BB8',
      buttonBg: '#FFC814',
      buttonText: '#141121',
      inputBg: '#F1EFF7',
      inputBorder: '#BEB6D1',
      navGlassTint: 'rgba(250, 249, 252, 0.95)',
      navUnselectedIcon: '#5F5878',
      navUnselectedLabel: '#5F5878',
      glassFallbackBg: 'rgba(250, 249, 252, 0.96)',
      glassFallbackBorder: '#C8C1D9',
      heroCardBg: '#FAF9FC',
      heroCardText: '#141121',
      heroCtaBg: '#FFC814',
      heroCtaText: '#141121',
      ambientOpacity: 0.16,
      splitColors: ['#C48F00', '#D41E6A', '#0D857B', '#D45215', '#6D35DB', '#168545', '#3B3452'],
    },
  },
];

export const DEFAULT_PALETTE_ID: PaletteId = 'auric';
export const DEFAULT_APPEARANCE_MODE: AppearanceMode = 'dark';

export function getPaletteById(id: string | null | undefined): PaletteMeta {
  return THEME_PALETTES.find((p) => p.id === id) || THEME_PALETTES[0];
}

export function resolveThemeColors(
  paletteId: PaletteId,
  isLight: boolean
): ThemeColors {
  const palette = getPaletteById(paletteId);
  return isLight ? palette.light : palette.dark;
}

// Live snapshot for non-React callers (widgets, Live Activity, repositories)
let currentColors: ThemeColors = getPaletteById(DEFAULT_PALETTE_ID).dark;
let currentIsLight = false;
let currentPaletteId: PaletteId = DEFAULT_PALETTE_ID;

export function setActiveThemeSnapshot(
  paletteId: PaletteId,
  isLight: boolean,
  colors: ThemeColors
): void {
  currentPaletteId = paletteId;
  currentIsLight = isLight;
  currentColors = colors;
}

export function getActiveThemeColors(): ThemeColors {
  return currentColors;
}

export function getActiveThemeMeta(): {
  paletteId: PaletteId;
  isLight: boolean;
  colors: ThemeColors;
} {
  return { paletteId: currentPaletteId, isLight: currentIsLight, colors: currentColors };
}
