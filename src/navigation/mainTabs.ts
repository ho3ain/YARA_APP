import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { I18nManager } from "react-native";

import { Routes } from "./routes";
import type { MainTabParamList } from "./types";

type IconName = ComponentProps<typeof Ionicons>["name"];

export type MainTabRoute = keyof MainTabParamList;

export type MainTabConfig = {
  /** Route name in the tab navigator. */
  route: MainTabRoute;
  /** Persian label, as it appears under the icon. */
  label: string;
  icon: { focused: IconName; blurred: IconName };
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
    label: "امروز",
    icon: { focused: "calendar", blurred: "calendar-outline" },
  },
  {
    route: Routes.Tabs.Support,
    label: "پشتیبانی",
    icon: { focused: "heart", blurred: "heart-outline" },
  },
  {
    route: Routes.Tabs.Treatment,
    label: "درمان",
    icon: { focused: "medical", blurred: "medical-outline" },
  },
  {
    route: Routes.Tabs.Profile,
    label: "پروفایل",
    icon: { focused: "person", blurred: "person-outline" },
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
 * Focused icon for one tab.
 *
 * `route` is a plain string because the caller is React Navigation's
 * `screenOptions({ route })`, whose `route.name` is not narrowed to this bar's
 * keys; the fallback keeps an unexpected name from rendering a broken glyph.
 */
export function mainTabIcon(route: string, focused: boolean): IconName {
  const tab = MAIN_TABS.find((entry) => entry.route === route);
  if (!tab) return focused ? "ellipse" : "ellipse-outline";
  return focused ? tab.icon.focused : tab.icon.blurred;
}
