/**
 * `TimePickerField` — the single component every time entry in the reminder and
 * medication flows uses.
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { TimePickerField } from "./TimePickerField";

let mockCurrentTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockCurrentTheme,
}));

describe("display", () => {
  it("shows the stored 24-hour value with Persian digits", () => {
    render(<TimePickerField label="زمان مصرف" value="13:45" onChange={jest.fn()} />);
    expect(screen.getByText("۱۳:۴۵")).toBeTruthy();
    expect(screen.getByLabelText(/زمان مصرف: ۱۳:۴۵/)).toBeTruthy();
  });

  it("shows the placeholder instead of NaN for a missing or broken value", () => {
    render(<TimePickerField value="" onChange={jest.fn()} />);
    expect(screen.getByText("انتخاب ساعت")).toBeTruthy();
    expect(screen.queryByText(/NaN/)).toBeNull();

    render(<TimePickerField value="junk" placeholder="مقداری وارد نشده" onChange={jest.fn()} testID="broken" />);
    expect(screen.getByText("مقداری وارد نشده")).toBeTruthy();
  });

  it("renders the error and hint aliases the sections pass", () => {
    render(
      <TimePickerField
        value="08:00"
        onChange={jest.fn()}
        errorText="زمان لازم است"
        hintText="هر روز یک بار"
      />,
    );
    expect(screen.getByText("زمان لازم است")).toBeTruthy();
    expect(screen.getByText("هر روز یک بار")).toBeTruthy();
  });
});

describe("self-contained mode (onChange)", () => {
  it("opens the dialog and writes back the canonical string", () => {
    const onChange = jest.fn();
    render(<TimePickerField label="زمان مصرف" value="08:00" onChange={onChange} />);

    fireEvent.press(screen.getByLabelText(/زمان مصرف: ۰۸:۰۰/));
    expect(screen.getByLabelText("تأیید ساعت")).toBeTruthy();

    fireEvent.press(screen.getByLabelText("ساعت ۱۳"));
    fireEvent.press(screen.getByLabelText("دقیقهٔ ۴۵"));
    fireEvent.press(screen.getByLabelText("تأیید ساعت"));

    expect(onChange).toHaveBeenCalledWith("13:45");
  });

  it("writes nothing when the dialog is cancelled", () => {
    const onChange = jest.fn();
    render(<TimePickerField value="08:00" onChange={onChange} />);
    fireEvent.press(screen.getByLabelText(/۰۸:۰۰/));
    fireEvent.press(screen.getByLabelText("ساعت ۱۳"));
    fireEvent.press(screen.getByLabelText("لغو"));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("does not react while disabled", () => {
    const onChange = jest.fn();
    render(<TimePickerField value="08:00" onChange={onChange} disabled />);
    fireEvent.press(screen.getByLabelText(/۰۸:۰۰/));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("تأیید ساعت")).toBeNull();
  });
});

describe("parent-controlled mode (onPress)", () => {
  it("defers to the parent and renders no dialog of its own", () => {
    const onPress = jest.fn();
    render(<TimePickerField label="دوز ۱" value="09:00" onPress={onPress} />);
    // The "tap to change" affordance is shown in both modes; only the dialog
    // itself is suppressed so the parent stays the single owner of it.
    expect(screen.getByText("برای تغییر، لمس کنید")).toBeTruthy();

    fireEvent.press(screen.getByLabelText(/دوز ۱: ۰۹:۰۰/));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText("تأیید ساعت")).toBeNull();
  });

  it("yields to the parent when both handlers are passed", () => {
    const onPress = jest.fn();
    const onChange = jest.fn();
    render(<TimePickerField value="09:00" onPress={onPress} onChange={onChange} />);
    // `onPress` wins for the tap itself, so the parent stays in control.
    fireEvent.press(screen.getByLabelText(/۰۹:۰۰/));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
