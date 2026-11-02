import type { Route } from "@react-navigation/native";

import { Routes } from "./routes";
import { hidesTabBarForSettings, SETTINGS_DETAIL_ROUTES } from "./settingsTabVisibility";

function tabRoute(tab: string, screens: string[], index = screens.length - 1): Route<string> {
  return {
    key: tab,
    name: tab,
    state: {
      type: "stack",
      index,
      routes: screens.map((name, i) => ({ key: `${name}-${i}`, name })),
    },
  } as unknown as Route<string>;
}

describe("settings tab visibility", () => {
  it.each([Routes.Account.Settings, Routes.Settings.Hub, ...SETTINGS_DETAIL_ROUTES])(
    "hides the bar on profile destination %s",
    (screen) => {
      expect(hidesTabBarForSettings(tabRoute(Routes.Tabs.Profile, [Routes.Account.Home, screen]))).toBe(true);
    },
  );

  it.each([Routes.Treatment.Settings, ...SETTINGS_DETAIL_ROUTES])(
    "hides the bar on treatment destination %s",
    (screen) => {
      expect(hidesTabBarForSettings(tabRoute(Routes.Tabs.Treatment, [Routes.Treatment.Home, screen]))).toBe(true);
    },
  );

  it("uses the focused index, not an earlier settings route, to restore the bar", () => {
    const profileStack = [Routes.Account.Home, Routes.Account.Settings, Routes.Settings.Appearance];
    expect(hidesTabBarForSettings(tabRoute(Routes.Tabs.Profile, profileStack, 2))).toBe(true);
    expect(hidesTabBarForSettings(tabRoute(Routes.Tabs.Profile, profileStack, 1))).toBe(true);
    expect(hidesTabBarForSettings(tabRoute(Routes.Tabs.Profile, profileStack, 0))).toBe(false);
    expect(hidesTabBarForSettings(tabRoute(Routes.Tabs.Treatment, [Routes.Treatment.Home, Routes.Treatment.Settings], 0))).toBe(false);
  });

  it("honours nested screen params before state initialization, and state afterwards", () => {
    const pending = { key: "profile", name: Routes.Tabs.Profile, params: { screen: Routes.Settings.Security } };
    expect(hidesTabBarForSettings(pending)).toBe(true);
    expect(hidesTabBarForSettings({ key: "treatment", name: Routes.Tabs.Treatment, params: { screen: Routes.Treatment.Settings } })).toBe(true);
    expect(hidesTabBarForSettings({ ...tabRoute(Routes.Tabs.Profile, [Routes.Account.Home]), params: pending.params })).toBe(false);
  });

  it("never hides another tab or an unrelated screen", () => {
    expect(hidesTabBarForSettings(undefined)).toBe(false);
    expect(hidesTabBarForSettings({ key: "profile", name: Routes.Tabs.Profile })).toBe(false);
    expect(hidesTabBarForSettings(tabRoute(Routes.Tabs.Profile, [Routes.Account.Home]))).toBe(false);
    expect(hidesTabBarForSettings(tabRoute(Routes.Tabs.Profile, [Routes.Account.Details]))).toBe(false);
    expect(hidesTabBarForSettings(tabRoute(Routes.Tabs.Treatment, [Routes.Treatment.Home]))).toBe(false);
    expect(hidesTabBarForSettings(tabRoute(Routes.Tabs.Today, [Routes.Settings.Appearance]))).toBe(false);
    expect(hidesTabBarForSettings(tabRoute(Routes.Tabs.Support, [Routes.Settings.Notifications]))).toBe(false);
  });
});
