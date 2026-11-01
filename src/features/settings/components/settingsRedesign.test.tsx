import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import { SettingsGroup, SettingsRow, SettingsSwitchRow } from "@/src/components/ui/SettingsControls";
import { SettingsHeader } from "./SettingsHeader";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@/src/components/ui/AppIcon", () => ({ AppIcon: () => null }));

it.each([lightTheme, darkTheme])("uses profile-like themed surfaces and preserves the row action", (theme) => {
  mockTheme = theme;
  const open = jest.fn();
  const { getByTestId, getByText } = render(
    <SettingsGroup title="نمایش"><SettingsRow icon="Sun" label="تم و ظاهر" onPress={open} last /></SettingsGroup>,
  );
  const surface = StyleSheet.flatten(getByTestId("settings-surface").props.style);
  expect(surface.backgroundColor).toBe(theme.colors.background.surface);
  expect(surface.borderColor).toBe(theme.colors.border.secondary);
  expect(surface.borderRadius).toBe(theme.radius.lg);
  fireEvent.press(getByText("تم و ظاهر"));
  expect(open).toHaveBeenCalledTimes(1);
});

it("keeps a real accessible back action and an operable switch", () => {
  mockTheme = lightTheme;
  const back = jest.fn(); const toggle = jest.fn();
  const { getByLabelText, getByText } = render(<><SettingsHeader title="تنظیمات" onBack={back} /><SettingsGroup><SettingsSwitchRow label="حالت آزمایشی" value={false} onValueChange={toggle} last /></SettingsGroup></>);
  expect(getByText("تنظیمات")).toBeTruthy();
  fireEvent.press(getByLabelText("بازگشت"));
  fireEvent(getByLabelText("حالت آزمایشی"), "valueChange", true);
  expect(back).toHaveBeenCalledTimes(1);
  expect(toggle).toHaveBeenCalledWith(true);
});
