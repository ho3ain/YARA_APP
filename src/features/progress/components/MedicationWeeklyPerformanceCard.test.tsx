import React from "react";
import { render, screen } from "@testing-library/react-native";

import { lightTheme } from "@/src/theme/light";
import {
  MedicationWeeklyPerformanceCard,
  type DayStatusPoint,
} from "./MedicationWeeklyPerformanceCard";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

const day = (
  overrides: Partial<DayStatusPoint>,
): DayStatusPoint => ({
  dayKey: "2026-05-10",
  dayLabel: "ی",
  isToday: false,
  status: "taken",
  ...overrides,
});

describe("MedicationWeeklyPerformanceCard (FEAT-002 R-05)", () => {
  it("multi-day: today column shows its weekday letter, never «امروز»", () => {
    render(
      <MedicationWeeklyPerformanceCard
        id="pm-1"
        name="متفورمین"
        displayMode="last_7_days"
        days={[
          day({ dayKey: "2026-05-04", dayLabel: "د", status: "taken" }),
          day({ dayKey: "2026-05-10", dayLabel: "ی", isToday: true, status: "pending" }),
        ]}
      />,
    );

    expect(screen.queryByText("امروز")).toBeNull();
    expect(screen.getByText("ی")).toBeTruthy();
    expect(screen.getByText("د")).toBeTruthy();
    expect(screen.queryByText(/مصرف کردم/)).toBeNull();
  });

  it("single-day: shows that day's date above the circle, no «آخرین ثبت», no «مصرف کردم»", () => {
    render(
      <MedicationWeeklyPerformanceCard
        id="pm-1"
        name="متفورمین"
        displayMode="past_entries"
        lastEntryDate="یکشنبه ۲۰/۲/۱۴۰۵"
        lastEntryStatus="taken"
      />,
    );

    expect(screen.getByText("یکشنبه ۲۰/۲/۱۴۰۵")).toBeTruthy();
    expect(screen.queryByText(/آخرین ثبت/)).toBeNull();
    expect(screen.queryByText("مصرف کردم")).toBeNull();
    expect(screen.queryByText("مصرف نکردم")).toBeNull();
  });
});
