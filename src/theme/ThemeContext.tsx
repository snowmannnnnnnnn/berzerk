import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, Easing, StyleSheet, useColorScheme, View } from 'react-native';
import * as Haptics from 'expo-haptics';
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

  const veilOpacity = useRef(new Animated.Value(0)).current;
  const [veilColor, setVeilColor] = useState<string>('rgba(10, 12, 18, 0.55)');
  const [veilVisible, setVeilVisible] = useState(false);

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
        if (
          savedAppearance === 'auto' ||
          savedAppearance === 'dark' ||
          savedAppearance === 'light'
        ) {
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

  const runCrossFade = useCallback(
    (nextIsLight: boolean, applyChange: () => void) => {
      Haptics.selectionAsync().catch(() => {});
      setVeilColor(nextIsLight ? 'rgba(245, 247, 250, 0.52)' : 'rgba(10, 12, 18, 0.56)');
      setVeilVisible(true);
      veilOpacity.stopAnimation();

      Animated.timing(veilOpacity, {
        toValue: 1,
        duration: 90,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start(() => {
        applyChange();
        Animated.timing(veilOpacity, {
          toValue: 0,
          duration: 190,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) setVeilVisible(false);
        });
      });
    },
    [veilOpacity]
  );

  const setPalette = useCallback(
    async (id: PaletteId) => {
      const valid = getPaletteById(id).id;
      if (valid === paletteId) return;
      runCrossFade(isLight, () => {
        setPaletteId(valid);
      });
      await SettingsRepository.set(THEME_PALETTE_KEY, valid);
      syncBerzerkWidgets().catch(() => {});
    },
    [paletteId, isLight, runCrossFade]
  );

  const setAppearance = useCallback(
    async (mode: AppearanceMode) => {
      if (mode === appearance) return;
      const nextIsLight =
        mode === 'light' || (mode === 'auto' && systemScheme === 'light');
      runCrossFade(nextIsLight, () => {
        setAppearanceState(mode);
      });
      await SettingsRepository.set(THEME_APPEARANCE_KEY, mode);
      syncBerzerkWidgets().catch(() => {});
    },
    [appearance, systemScheme, runCrossFade]
  );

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

  return (
    <ThemeContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        {veilVisible ? (
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: veilColor, opacity: veilOpacity, zIndex: 9999 },
            ]}
          />
        ) : null}
      </View>
    </ThemeContext.Provider>
  );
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

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
