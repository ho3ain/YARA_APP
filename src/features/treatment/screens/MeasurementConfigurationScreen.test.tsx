import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation/routes";
import { MeasurementConfigurationScreen } from "./MeasurementConfigurationScreen";
import { useCustomMeasurementStore } from "../state/customMeasurementStore";

const mockTheme = lightTheme;
const mockNavigate = jest.fn();
let mockParams = {
  definitionId: "custom",
  displayName: "",
  valueType: "single",
  defaultUnitCode: "%",
  isCustom: true,
  recipientId: "me",
  recipientName: "حساب کاربری",
};

jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
  useRoute: () => ({ params: mockParams }),
}));

beforeEach(() => {
  mockNavigate.mockClear();
  mockParams = {
    definitionId: "custom",
    displayName: "",
    valueType: "single",
    defaultUnitCode: "%",
    isCustom: true,
    recipientId: "me",
    recipientName: "حساب کاربری",
  };
  useCustomMeasurementStore.getState().resetForTests();
});

describe("MeasurementConfigurationScreen", () => {
  it("renders 'افزودن' title, 'نام شاخص' label and disables continue button when name is empty", () => {
    render(<MeasurementConfigurationScreen />);

    expect(screen.getByText("افزودن")).toBeTruthy();
    expect(screen.getByLabelText("نام شاخص")).toBeTruthy();
    expect(screen.getByText("%")).toBeTruthy();

    const continueBtn = screen.getByText("ادامه");
    fireEvent.press(continueBtn);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("allows entering custom measurement name, picking unit from Yara Sheet, and navigating directly to Schedule", async () => {
    render(<MeasurementConfigurationScreen />);

    const input = screen.getByLabelText("نام شاخص");
    fireEvent.changeText(input, "قند خون");

    // Open unit selection sheet
    fireEvent.press(screen.getByText("%"));
    expect(screen.getByText("انتخاب واحد اندازه‌گیری")).toBeTruthy();

    // Select mg/dl option in Sheet
    fireEvent.press(screen.getByText("mg/dl (میلی‌گرم بر دسی‌لیتر)"));
    // Confirm in Sheet
    fireEvent.press(screen.getByText("تأیید"));

    // Continue
    await act(async () => {
      fireEvent.press(screen.getByText("ادامه"));
    });

    expect(mockNavigate).toHaveBeenCalledWith(
      Routes.Reminder.Pattern,
      expect.objectContaining({
        targetType: "measurement",
        recipientId: "me",
        measurementDetails: expect.objectContaining({
          displayName: "قند خون",
          unitCode: "mg/dl",
          isCustom: true,
        }),
      }),
    );

    // Verify it was stored in customMeasurementStore
    expect(
      useCustomMeasurementStore.getState().customMeasurements,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          displayName: "قند خون",
          unitCode: "mg/dl",
        }),
      ]),
    );
  });
});
