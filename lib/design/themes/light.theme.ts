import { colorTokens } from "../tokens/colors";
import { radius } from "../tokens/radius";
import { shadows } from "../tokens/shadows";
import { spacing } from "../tokens/spacing";
import { typography } from "../tokens/typography";

export const lightTheme = {
  colors: {
    background: colorTokens.white,
    text: colorTokens.gray900,
    card: colorTokens.white,

    primary: colorTokens.primary,
    secondary: colorTokens.secondary,
    danger: colorTokens.danger,
  },

  spacing,
  radius,
  typography,
  shadows,
};
