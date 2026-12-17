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

export const TAB_ROOT_AND_SETTINGS_ROUTES = new Set<string>([
  Routes.Today.Home,
  Routes.Community.Feed,
  Routes.Community.Discovery,
  Routes.Treatment.Home,
  Routes.Support.Home,
  Routes.Account.Home,
  Routes.Account.Settings,
  Routes.Treatment.Settings,
  ...SETTINGS_DETAIL_ROUTES,
]);

