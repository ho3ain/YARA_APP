/**
 * Data-visualization scale for the Progress dashboard.
 *
 * The app's `theme.colors` scale is intentionally semantic (action/status),
 * which is what the rest of the UI uses. A chart needs a *categorical* scale:
 * several series that must stay distinguishable from each other inside both
 * appearances, and that is what lives here. Tones (`positive`/`warning`/…) are
 * NOT taken from here — they keep using the status tokens so a "missed" dose is
 * the same red in a card, a chart and the PDF.
 */

import type { ProgressColorKey } from "@/src/lib/api/endpoints/progress";
import type { AppTheme } from "@/src/theme/types";
import type { ToneKey } from "./progressFormat";

const LIGHT: Record<ProgressColorKey, string> = {
  primary: "#2F6BFF",
  accent: "#7C3AED",
  success: "#16A34A",
  warning: "#D97706",
  danger: "#DC2626",
  info: "#0EA5E9",
};

const DARK: Record<ProgressColorKey, string> = {
  primary: "#7DA6FF",
  accent: "#C4B5FD",
  success: "#4ADE80",
  warning: "#FCD34D",
  danger: "#FCA5A5",
  info: "#7DD3FC",
};

export function dataVizColor(theme: AppTheme, key: ProgressColorKey): string {
  return (theme.isDark ? DARK : LIGHT)[key] ?? LIGHT.primary;
}

/** Series colors in a stable order, so two cards never reuse one hue. */
export function seriesColors(theme: AppTheme, count: number): string[] {
  const order: ProgressColorKey[] = [
    "primary",
    "accent",
    "info",
    "success",
    "warning",
    "danger",
  ];
  return Array.from({ length: Math.max(0, count) }, (_, index) =>
    dataVizColor(theme, order[index % order.length]),
  );
}

/** `positive`/`danger`/… tone → the theme's status color (cards, chips). */
export function toneColor(theme: AppTheme, tone: ToneKey): string {
  switch (tone) {
    case "success":
      return theme.colors.status.success;
    case "error":
      return theme.colors.status.error;
    case "warning":
      return theme.colors.status.warning;
    case "info":
      return theme.colors.status.info;
    default:
      return theme.colors.text.secondary;
  }
}

/** Soft background for a tone badge, from the same status family. */
export function toneSoftColor(theme: AppTheme, tone: ToneKey): string {
  switch (tone) {
    case "success":
      return theme.colors.status.successSoft;
    case "error":
      return theme.colors.status.errorSoft;
    case "warning":
      return theme.colors.status.warningSoft;
    case "info":
      return theme.colors.status.infoSoft;
    default:
      return theme.colors.background.secondary;
  }
}
