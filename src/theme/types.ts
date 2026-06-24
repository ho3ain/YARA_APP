import type { Accessibility } from "@/src/constants/accessibility";
import { Colors } from "@/src/constants/colors";
import { IconSizes } from "@/src/constants/icons";
import { Layout } from "@/src/constants/layout";
import { Motion } from "@/src/constants/motion";
import { Radius } from "@/src/constants/radius";
import { Shadows } from "@/src/constants/shadows";
import { Spacing } from "@/src/constants/spacing";
import { Typography } from "@/src/constants/typography";

export type AppTheme = {
  accessibility: Accessibility;
  isDark: boolean;

  colors: {
    raw: Colors;

    background: {
      primary: string;
      secondary: string;
      surface: string;
      disabled: string;
    };

    text: {
      primary: string;
      secondary: string;
      tertiary: string;
      disabled: string;
      inverse: string;
    };

    border: {
      primary: string;
      secondary: string;
      focus: string;
      error: string;
    };

    action: {
      primary: string;
      primaryPressed: string;
      primarySoft: string;
      primaryDark: string;
      disabled: string;
    };

    status: {
      success: string;
      successSoft: string;
      error: string;
      errorSoft: string;
      warning: string;
      warningSoft: string;
      info: string;
      infoSoft: string;

      taken: string;
      upcoming: string;
      missed: string;
      pending: string;
      expiringSoon: string;
    };
  };

  typography: Typography;
  spacing: Spacing;
  radius: Radius;
  shadows: Shadows;
  icons: IconSizes;
  layout: Layout;
  motion: Motion;
};
