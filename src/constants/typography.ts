/**
 * YARA typography — P0-4 stabilized ramp (single source of truth).
 *
 * Semantic role names (P0 spec §22/§23/§24/§25) → this file's keys:
 *
 *   Display XL   → display.lg   40/52 · 600
 *   Display      → display.md   32/42 · 600
 *   H1           → heading.xl   28/38 · 600
 *   H2           → heading.lg   24/34 · 600
 *   H3           → heading.md   20/30 · 600
 *   H4           → heading.sm   18/28 · 600
 *   Body XL      → body.lg      18/28 · 400
 *   Body         → body.md      16/26 · 400
 *   Body Strong  → body.md  + weight="medium" (16/26 · 500 — no own style)
 *   Body Small   → body.sm      14/22 · 400
 *   Label        → label.lg     14/22 · 500
 *   Label Small  → label.md     13/20 · 500
 *   Caption      → caption.md   12/18 · 400
 *   Caption Strong → label.sm  12/18 · 500 (or caption.md + weight="medium")
 *   Metric XL    → metric.xl    32/42 · 600
 *   Metric       → metric.lg    28/38 · 600
 *   Metric Small → metric.md    22/32 · 600
 *
 * Weights: only 400/500/600/700 are exposed to the UI (§18). 600 is the
 * display emphasis weight; 700 exists for genuine strong emphasis only —
 * screens must reach it through `AppText weight="bold"`, not raw literals.
 *
 * Line heights follow the P0 §25 map (40→52, 32→42, 28→38, 24→34, 20→30,
 * 18→28, 16→26, 14→22, 13→20, 12→18, 11→16). Metric Small (22) is not in
 * the map — it interpolates between 20→30 and 24→34 → 32.
 *
 * Fonts: `Vazirmatn` (Persian) and `Inter` (Latin) are registered per-weight
 * by the real bootstrap loader (`src/app/bootstrap/fonts.ts`); weight→family
 * resolution lives in `constants/fonts.ts`. If loading fails, text falls
 * back to the system font — never a crash (P0 §21).
 *
 * Persian rules (§26): letterSpacing is deliberately absent (Persian is
 * tracked 0 by default); RTL alignment stays the consumer's call.
 */
export const fontFamilies = {
  /**
   * Vazirmatn 33.0.3 — the app's bundled Persian face.
   * Swapped in from Estedad at the design-system layer (this file + the font
   * registry in `constants/fonts.ts`), so every text surface in the app moves
   * with one token instead of a screen-by-screen edit.
   */
  persian: "Vazirmatn",
  /** Latin/technical slots (emails, ISO values, numerals in code-ish contexts). */
  english: "Inter",
  system: "System",
} as const;

export const fontWeights = {
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;

export const typography = {
  fontFamily: fontFamilies,

  display: {
    lg: { fontSize: 40, lineHeight: 52, fontWeight: fontWeights.semibold },
    md: { fontSize: 32, lineHeight: 42, fontWeight: fontWeights.semibold },
  },

  heading: {
    xl: { fontSize: 28, lineHeight: 38, fontWeight: fontWeights.semibold },
    lg: { fontSize: 24, lineHeight: 34, fontWeight: fontWeights.semibold },
    md: { fontSize: 20, lineHeight: 30, fontWeight: fontWeights.semibold },
    sm: { fontSize: 18, lineHeight: 28, fontWeight: fontWeights.semibold },
  },

  body: {
    lg: { fontSize: 18, lineHeight: 28, fontWeight: fontWeights.regular },
    md: { fontSize: 16, lineHeight: 26, fontWeight: fontWeights.regular },
    sm: { fontSize: 14, lineHeight: 22, fontWeight: fontWeights.regular },
  },

  label: {
    lg: { fontSize: 14, lineHeight: 22, fontWeight: fontWeights.medium },
    md: { fontSize: 13, lineHeight: 20, fontWeight: fontWeights.medium },
    sm: { fontSize: 12, lineHeight: 18, fontWeight: fontWeights.medium },
  },

  caption: {
    md: { fontSize: 12, lineHeight: 18, fontWeight: fontWeights.regular },
    sm: { fontSize: 11, lineHeight: 16, fontWeight: fontWeights.regular },
  },

  // Numeric/metric roles. Large health values are a product-level role, not
  // decoration: numerals need tighter tracking than headings. Pair with
  // `AppText numeric="tabular"` where values change rapidly (§29).
  metric: {
    xl: { fontSize: 32, lineHeight: 42, fontWeight: fontWeights.semibold },
    lg: { fontSize: 28, lineHeight: 38, fontWeight: fontWeights.semibold },
    md: { fontSize: 22, lineHeight: 32, fontWeight: fontWeights.semibold },
  },
} as const;

export type Typography = typeof typography;
