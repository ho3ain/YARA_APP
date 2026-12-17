/**
 * The shape of the bottom bar — four tabs, in the order the app means them.
 *
 * These are structure tests, not rendering tests: the visual order of a Persian
 * tab bar is decided here (declaration order + `MAIN_TAB_BAR_DIRECTION`), and a
 * silent change to either moves «پروفایل» under a user's thumb without any
 * component noticing. Health Progress is asserted absent on purpose — it is a
 * flow now, reached from the hub, and a fifth tab would be a regression.
 */

import { I18nManager } from "react-native";

import { Routes } from "./routes";
import {
  MAIN_TAB_BAR_DIRECTION,
  MAIN_TABS,
  mainTabIcon,
} from "./mainTabs";

describe("MAIN_TABS", () => {
  it("is exactly Today, Explore, Support, Treatment, Profile", () => {
    expect(MAIN_TABS.map((tab) => tab.route)).toEqual([
      Routes.Tabs.Today,
      Routes.Tabs.Explore,
      Routes.Tabs.Support,
      Routes.Tabs.Treatment,
      Routes.Tabs.Profile,
    ]);
  });

  it("no longer spends a tab on health progress", () => {
    const routes = MAIN_TABS.map((tab) => tab.route);
    // Written as a string, not a constant: the constant is gone from `Routes`,
    // and this test exists to keep it gone.
    expect(routes.filter((route) => route.includes("Progress"))).toHaveLength(0);
  });

  it("labels every tab in Persian, without an emoji or a latin word", () => {
    expect(MAIN_TABS.map((tab) => tab.label)).toEqual([
      "امروز",
      "اکسپلور",
      "خدمات",
      "درمان",
      "پروفایل",
    ]);
    for (const tab of MAIN_TABS) {
      expect(tab.label).toMatch(/^[\u0600-\u06FF\s]+$/);
    }
  });

  it("gives every tab its own icon from the app's one icon library", () => {
    const icons = MAIN_TABS.map((tab) => tab.icon);
    expect(new Set(icons).size).toBe(MAIN_TABS.length);
    // lucide (AppIcon) — one outline family, no filled/outline pair.
    expect(icons).toEqual(["CalendarDays", "Compass", "LayoutGrid", "Stethoscope", "UserRound"]);
  });

  it("keeps every destination's Persian label on the bar itself", () => {
    // The brand wordmark lives in the Today HEADER, not in the bar: every tab
    // still renders its own name under its icon.
    expect(MAIN_TABS.every((tab) => tab.label.length > 0)).toBe(true);
  });
});

describe("mainTabIcon", () => {
  it("returns one glyph per destination — the active state is colour, not shape", () => {
    expect(mainTabIcon(Routes.Tabs.Profile)).toBe("UserRound");
    expect(mainTabIcon(Routes.Tabs.Treatment)).toBe("Stethoscope");
    // Same answer twice: nothing about focus can change the icon's geometry.
    expect(mainTabIcon(Routes.Tabs.Profile)).toBe(mainTabIcon(Routes.Tabs.Profile));
  });

  it("falls back instead of rendering nothing on a route that is not in the bar", () => {
    expect(mainTabIcon(Routes.Tabs.Today)).toBe("CalendarDays");
    expect(mainTabIcon("Today.Calendar")).toBe("Circle");
  });
});

describe("MAIN_TAB_BAR_DIRECTION", () => {
  it("reverses only when the platform is not mirroring for us", () => {
    // This app never calls `I18nManager.forceRTL`, so the bar is mirrored by
    // hand. On a platform that is really RTL, mirroring again would undo it.
    expect(MAIN_TAB_BAR_DIRECTION).toBe(
      I18nManager.isRTL ? "row" : "row-reverse",
    );
  });
});
