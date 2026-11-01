import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import { Routes } from "@/src/navigation/routes";
import { SelectMeasurementScreen } from "./SelectMeasurementScreen";

const mockTheme = lightTheme;
const mockNavigate = jest.fn();
jest.mock("@react-navigation/native", () => ({
  useNavigation: () => ({ navigate: mockNavigate, goBack: jest.fn() }),
}));

jest.mock("../hooks/useMeasurements", () => ({
  useMeasurementCatalog: () => ({
    data: [
      {
        id: "weight-id",
        display_name: "وزن بدن",
        description: "ثبت و پیگیری وزن بدن",
        value_type: "single",
        default_unit_code: "kg",
        allowed_unit_codes: ["kg", "lb"],
        supports_goal: true,
        supports_reminder: true,
      },
      {
        id: "height-id",
        display_name: "قد",
        description: "ثبت قد بدن",
        value_type: "single",
        default_unit_code: "cm",
        allowed_unit_codes: ["cm", "m", "in"],
        supports_goal: false,
        supports_reminder: false,
      },
    ],
    isLoading: false,
    isError: false,
  }),
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => mockTheme,
}));

beforeEach(() => {
  jest.clearAllMocks();
});

describe("SelectMeasurementScreen", () => {
  it("shows all definitions while disabling those without reminder support", () => {
    render(<SelectMeasurementScreen />);

    expect(screen.getByText("وزن بدن")).toBeTruthy();
    expect(screen.getByText("قد")).toBeTruthy();
    expect(screen.getByLabelText("قد").props.accessibilityState.disabled).toBe(true);
    fireEvent.press(screen.getByLabelText("قد"));
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("passes the selected reminder-supported Definition to configuration", () => {
    render(<SelectMeasurementScreen />);

    fireEvent.press(screen.getByText("وزن بدن"));

    expect(mockNavigate).toHaveBeenCalledWith(
      Routes.Treatment.MeasurementConfiguration,
      expect.objectContaining({
        definitionId: "weight-id",
        displayName: "وزن بدن",
        defaultUnitCode: "kg",
        allowedUnitCodes: ["kg", "lb"],
        supportsGoal: true,
      }),
    );
  });
});
