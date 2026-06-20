import { spacing } from "./spacing";

export const layout = {
  mobileFrame: {
    baseWidth: 390,
  },

  safeArea: {
    horizontalPadding: spacing[4],
    topSpacing: spacing[6],
    sectionGap: spacing[6],
  },

  screen: {
    horizontalPadding: spacing[4],
    backgroundColor: "neutral-50",
  },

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
