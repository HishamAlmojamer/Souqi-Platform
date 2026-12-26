import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { applyThemeColors, themePalettes, type ThemeColors, type ThemeMode } from '@/components/b2b/palette';

const STORAGE_KEY = 'safeer.theme.mode.v2';
const THEME_ORDER: ThemeMode[] = ['light', 'dark'];

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark';
}

function initialMode(): ThemeMode {
  // +html.tsx sets data-theme before hydration from the saved web preference.
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const saved = document.documentElement.dataset.theme;
    if (isThemeMode(saved)) return saved;
  }
  return 'light';
}

function applyWebTheme(mode: ThemeMode) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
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
  const [mode, setModeState] = useState<ThemeMode>(initialMode);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        const next = isThemeMode(stored) ? stored : 'light';
        if (!active) return;
        setModeState(next);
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
    void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => undefined);
  }, []);

  const toggleMode = useCallback(() => {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(mode) + 1) % THEME_ORDER.length];
    setMode(next);
  }, [mode, setMode]);

  useEffect(() => {
    applyThemeColors(mode);
    applyWebTheme(mode);
  }, [mode]);

  const value = useMemo<ThemeContextValue>(() => {
    const isDark = mode === 'dark';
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
