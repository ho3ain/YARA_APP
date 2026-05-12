import { createContext, useContext } from "react";
import { useColorScheme } from "react-native";

import { darkTheme } from "./themes/dark.theme";
import { lightTheme } from "./themes/light.theme";

const ThemeContext = createContext(lightTheme);

export function ThemeProvider({ children }) {
  const scheme = useColorScheme();

  const theme = scheme === "dark" ? darkTheme : lightTheme;

  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
