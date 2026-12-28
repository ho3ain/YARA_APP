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
 * black (§18) — the base is the brand's deep teal #0B2623. The brand uses
 * the on-dark mint step (#8FD3B5) so it stays readable and premium;
 * primary-button text is the dark background itself (§14), which falls out
 * of `text.inverse` (9.24:1 on the mint fill).
 */
export const darkTheme: AppTheme = {
  isDark: true,

  colors: {
    raw: colors,

    card: {
      background: colors.darkFoundation.surface1,
    },

    background: {
      primary: colors.darkFoundation.background, // Level 0 #0B2623
      secondary: colors.darkFoundation.surface2, // Level 2 #143F3A — tinted sections/wells read on both Level 0 and cards (Level 1)
      surface: colors.darkFoundation.surface1, // cards #0F3B37 (§16)
      elevated: colors.darkFoundation.surface2,
      // Same role as light's warm well: Level 2 against the Level 0 page.
      tinted: colors.darkFoundation.surface2, // #143F3A // Level 2 #143F3A
      sunken: colors.darkFoundation.surface2,
      disabled: colors.darkFoundation.surface3, // Level 3 #174A46
    },

    text: {
      primary: colors.darkFoundation.textPrimary, // #F6F5F0
      secondary: colors.darkFoundation.textSecondary, // #B8E8D4
      tertiary: colors.darkFoundation.textTertiary, // #8FD3B5
      disabled: colors.darkFoundation.textDisabled, // #5FAF8F
      inverse: colors.darkFoundation.background, // §14 dark primary-button text
    },

    border: {
      primary: colors.darkFoundation.borderDefault, // #1D5A50
      secondary: colors.darkFoundation.borderSubtle, // #174A46
      subtle: colors.darkFoundation.borderSubtle,
      strong: colors.darkFoundation.borderStrong, // #2F7566
      focus: colors.darkBrand.primary,
      error: colors.error[500],
    },

    action: {
      primary: colors.darkBrand.primary, // §4 #8FD3B5
      primaryPressed: colors.darkBrand.pressed, // §4 #5FAF8F
      primarySoft: colors.darkBrand.secondaryButtonBackground, // §14 #174A46
      primaryDark: colors.darkBrand.secondaryButtonText, // §14 secondary text #B8E8D4 (7.38:1 on primarySoft)
      disabled: colors.darkFoundation.borderStrong,
      primaryFaint: "rgba(143, 211, 181, 0.13)",
    },

    status: {
      // Soft washes use the deep ramp steps on dark; text uses the pale
      // steps — both stay in-ramp (§12) and readable on #0B2623–#0F3B37.
      success: colors.success[500],
      successSoft: colors.success[700],
      successText: colors.success[100],
      error: colors.error[500],
      errorSoft: colors.error[700],
      errorText: colors.error[100],
      warning: colors.warning[500],
      warningSoft: colors.warning[700],
      // warning[100] on warning[700] measures 4.48:1; the 50 step is 4.85:1.
      warningText: colors.warning[50],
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

    // §13 — categorical chart series on dark, re-audited 2026-10 for the
    // deep-teal foundation (Viénot simulation + WCAG 1.4.11 on #0F3B37):
    // the brand lightens to mint (§4) and lime returns to its signature
    // step. danger takes the pale error[100] step — error[500] measures
    // only 2.86:1 on the Level-1 card, while error[100] measures 9.81:1
    // and keeps every simulated pair at ΔE ≥ 15 (worst pair 17.1). This
    // matches the dark status-text convention (pale steps carry meaning).
    dataViz: {
      primary: colors.darkBrand.primary,
      accent: colors.accent[300],
      success: colors.success[500],
      warning: colors.warning[500],
      danger: colors.error[100],
      info: colors.info[500],
    },

    // §5 — signature lime on dark: the pale washes would glare, so the
    // soft/subtle roles take the deep ramp steps (in-spec values).
    // The same accent, inverted instead of dimmed: the deep in-ramp well as the
    // surface, the pale steps as ink (9.2:1 / 8.5:1 on #35480D).
    accent: {
      primary: colors.accent[300],
      subtle: colors.accent[900],
      soft: colors.accent[800],
      strong: colors.accent[500],
      dark: colors.accent[600],
      surface: colors.accent[900], // #35480D
      onSurface: colors.accent[100], // #EFFAC8
      onSurfaceMuted: colors.accent[300], // #D6FA65
      surfaceBorder: colors.accent[800], // #536F14
    },

    // §9 — health teal on dark: readable text steps go pale, the surface
    // takes the deep family tone.
    /**
     * Gradient header bands (WaveHeader) — dark is an independent hierarchy,
     * not an inversion: the bands stay inside the deep foundation ramp so the
     * header feels carved out of the page instead of glowing on it. Foregrounds
     * are the on-dark text steps (#F6F5F0 / #EFF7F5) that measure ≥ 9:1 on both
     * stops — the band carries only large text and icons by design.
     */
    header: {
      primary: {
        from: colors.darkFoundation.surface3, // #174A46
        to: colors.brand[800], // #103733 — deepest stop at the wave edge
        foreground: colors.darkFoundation.textPrimary, // #F6F5F0
      },
      secondary: {
        from: colors.health[600], // #285149
        to: colors.health[700], // #183D3D
        foreground: colors.health[50], // #EFF7F5
      },
    },

    health: {
      primary: colors.health[300],
      strong: colors.health[50],
      muted: colors.health[400],
      surface: colors.health[700],
    },

    // §10 — warm/human (decorative, mode-independent).
    avatar: { ...colors.avatarPastel },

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
