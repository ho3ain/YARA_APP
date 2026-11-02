import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { I18nManager, StyleSheet } from "react-native";
import { AnimatedSwitch } from "@/src/components/motion/AnimatedSwitch";
import { lightTheme } from "@/src/theme/light";
import { darkTheme } from "@/src/theme/dark";
import {
  SettingsGroup,
  SettingsRow,
  SettingsSelectRow,
  SettingsStateRow,
  SettingsSwitchRow,
} from "@/src/components/ui/SettingsControls";
import { SettingsHeader } from "./SettingsHeader";

let mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@/src/components/ui/AppIcon", () => {
  const ReactLocal = jest.requireActual("react");
  const { Text } = jest.requireActual("react-native");
  return { AppIcon: ({ name, color }: { name: string; color: string }) => ReactLocal.createElement(Text, { testID: `icon-${name}`, style: { color } }) };
});

afterEach(() => jest.restoreAllMocks());

it.each([lightTheme, darkTheme])("uses the shared themed surface, medication header and working back action", (theme) => {
  mockTheme = theme;
  const open = jest.fn();
  const back = jest.fn();
  render(
    <>
      <SettingsHeader title="تنظیمات" onBack={back} />
      <SettingsGroup title="نمایش"><SettingsRow icon="Sun" label="تم و ظاهر" onPress={open} last /></SettingsGroup>
    </>,
  );
  const surface = StyleSheet.flatten(screen.getByTestId("settings-surface").props.style);
  expect(surface.backgroundColor).toBe(theme.colors.background.surface);
  expect(surface.borderColor).toBe(theme.colors.border.secondary);
  expect(surface.borderRadius).toBe(theme.radius.lg);
  const header = screen.getByTestId("medication-selection-header");
  expect(StyleSheet.flatten(header.props.style)).toMatchObject({ direction: "ltr", flexDirection: "row" });
  expect(within(header).getByRole("header")).toHaveTextContent("تنظیمات");
  const backButton = within(header).getByRole("button", { name: "بازگشت" });
  const backStyle = StyleSheet.flatten(backButton.props.style);
  expect(backStyle.minHeight).toBe(theme.accessibility.touchTarget);
  expect(backStyle.borderWidth).toBeUndefined();
  fireEvent.press(backButton);
  fireEvent.press(screen.getByText("تم و ظاهر"));
  expect(back).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledTimes(1);
});

it.each([false, true])("keeps a selection row physically oriented and accessible when isRTL=%s", (rtl) => {
  mockTheme = lightTheme;
  jest.replaceProperty(I18nManager, "isRTL", rtl);
  const onChange = jest.fn();
  render(
    <SettingsSelectRow icon="Sun" label="تم برنامه" hint="راهنمای خوانندهٔ صفحه" value="light" options={[
      { value: "light", label: "روشن" }, { value: "dark", label: "تیره" },
    ]} onChange={onChange} last />,
  );
  const row = screen.getByRole("button", { name: "تم برنامه" });
  expect(row.props.accessibilityValue).toEqual({ text: "روشن" });
  expect(row.props.accessibilityHint).toBe("راهنمای خوانندهٔ صفحه");
  expect(screen.queryByText("راهنمای خوانندهٔ صفحه")).toBeNull();
  const layout = row.children[0];
  if (typeof layout === "string") throw new Error("Expected selection layout");
  expect(StyleSheet.flatten(layout.props.style)).toMatchObject({ direction: "ltr", flexDirection: "row-reverse" });
  const hostLayout = layout.children[0];
  if (typeof hostLayout === "string") throw new Error("Expected selection layout view");
  const children = hostLayout.children as { props: { name?: string } }[];
  expect(children[0].props.name).toBe("ChevronRight");
  expect(children[children.length - 1].props.name).toBe("Sun");
  expect(StyleSheet.flatten(within(row).getByText("تم برنامه").props.style).textAlign).toBe("right");
  fireEvent.press(row);
  fireEvent.press(screen.getByRole("button", { name: "تیره" }));
  expect(onChange).toHaveBeenCalledWith("dark");
});

