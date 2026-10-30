/**
 * YARA Color System — PRIMITIVE layer.
 *
 * Source of truth: the canonical cross-surface tokens
 * (`yara-design-system/tokens.json`, 2026-10 premium unification). The brand
 * family is the website-led deep teal (#174A46) shared by website, panel, app
 * and PDF; the semantic ramps (success/warning/error/info), the lime
 * signature and the three-layer architecture are unchanged from Color System
 * v2. This file owns the raw ramps and named foundation values ONLY; every
 * consumer — including both themes — must reach them through `src/theme`
 * semantic slots (`theme.colors.*`), never by importing ramps directly into
 * components (§19 token architecture, §18 forbidden practices).
 *
 * Philosophy (§2): neutral/surface is the base of the interface, deep teal is
 * the brand focus, lime is the signature accent, the grayer health teal marks
 * measurements/wellness, warm is the human voice, plum is the
 * special/emotional note. YARA stays mostly neutral — brand color appears
 * intentionally, not everywhere (§13 usage ratio).
 */
export const colors = {
  /**
   * §3 — Brand / Primary (deep teal). The ONLY primary the light theme uses.
   * #174A46 (step 700) is the brand primary: primary CTA, active controls,
   * selected states, links — a point of focus, not wallpaper. Steps
   * 200–400 are the on-dark mint scale; 500 carries focus/graphic roles.
   */
  brand: {
    50: "#EFF7F3",
    100: "#DCEFE6",
    200: "#B8E8D4",
    300: "#8FD3B5",
    400: "#5FAF8F",
    500: "#3F9573",
    600: "#2F7566",
    700: "#174A46",
    800: "#103733",
    900: "#0F3B37",
    950: "#0B2623",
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
   * §6/§7 — Neutral foundation for LIGHT mode (ink/surface/border ramp),
   * warmed to the canonical palette: #F6F5F0 application background, #FFFFFF
   * surfaces, warm-gray borders, #52665F secondary text, and the deep-teal
   * brand step #174A46 as primary ink (the same ink the website/panel use).
   */
  neutral: {
    0: "#FFFFFF",
    50: "#F6F5F0",
    100: "#EEEDE6",
    200: "#DCDDD2",
    300: "#BFC5BB",
    400: "#9AA79E",
    500: "#73857E",
    600: "#52665F",
    900: "#174A46",
  },

  /**
   * §8 — Dark foundation: an INDEPENDENT hierarchy (Level 0→3), never an
   * inversion of light. Pure black is forbidden (§18) — the darkest surface
   * is the brand's deep-teal base #0B2623, and the text steps are the on-dark
   * mint scale (#F6F5F0 → #5FAF8F), all ≥ 4.5:1 on Level 1.
   */
  darkFoundation: {
    background: "#0B2623",
    surface1: "#0F3B37",
    surface2: "#143F3A",
    surface3: "#174A46",
    borderSubtle: "#174A46",
    borderDefault: "#1D5A50",
    borderStrong: "#2F7566",
    textPrimary: "#F6F5F0",
    textSecondary: "#B8E8D4",
    textTertiary: "#8FD3B5",
    textDisabled: "#5FAF8F",
  },

  /**
   * §4/§14 — Dark-mode brand: the on-dark mint steps of the brand ramp
   * (300/200/400) so the brand stays readable and premium on deep teal, with
   * deep-teal text on the filled primary; plus the dark secondary-button
   * pair (brand-700 bg, brand-200 text).
   */
  darkBrand: {
    primary: "#8FD3B5",
    hover: "#B8E8D4",
    pressed: "#5FAF8F",
    secondaryButtonBackground: "#174A46",
    secondaryButtonText: "#B8E8D4",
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
   * data); the VALUES are drawn from the spec families (info steel-blue,
   * health teal, warm anchor, categorical violet, plum) at depths that keep
   * the white avatar glyphs readable. `violet` is retained as an independent
   * person-color after the 2026-10 brand unification (the brand itself is
   * deep teal now) — a person's hue must stay distinct from brand/health:
   *   blue   → info-600   #39758A
   *   green  → health-500 #39665D
   *   orange → warning-700 #8D6800 (the warm family's darkest spec value)
   *   violet → categorical violet #7358E8 (person color, NOT a brand token)
   *   pink   → special.plum #85586F
   */
  /** Pastel avatar illustrations, decorative only; dark ink ensures legibility. */
  avatarPastel: {
    mint: "#DCEFE6", sky: "#DDECF2", peach: "#F3E3DA",
    lavender: "#E9E3F2", sand: "#F0ECD7", face: "#F6E7DC",
    hairSoft: "#879B92", ink: "#174A46",
  },

  category: {
    blue: "#39758A",
    green: "#39665D",
    orange: "#8D6800",
    violet: "#7358E8",
    pink: "#85586F",
  },
} as const;

export type Colors = typeof colors;
