import type { ComponentProps } from "react";
import { I18nManager } from "react-native";

import { AppIcon } from "@/src/components/ui/AppIcon";
import { Routes } from "./routes";
import type { MainTabParamList } from "./types";

/**
 * Icons come from `AppIcon` (lucide, the app's single icon library) instead of
 * the legacy Ionicons pair: one outline family, one 22pt geometry, and the
 * SAME glyph in both states — only the colour changes. The old filled/outline
 * swap moved the icon's own edges on every tab press, which is exactly the
 * kind of state-driven layout change the bar must not have.
 */
type IconName = ComponentProps<typeof AppIcon>["name"];

export type MainTabRoute = keyof MainTabParamList;

export type MainTabConfig = {
  /** Route name in the tab navigator. */
  route: MainTabRoute;
  /** Persian label, used under the icon or as the accessible name. */
  label: string;
  icon: IconName;
  /**
   * The destination renders the YARA wordmark instead of an icon + label.
   * Only the home destination does this — it is the app's front door.
   */
  wordmark?: boolean;
};

/**
 * The bottom tab bar, declared in the order a Persian reader reads it.
 *
 * ORDER IS NOT COSMETIC. React Navigation lays tab items out in declaration
 * order, and this app never calls `I18nManager.forceRTL` — every RTL surface
 * (the today header, the week calendar, the support rows) is mirrored by hand
 * with `flexDirection: "row-reverse"`. So the bar gets the same treatment, via
 * `MAIN_TAB_BAR_DIRECTION` below: declaration order stays the *logical* order
 * (امروز → پروفایل, which is also the accessibility / focus order a screen
 * reader should walk), and the visual order becomes
 *
 *     پروفایل | درمان | پشتیبانی | امروز      (left → right)
 *     امروز | پشتیبانی | درمان | پروفایل      (right → left, what the user sees)
 *
 * `Health Progress` is deliberately absent: it is reached from the Profile hub
 * (`Root.Progress`) instead of occupying a tab.
 */
export const MAIN_TABS: readonly MainTabConfig[] = [
  {
    route: Routes.Tabs.Today,
    // The word is still the destination's name (screen readers, deep links,
    // dev menus); the bar shows the brand wordmark in its place.
    label: "امروز",
    icon: "CalendarDays",
    wordmark: true,
  },
  {
    route: Routes.Tabs.Support,
    label: "پشتیبانی",
    icon: "LifeBuoy",
  },
  {
    route: Routes.Tabs.Treatment,
    label: "درمان",
    icon: "Stethoscope",
  },
  {
    route: Routes.Tabs.Profile,
    label: "پروفایل",
    icon: "UserRound",
  },
];

/**
 * Row direction for the tab bar. On a platform that really is RTL, React Native
 * mirrors `row` by itself — reversing there too would put the tabs back into
 * the wrong order, hence the ternary instead of a hard-coded `row-reverse`.
 */
export const MAIN_TAB_BAR_DIRECTION: "row" | "row-reverse" = I18nManager.isRTL
  ? "row"
  : "row-reverse";

/**
 * The glyph for one tab.
 *
 * `route` is a plain string because the caller is React Navigation's state,
 * whose `route.name` is not narrowed to this bar's keys; the fallback keeps an
 * unexpected name from rendering nothing at all.
 *
 * `focused` is accepted (callers pass it) but no longer changes the glyph: the
 * active state is expressed by colour alone, so the icon's geometry is
 * identical in both states (P4-25 / bar-stability rule).
 */
export function mainTabIcon(route: string): IconName {
  const tab = MAIN_TABS.find((entry) => entry.route === route);
  return tab?.icon ?? "Circle";
}
