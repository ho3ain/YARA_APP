/**
 * YARA Color System v2 — PRIMITIVE layer.
 *
 * Source of truth: «YARA — Color System v2» (the owner-approved color spec,
 * mirrored by the YARA Color System board). This file owns the raw ramps and
 * named foundation values ONLY; every consumer — including both themes — must
 * reach them through `src/theme` semantic slots (`theme.colors.*`), never by
 * importing ramps directly into components (§19 token architecture, §18
 * forbidden practices).
 *
 * Philosophy (§2): neutral/surface is the base of the interface, violet is the
 * brand focus, lime is the signature accent, teal is health, warm is the human
 * voice, plum is the special/emotional note. YARA stays mostly neutral — brand
 * color appears intentionally, not everywhere (§13 usage ratio).
 */
export const colors = {
  /**
   * §3 — Brand / Primary (violet). The ONLY primary the light theme uses.
   * #7358E8 is the brand primary: primary CTA, active controls, selected
   * states, links, focus — a point of focus, not wallpaper.
   */
  brand: {
    50: "#F7F5FF",
    100: "#EEEAFE",
    200: "#DCD6F7",
    300: "#A6B1E1",
    400: "#8675A9",
    500: "#7358E8",
    600: "#6348D5",
    700: "#5038B8",
    800: "#3D2B91",
    900: "#2A1D68",
  },

  /**
   * §5 — Signature accent (lime). Identity accent for progress, streaks,
   * completion highlights and premium moments. NEVER for body text on light
   * backgrounds and never as a page background — it must stay an accent (§5).
   */
  accent: {
    50: "#F8FCEB",
    100: "#EFFAC8",
    200: "#E4F89A",
    300: "#D6FA65",
    400: "#C5ED4F",
    500: "#ACD934",
    600: "#91BB24",
    700: "#72951B",
    800: "#536F14",
    900: "#35480D",
  },

  /**
   * §9 — Health / Wellness (teal). Measurements, activity, wellness content
   * and health charts. Deliberately distinct from success (which signals
   * completed actions) so "health" never reads as "status".
   */
  health: {
    50: "#EFF7F5",
    100: "#DCECE8",
    200: "#BDD2CC",
    300: "#9BBEB5",
    400: "#5C8374",
    500: "#39665D",
    600: "#285149",
    700: "#183D3D",
  },

  /** §12 — semantic states, independent of the brand ramp. */
  success: {
    50: "#F1F8EC",
    100: "#E1F0D6",
    500: "#6F9F45",
    600: "#5B8738",
    700: "#466B2D",
  },

  warning: {
    50: "#FFF9E6",
    100: "#FFF0B8",
    500: "#D6A600",
    600: "#B88700",
    700: "#8D6800",
  },

  error: {
    50: "#FFF1F3",
    100: "#FFDDE2",
    500: "#D6455D",
    600: "#B9344A",
    700: "#912B3D",
  },

  info: {
    50: "#EFF7FA",
    100: "#D9EEF4",
    500: "#4F91A6",
    600: "#39758A",
    700: "#2C5D6D",
  },

  /**
   * §6/§7 — Neutral foundation for LIGHT mode (ink/surface/border ramp).
   * #F7F8FB application background, #FFFFFF surfaces, #E7EAF0/#D9DEE6/#C4CBD5
   * borders, #AEB5BF→#687180 secondary text steps, #101722 primary ink.
   */
  neutral: {
    0: "#FFFFFF",
    50: "#F7F8FB",
    100: "#E7EAF0",
    200: "#D9DEE6",
    300: "#C4CBD5",
    400: "#AEB5BF",
    500: "#89919D",
    600: "#687180",
    900: "#101722",
  },

  /**
   * §8 — Dark foundation: an INDEPENDENT hierarchy (Level 0→3), never an
   * inversion of light. Pure black is forbidden (§18) — the darkest surface
   * is #0B1018.
   */
  darkFoundation: {
    background: "#0B1018",
    surface1: "#101722",
    surface2: "#151D28",
    surface3: "#1B2431",
    borderSubtle: "#222B38",
    borderDefault: "#293342",
    borderStrong: "#3A4656",
    textPrimary: "#F7F8FB",
    textSecondary: "#AEB7C4",
    textTertiary: "#7E8998",
    textDisabled: "#5F6B7A",
  },

  /**
   * §4/§14 — Dark-mode brand: a lighter violet so the brand stays readable
   * and premium on dark; plus the dark secondary-button pair (#2A2447 bg,
   * #B8ADFF text) which has no home on the generic ramp.
   */
  darkBrand: {
    primary: "#8675FF",
    hover: "#9A8BFF",
    pressed: "#7358E8",
    secondaryButtonBackground: "#2A2447",
    secondaryButtonText: "#B8ADFF",
  },

  transparent: "transparent",
  black: "#000000",
  white: "#FFFFFF",

  /**
   * Category/avatar colors (FOUNDATION tokens).
   *
   * The care-recipient avatar palette — categorical DECORATION hues, kept
   * outside every status ramp so a person's color never reads as a health
   * status. Keys are stable identifiers (they may arrive from/match server
   * data); under Color System v2 the VALUES are drawn from the spec families
   * (info steel-blue, health teal, warm anchor, brand violet, plum) at depths
   * that keep the white avatar glyphs readable:
   *   blue   → info-600   #39758A
   *   green  → health-500 #39665D
   *   orange → warning-700 #8D6800 (the warm family's darkest spec value)
   *   violet → brand-500  #7358E8
   *   pink   → special.plum #85586F
   */
  category: {
    blue: "#39758A",
    green: "#39665D",
    orange: "#8D6800",
    violet: "#7358E8",
    pink: "#85586F",
  },
} as const;

export type Colors = typeof colors;
