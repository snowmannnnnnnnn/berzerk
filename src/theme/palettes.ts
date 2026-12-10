export type PaletteId = 'forged' | 'mono' | 'abyssal' | 'indigo' | 'sage' | 'lime';
export type AppearanceMode = 'auto' | 'dark' | 'light';

export interface ThemeColors {
  background: string;
  backgroundSecondary: string;
  card: string;
  cardElevated: string;
  cardBorder: string;
  borderLight: string;

  primary: string;
  primarySoft: string;
  primaryBorder: string;
  primaryGlow: string;

  accent: string;
  accentSoft: string;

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

  // Adaptive nav & glass contrast tokens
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
}

export interface PaletteMeta {
  id: PaletteId;
  name: string;
  tagline: string;
  swatches: string[];
  dark: ThemeColors;
  light: ThemeColors;
}

const SHARED_SEMANTIC_DARK = {
  gold: '#FFD60A',
  goldGlow: 'rgba(255, 214, 10, 0.20)',
  warning: '#FF9F0A',
  danger: '#FF453A',
  dangerText: '#FFFFFF',
  info: '#0A84FF',
  warmupBadge: '#FF9F0A',
  normalBadge: '#0A84FF',
  dropBadge: '#BF5AF2',
  failureBadge: '#FF453A',
};

const SHARED_SEMANTIC_LIGHT = {
  gold: '#B8860B',
  goldGlow: 'rgba(184, 134, 11, 0.16)',
  warning: '#C97200',
  danger: '#D93025',
  dangerText: '#FFFFFF',
  info: '#0066CC',
  warmupBadge: '#C97200',
  normalBadge: '#0066CC',
  dropBadge: '#8E38C7',
  failureBadge: '#D93025',
};

