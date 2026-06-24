export const accessibility = {
  touchTarget: 44,
  minReadableFontSize: 12,
  hitSlop: {
    top: 8,
    right: 8,
    bottom: 8,
    left: 8,
  },
} as const;

export type Accessibility = typeof accessibility;
