import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation/routes";
import { MeasurementConfigurationScreen } from "./MeasurementConfigurationScreen";

const mockTheme = lightTheme;
const mockNavigate = jest.fn();
let mockParams = {
  definitionId: "custom",
  displayName: "",
  valueType: "single",
  defaultUnitCode: "%",
  isCustom: true,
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
  };
});

describe("MeasurementConfigurationScreen", () => {
  it("renders 'افزودن' title, 'نام شاخص' placeholder and disables continue button when name is empty", () => {
    render(<MeasurementConfigurationScreen />);

    expect(screen.getByText("افزودن")).toBeTruthy();
    expect(screen.getByPlaceholderText("نام شاخص")).toBeTruthy();
    expect(screen.getByText("%")).toBeTruthy();

    const continueBtn = screen.getByText("ادامه");
    fireEvent.press(continueBtn);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("allows entering custom measurement name and selecting unit from dialog", () => {
    render(<MeasurementConfigurationScreen />);

    const input = screen.getByPlaceholderText("نام شاخص");
    fireEvent.changeText(input, "قند خون");

    // Open unit selection
    fireEvent.press(screen.getByText("%"));
    expect(screen.getByText("انتخاب واحد اندازه‌گیری")).toBeTruthy();

    // Select mg/dl
    fireEvent.press(screen.getByText("mg/dl"));

    // Continue
    fireEvent.press(screen.getByText("ادامه"));
    expect(mockNavigate).toHaveBeenCalledWith(
      Routes.Treatment.MeasurementRecipient,
      expect.objectContaining({
        measurementDetails: expect.objectContaining({
          displayName: "قند خون",
          unitCode: "mg/dl",
          isCustom: true,
        }),
      }),
    );
  });
});
