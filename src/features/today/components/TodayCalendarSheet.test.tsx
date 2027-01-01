import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { TodayCalendarSheet } from "./TodayCalendarSheet";

jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

// 2026-01-10 is 20 Dey 1404 (see PersianWeekCalendar tests).
const SELECTED = new Date(2026, 0, 10, 10, 0, 0);

function renderSheet(
  overrides: Partial<React.ComponentProps<typeof TodayCalendarSheet>> = {},
) {
  const onSelectDay = jest.fn();
  const onMonthChange = jest.fn();
  render(
    <TodayCalendarSheet
      visible
      onClose={jest.fn()}
      selectedDate={SELECTED}
      todayDayKey="2026-01-10"
      streakState={{ state: "ready", value: 5 }}
      streakDayKeys={new Set(["2026-01-09"])}
      appointmentDayKeys={new Set(["2026-01-11"])}
      runoutDayKeys={new Set(["2026-01-12"])}
      onSelectDay={onSelectDay}
      onMonthChange={onMonthChange}
      {...overrides}
    />,
  );
  return { onSelectDay, onMonthChange };
}

describe("TodayCalendarSheet (FEAT-002 T-12/T-13)", () => {
  it("shows the selected day's Jalali month and reports its range", () => {
    const { onMonthChange } = renderSheet();
    expect(screen.getByTestId("today-calendar-month-label").props.children).toBe(
      "دی ۱۴۰۴",
    );
    // 1 Dey 1404 = 2025-12-22, 30 Dey 1404 = 2026-01-20.
    expect(onMonthChange).toHaveBeenCalledWith("2025-12-22", "2026-01-20");
  });

  it("renders streak, appointment and run-out markers on their days", () => {
    renderSheet();
    expect(screen.getByTestId("today-calendar-marker-streak-2026-01-09")).toBeTruthy();
    expect(
      screen.getByTestId("today-calendar-marker-appointment-2026-01-11"),
    ).toBeTruthy();
    expect(screen.getByTestId("today-calendar-marker-runout-2026-01-12")).toBeTruthy();
  });

  it("tapping a day selects that Gregorian date", () => {
    const { onSelectDay } = renderSheet();
    // 21 Dey 1404 = 2026-01-11.
    fireEvent.press(screen.getByTestId("today-calendar-day-2026-01-11"));
    expect(onSelectDay).toHaveBeenCalledTimes(1);
    const picked = onSelectDay.mock.calls[0][0] as Date;
    expect(picked.getFullYear()).toBe(2026);
    expect(picked.getMonth()).toBe(0);
    expect(picked.getDate()).toBe(11);
  });

  it("month arrows move the visible month", () => {
    renderSheet();
    fireEvent.press(screen.getByTestId("today-calendar-next-month"));
    expect(screen.getByTestId("today-calendar-month-label").props.children).toBe(
      "بهمن ۱۴۰۴",
    );
    fireEvent.press(screen.getByTestId("today-calendar-prev-month"));
    expect(screen.getByTestId("today-calendar-month-label").props.children).toBe(
      "دی ۱۴۰۴",
    );
  });

  it("owner direction: no title and no × close icon; streak section keeps a large bottom margin", () => {
    renderSheet();
    expect(screen.queryByText("تقویم سلامت")).toBeNull();
    expect(screen.queryByTestId("sheet-close")).toBeNull();
    const flat = StyleSheet.flatten(
      screen.getByTestId("today-calendar-streak-block").props.style as never,
    ) as unknown as Record<string, unknown>;
    // spacing["4xl"] = 40 — clear of the Android navigation buttons.
    expect(flat.marginBottom).toBe(40);
  });

  it("T-13: streak block shows the count and ? expands the explanation", () => {
    renderSheet();
    expect(screen.getByTestId("today-calendar-streak-block")).toBeTruthy();
    expect(screen.getByText(/۵ روز پیوستگی/)).toBeTruthy();
    expect(screen.queryByTestId("today-calendar-streak-help")).toBeNull();

    fireEvent.press(screen.getByTestId("today-calendar-streak-help-toggle"));
    expect(screen.getByTestId("today-calendar-streak-help")).toBeTruthy();
    expect(screen.getByText("امتیاز پیوستگی چیست؟")).toBeTruthy();
    expect(
      screen.getByText(/روزی که کاری برنامه‌ریزی نشده باشد/),
    ).toBeTruthy();
    expect(screen.getByText(/رد کردن یک کار، پیوستگی آن روز را می‌شکند/)).toBeTruthy();
  });
});
