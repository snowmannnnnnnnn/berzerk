import { DEFAULT_PALETTE_ID, getPaletteById, type ThemeColors } from './palettes';

export type { ThemeColors };
export {
  THEME_PALETTES,
  getActiveThemeColors,
  getActiveThemeMeta,
  getPaletteById,
  resolveThemeColors,
  type PaletteId,
  type AppearanceMode,
  type PaletteMeta,
} from './palettes';
export { FontFamily, Typography } from './typography';

// Static default colors (Auricom GP Dark) for fallback contexts; components should use useTheme()
export const Colors: ThemeColors = getPaletteById(DEFAULT_PALETTE_ID).dark;

// Crisp architectural shadows (flat matte cockpit — minimal elevation)
export const Shadows = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 2,
  },
  glow: {
    shadowColor: '#FF2E43',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 4,
  },
  goldGlow: {
    shadowColor: '#FFC400',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.26,
    shadowRadius: 8,
    elevation: 5,
  },
};
