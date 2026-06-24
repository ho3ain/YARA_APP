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

  tabBar: {
    height: 64,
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
