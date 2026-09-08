import {
  accessibility,
  borders,
  colors,
  icons,
  layout,
  motion,
  radius,
  shadows,
  spacing,
  typography,
} from "@/src/constants";

import { AppTheme } from "./types";

export const lightTheme: AppTheme = {
  isDark: false,

  colors: {
    raw: colors,

    background: {
      primary: colors.neutral[50],
      secondary: colors.neutral[100],
      surface: colors.neutral[0],
      elevated: colors.neutral[0],
      disabled: colors.neutral[100],
    },

    text: {
      primary: colors.neutral[900],
      secondary: colors.neutral[600],
      tertiary: colors.neutral[500],
      disabled: colors.neutral[300],
      inverse: colors.neutral[0],
    },

    border: {
      primary: colors.neutral[200],
      secondary: colors.neutral[100],
      strong: colors.neutral[300],
      focus: colors.primary[500],
      error: colors.error[500],
    },

    action: {
      primary: colors.primary[500],
      primaryPressed: colors.primary[600],
      primarySoft: colors.primary[50],
      primaryDark: colors.primary[700],
      disabled: colors.neutral[300],
      // Matches the 0x15 (≈8%) alpha wash the icon chips used inline.
      primaryFaint: "rgba(47, 107, 255, 0.08)",
    },

    status: {
      success: colors.success[500],
      successSoft: colors.success[50],
      successText: colors.success[700],
      error: colors.error[500],
      errorSoft: colors.error[50],
      errorText: colors.error[600],
      warning: colors.warning[500],
      warningSoft: colors.warning[50],
      warningText: colors.warning[700],
      info: colors.primary[500],
      infoSoft: colors.primary[50],
      infoText: colors.primary[700],

      taken: colors.success[500],
      upcoming: colors.primary[500],
      missed: colors.error[500],
      pending: colors.warning[500],
      expiringSoon: colors.warning[400],
    },

    overlay: {
      backdrop: "rgba(0, 0, 0, 0.4)",
    },

    // Categorical chart scale — values moved verbatim from progressPalette.
    dataViz: {
      primary: "#2F6BFF",
      accent: "#7C3AED",
      success: "#16A34A",
      warning: "#D97706",
      danger: "#DC2626",
      info: "#0EA5E9",
    },
  },

  typography,
  spacing,
  radius,
  borders,
  shadows,
  icons,
  layout,
  motion,
  accessibility,
};
