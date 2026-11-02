/**
 * Medication identification colors are product data, not theme accents:
 * their hues must stay recognizable across devices, themes and app versions.
 * The value IDs are stored on the server; the hex values are display tokens.
 */
export const medicationAppearancePalette = {
  white: "#FCFCFC",
  cream: "#F3DCBA",
  burgundy: "#B7393A",
  red: "#FF1313",
  fuchsia: "#EE5494",
  rose: "#F6C0D0",
  coral: "#FFAD88",
  orange: "#FFAD00",
  yellow: "#F5DA31",
  mustard: "#BEB206",
  light_green: "#B7D794",
  green: "#4F8E09",
  turquoise: "#52CECC",
  teal: "#158998",
  light_blue: "#91CCDE",
  blue: "#5087DA",
  lilac: "#D6C7F2",
  violet: "#AB87EB",
  brown: "#9A6E4B",
  grey: "#ACABA9",
  graphite: "#3F434E",
} as const;

/** Reference-specific picker surfaces and contrast colors. */
export const medicationAppearanceSurface = {
  dark: {
    background: "#2D2D2D",
    border: "#4B4B4B",
    text: "#E2E2E2",
    secondaryText: "#CFCFCF",
    well: "#151515",
    selection: "#F5E9E5",
    circleBase: "#292929",
    noColorFill: "#F2F2F2",
  },
  light: {
    circleBase: "#FFFFFF",
    noColorFill: "#FFFFFF",
  },
  noColorSlash: "#9B9B9B",
  inkDark: "#1A1A1A",
  inkLight: "#F8F8F8",
} as const;
