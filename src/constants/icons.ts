export const iconSizes = {
  xs: 16,
  sm: 20,
  md: 24,
  lg: 32,
} as const;

export const iconStyle = {
  strokeWidth: 2,
  variant: "outline",
  shape: "rounded",
} as const;

export type IconSizes = typeof iconSizes;
export type IconStyle = typeof iconStyle;
