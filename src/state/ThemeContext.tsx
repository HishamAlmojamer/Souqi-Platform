import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { applyThemeColors, themePalettes, type ThemeColors, type ThemeMode } from '@/components/b2b/palette';

const STORAGE_KEY = 'souqi.theme.mode.v1';
const THEME_ORDER: ThemeMode[] = ['light', 'dark', 'blackGold'];

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'blackGold';
}

type ThemeContextValue = {
  mode: ThemeMode;
  colors: ThemeColors;
  isDark: boolean;
  ready: boolean;
  setMode: (mode: ThemeMode) => void;
  toggleMode: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        const next = isThemeMode(stored) ? stored : 'light';
        if (!active) return;
        setModeState(next);
        applyThemeColors(next);
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    applyThemeColors(next);
    void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => undefined);
  }, []);

  const toggleMode = useCallback(() => {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(mode) + 1) % THEME_ORDER.length];
    setMode(next);
  }, [mode, setMode]);

  const value = useMemo<ThemeContextValue>(() => {
    const isDark = mode !== 'light';
    // Keep the singleton in sync for render-time readers of `colors`.
    applyThemeColors(mode);
    return {
      mode,
      colors: themePalettes[mode],
      isDark,
      ready,
      setMode,
      toggleMode,
    };
  }, [mode, ready, setMode, toggleMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
