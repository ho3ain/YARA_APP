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
