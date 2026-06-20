export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

export const spacingRules = {
  gridBase: 8,

  screenHorizontalPadding: spacing[4],

  cardPaddingSm: spacing[4],
  cardPaddingMd: spacing[6],

  sectionGap: spacing[6],
  componentGap: spacing[3],
} as const;

export type Spacing = typeof spacing;
export type SpacingRules = typeof spacingRules;
