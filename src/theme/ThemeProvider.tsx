import React, { createContext, useContext, useMemo, useState } from "react";
import { useColorScheme } from "react-native";

import { darkTheme } from "./dark";
import { lightTheme } from "./light";
import type { AppTheme } from "./types";

type ThemeMode = "light" | "dark" | "system";

type ThemeContextType = {
  theme: AppTheme;
  mode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

type Props = {
  children: React.ReactNode;
};

export function ThemeProvider({ children }: Props) {
  const systemScheme = useColorScheme();

  const [mode, setMode] = useState<ThemeMode>("system");

  const resolvedMode =
    mode === "system" ? (systemScheme === "dark" ? "dark" : "light") : mode;

  const theme = useMemo(() => {
    return resolvedMode === "dark" ? darkTheme : lightTheme;
  }, [resolvedMode]);

  const value = useMemo(
    () => ({
      theme,
      mode,
      setThemeMode: setMode,
    }),
    [theme, mode],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useThemeContext() {
  const ctx = useContext(ThemeContext);

  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }

  return ctx;
}
