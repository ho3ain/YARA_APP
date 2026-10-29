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

/** One gradient header band: two stops + the colours allowed on top of it. */
export type HeaderGradient = {
  /** Gradient start — the tone that must also fill the status-bar inset. */
  from: string;
  /** Gradient end. */
  to: string;
  /** Title and icons on the band. */
  foreground: string;
};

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

    /**
     * Gradient header surfaces (WaveHeader). Two tones so more than one screen
     * can own a wave header without inventing colours in a feature file:
     *   primary   — the brand teal→turquoise band (Treatment Plan)
     *   secondary — the wellness teal band (Today)
     * `foreground` is the only colour allowed on the band (title + icons, both
     * "large"). The band deliberately carries NO small text: that is what lets
     * the gradient stay soft instead of being darkened for an 11px caption.
     */
    header: {
      primary: HeaderGradient;
      secondary: HeaderGradient;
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
     * express. Under Color System v2 the series are the spec families
     * (brand violet / lime / success / warning / error / info); tones in
     * cards/badges still come from `status.*`.
     */
    dataViz: {
      primary: string;
      accent: string;
      success: string;
      warning: string;
      danger: string;
      info: string;
    };

    /**
     * §5 — Signature accent (lime), semantic-mapped per the Color System v2
     * spec. `primary` is the signature #D6FA65; `subtle`/`soft` are the pale
     * washes in light and the deep in-ramp washes in dark (a pale lime wash
     * would glare on #0B2623).
     */
    accent: {
      primary: string;
      subtle: string;
      soft: string;
      strong: string;
      dark: string;
    };

    /** §9 — Health / Wellness (teal), mode-mapped. */
    health: {
      primary: string;
      strong: string;
      muted: string;
      surface: string;
    };

    /**
     * §10 — Warm / Human palette. Decorative accents (educational content,
     * caregiver moments, illustrations). Mode-independent: all four values
     * are mid/light tones that read on both appearances and are never used
     * as a primary or as text.
     */
    warm: {
      yellow: string;
      gold: string;
      sand: string;
      beige: string;
    };

    /** §11 — Special / emotional accent. Decorative fills/illustrations only. */
    special: {
      plum: string;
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
