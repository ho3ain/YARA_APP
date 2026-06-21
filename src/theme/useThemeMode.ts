import { useThemeContext } from "./ThemeProvider";

export function useThemeMode() {
  const { mode, resolvedMode, isDark, setThemeMode, toggleThemeMode } =
    useThemeContext();

  return {
    mode,
    resolvedMode,
    isDark,
    setThemeMode,
    toggleThemeMode,
  };
}
