import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { I18nManager, StyleSheet } from "react-native";

import { darkTheme } from "@/src/theme/dark";
import { applyDisplayPresets } from "@/src/theme/displayPresets";
import { lightTheme } from "@/src/theme/light";
import type { AppTheme } from "@/src/theme/types";

import { MedicationDetailBox } from "./MedicationDetailBox";

let mockFontScale = 1;
let mockWidth = 390;
let mockTheme: AppTheme = lightTheme;

jest.mock("react-native", () => {
  const RN = jest.requireActual("react-native");
  Object.defineProperty(RN, "useWindowDimensions", {
    value: () => ({ fontScale: mockFontScale, width: mockWidth, height: 844, scale: 2 }),
    writable: true,
    configurable: true,
  });
  return RN;
});
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@/src/components/ui/AppIcon", () => {
  const ReactLocal = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  return {
    AppIcon: ({ name }: { name: string }) =>
      ReactLocal.createElement(View, { testID: `icon-${name}` }),
  };
});

beforeEach(() => {
  mockTheme = lightTheme;
  mockFontScale = 1;
  mockWidth = 390;
});
afterEach(() => jest.restoreAllMocks());

const props = {
  icon: "Pill" as const,
  title: "متفورمین ۵۰۰ میلی‌گرم",
  box1Recipient: "برای مریم",
  badgeText: "نشان وضعیت",
  box1IntakeAdvice: "بعد از غذا مصرف شود",
  subtitle: "توضیحات بیشتر دارو",
  testID: "box",
};

it.each([
  { theme: lightTheme, rtl: false },
  { theme: lightTheme, rtl: true },
  { theme: darkTheme, rtl: false },
  { theme: darkTheme, rtl: true },
])("keeps a physical 3/9 grid without an extra gap (dark=$theme.isDark, rtl=$rtl)", ({ theme, rtl }) => {
  mockTheme = theme;
  jest.replaceProperty(I18nManager, "isRTL", rtl);
  render(<MedicationDetailBox {...props} />);

  const grid = screen.getByTestId("box-grid");
  const icon = screen.getByTestId("box-icon-column");
  const text = screen.getByTestId("box-text-column");
  const gridStyle = StyleSheet.flatten(grid.props.style);
  expect(gridStyle).toMatchObject({
    direction: "ltr",
    flexDirection: "row-reverse",
    alignItems: "stretch",
    width: "100%",
  });
  expect(gridStyle.gap ?? 0).toBe(0);
  expect(grid.children.map((child) => typeof child === "string" ? child : child.props.testID))
    .toEqual(["box-icon-column", "box-text-column"]);
  expect(within(icon).getByTestId("icon-Pill")).toBeTruthy();
  expect(StyleSheet.flatten(icon.props.style)).toMatchObject({
    width: "25%",
    alignItems: "center",
    justifyContent: "center",
  });
  expect(StyleSheet.flatten(text.props.style)).toMatchObject({
    width: "75%",
    minWidth: 0,
    alignItems: "stretch",
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.lg,
    gap: theme.spacing.sm,
  });
  expect(StyleSheet.flatten(screen.getByTestId("box").props.style)).toMatchObject({
    padding: 0,
    backgroundColor: theme.colors.background.surface,
    marginBottom: theme.spacing.sm,
  });
});

it("stacks every supplied line in one column, right-aligned at the same edge", () => {
  render(<MedicationDetailBox {...props} />);
  const column = screen.getByTestId("box-text-column");
  const title = within(column).getByText(props.title);
  const recipient = within(column).getByText(props.box1Recipient);
  const badge = within(column).getByText(props.badgeText);
  const advice = within(column).getByText(props.box1IntakeAdvice);
  const subtitle = within(column).getByText(props.subtitle);
  const textContent = (node: unknown): string =>
    typeof node === "string"
      ? node
      : ((node as { children?: unknown[] }).children ?? []).map(textContent).join("");
  expect(column.children.map(textContent)).toEqual([
    props.title,
    props.box1Recipient,
    props.badgeText,
    props.box1IntakeAdvice,
    props.subtitle,
  ]);
  for (const line of [title, recipient, badge, advice, subtitle]) {
    const style = StyleSheet.flatten(line.props.style);
    expect(style).toMatchObject({ textAlign: "right", writingDirection: "rtl" });
    expect(line.props.numberOfLines).toBeUndefined();
  }
  for (const badgeId of ["box-recipient-badge", "box-detail-badge"]) {
    expect(StyleSheet.flatten(screen.getByTestId(badgeId).props.style)).toMatchObject({
      alignSelf: "flex-end",
      maxWidth: "100%",
    });
  }
});

