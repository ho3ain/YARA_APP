import { Platform, ViewStyle } from "react-native";

type ShadowToken = ViewStyle;

/** YARA ink (#101722, Color System v2 §7) — every shadow shares one base. */
const shadowColor = "#101722";

export const shadows = {
  none: Platform.select<ShadowToken>({
    ios: {
      shadowColor,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
    },
    android: {
      elevation: 0,
    },
    default: {},
  }),

  xs: Platform.select<ShadowToken>({
    ios: {
      shadowColor,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 2,
    },
    android: {
      elevation: 1,
    },
    default: {},
  }),

  sm: Platform.select<ShadowToken>({
    ios: {
      shadowColor,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
    },
    android: {
      elevation: 2,
    },
    default: {},
  }),

  md: Platform.select<ShadowToken>({
    ios: {
      shadowColor,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 16,
    },
    android: {
      elevation: 4,
    },
    default: {},
  }),

  lg: Platform.select<ShadowToken>({
    ios: {
      shadowColor,
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.12,
      shadowRadius: 32,
    },
    android: {
      elevation: 8,
    },
    default: {},
  }),
} as const;

export type Shadows = typeof shadows;
