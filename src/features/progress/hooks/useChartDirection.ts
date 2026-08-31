import { I18nManager } from "react-native";
import type { ChartDirection } from "../utils/progressChartModel";

/**
 * Chart/layout direction for the Progress dashboard.
 *
 * The app is Persian-first but does not call `I18nManager.forceRTL`, so the
 * value is read from the platform rather than assumed. Charts mirror on RTL
 * (oldest day on the right); a hook keeps that decision in one place and lets
 * tests drive both directions.
 */
export function useChartDirection(): ChartDirection {
  return I18nManager.isRTL ? "rtl" : "ltr";
}
