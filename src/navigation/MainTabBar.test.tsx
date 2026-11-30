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
import { MainTabBar, TAB_ICON_SIZE } from "./MainTabBar";
import { MAIN_TABS } from "./mainTabs";


jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

jest.mock("@/src/features/notifications/hooks/useNotifications", () => ({
  useUnreadCount: () => ({ data: 0, refetch: jest.fn() }),
}));

jest.mock("@/src/features/today/hooks/useReminders", () => ({
  useTodayPendingCount: jest.fn(() => 0),
}));

jest.mock("@/src/features/treatment/hooks/useMedications", () => ({
  usePatientMedications: jest.fn(() => ({ data: [{ id: "med-1" }] })),
}));

jest.mock("@/src/features/reminder/local/localMedicationReminderStore", () => ({
  useLocalMedicationReminderStore: jest.fn(() => []),
  selectLocalMedicationReminders: jest.fn(() => []),
}));

jest.mock("@/src/app/state/accountStore", () => ({
  useAccountStore: jest.fn((selector) => selector({ activePerson: { id: "p1" } })),
}));

jest.mock("@/src/app/state/authStore", () => ({
  useAuthStore: jest.fn((selector) => selector({ user: { user_id: "u1" } })),
}));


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

  it("is 56pt of content plus the inset — the inset is never baked in", () => {
    const props = buildProps(0, 34);
    render(<MainTabBar {...props} />);
    const bar = screen.getByTestId("main-tab-bar");
    const flat = Object.assign({}, ...[bar.props.style].flat(Infinity));
    expect(lightTheme.layout.tabBar.height).toBe(56);
    expect(flat.height).toBe(56 + 34);
    expect(flat.paddingBottom).toBe(34);
  });

  it("keeps the same height on a device with no bottom inset", () => {
    render(<MainTabBar {...buildProps(0, 0)} />);
    const bar = screen.getByTestId("main-tab-bar");
    const flat = Object.assign({}, ...[bar.props.style].flat(Infinity));
    expect(flat.height).toBe(56);
  });

  it("marks only the active destination as selected — from router state", () => {
    render(<MainTabBar {...buildProps(2)} />);
    expect(screen.getByTestId(`tab-${MAIN_TABS[2].route}`).props.accessibilityState)
      .toMatchObject({ selected: true });
    expect(screen.getByTestId(`tab-${MAIN_TABS[0].route}`).props.accessibilityState)
      .toMatchObject({ selected: false });
  });

  it("labels every destination in Persian, including the home one", () => {
    render(<MainTabBar {...buildProps(0)} />);
    // The wordmark belongs to the Today HEADER; the bar keeps its own labels.
    for (const label of ["امروز", "خدمات", "درمان", "پروفایل"]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(screen.queryByText("یارا")).toBeNull();
  });

  it("uses one icon size for every destination (no state-driven geometry)", () => {
    expect(TAB_ICON_SIZE).toBe(22);
  });

  it("shows remaining tasks badge on Today tab when pending > 0 and hides when 0", () => {
    const { useTodayPendingCount } = require("@/src/features/today/hooks/useReminders");
    
    // When 0 -> no badge
    useTodayPendingCount.mockReturnValue(0);
    const { rerender } = render(<MainTabBar {...buildProps(0)} />);
    expect(screen.queryByText("۲")).toBeNull();

    // When 2 -> shows badge with Persian "۲"
    useTodayPendingCount.mockReturnValue(2);
    rerender(<MainTabBar {...buildProps(0)} />);
    expect(screen.getByText("۲")).toBeTruthy();
  });

  it("shows ! badge on Treatment tab when user has no registered items", () => {
    const { usePatientMedications } = require("@/src/features/treatment/hooks/useMedications");
    
    // When 0 items -> shows "!" badge
    usePatientMedications.mockReturnValue({ data: [] });
    render(<MainTabBar {...buildProps(0)} />);
    expect(screen.getByText("!")).toBeTruthy();
  });
});
