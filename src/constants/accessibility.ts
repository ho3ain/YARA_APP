export const accessibility = {
  contrast: {
    minimumTextRatio: 4.5,
  },

  touchTarget: {
    minWidth: 44,
    minHeight: 44,
  },

  typography: {
    minBodyFontSize: 16,
    minReadableFontSize: 13,
  },
} as const;

export type Accessibility = typeof accessibility;
