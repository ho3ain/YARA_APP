import { getFocusedRouteNameFromRoute, type Route } from "@react-navigation/native";

import { Routes } from "./routes";

/** These destinations are hosted by both the profile and treatment stacks. */
export const SETTINGS_DETAIL_ROUTES = [
  Routes.Settings.Appearance,
  Routes.Settings.Preferences,
  Routes.Settings.Notifications,
  Routes.Settings.Security,
  Routes.Settings.Consents,
  Routes.Settings.Data,
  Routes.Settings.Health,
] as const;
export type SettingsDetailRoute = (typeof SETTINGS_DETAIL_ROUTES)[number];

const profileSettings = new Set<string>([
  Routes.Account.Settings,
  Routes.Settings.Hub,
  ...SETTINGS_DETAIL_ROUTES,
]);
const treatmentSettings = new Set<string>([
  Routes.Treatment.Settings,
  ...SETTINGS_DETAIL_ROUTES,
]);

/** Hide only while the focused child is a settings screen; returning restores the bar. */
export function hidesTabBarForSettings(route: Route<string> | undefined): boolean {
  if (!route) return false;
  const focused = getFocusedRouteNameFromRoute(route);
  if (!focused) return false;
  if (route.name === Routes.Tabs.Profile) return profileSettings.has(focused);
  if (route.name === Routes.Tabs.Treatment) return treatmentSettings.has(focused);
  return false;
}
