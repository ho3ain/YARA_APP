import type { Accessibility } from "@/src/constants/accessibility";
import { Colors } from "@/src/constants/colors";
import { Borders } from "@/src/constants/borders";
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
      /** Raised surfaces: overlays, floating bars — a step above `surface`. */
      elevated: string;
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
      /** Default outline. */
      primary: string;
      /** Subtle hairlines. */
      secondary: string;
      /** Emphasis / selected edges. */
      strong: string;
      focus: string;
      error: string;
    };

    action: {
      primary: string;
      primaryPressed: string;
      primarySoft: string;
      primaryDark: string;
      disabled: string;
      /**
       * Very low-emphasis primary wash for icon chips on tinted surfaces
       * (semantic owner of the former inline `+ "15"` / `+ "10"` hex alphas).
       */
      primaryFaint: string;
    };

    status: {
      success: string;
      successSoft: string;
      /** Text-safe success on light surfaces (AA small text). */
      successText: string;
      error: string;
      errorSoft: string;
      /** Text-safe error on light surfaces. */
      errorText: string;
      warning: string;
      warningSoft: string;
      /** Text-safe warning on light surfaces. */
      warningText: string;
      info: string;
      infoSoft: string;
      /** Text-safe info on light surfaces. */
      infoText: string;

      taken: string;
      upcoming: string;
      missed: string;
      pending: string;
      expiringSoon: string;
    };

    /** Dimming scrim behind sheets and dialogs. */
    overlay: {
      backdrop: string;
    };

    /**
     * Data-visualization namespace (SEMANTIC tokens, mode-mapped).
     *
     * Charts need a *categorical* scale — several series that stay
     * distinguishable per appearance — which the action/status ramps cannot
     * express. Values were moved verbatim from the former feature-local
     * `progressPalette` so chart colors are theme-owned like every other
     * color (Phase 2). Tones in cards/badges still come from `status.*`.
     */
    dataViz: {
      primary: string;
      accent: string;
      success: string;
      warning: string;
      danger: string;
      info: string;
    };
  };

  typography: Typography;
  spacing: Spacing;
  radius: Radius;
  /** Border-width tokens (`thin` / `medium` / `thick`). Mode-independent. */
  borders: Borders;
  shadows: Shadows;
  icons: IconSizes;
  layout: Layout;
  motion: Motion;
};
