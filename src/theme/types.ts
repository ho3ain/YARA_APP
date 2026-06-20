import type { accessibility } from "@/src/constants/accessibility";
import type { borders } from "@/src/constants/borders";
import type { colors } from "@/src/constants/colors";
import type { iconSizes } from "@/src/constants/icons";
import type { layout } from "@/src/constants/layout";
import type { motion } from "@/src/constants/motion";
import type { radius } from "@/src/constants/radius";
import type { shadows } from "@/src/constants/shadows";
import type { spacing } from "@/src/constants/spacing";
import type { typography } from "@/src/constants/typography";
import { ColorValue } from "react-native";

export type ColorScale = typeof colors;
export type TypographyScale = typeof typography;
export type SpacingScale = typeof spacing;
export type RadiusScale = typeof radius;
export type ShadowScale = typeof shadows;
export type BorderScale = typeof borders;
export type IconSizeScale = typeof iconSizes;
export type LayoutScale = typeof layout;
export type MotionScale = typeof motion;
export type AccessibilityScale = typeof accessibility;

export type AppTheme = {
  isDark: boolean;

  colors: {
    success: any;
    raw: ColorScale;

    background: {
      [x: string]: any;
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

    status: {
      [x: string]: any;
      success: any;
      error: ColorValue | undefined;
      taken: string;
      upcoming: string;
      missed: string;
      pending: string;
      expiringSoon: string;
    };

    action: {
      primaryDark: string | number;
      primary: string;
      primaryPressed: string;
      primarySoft: string;
      disabled: string;
    };
  };

  typography: TypographyScale;
  spacing: SpacingScale;
  radius: RadiusScale;
  shadows: ShadowScale;
  borders: BorderScale;
  icons: IconSizeScale;
  layout: LayoutScale;
  motion: MotionScale;
  accessibility: AccessibilityScale;
};