it.each([
  { theme: lightTheme, rtl: false },
  { theme: lightTheme, rtl: true },
  { theme: darkTheme, rtl: false },
  { theme: darkTheme, rtl: true },
])("uses the wizard's actual switch with fixed physical placement", ({ theme, rtl }) => {
  mockTheme = theme;
  jest.replaceProperty(I18nManager, "isRTL", rtl);
  const change = jest.fn();
  const disabledChange = jest.fn();
  render(
    <>
      <SettingsGroup>
        <SettingsSwitchRow label="کنتراست" hint="راهنمای دسترس‌پذیری" value={false} onValueChange={change} />
        <SettingsSwitchRow label="اثر انگشت" value={false} onValueChange={disabledChange} disabled disabledReason="ماژول نصب نشده" last />
      </SettingsGroup>
      <AnimatedSwitch label="سوییچ ویزارد" value={false} onValueChange={() => undefined} />
    </>,
  );
  const setting = screen.getByRole("switch", { name: "کنتراست" });
  const wizard = screen.getByRole("switch", { name: "سوییچ ویزارد" });
  expect(StyleSheet.flatten(setting.props.style)).toEqual(StyleSheet.flatten(wizard.props.style));
  expect(StyleSheet.flatten(setting.props.style).minHeight).toBe(theme.accessibility.touchTarget);
  expect(setting.props.accessibilityState).toMatchObject({ checked: false, disabled: false });
  expect(setting.props.accessibilityHint).toBe("راهنمای دسترس‌پذیری");
  expect(screen.queryByText("راهنمای دسترس‌پذیری")).toBeNull();
  let layout = screen.getByText("کنتراست").parent;
  while (layout && StyleSheet.flatten(layout.props.style)?.direction !== "ltr") layout = layout.parent;
  expect(layout).toBeTruthy();
  expect(StyleSheet.flatten(layout!.props.style).flexDirection).toBe("row-reverse");
  expect(layout!.props.children[0].props.children).toBe("کنتراست");
  expect(layout!.props.children[1].type).toBe(AnimatedSwitch);
  fireEvent.press(setting);
  expect(change).toHaveBeenCalledTimes(1);
  expect(change).toHaveBeenCalledWith(true);

  const disabled = screen.getByRole("switch", { name: "اثر انگشت" });
  expect(disabled.props.accessibilityState).toMatchObject({ checked: false, disabled: true });
  expect(disabled.props.accessibilityHint).toBe("ماژول نصب نشده");
  const disabledPrimitive = screen.UNSAFE_getAllByType(AnimatedSwitch).find((node) => node.props.label === "اثر انگشت");
  const pressable = disabledPrimitive!.children[0];
  if (typeof pressable === "string") throw new Error("Expected disabled switch pressable");
  expect(pressable.props.disabled).toBe(true);
  // Exercise the guard too, even if a platform were to dispatch a disabled press.
  pressable.props.onPress();
  expect(disabledChange).not.toHaveBeenCalled();
});

it("puts status beside its label, with its real action still reachable", () => {
  mockTheme = lightTheme;
  const openSettings = jest.fn();
  render(<SettingsStateRow label="بهینه‌سازی باتری" state="در این نسخه قابل خواندن نیست" actionLabel="تنظیمات دستگاه" onAction={openSettings} last />);
  const label = screen.getByText("بهینه‌سازی باتری");
  let parent = label.parent;
  while (parent && StyleSheet.flatten(parent.props.style)?.direction !== "ltr") parent = parent.parent;
  expect(parent).toBeTruthy();
  expect(StyleSheet.flatten(parent!.props.style)).toMatchObject({ direction: "ltr", flexDirection: "row-reverse" });
  expect(within(parent!).getByText("در این نسخه قابل خواندن نیست")).toBeTruthy();
  fireEvent.press(screen.getByRole("button", { name: "تنظیمات دستگاه، بهینه‌سازی باتری" }));
  expect(openSettings).toHaveBeenCalledTimes(1);
});
