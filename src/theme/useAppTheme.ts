import { useThemeContext } from "./ThemeProvider";

export function useAppTheme() {
  const { theme } = useThemeContext();

  return theme;
}
