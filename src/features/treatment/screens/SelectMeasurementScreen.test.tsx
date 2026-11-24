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
        id: "body-id", display_name: "توده بدن", description: "", value_type: "single", default_unit_code: "kg", allowed_unit_codes: ["kg", "lb"], supports_goal: false, supports_reminder: true,
      },
      {
        id: "rate-id", display_name: "نبض", description: "", value_type: "single", default_unit_code: "bpm", allowed_unit_codes: ["bpm"], supports_goal: true, supports_reminder: true,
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
  it("filters out definitions without reminder support and offers top custom creation", () => {
    render(<SelectMeasurementScreen />);

    expect(screen.getByText("وزن بدن")).toBeTruthy();
    expect(screen.queryByText("قد")).toBeNull();
    expect(screen.getByText("افزودن اندازه‌گیری با نام دلخواه")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("افزودن اندازه‌گیری با نام دلخواه"));
    expect(mockNavigate).toHaveBeenCalledWith(
      Routes.Treatment.MeasurementRecipient,
      expect.objectContaining({
        isCustom: true,
        measurementDetails: expect.objectContaining({
          displayName: "اندازه‌گیری دلخواه",
          isCustom: true,
        }),
      }),
    );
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
  it("skips the configuration page when no target is supported, preserving the default unit", () => {
    render(<SelectMeasurementScreen />);
    fireEvent.press(screen.getByLabelText("توده بدن"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.MeasurementRecipient, { measurementDetails: { definitionId: "body-id", displayName: "توده بدن", valueType: "single", unitCode: "kg", allowedUnitCodes: ["kg", "lb"] } });
  });

  it("keeps optional target configuration for a single-unit item", () => {
    render(<SelectMeasurementScreen />);
    fireEvent.press(screen.getByLabelText("نبض"));
    expect(mockNavigate).toHaveBeenCalledWith(Routes.Treatment.MeasurementConfiguration, expect.objectContaining({ definitionId: "rate-id", defaultUnitCode: "bpm", supportsGoal: true }));
  });

});
