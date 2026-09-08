export const fontFamilies = {
  persian: "Vazirmatn",
  english: "Inter",
  system: "System",
} as const;

export const fontWeights = {
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;

export const typography = {
  fontFamily: fontFamilies,

  display: {
    lg: { fontSize: 40, lineHeight: 52, fontWeight: fontWeights.bold },
    md: { fontSize: 32, lineHeight: 44, fontWeight: fontWeights.bold },
  },

  heading: {
    xl: { fontSize: 28, lineHeight: 40, fontWeight: fontWeights.bold },
    lg: { fontSize: 24, lineHeight: 36, fontWeight: fontWeights.bold },
    md: { fontSize: 20, lineHeight: 32, fontWeight: fontWeights.semibold },
    sm: { fontSize: 18, lineHeight: 28, fontWeight: fontWeights.semibold },
  },

  body: {
    lg: { fontSize: 18, lineHeight: 32, fontWeight: fontWeights.regular },
    md: { fontSize: 16, lineHeight: 28, fontWeight: fontWeights.regular },
    sm: { fontSize: 14, lineHeight: 24, fontWeight: fontWeights.regular },
  },

  label: {
    lg: { fontSize: 14, lineHeight: 20, fontWeight: fontWeights.semibold },
    md: { fontSize: 13, lineHeight: 18, fontWeight: fontWeights.semibold },
    sm: { fontSize: 12, lineHeight: 16, fontWeight: fontWeights.medium },
  },

  caption: {
    md: { fontSize: 12, lineHeight: 18, fontWeight: fontWeights.regular },
    sm: { fontSize: 11, lineHeight: 16, fontWeight: fontWeights.regular },
  },

  // Large health values (streaks, chart callouts, metric tiles). A product-level
  // role, not decoration: numerals need tighter tracking than headings.
  metric: {
    lg: { fontSize: 28, lineHeight: 36, fontWeight: fontWeights.bold },
    md: { fontSize: 22, lineHeight: 30, fontWeight: fontWeights.semibold },
  },
} as const;

export type Typography = typeof typography;
