import { colorTokens } from "../tokens/colors";
import { radius } from "../tokens/radius";
import { shadows } from "../tokens/shadows";
import { spacing } from "../tokens/spacing";
import { typography } from "../tokens/typography";

export const darkTheme = {
  colors: {
    background: "#0F172A",
    text: colorTokens.gray100,
    card: "#1E293B",

    primary: colorTokens.primaryLight,
    secondary: colorTokens.secondary,
    danger: colorTokens.danger,
  },

  spacing,
  radius,
  typography,
  shadows,
};
