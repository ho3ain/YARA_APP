export const radius = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  full: 999,
} as const;

export const radiusUsage = {
  input: radius.md,
  button: 14,
  card: radius.xl,
  modal: radius["2xl"],
  pill: radius.full,
} as const;

export type Radius = typeof radius;
export type RadiusUsage = typeof radiusUsage;
