import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { useColorScheme } from "react-native";

import { darkTheme } from "./dark";
import { lightTheme } from "./light";
import type { AppTheme } from "./types";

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

export function ThemeProvider({ children }: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>("system");

  const resolvedMode: ResolvedThemeMode =
    mode === "system" ? (systemScheme === "dark" ? "dark" : "light") : mode;

  const theme = useMemo(() => {
    return resolvedMode === "dark" ? darkTheme : lightTheme;
  }, [resolvedMode]);

  const setThemeMode = useCallback((nextMode: ThemeMode) => {
    setMode(nextMode);
  }, []);

  const toggleThemeMode = useCallback(() => {
    setMode((currentMode) => {
      if (currentMode === "dark") return "light";
      if (currentMode === "light") return "dark";

      return systemScheme === "dark" ? "light" : "dark";
    });
  }, [systemScheme]);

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