export const THEME_PALETTES: PaletteMeta[] = [
  {
    id: 'forged',
    name: 'Forged Steel',
    tagline: 'Warm obsidian & steel blue',
    swatches: ['#242321', '#C5CED4', '#91A8C0', '#8F8375'],
    dark: {
      ...SHARED_SEMANTIC_DARK,
      background: '#151413',
      backgroundSecondary: '#1B1A18',
      card: '#242321',
      cardElevated: '#2E2D2A',
      cardBorder: '#393733',
      borderLight: '#494641',

      primary: '#91A8C0',
      primarySoft: 'rgba(145, 168, 192, 0.16)',
      primaryBorder: 'rgba(145, 168, 192, 0.42)',
      primaryGlow: 'rgba(145, 168, 192, 0.25)',

      accent: '#C5CED4',
      accentSoft: 'rgba(197, 206, 212, 0.16)',

      peach: '#B6A899',
      sky: '#8FB2CE',

      success: '#5FD195',
      successGlow: 'rgba(95, 209, 149, 0.20)',

      text: '#F3F5F7',
      textSecondary: '#B8C1C8',
      textMuted: '#848A91',
      textDisabled: '#54575C',

      buttonBg: '#91A8C0',
      buttonText: '#141312',
      inputBg: '#1B1A18',
      inputBorder: '#3A3834',

      navGlassTint: 'rgba(18, 17, 16, 0.46)',
      navUnselectedIcon: 'rgba(243, 245, 247, 0.84)',
      navUnselectedLabel: 'rgba(243, 245, 247, 0.80)',
      glassFallbackBg: 'rgba(30, 29, 27, 0.88)',
      glassFallbackBorder: 'rgba(197, 206, 212, 0.16)',
      heroCardBg: '#91A8C0',
      heroCardText: '#141618',
      heroCtaBg: '#181715',
      heroCtaText: '#F3F5F7',
      ambientOpacity: 0.11,
    },
    light: {
      ...SHARED_SEMANTIC_LIGHT,
      background: '#F4F3F0',
      backgroundSecondary: '#ECEAE5',
      card: '#FFFFFF',
      cardElevated: '#ECEAE4',
      cardBorder: '#DDD9D1',
      borderLight: '#CCC7BD',

      primary: '#4F6D8A',
      primarySoft: 'rgba(79, 109, 138, 0.14)',
      primaryBorder: 'rgba(79, 109, 138, 0.36)',
      primaryGlow: 'rgba(79, 109, 138, 0.20)',

      accent: '#7A6F63',
      accentSoft: 'rgba(122, 111, 99, 0.14)',

      peach: '#9C8A78',
      sky: '#4F6D8A',

      success: '#1E8E52',
      successGlow: 'rgba(30, 142, 82, 0.14)',

      text: '#242321',
      textSecondary: '#605D57',
      textMuted: '#8B8780',
      textDisabled: '#B7B3AC',

      buttonBg: '#4F6D8A',
      buttonText: '#FFFFFF',
      inputBg: '#F6F5F2',
      inputBorder: '#D4D0C7',

      navGlassTint: 'rgba(244, 243, 240, 0.52)',
      navUnselectedIcon: 'rgba(36, 35, 33, 0.78)',
      navUnselectedLabel: 'rgba(36, 35, 33, 0.74)',
      glassFallbackBg: 'rgba(255, 255, 255, 0.90)',
      glassFallbackBorder: 'rgba(36, 35, 33, 0.12)',
      heroCardBg: '#242321',
      heroCardText: '#F4F5F7',
      heroCtaBg: '#91A8C0',
      heroCtaText: '#141618',
      ambientOpacity: 0.06,
    },
  },
  {
    id: 'mono',
    name: 'Monochrome',
    tagline: 'Muted graphite & chalk B&W',
    swatches: ['#0D0D0F', '#1D1E21', '#9A9EA6', '#ECEEF0'],
    dark: {
      ...SHARED_SEMANTIC_DARK,
      background: '#0B0B0C',
      backgroundSecondary: '#111113',
      card: '#161618',
      cardElevated: '#202124',
      cardBorder: '#2B2C30',
      borderLight: '#3B3D43',

      primary: '#E6E7EA',
      primarySoft: 'rgba(230, 231, 234, 0.14)',
      primaryBorder: 'rgba(230, 231, 234, 0.36)',
      primaryGlow: 'rgba(230, 231, 234, 0.22)',

      accent: '#B5B8BF',
      accentSoft: 'rgba(181, 184, 191, 0.14)',

      peach: '#9EA2AA',
      sky: '#CFD2D8',

      success: '#7AD3A3',
      successGlow: 'rgba(122, 211, 163, 0.18)',

      text: '#F2F2F4',
      textSecondary: '#9A9EA6',
      textMuted: '#6C7078',
      textDisabled: '#45484E',

      buttonBg: '#E6E7EA',
      buttonText: '#0B0B0C',
      inputBg: '#121214',
      inputBorder: '#2D2E33',

      navGlassTint: 'rgba(12, 12, 14, 0.50)',
      navUnselectedIcon: 'rgba(242, 242, 244, 0.84)',
      navUnselectedLabel: 'rgba(242, 242, 244, 0.78)',
      glassFallbackBg: 'rgba(22, 22, 24, 0.90)',
      glassFallbackBorder: 'rgba(255, 255, 255, 0.14)',
      heroCardBg: '#E6E7EA',
      heroCardText: '#0E0E10',
      heroCtaBg: '#141416',
      heroCtaText: '#F2F2F4',
      ambientOpacity: 0.05,
    },
    light: {
      ...SHARED_SEMANTIC_LIGHT,
      background: '#F4F4F5',
      backgroundSecondary: '#EBECEF',
      card: '#FFFFFF',
      cardElevated: '#E8E9EC',
      cardBorder: '#D8D9DE',
      borderLight: '#C5C7CE',

      primary: '#1C1C1F',
      primarySoft: 'rgba(28, 28, 31, 0.10)',
      primaryBorder: 'rgba(28, 28, 31, 0.28)',
      primaryGlow: 'rgba(28, 28, 31, 0.16)',

      accent: '#555860',
      accentSoft: 'rgba(85, 88, 96, 0.12)',

      peach: '#6D7078',
      sky: '#3C3F46',

      success: '#25855A',
      successGlow: 'rgba(37, 133, 90, 0.14)',

      text: '#121214',
      textSecondary: '#5F6269',
      textMuted: '#8B8E96',
      textDisabled: '#B6B9C0',

      buttonBg: '#1C1C1F',
      buttonText: '#F7F7F8',
      inputBg: '#F7F7F9',
      inputBorder: '#D3D5DC',

      navGlassTint: 'rgba(244, 244, 245, 0.56)',
      navUnselectedIcon: 'rgba(18, 18, 20, 0.78)',
      navUnselectedLabel: 'rgba(18, 18, 20, 0.74)',
      glassFallbackBg: 'rgba(255, 255, 255, 0.92)',
      glassFallbackBorder: 'rgba(18, 18, 20, 0.12)',
      heroCardBg: '#1C1C1F',
      heroCardText: '#F7F7F8',
      heroCtaBg: '#F4F4F5',
      heroCtaText: '#121214',
      ambientOpacity: 0.03,
    },
  },
  {
    id: 'abyssal',
    name: 'Abyssal Tactical',
    tagline: 'Deep midnight navy & alabaster',
    swatches: ['#062235', '#F8F5F5', '#A2B3B5', '#66767D'],
    dark: {
      ...SHARED_SEMANTIC_DARK,
      background: '#062235',
      backgroundSecondary: '#09283D',
      card: '#0D2E44',
      cardElevated: '#143B54',
      cardBorder: '#214C67',
      borderLight: '#2E5E7C',

      primary: '#F8F5F5',
      primarySoft: 'rgba(248, 245, 245, 0.14)',
      primaryBorder: 'rgba(162, 179, 181, 0.42)',
      primaryGlow: 'rgba(162, 179, 181, 0.25)',

      accent: '#A2B3B5',
      accentSoft: 'rgba(162, 179, 181, 0.18)',

      peach: '#8FA7AB',
      sky: '#A2C9D4',

      success: '#5CE0A0',
      successGlow: 'rgba(92, 224, 160, 0.18)',

      text: '#F8F5F5',
      textSecondary: '#A2B3B5',
      textMuted: '#6D838D',
      textDisabled: '#435966',

      buttonBg: '#F8F5F5',
      buttonText: '#062235',
      inputBg: '#082538',
      inputBorder: '#23506B',

      navGlassTint: 'rgba(6, 34, 53, 0.52)',
      navUnselectedIcon: 'rgba(248, 245, 245, 0.84)',
      navUnselectedLabel: 'rgba(248, 245, 245, 0.80)',
      glassFallbackBg: 'rgba(11, 39, 58, 0.90)',
      glassFallbackBorder: 'rgba(248, 245, 245, 0.16)',
      heroCardBg: '#F8F5F5',
      heroCardText: '#062235',
      heroCtaBg: '#062235',
      heroCtaText: '#F8F5F5',
      ambientOpacity: 0.10,
    },
    light: {
      ...SHARED_SEMANTIC_LIGHT,
      background: '#F8F5F5',
      backgroundSecondary: '#EEF1F2',
      card: '#FFFFFF',
      cardElevated: '#EBF0F1',
      cardBorder: '#D5DFE1',
      borderLight: '#C0CFD3',

      primary: '#062235',
      primarySoft: 'rgba(6, 34, 53, 0.10)',
      primaryBorder: 'rgba(6, 34, 53, 0.28)',
      primaryGlow: 'rgba(6, 34, 53, 0.16)',

      accent: '#4E6B78',
      accentSoft: 'rgba(78, 107, 120, 0.14)',

      peach: '#66767D',
      sky: '#2B5B73',

      success: '#1D8B58',
      successGlow: 'rgba(29, 139, 88, 0.14)',

      text: '#062235',
      textSecondary: '#4E626B',
      textMuted: '#7B8F96',
      textDisabled: '#AEBFC4',

      buttonBg: '#062235',
      buttonText: '#F8F5F5',
      inputBg: '#F4F7F8',
      inputBorder: '#CBD8DC',

      navGlassTint: 'rgba(248, 245, 245, 0.56)',
      navUnselectedIcon: 'rgba(6, 34, 53, 0.78)',
      navUnselectedLabel: 'rgba(6, 34, 53, 0.74)',
      glassFallbackBg: 'rgba(255, 255, 255, 0.92)',
      glassFallbackBorder: 'rgba(6, 34, 53, 0.12)',
      heroCardBg: '#062235',
      heroCardText: '#F8F5F5',
      heroCtaBg: '#F8F5F5',
      heroCtaText: '#062235',
      ambientOpacity: 0.05,
    },
  },
  {
    id: 'indigo',
    name: 'Indigo Editorial',
    tagline: 'Deep indigo, cobalt & warm ivory',
    swatches: ['#FCF9F5', '#28274B', '#4B60A2', '#A4B4C6'],
    dark: {
      ...SHARED_SEMANTIC_DARK,
      background: '#191833',
      backgroundSecondary: '#201F3F',
      card: '#28274B',
      cardElevated: '#33325E',
      cardBorder: '#44467D',
      borderLight: '#565A96',

      primary: '#FCF9F5',
      primarySoft: 'rgba(252, 249, 245, 0.14)',
      primaryBorder: 'rgba(164, 180, 198, 0.44)',
      primaryGlow: 'rgba(124, 147, 218, 0.25)',

      accent: '#7C93DA',
      accentSoft: 'rgba(124, 147, 218, 0.20)',

      peach: '#A4B4C6',
      sky: '#93B0E8',

      success: '#5EE09E',
      successGlow: 'rgba(94, 224, 158, 0.18)',

      text: '#FCF9F5',
      textSecondary: '#A4B4C6',
      textMuted: '#7A86A6',
      textDisabled: '#51567D',

      buttonBg: '#FCF9F5',
      buttonText: '#28274B',
      inputBg: '#1F1E3D',
      inputBorder: '#44467D',

      navGlassTint: 'rgba(25, 24, 51, 0.54)',
      navUnselectedIcon: 'rgba(252, 249, 245, 0.84)',
      navUnselectedLabel: 'rgba(252, 249, 245, 0.80)',
      glassFallbackBg: 'rgba(35, 34, 68, 0.90)',
      glassFallbackBorder: 'rgba(252, 249, 245, 0.16)',
      heroCardBg: '#4B60A2',
      heroCardText: '#FCF9F5',
      heroCtaBg: '#FCF9F5',
      heroCtaText: '#28274B',
      ambientOpacity: 0.12,
    },
    light: {
      ...SHARED_SEMANTIC_LIGHT,
      background: '#FCF9F5',
      backgroundSecondary: '#F3EFE8',
      card: '#FFFFFF',
      cardElevated: '#F1EDE6',
      cardBorder: '#E1DCD3',
      borderLight: '#CFC8BC',

      primary: '#4B60A2',
      primarySoft: 'rgba(75, 96, 162, 0.13)',
      primaryBorder: 'rgba(75, 96, 162, 0.34)',
      primaryGlow: 'rgba(75, 96, 162, 0.20)',

      accent: '#28274B',
      accentSoft: 'rgba(40, 39, 75, 0.12)',

      peach: '#7484A8',
      sky: '#4B60A2',

      success: '#1F9D58',
      successGlow: 'rgba(31, 157, 88, 0.14)',

      text: '#28274B',
      textSecondary: '#5C657D',
      textMuted: '#8B92A6',
      textDisabled: '#BDC2D1',

      buttonBg: '#4B60A2',
      buttonText: '#FCF9F5',
      inputBg: '#F9F6F1',
      inputBorder: '#D9D3C8',

      navGlassTint: 'rgba(252, 249, 245, 0.56)',
      navUnselectedIcon: 'rgba(40, 39, 75, 0.78)',
      navUnselectedLabel: 'rgba(40, 39, 75, 0.74)',
      glassFallbackBg: 'rgba(255, 255, 255, 0.92)',
      glassFallbackBorder: 'rgba(40, 39, 75, 0.12)',
      heroCardBg: '#28274B',
      heroCardText: '#FCF9F5',
      heroCtaBg: '#4B60A2',
      heroCtaText: '#FCF9F5',
      ambientOpacity: 0.06,
    },
  },
  {
    id: 'sage',
    name: 'Sage & Almond',
    tagline: 'Botanical teal & warm almond',
    swatches: ['#696D7D', '#6F9283', '#8D9F87', '#CDC6A5', '#F0DCCA'],
    dark: {
      ...SHARED_SEMANTIC_DARK,
      background: '#15181C',
      backgroundSecondary: '#1B1F25',
      card: '#22272E',
      cardElevated: '#2C323B',
      cardBorder: '#3B424D',
      borderLight: '#4B5461',

      primary: '#6F9283',
      primarySoft: 'rgba(111, 146, 131, 0.20)',
      primaryBorder: 'rgba(141, 159, 135, 0.45)',
      primaryGlow: 'rgba(111, 146, 131, 0.25)',

      accent: '#CDC6A5',
      accentSoft: 'rgba(205, 198, 165, 0.16)',

      peach: '#F0DCCA',
      sky: '#8D9F87',

      success: '#8D9F87',
      successGlow: 'rgba(141, 159, 135, 0.20)',

      text: '#F0DCCA',
      textSecondary: '#A9B1BD',
      textMuted: '#79818E',
      textDisabled: '#4E5460',

      buttonBg: '#6F9283',
      buttonText: '#111417',
      inputBg: '#1A1E24',
      inputBorder: '#3A414C',

      navGlassTint: 'rgba(21, 24, 28, 0.52)',
      navUnselectedIcon: 'rgba(240, 220, 202, 0.84)',
      navUnselectedLabel: 'rgba(240, 220, 202, 0.78)',
      glassFallbackBg: 'rgba(30, 35, 42, 0.90)',
      glassFallbackBorder: 'rgba(240, 220, 202, 0.16)',
      heroCardBg: '#6F9283',
      heroCardText: '#111417',
      heroCtaBg: '#F0DCCA',
      heroCtaText: '#15181C',
      ambientOpacity: 0.10,
    },
    light: {
      ...SHARED_SEMANTIC_LIGHT,
      background: '#F7EFE6',
      backgroundSecondary: '#EFE6D9',
      card: '#FFFDFB',
      cardElevated: '#ECE5D5',
      cardBorder: '#DDD4C0',
      borderLight: '#CBC0A9',

      primary: '#4F7768',
      primarySoft: 'rgba(79, 119, 104, 0.14)',
      primaryBorder: 'rgba(79, 119, 104, 0.36)',
      primaryGlow: 'rgba(79, 119, 104, 0.20)',

      accent: '#696D7D',
      accentSoft: 'rgba(105, 109, 125, 0.14)',

      peach: '#8D9F87',
      sky: '#4F7768',

      success: '#3F7D5E',
      successGlow: 'rgba(63, 125, 94, 0.15)',

      text: '#2A2F38',
      textSecondary: '#5F6472',
      textMuted: '#898D99',
      textDisabled: '#B7BAC2',

      buttonBg: '#4F7768',
      buttonText: '#FFFFFF',
      inputBg: '#FAF5EE',
      inputBorder: '#D5CCB8',

      navGlassTint: 'rgba(247, 239, 230, 0.56)',
      navUnselectedIcon: 'rgba(42, 47, 56, 0.78)',
      navUnselectedLabel: 'rgba(42, 47, 56, 0.74)',
      glassFallbackBg: 'rgba(255, 253, 251, 0.92)',
      glassFallbackBorder: 'rgba(105, 109, 125, 0.14)',
      heroCardBg: '#6F9283',
      heroCardText: '#FFFFFF',
      heroCtaBg: '#2A2F38',
      heroCtaText: '#F0DCCA',
      ambientOpacity: 0.08,
    },
  },
  {
    id: 'lime',
    name: 'BERZERK Lime',
    tagline: 'Original electric lime & dark',
    swatches: ['#0E0F12', '#D7F36B', '#B9A6F5', '#9ED8F5'],
    dark: {
      ...SHARED_SEMANTIC_DARK,
      background: '#0E0F12',
      backgroundSecondary: '#14161B',
      card: '#1A1C22',
      cardElevated: '#23262E',
      cardBorder: '#2C303A',
      borderLight: '#3A3F4C',

      primary: '#D7F36B',
      primarySoft: 'rgba(215, 243, 107, 0.14)',
      primaryBorder: 'rgba(215, 243, 107, 0.38)',
      primaryGlow: 'rgba(215, 243, 107, 0.25)',

      accent: '#B9A6F5',
      accentSoft: 'rgba(185, 166, 245, 0.16)',

      peach: '#F5B9A6',
      sky: '#9ED8F5',

      success: '#30D158',
      successGlow: 'rgba(48, 209, 88, 0.20)',

      text: '#FFFFFF',
      textSecondary: '#A2A9B8',
      textMuted: '#687082',
      textDisabled: '#404656',

      buttonBg: '#D7F36B',
      buttonText: '#0E0F12',
      inputBg: '#16181E',
      inputBorder: '#2E333F',

      navGlassTint: 'rgba(14, 15, 18, 0.44)',
      navUnselectedIcon: 'rgba(255, 255, 255, 0.84)',
      navUnselectedLabel: 'rgba(255, 255, 255, 0.80)',
      glassFallbackBg: 'rgba(26, 28, 34, 0.90)',
      glassFallbackBorder: 'rgba(255, 255, 255, 0.14)',
      heroCardBg: '#D7F36B',
      heroCardText: '#0E0F12',
      heroCtaBg: '#14161B',
      heroCtaText: '#FFFFFF',
      ambientOpacity: 0.12,
    },
    light: {
      ...SHARED_SEMANTIC_LIGHT,
      background: '#F5F6F2',
      backgroundSecondary: '#ECEEE8',
      card: '#FFFFFF',
      cardElevated: '#ECEEE8',
      cardBorder: '#DCDFE6',
      borderLight: '#C9CDD6',

      primary: '#587A08',
      primarySoft: 'rgba(88, 122, 8, 0.12)',
      primaryBorder: 'rgba(88, 122, 8, 0.32)',
      primaryGlow: 'rgba(88, 122, 8, 0.18)',

      accent: '#7B63D6',
      accentSoft: 'rgba(123, 99, 214, 0.12)',

      peach: '#D97553',
      sky: '#2889C4',

      success: '#1F9D58',
      successGlow: 'rgba(31, 157, 88, 0.14)',

      text: '#111318',
      textSecondary: '#5C6475',
      textMuted: '#8890A0',
      textDisabled: '#BCC2CE',

      buttonBg: '#587A08',
      buttonText: '#FFFFFF',
      inputBg: '#F6F7F4',
      inputBorder: '#D2D6DF',

      navGlassTint: 'rgba(245, 246, 242, 0.56)',
      navUnselectedIcon: 'rgba(17, 19, 24, 0.78)',
      navUnselectedLabel: 'rgba(17, 19, 24, 0.74)',
      glassFallbackBg: 'rgba(255, 255, 255, 0.92)',
      glassFallbackBorder: 'rgba(17, 19, 24, 0.12)',
      heroCardBg: '#D7F36B',
      heroCardText: '#0E0F12',
      heroCtaBg: '#111318',
      heroCtaText: '#FFFFFF',
      ambientOpacity: 0.08,
    },
  },
];

export const DEFAULT_PALETTE_ID: PaletteId = 'forged';
export const DEFAULT_APPEARANCE_MODE: AppearanceMode = 'auto';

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

export function getActiveThemeMeta(): { paletteId: PaletteId; isLight: boolean; colors: ThemeColors } {
  return { paletteId: currentPaletteId, isLight: currentIsLight, colors: currentColors };
}
