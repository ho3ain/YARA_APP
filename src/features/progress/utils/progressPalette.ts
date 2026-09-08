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

/**
 * The categorical hex values live on the theme (`theme.colors.dataViz`,
 * light/dark mapped) since the Phase 2 unification — this module is now the
 * chart *domain mapping* (series order, tone→status routing) over theme-owned
 * tokens, not a second color source.
 */
export function dataVizColor(theme: AppTheme, key: ProgressColorKey): string {
  return theme.colors.dataViz[key] ?? theme.colors.dataViz.primary;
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
