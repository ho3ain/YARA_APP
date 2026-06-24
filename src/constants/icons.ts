export const icons = {
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  xxl: 40,
} as const;

export const iconStyle = {
  strokeWidth: 2,
  variant: "outline",
  shape: "rounded",
} as const;

export type IconSizes = typeof icons;
export type IconStyle = typeof iconStyle;
