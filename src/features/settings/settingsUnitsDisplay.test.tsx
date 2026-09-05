import React from "react";
import { render } from "@testing-library/react-native";

import { TreatmentItemCard } from "@/src/features/treatment/components/TreatmentItemCard";

import type { MeasurementUnits } from "@/src/lib/settings/measurementUnits";

/**
 * Settings → display, for real.
 *
 * The unit row in Preferences is only worth having if a card that renders a
 * measurement follows it, so this renders the actual treatment row with the
 * preference the store would hold after the user picked pounds.
 */
let mockUnits: MeasurementUnits = { weight_unit: "kg", height_unit: "cm" };

jest.mock("@/src/lib/settings/useMeasurementUnits", () => ({
  useMeasurementUnits: () => mockUnits,
}));

jest.mock("@/src/theme/useAppTheme", () => ({
  // The real theme, not a hand-written stand-in: the card's typography and
  // spacing are part of what a display test should be checking.
  useAppTheme: () => require("@/src/theme/light").lightTheme,
}));

function renderValue(value: string, unit: string) {
  return render(
    <TreatmentItemCard
      item={{
        id: "m1",
        sectionId: "measurement",
        type: "measurement",
        createdAt: "2026-09-01T05:30:00.000Z",
        title: "وزن",
        value,
        unit,
      }}
      onPress={() => undefined}
    />,
  );
}

describe("measurement unit preference in a real card", () => {
  beforeEach(() => {
    mockUnits = { weight_unit: "kg", height_unit: "cm" };
  });

  it("prints kilograms while the account asks for kilograms", () => {
    const { getByText } = renderValue("72.5", "kg");
    expect(getByText("۷۲.۵ کیلوگرم")).toBeTruthy();
  });

  it("prints pounds for the same stored number after the preference changes", () => {
    mockUnits = { weight_unit: "lb", height_unit: "cm" };
    const { getByText } = renderValue("72.5", "kg");
    expect(getByText("۱۵۹.۸ پوند")).toBeTruthy();
  });

  it("prints feet and inches for a height when the account chose them", () => {
    mockUnits = { weight_unit: "kg", height_unit: "ft_in" };
    const { getByText } = renderValue("175", "cm");
    // Persian digits all the way through, including the feet-and-inches form.
    expect(getByText(`۵'۹"`)).toBeTruthy();
  });

  it("does not convert a value that is not a weight or a height", () => {
    mockUnits = { weight_unit: "lb", height_unit: "ft_in" };
    const { getByText } = renderValue("120", "mmHg");
    expect(getByText("120 mmHg")).toBeTruthy();
  });
});
