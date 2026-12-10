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

// Static default colors (Forged Steel Dark) for fallback contexts; components should use useTheme()
export const Colors: ThemeColors = getPaletteById(DEFAULT_PALETTE_ID).dark;

export const Shadows = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 4,
  },
  glow: {
    shadowColor: '#91A8C0',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 8,
  },
  goldGlow: {
    shadowColor: '#FFD60A',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.40,
    shadowRadius: 12,
    elevation: 10,
  },
};