it.each([lightTheme, darkTheme])("resolves the badge text color in both themes", (theme) => {
  mockTheme = theme;
  render(<MedicationDetailBox {...props} />);
  expect(StyleSheet.flatten(screen.getByText(props.badgeText).props.style).color)
    .toBe(theme.colors.action.primary);
});

it("allows narrow screens, long text and 200% OS text size without clipping", () => {
  mockFontScale = 2;
  mockWidth = 320;
  mockTheme = applyDisplayPresets(lightTheme, {
    yaraTheme: "senior",
    reduceMotion: false,
    highContrast: true,
    largeTouchTargets: true,
  });
  const longTitle = "نام بسیار طولانی دارو و مقدار آن ".repeat(10);
  const longBadge = "گیرندهٔ دارو با نام طولانی ".repeat(8);
  const longAdvice = "این دارو را مطابق دستور پزشک و بعد از غذا مصرف کنید. ".repeat(12);
  render(<MedicationDetailBox icon="Pill" title={longTitle} box1Recipient={longBadge} subtitle={longAdvice} testID="box" />);

  for (const text of [longTitle, longBadge, longAdvice]) {
    const element = screen.getByText(text);
    expect(element.props.numberOfLines).toBeUndefined();
    expect(element.props.allowFontScaling).not.toBe(false);
    expect(StyleSheet.flatten(element.props.style)).toMatchObject({
      textAlign: "right",
      writingDirection: "rtl",
    });
  }
  expect(StyleSheet.flatten(screen.getByText(longTitle).props.style).lineHeight)
    .toBe(Math.round(mockTheme.typography.body.md.lineHeight * 2));
  const columnStyle = StyleSheet.flatten(screen.getByTestId("box-text-column").props.style);
  expect(columnStyle.width).toBe("75%");
  expect(columnStyle.height).toBeUndefined();
  expect(columnStyle.maxHeight).toBeUndefined();
  expect(columnStyle.overflow).not.toBe("hidden");
  const badgeStyle = StyleSheet.flatten(screen.getByTestId("box-recipient-badge").props.style);
  expect(badgeStyle.maxWidth).toBe("100%");
  expect(badgeStyle.height).toBeUndefined();
});

it("announces every line on an interactive card and honors disabled state", () => {
  const onPress = jest.fn();
  const { rerender } = render(<MedicationDetailBox {...props} onPress={onPress} />);
  const button = screen.getByRole("button");
  expect(button.props.accessibilityLabel).toBe(
    [props.title, props.box1Recipient, props.badgeText, props.box1IntakeAdvice, props.subtitle].join("، "),
  );
  expect(button.props.accessibilityHint).toBe("برای مشاهده و ویرایش باز کنید.");
  fireEvent.press(button);
  expect(onPress).toHaveBeenCalledTimes(1);

  rerender(<MedicationDetailBox {...props} onPress={onPress} disabled />);
  const disabled = screen.getByRole("button");
  expect(disabled.props.accessibilityState.disabled).toBe(true);
  expect(disabled.props.accessibilityHint).toBe("در این وضعیت امکان ویرایش وجود ندارد.");
  expect(StyleSheet.flatten(disabled.props.style).opacity).toBe(1);
  const explanation = screen.getByText("در این وضعیت امکان ویرایش وجود ندارد.");
  expect(StyleSheet.flatten(explanation.props.style).textAlign).toBe("right");
  fireEvent.press(disabled);
  expect(onPress).toHaveBeenCalledTimes(1);
});

it("does not give a static card a button role", () => {
  render(<MedicationDetailBox {...props} />);
  expect(screen.queryByRole("button")).toBeNull();
});

it("renders an optional circular medication background inside the unchanged icon column", () => {
  render(<MedicationDetailBox {...props} iconBackgroundColor={lightTheme.colors.avatar.sky} iconColor={lightTheme.colors.avatar.ink} />);
  const iconColumn = screen.getByTestId("box-icon-column");
  const circle = within(iconColumn).getByTestId("box-icon-circle");
  expect(StyleSheet.flatten(circle.props.style)).toMatchObject({
    width: lightTheme.spacing[48], height: lightTheme.spacing[48],
    borderRadius: lightTheme.radius.pill, backgroundColor: lightTheme.colors.avatar.sky,
  });
  expect(within(circle).getByTestId("icon-Pill")).toBeTruthy();
  expect(StyleSheet.flatten(iconColumn.props.style).width).toBe("25%");
  expect(StyleSheet.flatten(screen.getByTestId("box-text-column").props.style).width).toBe("75%");
});
