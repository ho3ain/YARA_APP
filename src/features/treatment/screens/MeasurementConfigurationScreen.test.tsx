import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation/routes";
import { MeasurementConfigurationScreen } from "./MeasurementConfigurationScreen";
const mockTheme = lightTheme;
const mockNavigate = jest.fn();
let mockParams = { definitionId: "muscle", displayName: "توده عضلانی", valueType: "single", defaultUnitCode: "kg", allowedUnitCodes: ["kg", "lb"], supportsGoal: true };
jest.mock("@/src/theme/useAppTheme", () => ({ useAppTheme: () => mockTheme }));
jest.mock("@react-navigation/native", () => ({ useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }), useRoute: () => ({ params: mockParams }) }));
beforeEach(() => { mockNavigate.mockClear(); mockParams = { definitionId: "muscle", displayName: "توده عضلانی", valueType: "single", defaultUnitCode: "kg", allowedUnitCodes: ["kg", "lb"], supportsGoal: true }; });
it("shows the catalog default, offers no unit selector, and preserves an entered target", () => {
  render(<MeasurementConfigurationScreen />);
  expect(screen.getByText("kg")).toBeTruthy(); expect(screen.queryByText("lb")).toBeNull();
  fireEvent.changeText(screen.getByPlaceholderText("مقدار هدف..."), "60");
  fireEvent.press(screen.getByText("ادامه"));
  expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.MeasurementRecipient, { measurementDetails: { definitionId: "muscle", displayName: "توده عضلانی", valueType: "single", unitCode: "kg", allowedUnitCodes: ["kg", "lb"], targetConfig: { value: "60" } } });
});
