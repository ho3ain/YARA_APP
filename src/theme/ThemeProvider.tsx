import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
} from "react";
import { useColorScheme } from "react-native";

import { applyDisplayPresets } from "./displayPresets";
import { darkTheme } from "./dark";
import { lightTheme } from "./light";
import type { AppTheme } from "./types";
import { useSettingsStore } from "@/src/app/state/settingsStore";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedThemeMode = "light" | "dark";

type ThemeContextType = {
  theme: AppTheme;
  mode: ThemeMode;
  resolvedMode: ResolvedThemeMode;
  isDark: boolean;
  setThemeMode: (mode: ThemeMode) => void;
  toggleThemeMode: () => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

type ThemeProviderProps = {
  children: React.ReactNode;
};

/**
 * The mode is *stored* in the settings store, not in this component.
 *
 * It used to be `useState<ThemeMode>("system")` here, which meant every cold
 * start threw the user's choice away — a settings screen whose switches do not
 * survive a restart is worse than no settings screen, because the user cannot
 * tell whether the app is broken or the setting was never real. Reading from the
 * hydrated store also means the persisted value is applied before the first
 * paint (`hydrate()` runs during bootstrap), so there is no light-theme flash in
 * a dark-mode app.
 */
export function ThemeProvider({ children }: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const mode = useSettingsStore((state) => state.local.themeMode);
  const setLocal = useSettingsStore((state) => state.setLocal);
  const display = useSettingsStore((state) => state.local);

  const resolvedMode: ResolvedThemeMode =
    mode === "system" ? (systemScheme === "dark" ? "dark" : "light") : mode;

  const theme = useMemo(() => {
    const base = resolvedMode === "dark" ? darkTheme : lightTheme;
    return applyDisplayPresets(base, {
      yaraTheme: display.yaraTheme,
      reduceMotion: display.reduceMotion,
      highContrast: display.highContrast,
      largeTouchTargets: display.largeTouchTargets,
    });
  }, [resolvedMode, display]);

  const setThemeMode = useCallback(
    (nextMode: ThemeMode) => {
      void setLocal({ themeMode: nextMode });
    },
    [setLocal],
  );

  const toggleThemeMode = useCallback(() => {
    const nextMode: ThemeMode =
      mode === "dark" ? "light" : mode === "light" ? "dark" : systemScheme === "dark" ? "light" : "dark";
    void setLocal({ themeMode: nextMode });
  }, [mode, setLocal, systemScheme]);

  const value = useMemo<ThemeContextType>(
    () => ({
      theme,
      mode,
      resolvedMode,
      isDark: resolvedMode === "dark",
      setThemeMode,
      toggleThemeMode,
    }),
    [theme, mode, resolvedMode, setThemeMode, toggleThemeMode],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useThemeContext() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useThemeContext must be used within ThemeProvider");
  }

  return context;
}
