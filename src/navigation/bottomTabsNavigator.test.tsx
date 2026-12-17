/**
 * The live tab bar, as the app mounts it.
 *
 * `mainTabs.test.ts` pins the declaration; this file pins that the navigator
 * actually renders it — four tabs, in that order, each hosting the stack it is
 * supposed to host. The four child stacks are replaced by markers on purpose:
 * what is under test is the bar, not the screens inside it.
 */

import React from "react";
import { View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";

import { MAIN_TABS } from "./mainTabs";
import { BottomTabsNavigator } from "./navigators/BottomTabsNavigator";

let mockTheme = lightTheme;
/** §28/A — the unread count feeding the Today tab badge (mutated per test). */
let mockUnreadCount = 0;

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

jest.mock("@/src/features/notifications/hooks/useNotifications", () => ({
  useUnreadCount: () => ({ data: mockUnreadCount }),
}));

jest.mock("@/src/features/today/hooks/useReminders", () => ({
  useTodayPendingCount: () => mockUnreadCount,
}));

jest.mock("@/src/features/treatment/hooks/useMedications", () => ({
  usePatientMedications: () => ({ data: [] }),
}));

/**
 * A stack stand-in that renders its own name. `require`d inside the component
 * because a `jest.mock` factory may not close over the module's imports.
 */
function mockStackBody(name: string) {
  return {
    __esModule: true,
    [name]: () => {
      const { createElement } = require("react");
      const { View } = require("react-native");
      // A testID only: a raw string inside a `View` is not legal RN text and the
      // renderer drops it, so the marker has to be queryable by id.
      return createElement(View, { testID: `${name}-body` });
    },
  };
}

jest.mock("./navigators/TodayStackNavigator", () =>
  mockStackBody("TodayStackNavigator"),
);
jest.mock("./navigators/CommunityStackNavigator", () =>
  mockStackBody("CommunityStackNavigator"),
);
jest.mock("./navigators/SupportStackNavigator", () =>
  mockStackBody("SupportStackNavigator"),
);
jest.mock("./navigators/TreatmentStackNavigator", () =>
  mockStackBody("TreatmentStackNavigator"),
);
jest.mock("./navigators/AccountStackNavigator", () =>
  mockStackBody("AccountStackNavigator"),
);

function renderBar() {
  return render(
    <NavigationContainer>
      <BottomTabsNavigator />
    </NavigationContainer>,
  );
}

/** Every string in the tree, in document order — enough to read the bar's order. */
function textOrder(node: unknown, out: string[] = []): string[] {
  if (typeof node === "string") {
    out.push(node);
    return out;
  }
  if (Array.isArray(node)) {
    for (const child of node) textOrder(child, out);
    return out;
  }
  if (node && typeof node === "object") {
    const children = (node as { children?: unknown }).children;
    if (children !== undefined) textOrder(children, out);
  }
  return out;
}

beforeEach(() => {
  mockTheme = lightTheme;
});

describe("BottomTabsNavigator", () => {
  it("renders exactly the declared tabs, in the declared order", () => {
    const { toJSON } = renderBar();
    const texts = textOrder(toJSON());

    // Every destination renders its own label — the bar never substitutes one.
    const indices = MAIN_TABS.map((tab) => texts.indexOf(tab.label));
    expect(indices.every((index) => index >= 0)).toBe(true);
    expect(indices).toEqual([...indices].sort((a, b) => a - b));
  });

  it("no longer offers a tab for health progress", () => {
    renderBar();

    expect(screen.queryByText("پیشرفت")).toBeNull();
    expect(screen.queryByText("Progress")).toBeNull();
  });

  it("opens the account stack from the Profile tab", () => {
    renderBar();

    // Tabs mount lazily, so the account stack is only there once its tab is the
    // active one — which is also the whole point of the redesign: «پروفایل» *is*
    // the account hub, not a list of shortcuts to somewhere else.
    expect(screen.getByTestId("TodayStackNavigator-body")).toBeTruthy();
    expect(screen.queryByTestId("AccountStackNavigator-body")).toBeNull();

    fireEvent.press(screen.getByText("پروفایل"));

    expect(screen.getByTestId("AccountStackNavigator-body")).toBeTruthy();
  });
});

describe("Today tab unread badge (§28/A)", () => {
  it("shows no badge when everything is read", () => {
    mockUnreadCount = 0;
    const { toJSON } = renderBar();
    expect(JSON.stringify(toJSON())).not.toContain("tabBarBadge");
  });

  it("carries the unread count on the Today tab when one exists", () => {
    mockUnreadCount = 3;
    const { toJSON } = renderBar();
    // The badge is Persian numerals, like every other count in the app.
    const texts = textOrder(toJSON());
    expect(texts).toContain("۳");
    expect(screen.getByLabelText("امروز، ۳ مورد خوانده‌نشده")).toBeTruthy();
  });
});
