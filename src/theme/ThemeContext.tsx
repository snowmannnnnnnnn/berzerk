import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import { SettingsRepository } from '../database/repositories/settingsRepository';
import { syncBerzerkWidgets } from '../widgets/syncWidgets';
import {
  AppearanceMode,
  DEFAULT_APPEARANCE_MODE,
  DEFAULT_PALETTE_ID,
  getPaletteById,
  PaletteId,
  resolveThemeColors,
  setActiveThemeSnapshot,
  THEME_PALETTES,
  ThemeColors,
} from './palettes';

export const THEME_PALETTE_KEY = 'theme.paletteId';
export const THEME_APPEARANCE_KEY = 'theme.appearance';

export interface ThemeContextValue {
  paletteId: PaletteId;
  appearance: AppearanceMode;
  isLight: boolean;
  colors: ThemeColors;
  setPalette: (id: PaletteId) => Promise<void>;
  setAppearance: (mode: AppearanceMode) => Promise<void>;
}

const defaultColors = resolveThemeColors(DEFAULT_PALETTE_ID, false);

const ThemeContext = createContext<ThemeContextValue>({
  paletteId: DEFAULT_PALETTE_ID,
  appearance: DEFAULT_APPEARANCE_MODE,
  isLight: false,
  colors: defaultColors,
  setPalette: async () => {},
  setAppearance: async () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [paletteId, setPaletteId] = useState<PaletteId>(DEFAULT_PALETTE_ID);
  const [appearance, setAppearanceState] = useState<AppearanceMode>(DEFAULT_APPEARANCE_MODE);

  useEffect(() => {
    let active = true;
    Promise.all([
      SettingsRepository.get(THEME_PALETTE_KEY),
      SettingsRepository.get(THEME_APPEARANCE_KEY),
    ])
      .then(([savedPalette, savedAppearance]) => {
        if (!active) return;
        if (savedPalette && THEME_PALETTES.some((p) => p.id === savedPalette)) {
          setPaletteId(savedPalette as PaletteId);
        }
        if (savedAppearance === 'auto' || savedAppearance === 'dark' || savedAppearance === 'light') {
          setAppearanceState(savedAppearance);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const isLight =
    appearance === 'light' || (appearance === 'auto' && systemScheme === 'light');

  const colors = useMemo(
    () => resolveThemeColors(paletteId, isLight),
    [paletteId, isLight]
  );

  // Keep module-level snapshot synced synchronously for widgets & Live Activities
  setActiveThemeSnapshot(paletteId, isLight, colors);

  const setPalette = useCallback(async (id: PaletteId) => {
    const valid = getPaletteById(id).id;
    setPaletteId(valid);
    await SettingsRepository.set(THEME_PALETTE_KEY, valid);
    syncBerzerkWidgets().catch(() => {});
  }, []);

  const setAppearance = useCallback(async (mode: AppearanceMode) => {
    setAppearanceState(mode);
    await SettingsRepository.set(THEME_APPEARANCE_KEY, mode);
    syncBerzerkWidgets().catch(() => {});
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      paletteId,
      appearance,
      isLight,
      colors,
      setPalette,
      setAppearance,
    }),
    [paletteId, appearance, isLight, colors, setPalette, setAppearance]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

export function useThemedStyles<T>(
  factory: (colors: ThemeColors, isLight: boolean) => T
): T {
  const { colors, isLight } = useTheme();
  return useMemo(() => factory(colors, isLight), [colors, isLight, factory]);
}
