import { spacing } from "./spacing";

export const layout = {
  touchTarget: 44,

  containerPadding: spacing[16],

  screen: {
    horizontalPadding: spacing[16],
    verticalPadding: spacing[16],
  },

  safeArea: {
    topSpacing: spacing[24],
    bottomSpacing: spacing[24],
  },

  header: {
    height: 56,
  },

  /**
   * P4-28 — tablet/responsive semantics. Phones fill their width; from
   * tablet widths up, content centers at a readable measure instead of
   * stretching edge-to-edge. Consumed by the canonical Screen shell and the
   * canonical Sheet (never scattered per-screen).
   */
  contentMaxWidth: 480,
  sheetMaxWidth: 640,

  tabBar: {
    height: 56,
  },

  /**
   * Scroll-content bottom clearance above a screen's persistent action
   * bar / footer (P0-5 §41). 132dp is the measured value the treatment
   * recipient/wizard screens use so list content never hides behind the
   * fixed footer — tokenized so the five duplicated literals have one owner.
   * Changing the footer composition should change THIS value, not five files.
   */
  footerClearance: 132,

  zIndex: {
    base: 0,
    dropdown: 10,
    sticky: 20,
    overlay: 30,
    modal: 40,
    toast: 50,
  },
} as const;

export type Layout = typeof layout;
