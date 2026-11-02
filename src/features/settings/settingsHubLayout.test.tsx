import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { I18nManager, StyleSheet } from "react-native";

import { ProfileEntryRow } from "@/src/features/account/components/ProfileEntryRow";
import { ProfileGroup } from "@/src/features/account/components/ProfileGroup";
import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation";
import { SettingsHubScreen } from "./screens/SettingsHubScreen";

let mockTheme = lightTheme;
const mockNavigate = jest.fn();
const mockPull = jest.fn();
const mockRefreshDeviceState = jest.fn();

jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@/src/components/layout/Screen", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return { Screen: ({ children }: { children: React.ReactNode }) => React.createElement(View, null, children) };
});
jest.mock("@/src/components/ui/AppIcon", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    AppIcon: ({ name, color }: { name: string; color: string }) =>
      React.createElement(Text, { testID: `icon-${name}`, style: { color } }, name),
  };
});
jest.mock("@react-navigation/native", () => ({
  createNavigationContainerRef: () => ({ isReady: () => false, navigate: jest.fn() }),
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
  useFocusEffect: () => undefined,
}));
jest.mock("@/src/app/state/settingsStore", () => ({
  useSettingsStore: (selector: (state: unknown) => unknown) => selector({
    sync: "idle",
    pull: mockPull,
    refreshDeviceState: mockRefreshDeviceState,
    device: { healthConnectorAvailable: false },
  }),
}));
jest.mock("@/src/app/state/pinStore", () => ({
  usePinStore: (selector: (state: unknown) => unknown) => selector({ isPinEnabled: false }),
}));
jest.mock("@/src/lib/api/endpoints/settings", () => ({ settingsApi: { exportStatus: jest.fn() } }));
jest.mock("@/src/config/referral.config", () => ({
  referralShareMessage: jest.fn(),
  resolveReferralLink: () => null,
}));

beforeEach(() => {
  mockNavigate.mockClear();
});

afterEach(() => jest.restoreAllMocks());

it.each([
  { name: "light / LTR", theme: lightTheme, rtl: false },
  { name: "light / RTL", theme: lightTheme, rtl: true },
  { name: "dark / LTR", theme: darkTheme, rtl: false },
  { name: "dark / RTL", theme: darkTheme, rtl: true },
])("keeps the physical left icon and right text/disclosure in $name", ({ theme, rtl }) => {
  mockTheme = theme;
  jest.replaceProperty(I18nManager, "isRTL", rtl);
  render(
    <>
      <SettingsHubScreen />
      <ProfileGroup title="نمونهٔ پروفایل" testID="reference-profile-group">
        <ProfileEntryRow compact icon="Users" title="نمونهٔ پروفایل" onPress={() => {}} />
      </ProfileGroup>
    </>,
  );

  const settingsGroup = screen.getByTestId("settings-group-display");
  const profileGroup = screen.getByTestId("reference-profile-group");
  const settingsSurface = settingsGroup.children[1];
  const profileSurface = profileGroup.children[1];
  if (typeof settingsSurface === "string" || typeof profileSurface === "string") {
    throw new Error("Expected group surfaces to be rendered views");
  }
  expect(StyleSheet.flatten(settingsSurface.props.style)).toEqual({
    ...StyleSheet.flatten(profileSurface.props.style),
    direction: "ltr",
  });

  const destinations = [
    ["تم و ظاهر", "Sun"],
    ["تنظیمات برنامه", "Settings"],
    ["اعلان‌ها و یادآور‌ها", "Bell"],
    ["امنیت و ورود", "LockKeyhole"],
    ["حساب و داده‌های من", "Database"],
    ["حریم خصوصی و رضایت‌نامه‌ها", "ShieldCheck"],
    ["اتصال‌های سلامت", "HeartPulse"],
  ] as const;
  const profileStyle = StyleSheet.flatten(screen.getByLabelText("نمونهٔ پروفایل").props.style);
  for (const [label, icon] of destinations) {
    const row = screen.getByLabelText(label);
    const style = StyleSheet.flatten(row.props.style);
    for (const key of ["minHeight", "paddingHorizontal", "paddingVertical", "gap"] as const) {
      expect(style[key]).toBe(profileStyle[key]);
    }
    // With LTR direction and row-reverse, children are laid out right-to-left:
    // disclosure, right-aligned text, then the destination icon on the left.
    expect(style).toMatchObject({ direction: "ltr", flexDirection: "row-reverse" });
    const children = row.children as { props: { name?: string } }[];
    expect(children[0].props.name).toBe("ChevronRight");
    expect(children[2].props.name).toBe(icon);
    expect(StyleSheet.flatten(within(row).getByText(label).props.style).textAlign).toBe("right");
    expect(StyleSheet.flatten(within(row).getByTestId(`icon-${icon}`).props.style).color).toBe(theme.colors.action.primary);
    expect(StyleSheet.flatten(within(row).getByTestId("icon-ChevronRight").props.style).color).toBe(theme.colors.text.tertiary);
  }
  expect(screen.queryByText("روشن/تیره، حالت سالمندان، کنتراست و حرکت")).toBeNull();

  fireEvent.press(screen.getByLabelText("تم و ظاهر"));
  expect(mockNavigate).toHaveBeenCalledWith(Routes.Settings.Appearance);
});
