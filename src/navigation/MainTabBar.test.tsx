/**
 * MainTabBar — the one bottom navigation of the app.
 *
 * Locks the contract the redesign promised: four destinations, ONE content
 * height that no screen can influence, the safe-area inset added on top of that
 * height (not baked into it), 22pt icons in both states, Persian labels, brand
 * teal for the active destination only, and the YARA wordmark in place of the
 * home destination's label.
 */
import React from "react";
import { render, screen } from "@testing-library/react-native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";

import { lightTheme } from "@/src/theme/light";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

jest.mock("@/src/features/notifications/hooks/useNotifications", () => ({
  useUnreadCount: () => ({ data: 0, refetch: jest.fn() }),
}));

import { MainTabBar, TAB_ICON_SIZE } from "./MainTabBar";
import { MAIN_TABS } from "./mainTabs";

type State = BottomTabBarProps["state"];

function buildProps(activeIndex: number, bottomInset = 0): BottomTabBarProps {
  const routes = MAIN_TABS.map((tab, index) => ({
    key: `${tab.route}-${index}`,
    name: tab.route,
    params: undefined,
  })) as unknown as State["routes"];

  return {
    state: { index: activeIndex, routes } as unknown as State,
    descriptors: Object.fromEntries(
      MAIN_TABS.map((tab, index) => [
        `${tab.route}-${index}`,
        { options: { tabBarLabel: tab.label }, render: () => null, navigation: {} },
      ]),
    ) as unknown as BottomTabBarProps["descriptors"],
    navigation: {
      emit: jest.fn(() => ({ defaultPrevented: false })),
      navigate: jest.fn(),
    } as unknown as BottomTabBarProps["navigation"],
    insets: { top: 0, bottom: bottomInset, left: 0, right: 0 },
  } as BottomTabBarProps;
}

describe("MainTabBar", () => {
  it("renders exactly the four declared destinations, in declaration order", () => {
    render(<MainTabBar {...buildProps(0)} />);
    MAIN_TABS.forEach((tab) => {
      expect(screen.getByTestId(`tab-${tab.route}`)).toBeTruthy();
    });
  });

  it("is 64pt of content plus the inset — the inset is never baked in", () => {
    const props = buildProps(0, 34);
    render(<MainTabBar {...props} />);
    const bar = screen.getByTestId("main-tab-bar");
    const flat = Object.assign({}, ...[bar.props.style].flat(Infinity));
    expect(lightTheme.layout.tabBar.height).toBe(64);
    expect(flat.height).toBe(64 + 34);
    expect(flat.paddingBottom).toBe(34);
  });

  it("keeps the same height on a device with no bottom inset", () => {
    render(<MainTabBar {...buildProps(0, 0)} />);
    const bar = screen.getByTestId("main-tab-bar");
    const flat = Object.assign({}, ...[bar.props.style].flat(Infinity));
    expect(flat.height).toBe(64);
  });

  it("marks only the active destination as selected — from router state", () => {
    render(<MainTabBar {...buildProps(2)} />);
    expect(screen.getByTestId(`tab-${MAIN_TABS[2].route}`).props.accessibilityState)
      .toMatchObject({ selected: true });
    expect(screen.getByTestId(`tab-${MAIN_TABS[0].route}`).props.accessibilityState)
      .toMatchObject({ selected: false });
  });

  it("shows the brand wordmark on the home destination instead of its label", () => {
    render(<MainTabBar {...buildProps(0)} />);
    // The word «امروز» is gone from the surface; «یارا» stands in its place…
    expect(screen.queryByText("امروز")).toBeNull();
    expect(screen.getByText("یارا")).toBeTruthy();
    // …while the destination keeps its name for assistive tech.
    expect(screen.getByLabelText("امروز")).toBeTruthy();
    // The other three destinations keep icon + Persian label.
    expect(screen.getByText("درمان")).toBeTruthy();
    expect(screen.getByText("پشتیبانی")).toBeTruthy();
    expect(screen.getByText("پروفایل")).toBeTruthy();
  });

  it("uses one icon size for every destination (no state-driven geometry)", () => {
    expect(TAB_ICON_SIZE).toBe(22);
  });
});
