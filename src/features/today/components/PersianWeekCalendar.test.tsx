/**
 * PersianWeekCalendar — the gesture-only week strip.
 *
 * Locks the redesign's contract: the two arrow buttons are gone, the strip
 * itself pages the week (and keeps an accessible path for screen readers via
 * accessibility actions), a day is still selectable, and «رفتن به امروز»
 * appears only when the reader has walked away from today.
 */
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { PersianWeekCalendar } from "./PersianWeekCalendar";

// The theme provider reads persisted settings through AsyncStorage on mount;
// the strip only needs the token values.
jest.mock("@/src/theme/useAppTheme", () => ({
  useAppTheme: () => jest.requireActual("@/src/theme/light").lightTheme,
}));

// 2026-01-10 is a Saturday: the first column of a Persian week.
const SELECTED = new Date(2026, 0, 10, 10, 0, 0);

function renderStrip(overrides: Partial<React.ComponentProps<typeof PersianWeekCalendar>> = {}) {
  const onSelectDate = jest.fn();
  const onGoToToday = jest.fn();
  render(
    <PersianWeekCalendar
      selectedDate={SELECTED}
      onSelectDate={onSelectDate}
      onGoToToday={onGoToToday}
      {...overrides}
    />,
  );
  return { onSelectDate, onGoToToday };
}

describe("PersianWeekCalendar", () => {
  it("no longer offers arrow buttons for changing the week", () => {
    renderStrip();
    expect(screen.queryByLabelText("هفته قبل")).toBeNull();
    expect(screen.queryByLabelText("هفته بعد")).toBeNull();
  });

  it("shows the Jalali month of the selected day", () => {
    renderStrip();
    // 2026-01-10 → ۲۰ دی ۱۴۰۴
    expect(screen.getByText("دی ۱۴۰۴")).toBeTruthy();
  });

  it("still selects a day by tapping it", () => {
    const { onSelectDate } = renderStrip();
    // The strip runs دی ۲۰…۲۶; ۲۱ is the Gregorian 11th.
    fireEvent.press(screen.getByText("۲۱"));
    expect(onSelectDate).toHaveBeenCalledTimes(1);
    const picked = onSelectDate.mock.calls[0][0] as Date;
    expect(picked.getDate()).toBe(11);
  });

  it("pages forward and back through accessibility actions (no arrows needed)", () => {
    const { onSelectDate } = renderStrip();

    fireEvent(screen.getByTestId("today-week-strip"), "accessibilityAction", {
      nativeEvent: { actionName: "increment" },
    });
    const next = onSelectDate.mock.calls[0][0] as Date;
    expect(next.getDate()).toBe(17); // a week after the selected Saturday

    fireEvent(screen.getByTestId("today-week-strip"), "accessibilityAction", {
      nativeEvent: { actionName: "decrement" },
    });
    const prev = onSelectDate.mock.calls[1][0] as Date;
    expect(prev.getDate()).toBe(3);
  });

  it("offers a way back to today only when today is not selected", () => {
    const { onGoToToday } = renderStrip();
    fireEvent.press(screen.getByLabelText("رفتن به امروز"));
    expect(onGoToToday).toHaveBeenCalled();

    screen.unmount();
    render(
      <PersianWeekCalendar
        selectedDate={new Date()}
        onSelectDate={jest.fn()}
        onGoToToday={jest.fn()}
      />,
    );
    expect(screen.queryByLabelText("رفتن به امروز")).toBeNull();
  });
});
