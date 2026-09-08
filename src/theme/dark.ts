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

export const darkTheme: AppTheme = {
  isDark: true,

  colors: {
    raw: colors,

    background: {
      primary: colors.neutral[900],
      secondary: colors.neutral[800],
      surface: colors.neutral[800],
      elevated: colors.neutral[700],
      disabled: colors.neutral[700],
    },

    text: {
      primary: colors.neutral[50],
      secondary: colors.neutral[300],
      tertiary: colors.neutral[400],
      disabled: colors.neutral[600],
      inverse: colors.neutral[900],
    },

    border: {
      primary: colors.neutral[700],
      secondary: colors.neutral[800],
      strong: colors.neutral[600],
      focus: colors.primary[400],
      error: colors.error[400],
    },

    action: {
      primary: colors.primary[400],
      primaryPressed: colors.primary[500],
      primarySoft: colors.primary[900],
      primaryDark: colors.primary[700],
      disabled: colors.neutral[700],
      primaryFaint: "rgba(125, 166, 255, 0.13)",
    },

    status: {
      success: colors.success[400],
      successSoft: colors.success[900],
      successText: colors.success[300],
      error: colors.error[400],
      errorSoft: colors.error[900],
      errorText: colors.error[300],
      warning: colors.warning[400],
      warningSoft: colors.warning[900],
      warningText: colors.warning[300],
      info: colors.primary[400],
      infoSoft: colors.primary[900],
      infoText: colors.primary[300],

      taken: colors.success[400],
      upcoming: colors.primary[400],
      missed: colors.error[400],
      pending: colors.warning[400],
      expiringSoon: colors.warning[300],
    },

    overlay: {
      backdrop: "rgba(0, 0, 0, 0.55)",
    },

    // Categorical chart scale — values moved verbatim from progressPalette.
    dataViz: {
      primary: "#7DA6FF",
      accent: "#C4B5FD",
      success: "#4ADE80",
      warning: "#FCD34D",
      danger: "#FCA5A5",
      info: "#7DD3FC",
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
