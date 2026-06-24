import {
  accessibility,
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
      focus: colors.primary[500],
      error: colors.error[500],
    },

    action: {
      primary: colors.primary[500],
      primaryPressed: colors.primary[600],
      primarySoft: colors.primary[50],
      primaryDark: colors.primary[700],
      disabled: colors.neutral[300],
    },

    status: {
      success: colors.success[500],
      successSoft: colors.success[50],
      error: colors.error[500],
      errorSoft: colors.error[50],
      warning: colors.warning[500],
      warningSoft: colors.warning[50],
      info: colors.primary[500],
      infoSoft: colors.primary[50],

      taken: colors.success[500],
      upcoming: colors.primary[500],
      missed: colors.error[500],
      pending: colors.warning[500],
      expiringSoon: colors.warning[400],
    },
  },

  typography,
  spacing,
  radius,
  shadows,
  icons,
  layout,
  motion,
  accessibility,
};
