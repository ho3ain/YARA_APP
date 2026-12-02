import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { MeasurementUnitPickerSheet } from "./MeasurementUnitPickerSheet";

const mockTheme = lightTheme;
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));

describe("MeasurementUnitPickerSheet", () => {
  it("renders units list and selects a unit", () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();

    render(
      <MeasurementUnitPickerSheet
        visible={true}
        selectedValue="%"
        allowedUnits={["%", "mg/dl", "bpm"]}
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByText("انتخاب واحد اندازه‌گیری")).toBeTruthy();
    expect(screen.getByText("% (درصد)")).toBeTruthy();
    expect(screen.getByText("mg/dl (میلی‌گرم بر دسی‌لیتر)")).toBeTruthy();
    expect(screen.getByText("bpm (ضربان در دقیقه)")).toBeTruthy();

    fireEvent.press(screen.getByText("mg/dl (میلی‌گرم بر دسی‌لیتر)"));
    fireEvent.press(screen.getByText("تأیید"));

    expect(onConfirm).toHaveBeenCalledWith("mg/dl");
    expect(onClose).toHaveBeenCalled();
  });
});
