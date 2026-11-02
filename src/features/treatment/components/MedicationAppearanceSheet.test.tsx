import React, { useState } from "react";
import {
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react-native";
import { ScrollView } from "react-native";

import { darkTheme } from "@/src/theme/dark";
import { lightTheme } from "@/src/theme/light";
import {
  MEDICATION_COLORS,
  MEDICATION_SHAPE_GROUPS,
} from "../utils/medicationAppearance";
import { MedicationAppearanceSheet } from "./MedicationAppearanceSheet";

let mockTheme = darkTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));

function Picker({
  initialIcon = null,
  initialColor = null,
  onClose = jest.fn(),
}: {
  initialIcon?: string | null;
  initialColor?: string | null;
  onClose?: () => void;
}) {
  const [icon, setIcon] = useState(initialIcon);
  const [color, setColor] = useState(initialColor);
  return (
    <MedicationAppearanceSheet
      visible
      icon={icon}
      color={color}
      dosageForm="TABLET"
      onSelectIcon={setIcon}
      onSelectColor={setColor}
      onClose={onClose}
    />
  );
}

describe("medication appearance picker", () => {
  beforeEach(() => {
    mockTheme = darkTheme;
  });

  it("renders all 22 colors and 56 accessible shapes in eight separated groups", () => {
    render(<Picker />);
    for (const color of MEDICATION_COLORS)
      expect(screen.getByLabelText(`رنگ ${color.label}`)).toBeTruthy();
    expect(
      within(screen.getByTestId("appearance-color-grid")).getAllByRole("radio"),
    ).toHaveLength(22);
    for (const group of MEDICATION_SHAPE_GROUPS) {
      const groupView = screen.getByTestId(`appearance-group-${group.id}`);
      expect(within(groupView).getAllByRole("radio")).toHaveLength(
        group.shapes.length,
      );
      for (const shape of group.shapes)
        expect(
          within(groupView).getByLabelText(`شکل ${shape.label}`),
        ).toBeTruthy();
    }
    expect(
      screen.getByLabelText("شکل قرص کپسولی خط‌دار").props.accessibilityState
        .checked,
    ).toBe(true);
  });

  it("keeps the preview outside the scrolling body and updates both choices immediately", () => {
    const close = jest.fn();
    render(<Picker onClose={close} />);
    const scroll = screen.UNSAFE_getByType(ScrollView);
    expect(within(scroll).queryByTestId("appearance-pinned-header")).toBeNull();
    expect(within(scroll).getByLabelText("شکل سرنگ")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("رنگ نارنجی"));
    fireEvent.press(screen.getByLabelText("شکل سرنگ"));
    expect(
      screen.getByLabelText("رنگ نارنجی").props.accessibilityState.checked,
    ).toBe(true);
    expect(
      screen.getByLabelText("شکل سرنگ").props.accessibilityState.checked,
    ).toBe(true);
    const preview = screen.getByLabelText("پیش‌نمایش دارو، سرنگ، نارنجی");
    expect(
      within(preview).getByTestId("medication-glyph-injection_syringe", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
    fireEvent.press(screen.getByLabelText("بستن انتخاب ظاهر دارو"));
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("collapses the color section without losing the selected shape or color", () => {
    render(<Picker initialIcon="tablet_heart" initialColor="blue" />);
    fireEvent.press(screen.getByLabelText("انتخاب رنگ"));
    expect(screen.queryByLabelText("رنگ آبی")).toBeNull();
    expect(
      screen.getByLabelText("شکل قرص قلبی").props.accessibilityState.checked,
    ).toBe(true);
    expect(
      screen.getByLabelText("انتخاب رنگ").props.accessibilityState.expanded,
    ).toBe(false);
    fireEvent.press(screen.getByLabelText("انتخاب رنگ"));
    expect(
      screen.getByLabelText("رنگ آبی").props.accessibilityState.checked,
    ).toBe(true);
  });

  it("distinguishes explicit no-color and default while preserving legacy choices", () => {
    mockTheme = lightTheme;
    render(<Picker initialIcon="Syringe" initialColor="sky" />);
    expect(screen.getByText("رنگ قبلی شما حفظ شده است.")).toBeTruthy();
    expect(
      screen.getByLabelText("شکل سرنگ").props.accessibilityState.checked,
    ).toBe(true);
    fireEvent.press(screen.getByLabelText("رنگ بدون رنگ"));
    expect(
      screen.getByLabelText("رنگ بدون رنگ").props.accessibilityState.checked,
    ).toBe(true);
    expect(
      screen.getByLabelText("پیش‌نمایش دارو، سرنگ، بدون رنگ"),
    ).toBeTruthy();
    fireEvent.press(screen.getByLabelText("بازگشت به رنگ پیش‌فرض"));
    expect(screen.getByLabelText("پیش‌نمایش دارو، سرنگ، پیش‌فرض")).toBeTruthy();
  });
});
