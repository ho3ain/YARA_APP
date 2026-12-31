import type { IconName } from "@/src/components/ui/AppIcon";
import type { ProgressTab } from "@/src/lib/api/endpoints/progress";

/**
 * Tab presentation map.
 *
 * The four tabs are fixed by the product spec and map 1:1 to the backend
 * `ProgressTab` enum — adding a tab here without the matching backend section
 * would render an empty shell, so the mapping is kept in one place and asserted
 * by `progressTabs.test.ts`.
 */
export const PROGRESS_TAB_LABELS_FA: Record<ProgressTab, string> = {
  medications: "داروها",
  measurements: "اندازه‌گیری‌ها",
  activities: "فعالیت‌ها",
  symptoms: "علائم و حال",
};

export const PROGRESS_TAB_ICONS: Record<ProgressTab, IconName> = {
  medications: "Pill",
  measurements: "Ruler",
  activities: "Activity",
  symptoms: "HeartPulse",
};

/** Ordered exactly like `PROGRESS_TABS` on the backend. */
export const PROGRESS_TAB_ORDER: ProgressTab[] = [
  "medications",
  "measurements",
  "activities",
  "symptoms",
];

export function progressTabLabel(tab: ProgressTab): string {
  return PROGRESS_TAB_LABELS_FA[tab] ?? tab;
}

/** Persian plural count line, e.g. «۱۲ رویداد در ۵ روز». */
export function formatEventCountFa(count: number, days: number): string {
  // Persian has no singular/plural switch for a counted noun, so one shape fits.
  const fa = (n: number) =>
    String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
  return `${fa(count)} رویداد در ${fa(days)} روز`;
}

/** Clear, human-facing labels for the single report filter button. */
export const PROGRESS_FILTER_LABELS_FA: Record<"all" | ProgressTab, string> = {
  all: "همه ثبت‌ها",
  medications: "مصرف دارو",
  measurements: "اندازه‌گیری",
  activities: "فعالیت و ورزش",
  symptoms: "علائم و حال",
};

export const PROGRESS_FILTER_ICONS: Record<"all" | ProgressTab, IconName> = {
  all: "List",
  medications: "Pill",
  measurements: "Ruler",
  activities: "Activity",
  symptoms: "HeartPulse",
};
