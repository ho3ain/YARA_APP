export const fontFamilies = {
  persian: {
    primary: "Vazirmatn",
    fallback: "IRANSansX",
    system: "sans-serif",
  },

  english: {
    primary: "Inter",
    system: "sans-serif",
  },
} as const;

export const fontWeights = {
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
} as const;

export const typography = {
  display: {
    lg: {
      fontSize: 40,
      lineHeight: 52,
      fontWeight: fontWeights.bold,
    },
    md: {
      fontSize: 32,
      lineHeight: 44,
      fontWeight: fontWeights.bold,
    },
  },

  heading: {
    xl: {
      fontSize: 28,
      lineHeight: 40,
      fontWeight: fontWeights.bold,
    },
    lg: {
      fontSize: 24,
      lineHeight: 36,
      fontWeight: fontWeights.bold,
    },
    md: {
      fontSize: 20,
      lineHeight: 32,
      fontWeight: fontWeights.semibold,
    },
    sm: {
      fontSize: 18,
      lineHeight: 28,
      fontWeight: fontWeights.semibold,
    },
  },

  body: {
    lg: {
      fontSize: 18,
      lineHeight: 32,
      fontWeight: fontWeights.regular,
    },
    md: {
      fontSize: 16,
      lineHeight: 28,
      fontWeight: fontWeights.regular,
    },
    sm: {
      fontSize: 14,
      lineHeight: 24,
      fontWeight: fontWeights.regular,
    },
  },

  caption: {
    lg: {
      fontSize: 13,
      lineHeight: 20,
      fontWeight: fontWeights.medium,
    },
    md: {
      fontSize: 12,
      lineHeight: 18,
      fontWeight: fontWeights.regular,
    },
    sm: {
      fontSize: 11,
      lineHeight: 16,
      fontWeight: fontWeights.regular,
    },
  },

  button: {
    lg: {
      fontSize: 16,
      lineHeight: 24,
      fontWeight: fontWeights.semibold,
    },
    md: {
      fontSize: 14,
      lineHeight: 20,
      fontWeight: fontWeights.semibold,
    },
    sm: {
      fontSize: 13,
      lineHeight: 18,
      fontWeight: fontWeights.semibold,
    },
  },
} as const;

export const typographyRules = {
  minReadableFontSize: 13,
  minBodyFontSize: 16,
} as const;

export type FontFamilies = typeof fontFamilies;
export type FontWeights = typeof fontWeights;
export type Typography = typeof typography;
