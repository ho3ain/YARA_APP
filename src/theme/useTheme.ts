import { useThemeContext } from "./ThemeProvider";

export function useTheme() {
  const { mode, setThemeMode } = useThemeContext();

  return {
    mode,
    setThemeMode,
  };
}
