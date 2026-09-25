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

/**
 * DARK theme — YARA Color System v2 (semantic layer).
 *
 * §8: dark mode is an INDEPENDENT hierarchy (Level 0→3 from
 * `colors.darkFoundation`), never an inversion of light, and never pure
 * black (§18). The brand uses the lighter §4 violet (#8675FF) so the brand
 * stays readable and premium; primary-button text is the dark background
 * itself (§14), which falls out of `text.inverse`.
 */
export const darkTheme: AppTheme = {
  isDark: true,

  colors: {
    raw: colors,

    background: {
      primary: colors.darkFoundation.background, // Level 0 #0B1018
      secondary: colors.darkFoundation.surface2, // Level 2 #151D28 — tinted sections/wells read on both Level 0 and cards (Level 1)
      surface: colors.darkFoundation.surface1, // cards #101722 (§16)
      elevated: colors.darkFoundation.surface2, // Level 2 #151D28
      disabled: colors.darkFoundation.surface3, // Level 3 #1B2431
    },

    text: {
      primary: colors.darkFoundation.textPrimary, // #F7F8FB
      secondary: colors.darkFoundation.textSecondary, // #AEB7C4
      tertiary: colors.darkFoundation.textTertiary, // #7E8998
      disabled: colors.darkFoundation.textDisabled, // #5F6B7A
      inverse: colors.darkFoundation.background, // §14 dark primary-button text
    },

    border: {
      primary: colors.darkFoundation.borderDefault, // #293342
      secondary: colors.darkFoundation.borderSubtle, // #222B38
      strong: colors.darkFoundation.borderStrong, // #3A4656
      focus: colors.darkBrand.primary,
      error: colors.error[500],
    },

    action: {
      primary: colors.darkBrand.primary, // §4 #8675FF
      primaryPressed: colors.darkBrand.pressed, // §4 #7358E8
      primarySoft: colors.darkBrand.secondaryButtonBackground, // §14 #2A2447
      primaryDark: colors.darkBrand.secondaryButtonText, // §14 secondary text #B8ADFF
      disabled: colors.darkFoundation.borderStrong,
      primaryFaint: "rgba(134, 117, 255, 0.13)",
    },

    status: {
      // Soft washes use the deep ramp steps on dark; text uses the pale
      // steps — both stay in-ramp (§12) and readable on #0B1018–#101722.
      success: colors.success[500],
      successSoft: colors.success[700],
      successText: colors.success[100],
      error: colors.error[500],
      errorSoft: colors.error[700],
      errorText: colors.error[100],
      warning: colors.warning[500],
      warningSoft: colors.warning[700],
      warningText: colors.warning[100],
      info: colors.info[500],
      infoSoft: colors.info[700],
      infoText: colors.info[100],

      taken: colors.success[500],
      upcoming: colors.darkBrand.primary,
      missed: colors.error[500],
      pending: colors.warning[500],
      expiringSoon: colors.warning[500],
    },

    overlay: {
      backdrop: "rgba(0, 0, 0, 0.55)",
    },

    // §13 — categorical chart series on dark: the mid-tone 500s already
    // read on #0B1018; the brand lightens (§4) and lime returns to its
    // signature step so the accent keeps its identity.
    dataViz: {
      primary: colors.darkBrand.primary,
      accent: colors.accent[300],
      success: colors.success[500],
      warning: colors.warning[500],
      danger: colors.error[500],
      info: colors.info[500],
    },

    // §5 — signature lime on dark: the pale washes would glare, so the
    // soft/subtle roles take the deep ramp steps (in-spec values).
    accent: {
      primary: colors.accent[300],
      subtle: colors.accent[900],
      soft: colors.accent[800],
      strong: colors.accent[500],
      dark: colors.accent[600],
    },

    // §9 — health teal on dark: readable text steps go pale, the surface
    // takes the deep family tone.
    health: {
      primary: colors.health[300],
      strong: colors.health[50],
      muted: colors.health[400],
      surface: colors.health[700],
    },

    // §10 — warm/human (decorative, mode-independent).
    warm: {
      yellow: "#E8E085",
      gold: "#FFD369",
      sand: "#D0B8A8",
      beige: "#C9B59C",
    },

    // §11 — special/emotional (decorative fills/illustrations).
    special: {
      plum: "#85586F",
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
