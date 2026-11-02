import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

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

it.each([lightTheme, darkTheme])("uses the profile group's surface and compact row dimensions", (theme) => {
  mockTheme = theme;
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
  expect(StyleSheet.flatten(settingsSurface.props.style)).toEqual(StyleSheet.flatten(profileSurface.props.style));

  const settingsRow = screen.getByLabelText("تم و ظاهر");
  const profileRow = screen.getByLabelText("نمونهٔ پروفایل");
  const settingsStyle = StyleSheet.flatten(settingsRow.props.style);
  const profileStyle = StyleSheet.flatten(profileRow.props.style);
  for (const key of ["minHeight", "paddingHorizontal", "paddingVertical", "gap"] as const) {
    expect(settingsStyle[key]).toBe(profileStyle[key]);
  }
  expect(settingsStyle.flexDirection).toBe("row-reverse");
  expect(settingsStyle.direction).toBe("ltr");
  const rowChildren = settingsRow.children as { props: { name?: string } }[];
  expect(rowChildren[0].props.name).toBe("Sun");
  expect(rowChildren[2].props.name).toBe("ChevronLeft");
  expect(StyleSheet.flatten(within(settingsRow).getByText("تم و ظاهر").props.style).textAlign).toBe("left");
  expect(StyleSheet.flatten(within(settingsRow).getByTestId("icon-Sun").props.style).color).toBe(theme.colors.action.primary);
  expect(StyleSheet.flatten(within(settingsRow).getByTestId("icon-ChevronLeft").props.style).color).toBe(theme.colors.text.tertiary);
  expect(screen.queryByText("روشن/تیره، حالت سالمندان، کنتراست و حرکت")).toBeNull();

  fireEvent.press(settingsRow);
  expect(mockNavigate).toHaveBeenCalledWith(Routes.Settings.Appearance);
});
