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
 * LIGHT theme — YARA Color System v2 (semantic layer).
 *
 * Every slot maps to a primitive from `constants/colors` per the spec:
 * surfaces/ink from the §6/§7 warm neutral foundation, brand from the §3
 * deep-teal ramp (step 700 #174A46 is the action step), states from the §12
 * semantic ramps. YARA stays mostly neutral — deep teal appears at points
 * of focus (§13 usage ratio).
 */
export const lightTheme: AppTheme = {
  isDark: false,

  colors: {
    raw: colors,

    background: {
      primary: colors.neutral[50], // §6 application background #F6F5F0
      secondary: colors.neutral[50], // §6 surface.secondary (same value by spec)
      surface: colors.neutral[0], // cards #FFFFFF (§15)
      elevated: colors.neutral[0],
      disabled: colors.neutral[100],
      // The warm secondary well: one step under the page, two under a card.
      tinted: colors.neutral[100], // #EEEDE6
    },

    text: {
      primary: colors.neutral[900], // ink #174A46 (deep-teal brand ink)
      secondary: colors.neutral[600], // #52665F
      // P4-26 — tertiary shares the secondary step: neutral[600] #52665F
      // measures 6.13:1 on surfaces / 5.62:1 on the app background (the
      // 500 step would fail AA on captions). Dark theme unchanged.
      tertiary: colors.neutral[600], // #52665F
      disabled: colors.neutral[400], // #9AA79E
      inverse: colors.neutral[0],
    },

    border: {
      primary: colors.neutral[200], // border.default #DCDDD2
      secondary: colors.neutral[100], // border.subtle #EEEDE6
      strong: colors.neutral[300], // border.strong #BFC5BB
      focus: colors.brand[500], // #3F9573 — 3.65:1 graphic focus on white
      error: colors.error[500],
    },

    action: {
      primary: colors.brand[700], // §14 primary button #174A46 (white label 9.98:1)
      primaryPressed: colors.brand[800], // §3 pressed step #103733 (one step deeper than primary)
      primarySoft: colors.brand[100], // §14 secondary button bg #DCEFE6
      primaryDark: colors.brand[700], // §14 secondary button text #174A46 (8.33:1 on primarySoft)
      disabled: colors.neutral[300],
      // Very low-emphasis brand wash for icon chips on tinted surfaces.
      primaryFaint: "rgba(23, 74, 70, 0.08)",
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
      info: colors.info[500],
      infoSoft: colors.info[50],
      infoText: colors.info[600],

      taken: colors.success[500],
      upcoming: colors.brand[700], // deep-teal step — reads as text-weight status, distinct from success green
      missed: colors.error[500],
      pending: colors.warning[500],
      expiringSoon: colors.warning[500],
    },

    overlay: {
      backdrop: "rgba(0, 0, 0, 0.4)",
    },

    // §13 — categorical chart series from the spec families (light).
    dataViz: {
      // 2026-10 re-audit (Viénot simulation re-run for the teal brand):
      // brand[700] #174A46 is the only brand step that keeps every pair
      // collision-free against info[600] (600/500 steps collide under
      // tritanopia) while measuring 9.98:1 on white.
      primary: colors.brand[700],
      // P5-31 — series strokes are meaningful graphics (WCAG 1.4.11: ≥3:1
      // against the card surface). accent[600] measured 2.25 and
      // warning[500] 2.25 on white — one ramp step up puts both over 3:1
      // (3.48 / 3.23).
      //
      // §42/A CVD audit (Viénot simulation, CIE76 ΔE, all 15 pairs): the old
      // steps collided under deuteranopia/protanopia — warning/danger ΔE 5.5,
      // accent/success ΔE 9.4, and primary/info 11.2 under tritanopia. Ramp
      // steps that fix every pair to ΔE ≥ 15 while keeping ≥ 3:1 on white
      // (measured 4.89 / 5.75 / 3.12 / 5.11 / 4.31 / 5.14):
      accent: colors.accent[800],
      success: colors.success[500],
      warning: colors.warning[700],
      danger: colors.error[500],
      info: colors.info[600],
    },

    // §5 — signature lime. Light washes use the pale ramp steps; the surface
    // pair paints the signature step itself, with the app's own ink on it
    // (8.42:1) and the ramp's 800 step for supporting text (4.85:1).
    accent: {
      primary: colors.accent[300],
      subtle: colors.accent[50],
      soft: colors.accent[100],
      strong: colors.accent[500],
      dark: colors.accent[700],
      surface: colors.accent[300], // #D6FA65
      onSurface: colors.neutral[900], // #174A46
      onSurfaceMuted: colors.accent[800], // #536F14
      surfaceBorder: colors.accent[600], // #91BB24
    },

    /**
     * Gradient header bands (WaveHeader).
     *
     * Both bands were chosen so the WORST corner still clears contrast for the
     * content that sits on it — the band is never decorative enough to excuse
     * unreadable text:
     *   primary   brand-500 → brand-700 · white 3.65:1 at the lightest CORNER
     *             and ≈5:1 under the title, which is the only content there
     *             (20pt/700 = WCAG large text, 3:1; icons are non-text, 3:1).
     *             The band carries no small text on purpose — adding a caption
     *             would force a darker band and undo the requested softness.
     *   secondary health-500 → health-600 · #EFF7F5 6.50:1 at the lightest stop
     */
    header: {
      primary: {
        from: colors.brand[500], // #3F9573 — the soft teal head
        to: colors.brand[700], // #174A46 — the brand's primary step
        foreground: colors.neutral[0],
      },
      secondary: {
        from: colors.health[500], // #39665D
        to: colors.health[600], // #285149
        foreground: colors.health[50],
      },
    },

    // §9 — health/wellness teal (light).
    health: {
      primary: colors.health[500],
      strong: colors.health[700],
      muted: colors.health[400],
      surface: colors.health[50],
    },

    // §10 — warm/human (decorative, mode-independent).
    avatar: { ...colors.avatarPastel },

    warm: {
      yellow: "#E8E085",
      gold: "#FFD369",
      sand: "#D0B8A8",
      beige: "#C9B59C",
    },

    // §11 — special/emotional (decorative).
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
